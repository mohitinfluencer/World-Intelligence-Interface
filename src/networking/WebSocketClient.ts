type MessageHandler = (data: any) => void;
import { SystemBus } from '../core/SystemBus';

export class WebSocketClient {
    private ws: WebSocket | null = null;
    private handlers: Map<string, MessageHandler[]> = new Map();
    private reconnectTimer: any;
    private url: string;
    private attempts = 0;
    private pingInterval: any;
    private _connected = false;

    constructor(url: string = 'ws://localhost:8080') {
        this.url = url;
    }

    public connect() {
        if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
            return;
        }

        SystemBus.state.networkStatus.set(this.attempts > 0 ? 'reconnecting' : 'offline');

        console.log(`[WS Client] Connecting to ${this.url}...`);
        this.ws = new WebSocket(this.url);

        this.ws.onopen = () => {
            console.log("[WS Client] ✓ Connected successfully.");
            SystemBus.state.networkStatus.set('connected');
            this._connected = true;
            this.attempts = 0;
            if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
            if (this.pingInterval) clearInterval(this.pingInterval);

            // Heartbeat
            this.pingInterval = setInterval(() => {
                if (this.ws?.readyState === WebSocket.OPEN) {
                    this.ws.send(JSON.stringify({ type: 'ping' }));
                }
            }, 30000);
        };

        this.ws.onmessage = (event) => {
            try {
                const msg = JSON.parse(event.data);
                if (msg.type === 'pong') return;

                // Debug: log incoming message types and data size
                if (msg.type && msg.data) {
                    console.log(`[WS Client] ← ${msg.type}: ${Array.isArray(msg.data) ? msg.data.length + ' items' : 'payload'}`);
                }

                if (msg.type && this.handlers.has(msg.type)) {
                    this.handlers.get(msg.type)!.forEach(handler => handler(msg.data));
                }
            } catch (err) {
                console.error("[WS Client] Failed to parse message:", err);
            }
        };

        this.ws.onclose = () => {
            clearInterval(this.pingInterval);
            this._connected = false;
            this.attempts++;
            const backoff = Math.min(30000, Math.pow(2, this.attempts) * 1000);
            console.log(`[WS Client] Connection closed. Reconnecting in ${backoff / 1000}s...`);
            SystemBus.state.networkStatus.set('reconnecting');
            this.reconnectTimer = setTimeout(() => this.connect(), backoff);
        };

        this.ws.onerror = (err) => {
            console.error("[WS Client] Error:", err);
        };
    }

    public send(payload: any) {
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify(payload));
        }
    }

    public subscribe(type: string, handler: MessageHandler) {
        if (!this.handlers.has(type)) {
            this.handlers.set(type, []);
        }
        this.handlers.get(type)!.push(handler);
    }

    public emitLocal(type: string, data: any) {
        if (!this.handlers.has(type)) return;
        this.handlers.get(type)!.forEach(handler => handler(data));
    }

    public unsubscribe(type: string, handler: MessageHandler) {
        if (!this.handlers.has(type)) return;
        const list = this.handlers.get(type)!;
        const filtered = list.filter(h => h !== handler);
        if (filtered.length === 0) {
            this.handlers.delete(type);
        } else {
            this.handlers.set(type, filtered);
        }
    }

    public get isConnected() { return this._connected; }
}

export const wsClient = new WebSocketClient();

// Auto-connect on import
wsClient.connect();
