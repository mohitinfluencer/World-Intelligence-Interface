import { SystemBus } from '../core/SystemBus';
import * as Cesium from 'cesium';

export class PerformanceMonitor {
    private lastTime = performance.now();
    private frames = 0;
    private entityCount = 0;
    private checkInterval: any;

    constructor(viewer: Cesium.Viewer) {
        SystemBus.events.on('entityCountChange', count => this.entityCount = count);

        viewer.scene.preRender.addEventListener(() => {
            this.frames++;
            const now = performance.now();
            if (now - this.lastTime >= 1000) {
                const fps = this.frames;
                this.frames = 0;
                this.lastTime = now;

                let level: 'optimal' | 'degraded' | 'critical' = 'optimal';
                if (fps < 30) level = 'critical';
                else if (fps < 45) level = 'degraded';

                const state = { fps, entities: this.entityCount, level };
                SystemBus.state.performanceState.set(state);
                SystemBus.events.emit('performanceState', state);

                // Adaptive behavior
                if (level === 'critical' && SystemBus.state.trafficEnabled.get()) {
                    // Drastically reduce particles automatically
                    // Event bus broadcasts lower density
                    SystemBus.events.emit('decreaseTrafficDensity', 0.1);
                }
            }
        });
    }

    destroy() {
        if (this.checkInterval) clearInterval(this.checkInterval);
    }
}
