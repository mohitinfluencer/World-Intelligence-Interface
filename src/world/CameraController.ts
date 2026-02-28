import * as Cesium from 'cesium';

export class CameraController {
    private camera: Cesium.Camera;

    constructor(scene: Cesium.Scene) {
        this.camera = scene.camera;
    }

    public flyTo(destination: Cesium.Cartesian3, orientation: any) {
        // Generate a random duration between 800ms and 1500ms
        const durationMs = Math.random() * (1500 - 800) + 800;
        const durationSeconds = durationMs / 1000.0;

        this.camera.flyTo({
            destination,
            orientation,
            duration: durationSeconds,
            easingFunction: Cesium.EasingFunction.CUBIC_IN_OUT,
        });
    }

    public orbit(center: Cesium.Cartesian3, heading: number, pitch: number, range: number) {
        // Basic orbit implementation
        this.camera.lookAt(
            center,
            new Cesium.HeadingPitchRange(heading, pitch, range)
        );
        this.camera.lookAtTransform(Cesium.Matrix4.IDENTITY); // allow free movement again
    }
}
