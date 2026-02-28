import * as Cesium from 'cesium';

export interface CameraPreset {
    id: string;
    name: string;
    destination: Cesium.Cartesian3;
    orientation: {
        heading: number;
        pitch: number;
        roll: number;
    };
    pois?: { name: string; lon: number; lat: number; alt: number }[];
}

export const CAMERA_PRESETS: CameraPreset[] = [
    {
        id: 'austin', name: 'Austin',
        destination: Cesium.Cartesian3.fromDegrees(-97.7431, 30.2672, 5000),
        orientation: { heading: Cesium.Math.toRadians(0), pitch: Cesium.Math.toRadians(-40), roll: 0 },
        pois: [
            { name: 'Pennybacker Bridge', lon: -97.7853, lat: 30.3463, alt: 300 },
            { name: 'Capitol Building', lon: -97.7404, lat: 30.2747, alt: 400 },
        ]
    },
    {
        id: 'san_francisco', name: 'San Francisco',
        destination: Cesium.Cartesian3.fromDegrees(-122.4194, 37.7749, 4000),
        orientation: { heading: Cesium.Math.toRadians(30), pitch: Cesium.Math.toRadians(-35), roll: 0 },
        pois: [
            { name: 'Golden Gate Bridge', lon: -122.4783, lat: 37.8199, alt: 300 },
            { name: 'Alcatraz', lon: -122.4229, lat: 37.8270, alt: 200 },
        ]
    },
    {
        id: 'new_york', name: 'New York',
        destination: Cesium.Cartesian3.fromDegrees(-74.0060, 40.7128, 3000),
        orientation: { heading: Cesium.Math.toRadians(45), pitch: Cesium.Math.toRadians(-30), roll: 0 },
        pois: [
            { name: 'Times Square', lon: -73.9855, lat: 40.7580, alt: 300 },
            { name: 'Statue of Liberty', lon: -74.0445, lat: 40.6892, alt: 200 },
            { name: 'Central Park', lon: -73.9654, lat: 40.7829, alt: 500 },
        ]
    },
    {
        id: 'tokyo', name: 'Tokyo',
        destination: Cesium.Cartesian3.fromDegrees(139.7670, 35.6812, 5000),
        orientation: { heading: Cesium.Math.toRadians(0), pitch: Cesium.Math.toRadians(-45), roll: 0 },
        pois: [
            { name: 'Tokyo Tower', lon: 139.7454, lat: 35.6586, alt: 350 },
            { name: 'Shibuya Crossing', lon: 139.7005, lat: 35.6595, alt: 200 },
        ]
    },
    {
        id: 'london', name: 'London',
        destination: Cesium.Cartesian3.fromDegrees(-0.1278, 51.5074, 3000),
        orientation: { heading: Cesium.Math.toRadians(-20), pitch: Cesium.Math.toRadians(-35), roll: 0 },
        pois: [
            { name: 'Tower Bridge', lon: -0.0754, lat: 51.5055, alt: 200 },
            { name: 'The Shard', lon: -0.0865, lat: 51.5045, alt: 300 },
            { name: 'Big Ben / Parliament', lon: -0.1246, lat: 51.5007, alt: 200 },
            { name: "St. Paul's Cathedral", lon: -0.0984, lat: 51.5138, alt: 200 },
        ]
    },
    {
        id: 'paris', name: 'Paris',
        destination: Cesium.Cartesian3.fromDegrees(2.3522, 48.8566, 4000),
        orientation: { heading: Cesium.Math.toRadians(10), pitch: Cesium.Math.toRadians(-30), roll: 0 },
        pois: [
            { name: 'Eiffel Tower', lon: 2.2945, lat: 48.8584, alt: 300 },
            { name: 'Arc de Triomphe', lon: 2.2950, lat: 48.8738, alt: 300 },
        ]
    },
    {
        id: 'dubai', name: 'Dubai',
        destination: Cesium.Cartesian3.fromDegrees(55.2708, 25.2048, 2500),
        orientation: { heading: Cesium.Math.toRadians(-20), pitch: Cesium.Math.toRadians(-25), roll: 0 },
        pois: [
            { name: 'Burj Khalifa', lon: 55.2744, lat: 25.1972, alt: 800 },
            { name: 'Palm Jumeirah', lon: 55.1324, lat: 25.1124, alt: 500 },
        ]
    },
    {
        id: 'washington_dc', name: 'Washington DC',
        destination: Cesium.Cartesian3.fromDegrees(-77.0369, 38.9072, 3000),
        orientation: { heading: Cesium.Math.toRadians(0), pitch: Cesium.Math.toRadians(-35), roll: 0 },
        pois: [
            { name: 'US Capitol', lon: -77.0091, lat: 38.8899, alt: 200 },
            { name: 'Washington Monument', lon: -77.0353, lat: 38.8895, alt: 200 },
            { name: 'Lincoln Memorial', lon: -77.0502, lat: 38.8893, alt: 200 },
            { name: 'Pentagon', lon: -77.0558, lat: 38.8710, alt: 200 },
        ]
    },
];
