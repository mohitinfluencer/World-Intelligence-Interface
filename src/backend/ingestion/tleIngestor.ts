import axios from 'axios';

let tlesCache: any[] | null = null;
let lastFetchTime = 0;
const CACHE_DURATION_MS = 10 * 60 * 1000; // 10 minutes

export const getTles = async () => {
    const now = Date.now();

    if (tlesCache && (now - lastFetchTime) < CACHE_DURATION_MS) {
        return tlesCache;
    }

    try {
        // Fetch active satellites from CelesTrak (active satellites)
        // Using active.txt which is roughly ~10,000 active satellites
        const response = await axios.get('https://celestrak.org/NORAD/elements/gp.php?GROUP=active&FORMAT=tle');
        const data = response.data;

        tlesCache = parseTles(data);
        lastFetchTime = now;
        return tlesCache;
    } catch (err: any) {
        console.error("Error fetching TLEs:", err.message);
        if (tlesCache) return tlesCache; // Return stale cache if error
        throw new Error("Unable to fetch TLEs");
    }
}

// Convert huge text blob to a structured array of TLEs arrays
function parseTles(data: string) {
    const lines = data.split('\n').map(l => l.trim()).filter(l => l.length > 0);
    const parsed = [];

    // We limit to max 1000 satellites for performance inside browser, although active has more.
    for (let i = 0; i < Math.min(lines.length, 3000); i += 3) {
        if (lines[i] && lines[i + 1] && lines[i + 2]) {
            parsed.push({
                name: lines[i],
                line1: lines[i + 1],
                line2: lines[i + 2]
            });
        }
    }

    return parsed;
}
