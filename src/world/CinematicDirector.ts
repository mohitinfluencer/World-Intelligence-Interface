import * as Cesium from 'cesium';
import { SystemBus } from '../core/SystemBus';

export class CinematicDirector {
    private viewer: Cesium.Viewer | null = null;
    private mode: 'manual' | 'follow' | 'tour' | 'demo' = 'manual';
    private cleanupEvents: (() => void)[] = [];
    private tourInterval: any;
    private isUserControllingCamera = false;

    constructor() {
        this.cleanupEvents.push(SystemBus.events.on('cameraModeChanged', (mode) => {
            this.setMode(mode);
        }));

        this.cleanupEvents.push(SystemBus.events.on('spatialSearchJump', (id: string) => {
            this.jumpToEntity(id);
        }));
    }

    public attach(viewer: Cesium.Viewer) {
        this.viewer = viewer;

        // Detect user interaction → immediately cancel any cinematic motion
        const handler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas);

        handler.setInputAction(() => {
            this.isUserControllingCamera = true;
            this.cancelCinematicIfActive();
        }, Cesium.ScreenSpaceEventType.LEFT_DOWN);

        handler.setInputAction(() => {
            this.isUserControllingCamera = false;
        }, Cesium.ScreenSpaceEventType.LEFT_UP);

        handler.setInputAction(() => {
            this.isUserControllingCamera = true;
            this.cancelCinematicIfActive();
        }, Cesium.ScreenSpaceEventType.WHEEL);

        this.cleanupEvents.push(() => handler.destroy());

        // NO idle drift — camera is completely still unless demo/tour is active
    }

    private cancelCinematicIfActive() {
        if (this.mode === 'tour' || this.mode === 'demo') {
            // User touched the camera during cinematic → restore manual
            this.setMode('manual');
            SystemBus.state.cameraMode.set('manual');
            SystemBus.state.demoModeActive.set(false);
            console.log("CinematicDirector: User override → manual mode.");
        }
    }

    public setMode(mode: 'manual' | 'follow' | 'tour' | 'demo') {
        this.mode = mode;
        if (this.tourInterval) {
            clearInterval(this.tourInterval);
            this.tourInterval = null;
        }

        if (this.mode === 'tour' || this.mode === 'demo') {
            this.isUserControllingCamera = false;
            this.startAutoTour();
        } else if (this.mode === 'manual') {
            if (this.viewer && this.viewer.trackedEntity) {
                this.viewer.trackedEntity = undefined;
            }
        }
    }

    private jumpToEntity(id: string) {
        if (!this.viewer) return;

        let targetEntity: Cesium.Entity | undefined = undefined;
        for (let i = 0; i < this.viewer.dataSources.length; i++) {
            const ds = this.viewer.dataSources.get(i);
            targetEntity = ds.entities.getById(id);
            if (targetEntity) break;
        }

        if (targetEntity) {
            this.viewer.trackedEntity = targetEntity;
        }
    }

    private startAutoTour() {
        const presets = [
            { lon: -74.006, lat: 40.7128, alt: 3000000 },
            { lon: 139.767, lat: 35.6812, alt: 5000000 },
            { lon: 55.2708, lat: 25.2048, alt: 2500000 },
            { lon: 2.3522, lat: 48.8566, alt: 4000000 }
        ];
        let idx = 0;

        const flyToNext = () => {
            if (!this.viewer || this.isUserControllingCamera) return;
            const p = presets[idx % presets.length];

            this.viewer.camera.flyTo({
                destination: Cesium.Cartesian3.fromDegrees(p.lon, p.lat, p.alt),
                duration: 4.0,
                easingFunction: Cesium.EasingFunction.QUADRATIC_IN_OUT,
                orientation: {
                    heading: Cesium.Math.toRadians(idx * 45),
                    pitch: Cesium.Math.toRadians(-30),
                    roll: 0.0
                }
            });
            idx++;
        };

        flyToNext();
        this.tourInterval = setInterval(flyToNext, 12000);
    }

    public destroy() {
        this.cleanupEvents.forEach(cb => cb());
        if (this.tourInterval) clearInterval(this.tourInterval);
    }
}
