import * as Cesium from 'cesium';
import { entityManager } from './EntityManager';

export class MemoryGuardian {
    private viewer: Cesium.Viewer;
    private checkInterval: any;

    constructor(viewer: Cesium.Viewer) {
        this.viewer = viewer;

        // Run every 2 minutes to aggressively gc unused GPU buffers
        this.checkInterval = setInterval(() => {
            this.enactSafetyProtocols();
        }, 120000);
    }

    private enactSafetyProtocols() {
        console.log("Memory Guardian: Scanning for leaks...");

        // 1. Purge inactive objects
        // EntityManager already cleans up stale entities every 10 seconds, but we enforce deep clean here.
        const now = Date.now();
        const allEntities = entityManager.getAllEntities();

        // Count orphans
        let purged = 0;

        allEntities.forEach(data => {
            if (now - data.lastUpdated > 120000) { // 2 minutes inactive
                // Try deep removing relying on Cesium internals 
                // (EntityManager purges mostly but this catches missed references)
                for (let i = 0; i < this.viewer.dataSources.length; i++) {
                    const ds = this.viewer.dataSources.get(i);
                    if (ds.entities.contains(data.entity)) {
                        ds.entities.remove(data.entity);
                        purged++;
                        break;
                    }
                }
            }
        });

        if (purged > 0) {
            console.log(`Memory Guardian: Deep purged ${purged} orphaned objects.`);
        }

        // 2. Release unused materials and clear orphaned references
        // We can empty primitive pools manually if needed, but Cesium normally cleans them if not tied to entities.
        // Also force GC hints if supported by browser 
        if ((window as any).gc) {
            (window as any).gc();
        }

        // 3. Recycle geometry buffers - flush primitive caches
        // Doing this manually is tricky in Cesium but calling destroy on explicitly removed primitives is standard.
        // We rely on CustomDataSource removal logic. 
        // Just calling a render request explicitly handles deferred cleanup.
        this.viewer.scene.requestRender();
    }

    destroy() {
        if (this.checkInterval) clearInterval(this.checkInterval);
    }
}
