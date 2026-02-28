import { SystemBus } from '../core/SystemBus';
import { getGlobalViewer } from '../world/ViewerState';
import * as Cesium from 'cesium';

interface WorkspaceConfig {
    flightsEnabled: boolean;
    satellitesEnabled: boolean;
    trafficEnabled: boolean;
    shaderMode: 'normal' | 'crt' | 'nvg' | 'flir';
    cameraModes?: 'manual' | 'follow' | 'tour' | 'demo';
    cameraState?: {
        position: Cesium.Cartesian3;
        direction: Cesium.Cartesian3;
        up: Cesium.Cartesian3;
        right: Cesium.Cartesian3;
    }
}

export class WorkspaceManager {
    public savePreset(name: string = 'default') {
        const viewer = getGlobalViewer();
        if (!viewer) return;

        const config: WorkspaceConfig = {
            flightsEnabled: SystemBus.state.flightsEnabled.get(),
            satellitesEnabled: SystemBus.state.satellitesEnabled.get(),
            trafficEnabled: SystemBus.state.trafficEnabled.get(),
            shaderMode: SystemBus.state.shaderMode.get(),
            cameraModes: SystemBus.state.cameraMode.get(),
            cameraState: {
                position: viewer.camera.position.clone(),
                direction: viewer.camera.direction.clone(),
                up: viewer.camera.up.clone(),
                right: viewer.camera.right.clone()
            }
        };

        localStorage.setItem(`workspace_${name}`, JSON.stringify(config));
        SystemBus.state.aiNarration.set(`Workspace preset '${name}' saved successfully to terminal matrix.`);
    }

    public loadPreset(name: string = 'default') {
        const viewer = getGlobalViewer();
        if (!viewer) return;

        const data = localStorage.getItem(`workspace_${name}`);
        if (!data) return;

        try {
            const config: WorkspaceConfig = JSON.parse(data);
            SystemBus.state.flightsEnabled.set(config.flightsEnabled);
            SystemBus.state.satellitesEnabled.set(config.satellitesEnabled);
            SystemBus.state.trafficEnabled.set(config.trafficEnabled);
            SystemBus.state.shaderMode.set(config.shaderMode);
            if (config.cameraModes) SystemBus.state.cameraMode.set(config.cameraModes);

            if (config.cameraState) {
                viewer.camera.position = new Cesium.Cartesian3(config.cameraState.position.x, config.cameraState.position.y, config.cameraState.position.z);
                viewer.camera.direction = new Cesium.Cartesian3(config.cameraState.direction.x, config.cameraState.direction.y, config.cameraState.direction.z);
                viewer.camera.up = new Cesium.Cartesian3(config.cameraState.up.x, config.cameraState.up.y, config.cameraState.up.z);
                viewer.camera.right = new Cesium.Cartesian3(config.cameraState.right.x, config.cameraState.right.y, config.cameraState.right.z);
            }
            SystemBus.state.aiNarration.set(`Workspace preset '${name}' restored.`);
        } catch (e) {
            console.error("Failed to parse config", e);
        }
    }
}

export const workspaceManager = new WorkspaceManager();
