import axios from 'axios';
import { redisCache } from '../cache/redisClient';
import { globalBroadcaster } from '../streaming/broadcaster';

// OpenSky public API allows about 400 requests per day anonymously, roughly 1 every 210s.
// With an account it's higher. We'll enforce a strict 10s backoff for anonymous safety and
// rely on cache heavily.
const OPENSKY_URL = 'https://opensky-network.org/api/states/all';
let pollingInterval: any = null;
let currentBackoff = 10000;

export async function fetchOpenSkyData() {
    try {
        // Enforce rate limit (10 seconds between requests)
        const lastRun = await redisCache.get('opensky_last_run');
        if (lastRun && Date.now() - lastRun < 10000) {
            const cached = await redisCache.get('opensky_data');
            if (cached) return cached;
        }

        console.log("Ingesting Opensky Data...");
        const res = await axios.get(OPENSKY_URL, { timeout: 8000 });
        const rawStates = res.data.states || [];

        // Normalize
        const normalized = normalizeOpensky(rawStates);

        // Dedupe
        // Just slice for demo/dev purposes to protect memory, normally dedup logic goes here
        const dedupedTokens = normalized.slice(0, 1500);

        // Cache 
        await redisCache.set('opensky_last_run', Date.now());
        await redisCache.set('opensky_data', dedupedTokens, 60);

        // Reset Backoff on success
        currentBackoff = 10000;
        return dedupedTokens;

    } catch (err: any) {
        // Exponential backoff
        currentBackoff = Math.min(120000, currentBackoff * 2);
        console.error(`OpenSky Data ingest failed: ${err.message}. Baking off for ${currentBackoff}ms.`);

        // Return latest cache fallback instead of crashing
        const cached = await redisCache.get('opensky_data');
        return cached || [];
    }
}

// Normalizer
function normalizeOpensky(states: any[]) {
    return states
        .filter(s => s[5] !== null && s[6] !== null && s[8] === false && s[9] !== null)
        .map(s => ({
            id: s[0],
            callsign: s[1]?.trim() || 'UNKNOWN',
            longitude: s[5],
            latitude: s[6],
            altitude: s[7] || s[13] || 0,
            velocity: s[9] || 0,
            heading: s[10] || 0
        }));
}

export function startOpenskyIngestor() {
    if (pollingInterval) clearInterval(pollingInterval);

    // Initial fetch
    executeIngest();

    async function executeIngest() {
        const data = await fetchOpenSkyData();
        if (data.length > 0) {
            globalBroadcaster.broadcast('flights_update', data);
        }
        pollingInterval = setTimeout(executeIngest, currentBackoff);
    }
}
