import * as Cesium from 'cesium';

// Simulated road geometry covering major metropolitan areas worldwide
export const getRoadGeometry = (): { name: string, coords: number[] }[] => {
    return [
        // --- TOKYO ---
        { name: 'Tokyo Bay Route', coords: [139.77, 35.65, 139.79, 35.66, 139.81, 35.63, 139.78, 35.61, 139.75, 35.64] },
        { name: 'Tokyo Shinjuku Loop', coords: [139.69, 35.69, 139.70, 35.70, 139.72, 35.71, 139.73, 35.69, 139.71, 35.68] },
        // --- NEW YORK ---
        { name: 'New York Broadway', coords: [-74.0049, 40.7130, -74.0028, 40.7186, -73.9996, 40.7258, -73.9942, 40.7329, -73.9877, 40.7410] },
        { name: 'New York FDR Drive', coords: [-73.9718, 40.7078, -73.9700, 40.7180, -73.9682, 40.7310, -73.9660, 40.7450] },
        { name: 'Brooklyn Bridge', coords: [-73.9969, 40.7061, -73.9940, 40.7040, -73.9916, 40.7010, -73.9890, 40.6982] },
        // --- LONDON ---
        { name: 'London M25 Segment', coords: [-0.35, 51.60, -0.20, 51.65, 0.00, 51.68, 0.15, 51.65, 0.25, 51.58] },
        { name: 'London A2 Thames', coords: [-0.125, 51.508, -0.100, 51.505, -0.075, 51.503, -0.050, 51.500, -0.020, 51.498] },
        // --- DUBAI ---
        { name: 'Dubai Sheikh Zayed', coords: [55.2864, 25.2155, 55.2753, 25.2048, 55.2635, 25.1932, 55.2514, 25.1800] },
        { name: 'Dubai Marina Loop', coords: [55.135, 25.080, 55.140, 25.078, 55.145, 25.075, 55.140, 25.072, 55.135, 25.075] },
        // --- PARIS ---
        { name: 'Paris Peripherique N', coords: [2.28, 48.90, 2.32, 48.91, 2.37, 48.90, 2.40, 48.89] },
        { name: 'Champs-Elysees', coords: [2.2950, 48.8690, 2.3000, 48.8700, 2.3060, 48.8710, 2.3130, 48.8730] },
        // --- LOS ANGELES ---
        { name: 'LA I-405 South', coords: [-118.47, 34.05, -118.45, 33.98, -118.43, 33.92, -118.40, 33.86] },
        { name: 'LA I-10 East', coords: [-118.50, 34.02, -118.40, 34.04, -118.30, 34.05, -118.20, 34.06] },
        // --- MUMBAI ---
        { name: 'Mumbai Western Express', coords: [72.835, 19.120, 72.840, 19.100, 72.845, 19.080, 72.850, 19.060, 72.855, 19.040] },
        // --- BEIJING ---
        { name: 'Beijing Ring Road 3', coords: [116.35, 39.98, 116.40, 40.00, 116.45, 39.98, 116.43, 39.94, 116.38, 39.93] },
        // --- SAO PAULO ---
        { name: 'SP Marginal Pinheiros', coords: [-46.70, -23.55, -46.69, -23.57, -46.68, -23.59, -46.67, -23.61] },
        // --- SYDNEY ---
        { name: 'Sydney Harbour Bridge', coords: [151.205, -33.850, 151.210, -33.855, 151.215, -33.860, 151.220, -33.865] },
        // --- MOSCOW ---
        { name: 'Moscow MKAD Segment', coords: [37.40, 55.85, 37.50, 55.90, 37.60, 55.88, 37.70, 55.82] },
    ];
};

export const samplePath = (coords: number[], fraction: number): Cesium.Cartesian3 => {
    const points = [];
    for (let i = 0; i < coords.length; i += 2) {
        points.push(Cesium.Cartesian3.fromDegrees(coords[i], coords[i + 1], 20));
    }

    const numSegments = points.length - 1;
    if (numSegments < 1) return points[0];

    const scaledF = fraction * numSegments;
    const index = Math.min(Math.floor(scaledF), numSegments - 1);
    const remainder = scaledF - index;

    return Cesium.Cartesian3.lerp(points[index], points[index + 1], remainder, new Cesium.Cartesian3());
};
