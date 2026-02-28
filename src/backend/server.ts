import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import http from 'http';
import cors from 'cors';
import dotenv from 'dotenv';
import { getTles } from './ingestion/tleIngestor';
import axios from 'axios';

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());
app.disable('x-powered-by');

// --- Cached flight data ---
let cachedAircraft: any[] = [];
const OPENSKY_URL = 'https://opensky-network.org/api/states/all';
let currentBackoff = 10000;

// --- HTTP Routes ---
app.get('/api/tles', async (_req, res) => {
    try {
        const tles = await getTles();
        res.json(tles);
    } catch (err: any) {
        console.error("TLE fetch error:", err.message);
        res.status(500).json({ error: 'Failed to fetch TLEs' });
    }
});

// Health check
app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', flights: cachedAircraft.length, uptime: process.uptime() });
});

const server = http.createServer(app);
const wss = new WebSocketServer({ server });

// --- WebSocket ---
wss.on('connection', (ws) => {
    console.log(`[WS] Client connected. Total clients: ${wss.clients.size}`);

    // Send cached data immediately so client doesn't wait for next poll
    if (cachedAircraft.length > 0) {
        ws.send(JSON.stringify({ type: 'flights_update', data: cachedAircraft }));
    }

    ws.on('message', (msg) => {
        try {
            const parsed = JSON.parse(msg.toString());
            if (parsed.type === 'ping') {
                ws.send(JSON.stringify({ type: 'pong' }));
            }
            // updateBounds, subscribe, etc. are accepted but we broadcast all for simplicity
        } catch (_e) { /* ignore malformed */ }
    });

    ws.on('close', () => {
        console.log(`[WS] Client disconnected. Remaining: ${wss.clients.size}`);
    });
});

// --- OpenSky Data Ingestion ---
async function fetchOpenSky() {
    try {
        console.log("[Ingest] Fetching OpenSky data...");
        const response = await axios.get(OPENSKY_URL, { timeout: 8000 });
        const data = response.data;

        if (!data || !data.states) {
            console.warn("[Ingest] OpenSky returned no states.");
            return;
        }

        cachedAircraft = data.states
            .filter((s: any) => s[5] !== null && s[6] !== null && s[8] === false)
            .map((s: any) => ({
                id: s[0],
                callsign: s[1] ? s[1].trim() : "UNKNOWN",
                longitude: s[5],
                latitude: s[6],
                altitude: s[13] || s[7] || 0,
                velocity: s[9] || 0,
                heading: s[10] || 0,
            }))
            .slice(0, 1500);

        console.log(`[Ingest] Received ${cachedAircraft.length} aircraft. Broadcasting to ${wss.clients.size} client(s).`);

        // Broadcast to ALL connected clients
        const payload = JSON.stringify({ type: 'flights_update', data: cachedAircraft });
        wss.clients.forEach(client => {
            if (client.readyState === WebSocket.OPEN) {
                client.send(payload);
            }
        });

        currentBackoff = 10000; // Reset on success

    } catch (err: any) {
        currentBackoff = Math.min(120000, currentBackoff * 2);
        console.error(`[Ingest] OpenSky failed: ${err.message}. Retrying in ${currentBackoff / 1000}s`);
    }
}

function startPolling() {
    fetchOpenSky(); // Initial fetch
    setInterval(fetchOpenSky, currentBackoff);
}

// --- Start ---
const PORT = process.env.PORT || 8080;
server.listen(PORT, () => {
    console.log("========================================");
    console.log(`  World Intelligence Interface Backend`);
    console.log(`  HTTP server on port ${PORT}`);
    console.log(`  WebSocket server listening on ws://localhost:${PORT}`);
    console.log("========================================");
    startPolling();
});
