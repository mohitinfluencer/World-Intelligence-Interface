import { SystemBus } from '../core/SystemBus';
import * as Cesium from 'cesium';
import { scenarioEngine } from '../simulation/ScenarioEngine';

export class DemoDirector {
    private viewer: Cesium.Viewer | null = null;
    private timeouts: any[] = [];

    attach(viewer: Cesium.Viewer) {
        this.viewer = viewer;
        SystemBus.events.on('runDemoSequence', () => this.runSequence());
    }

    runSequence() {
        if (!this.viewer) return;

        SystemBus.state.demoModeActive.set(true);
        SystemBus.state.cameraMode.set('demo');
        SystemBus.state.shaderMode.set('normal');
        SystemBus.events.emit('demoModeText', 'INITIATING DEMO SEQUENCE...');

        const sequence = [
            { time: 0, title: 'WORLD INTELLIGENCE INTERFACE', narration: 'Initializing global spatial awareness systems.', action: () => this.flyTo(-95, 40, 5000) },
            { time: 5000, title: 'SYSTEMS ONLINE', narration: 'Activating low-orbit radar arrays and civil traffic relays.', action: () => { SystemBus.state.trafficEnabled.set(true); SystemBus.state.flightsEnabled.set(true); } },
            { time: 10000, title: 'OPTICAL OVERRIDE', narration: 'Switching to CRT tactical vision.', action: () => SystemBus.state.shaderMode.set('crt') },
            { time: 15000, title: 'ORBITAL ACQUISITION', narration: 'Tracking known LEO satellites.', action: () => SystemBus.state.satellitesEnabled.set(true) },
            { time: 20000, title: 'ANOMALY DETECTED', narration: 'Warning: Synthetic high-speed targets detected over mid-Atlantic.', action: () => { this.flyTo(-40, 35, 4000); scenarioEngine.playEmergencySurge(); } },
            { time: 28000, title: 'TACTICAL FOCUS', narration: 'Engaging NVG optics for improved contrast.', action: () => SystemBus.state.shaderMode.set('nvg') },
            { time: 35000, title: 'GLOBAL OVERVIEW', narration: 'Anomaly tracked. Returning to global command view.', action: () => { this.flyTo(10, 50, 8000); scenarioEngine.stop(); } },
            { time: 42000, title: 'RESTORE DEFAULT OPTICS', narration: 'Optics returned to standard color spectrum.', action: () => SystemBus.state.shaderMode.set('normal') },
            {
                time: 50000, title: '', narration: 'Cinematic presentation complete. System holding.', action: () => {
                    SystemBus.events.emit('demoModeText', '');
                    SystemBus.state.demoModeActive.set(false);
                    SystemBus.state.cameraMode.set('manual');
                }
            }
        ];

        sequence.forEach(step => {
            this.timeouts.push(setTimeout(() => {
                if (step.title) SystemBus.events.emit('demoModeText', step.title);
                if (step.narration) SystemBus.state.aiNarration.set(step.narration);
                step.action();
            }, step.time));
        });
    }

    private flyTo(lon: number, lat: number, alt: number) {
        if (!this.viewer) return;
        this.viewer.camera.flyTo({
            destination: Cesium.Cartesian3.fromDegrees(lon, lat, alt * 1000),
            duration: 4.0,
            easingFunction: Cesium.EasingFunction.CUBIC_IN_OUT,
        });
    }

    destroy() {
        this.timeouts.forEach(clearTimeout);
        scenarioEngine.stop();
    }
}
