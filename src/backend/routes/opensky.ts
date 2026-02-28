import axios from 'axios';
import { WebSocketServer, WebSocket } from 'ws';

let cachedAircraft: any[] = [];
const OPENSKY_URL = 'https://opensky-network.org/api/states/all';

export function startOpenskyPolling(wss: WebSocketServer) {
    const pollInterval = 10000; // 10 seconds

    setInterval(async () => {
        try {
            // Note: Public OpenSky API limits unauthorized requests to 1 req/10s.
            const response = await axios.get(OPENSKY_URL, { timeout: 8000 });
            const data = response.data;

            if (!data || !data.states) {
                console.warn("OpenSky response invalid.");
                return;
            }

            cachedAircraft = data.states
                .filter((s: any) => s[5] !== null && s[6] !== null) // valid coords
                .map((s: any) => ({
                    id: s[0],              // icao24
                    callsign: s[1] ? s[1].trim() : "UNKNOWN", // callsign
                    longitude: s[5],       // lon
                    latitude: s[6],        // lat
                    altitude: s[13] || s[7] || 0, // geo_altitude or baro_altitude
                    velocity: s[9] || 0,   // velocity m/s
                    heading: s[10] || 0,    // true track (degrees)
                    vrate: s[11] || 0,     // vertical rate
                })).slice(0, 1500); // Send top 1500 aircraft globally to reduce payload

            // Broadcast to all connected clients
            const payload = JSON.stringify({ type: 'flights_update', data: cachedAircraft });
            wss.clients.forEach(client => {
                if (client.readyState === WebSocket.OPEN) {
                    client.send(payload);
                }
            });

        } catch (err: any) {
            console.error("OpenSky fetch failed:", err.message);
        }
    }, pollInterval);
}

export function handleWebSocketConnection(ws: WebSocket) {
    console.log("Client connected via WebSocket");

    // Send immediate initial cache
    if (cachedAircraft.length > 0) {
        ws.send(JSON.stringify({ type: 'flights_update', data: cachedAircraft }));
    }

    ws.on('close', () => {
        console.log("Client disconnected");
    });
}
