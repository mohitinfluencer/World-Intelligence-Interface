import * as Cesium from 'cesium';

export interface DynamicEntity {
    id: string;
    entity: Cesium.Entity;
    lastUpdated: number;
    type: 'flight' | 'satellite' | 'traffic';
}

class EntityManager {
    private entities = new Map<string, DynamicEntity>();
    private cleanupInterval: any;
    private readonly STALE_THRESHOLD_MS = 60000; // 60 seconds

    startCleanupInterval(viewer: Cesium.Viewer) {
        if (this.cleanupInterval) clearInterval(this.cleanupInterval);

        this.cleanupInterval = setInterval(() => {
            const now = Date.now();
            for (const [id, data] of this.entities.entries()) {
                if (now - data.lastUpdated > this.STALE_THRESHOLD_MS) {
                    // Stale entity, remove it
                    let collection: Cesium.DataSource | undefined;

                    // Depending on type, remove from right data source
                    if (data.type === 'flight') {
                        collection = this.getDataSource(viewer, 'flights');
                    } else if (data.type === 'satellite') {
                        collection = this.getDataSource(viewer, 'satellites');
                    }

                    if (collection) {
                        collection.entities.remove(data.entity);
                    }
                    this.entities.delete(id);
                }
            }
        }, 10000); // Check every 10 seconds
    }

    private getDataSource(viewer: Cesium.Viewer, name: string): Cesium.DataSource | undefined {
        for (let i = 0; i < viewer.dataSources.length; i++) {
            const ds = viewer.dataSources.get(i);
            if (ds.name === name) return ds;
        }
        return undefined;
    }

    registerOrUpdate(id: string, entity: Cesium.Entity, type: 'flight' | 'satellite' | 'traffic') {
        if (this.entities.has(id)) {
            const existing = this.entities.get(id)!;
            existing.lastUpdated = Date.now();
        } else {
            this.entities.set(id, { id, entity, lastUpdated: Date.now(), type });
        }
    }

    getEntity(id: string): Cesium.Entity | undefined {
        return this.entities.get(id)?.entity;
    }

    getAllEntities(): DynamicEntity[] {
        return Array.from(this.entities.values());
    }

    destroy() {
        if (this.cleanupInterval) clearInterval(this.cleanupInterval);
        this.entities.clear();
    }
}

export const entityManager = new EntityManager();
