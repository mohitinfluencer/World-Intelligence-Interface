import * as Cesium from 'cesium';
import { SystemBus } from './SystemBus';

export class RenderOptimizer {
    private viewer: Cesium.Viewer;
    private removeListeners: (() => void)[] = [];
    private visibilityHandler: () => void;

    private idleTimeout: any;

    constructor(viewer: Cesium.Viewer) {
        this.viewer = viewer;

        // Fps-based quality
        this.removeListeners.push(
            SystemBus.events.on('performanceState', (state: any) => {
                this.adjustQuality(state.fps);
            })
        );

        // Suspend rendering on hidden tab
        this.visibilityHandler = () => {
            if (document.hidden) {
                this.viewer.useDefaultRenderLoop = false;
            } else {
                this.viewer.useDefaultRenderLoop = true;
                // Force a render after waking up
                this.viewer.scene.requestRender();
            }
        };
        document.addEventListener('visibilitychange', this.visibilityHandler);

        // Idle detection
        const resetIdle = () => {
            if (this.idleTimeout) clearTimeout(this.idleTimeout);
            this.viewer.targetFrameRate = 60; // Normal rate

            this.idleTimeout = setTimeout(() => {
                // Reduce update frequency when idle (down to 20 fps saves battery)
                if (!document.hidden && this.viewer.useDefaultRenderLoop) {
                    this.viewer.targetFrameRate = 20;
                }
            }, 5000); // 5 seconds of idle
        };

        const canvas = this.viewer.canvas;
        canvas.addEventListener('mousemove', resetIdle);
        canvas.addEventListener('mousedown', resetIdle);
        canvas.addEventListener('wheel', resetIdle);

        this.removeListeners.push(() => {
            canvas.removeEventListener('mousemove', resetIdle);
            canvas.removeEventListener('mousedown', resetIdle);
            canvas.removeEventListener('wheel', resetIdle);
            if (this.idleTimeout) clearTimeout(this.idleTimeout);
        });

        resetIdle();
    }

    private adjustQuality(fps: number) {
        const renderTier = SystemBus.state.renderTier.get();
        const healthState = SystemBus.state.healthState.get();

        if (fps > 30) {
            if (renderTier !== 'high') {
                this.viewer.resolutionScale = 1.0;
                SystemBus.state.renderTier.set('high');
            }
            if (healthState !== 'green') SystemBus.state.healthState.set('green');

        } else if (fps >= 15) {
            if (renderTier !== 'medium') {
                this.viewer.resolutionScale = 0.85;
                SystemBus.state.renderTier.set('medium');
            }
            if (healthState !== 'yellow') SystemBus.state.healthState.set('yellow');

        } else {
            if (renderTier !== 'low') {
                this.viewer.resolutionScale = 0.6;
                SystemBus.state.renderTier.set('low');
            }
            if (healthState !== 'red') {
                SystemBus.state.healthState.set('red');
                console.warn("SYSTEM HEALTH: RED. Low FPS detected.");
            }
        }
    }

    destroy() {
        this.removeListeners.forEach(fn => fn());
        document.removeEventListener('visibilitychange', this.visibilityHandler);
    }
}
