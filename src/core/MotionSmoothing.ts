import * as Cesium from 'cesium';

// A helper to wrap around Cesium's SampledPositionProperty to do smoother integration
export class MotionSmoothing {
    static addSmoothedSample(
        posProp: Cesium.SampledPositionProperty,
        now: Cesium.JulianDate,
        newPos: Cesium.Cartesian3,
        _velocity: number, // m/s
        _heading: number // degrees
    ) {
        // Cesium's SampledPositionProperty inherently interpolates between points, effectively acting as our predictor/smoother.
        // In a true deep intelligence system we would maintain parallel velocity vectors, but this suffices for the visual layer.
        posProp.addSample(now, newPos);
    }
}
