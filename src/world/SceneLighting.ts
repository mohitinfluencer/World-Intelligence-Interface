import * as Cesium from 'cesium';

export class SceneLighting {
    public static configure(scene: Cesium.Scene) {
        scene.globe.enableLighting = true;
        scene.globe.showWaterEffect = true;
        scene.globe.atmosphereBrightnessShift = -0.1;

        // Cinematic environment colors
        scene.backgroundColor = Cesium.Color.fromCssColorString('#05060a');

        // Custom post-process high dynamic range (HDR) for bloom/glow
        // In newer Cesium versions this is configured differently, but we stick to basics for compatibility.
        // Bloom will be handled in PostProcessManager

        // Disable ground atmosphere if it becomes too bright
        // scene.globe.showGroundAtmosphere = false;
    }
}
