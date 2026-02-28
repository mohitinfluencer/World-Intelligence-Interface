// Memory-based Redis mock to avoid forcing user to install a Redis server.
// Serves as a reliable Key-Value cache for rate limiting, locking, and data storage.

export class MockRedis {
    private store: Map<string, { value: any; expiry: number | null }> = new Map();

    async set(key: string, value: any, ttlSecs?: number): Promise<void> {
        this.store.set(key, {
            value,
            expiry: ttlSecs ? Date.now() + ttlSecs * 1000 : null
        });
    }

    async get(key: string): Promise<any> {
        const item = this.store.get(key);
        if (!item) return null;

        if (item.expiry && Date.now() > item.expiry) {
            this.store.delete(key);
            return null;
        }

        return item.value;
    }

    async delete(key: string): Promise<void> {
        this.store.delete(key);
    }
}

export const redisCache = new MockRedis();
