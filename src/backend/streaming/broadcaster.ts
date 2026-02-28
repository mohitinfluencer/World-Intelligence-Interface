import { WebSocket } from 'ws';
import { StreamPartitioner, ClientBounds, GeoEntity } from './StreamPartitioner';

interface ClientState {
    ws: WebSocket;
    topics: Set<string>;
    bounds: ClientBounds | null;
    isAlive: boolean;
}

export class Broadcaster {
    private clients: Set<ClientState> = new Set();
    private heartbeatInterval: any;

    constructor() {
        // Cleanup stale connections
        this.heartbeatInterval = setInterval(() => {
            this.clients.forEach(client => {
                if (!client.isAlive) {
                    client.ws.terminate();
                    this.clients.delete(client);
                    return;
                }
                client.isAlive = false;
                client.ws.ping();
            });
        }, 30000);
    }

    addClient(ws: WebSocket) {
        const state: ClientState = { ws, topics: new Set(), bounds: null, isAlive: true };
        this.clients.add(state);

        ws.on('pong', () => { state.isAlive = true; });

        ws.on('message', (message: string) => {
            try {
                const data = JSON.parse(message);
                if (data.type === 'subscribe') {
                    state.topics.add(data.topic);
                } else if (data.type === 'unsubscribe') {
                    state.topics.delete(data.topic);
                } else if (data.type === 'updateBounds') {
                    state.bounds = data.bounds;
                } else if (data.type === 'ping') {
                    ws.send(JSON.stringify({ type: 'pong' }));
                }
            } catch (err) {
                console.error("Broadcaster error parsing message:", err);
            }
        });

        ws.on('close', () => {
            this.clients.delete(state);
        });

        ws.on('error', () => {
            this.clients.delete(state);
            ws.terminate();
        });
    }

    // Broadcast a fully assembled dataset to all subscribing clients
    // applies Stream partitioning for each client
    broadcast(topic: string, dataset: GeoEntity[]) {
        if (this.clients.size === 0) return;

        // Convert dataset into JSON string payload for clients without bounds mapping
        let defaultPayload: string | null = null;

        this.clients.forEach(client => {
            if (!client.topics.has(topic)) return;

            if (client.bounds) {
                // Sent clipped portion
                const clipped = StreamPartitioner.partition(dataset, client.bounds);
                client.ws.send(JSON.stringify({ type: topic, data: clipped }));
            } else {
                // Send all
                if (!defaultPayload) defaultPayload = JSON.stringify({ type: topic, data: dataset });
                client.ws.send(defaultPayload);
            }
        });
    }

    destroy() {
        clearInterval(this.heartbeatInterval);
        this.clients.forEach(client => client.ws.terminate());
        this.clients.clear();
    }
}

export const globalBroadcaster = new Broadcaster();
