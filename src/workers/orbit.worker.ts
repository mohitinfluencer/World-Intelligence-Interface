import * as satellite from 'satellite.js';

self.onmessage = (e) => {
    const { type, tles, time } = e.data;

    // We send time in ms since epoch
    if (type === 'compute') {
        const positions = computePositions(tles, time);
        postMessage({ type: 'positions', positions });
    }
};

function computePositions(tles: any[], ms: number) {
    const d = new Date(ms);
    const results = [];

    for (let i = 0; i < tles.length; i++) {
        const t = tles[i];

        try {
            const satrec = satellite.twoline2satrec(t.line1, t.line2);
            // Propagate satellite using current time
            const positionAndVelocity = satellite.propagate(satrec, d);

            if (positionAndVelocity && positionAndVelocity.position && typeof positionAndVelocity.position !== 'boolean' && positionAndVelocity.velocity && typeof positionAndVelocity.velocity !== 'boolean') {
                const p = positionAndVelocity.position as satellite.EciVec3<number>;
                const gmst = satellite.gstime(d);
                const gd = satellite.eciToGeodetic(p, gmst);

                const longitude = satellite.degreesLong(gd.longitude);
                const latitude = satellite.degreesLat(gd.latitude);
                const altitude = gd.height * 1000; // satellite height is in km, we need meters for Cesium

                // Compute orbital velocity
                const v = positionAndVelocity.velocity as satellite.EciVec3<number>;
                const speed = Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z) * 1000; // m/s

                results.push({
                    name: t.name,
                    id: t.name, // Usually TLE name is enough for id
                    longitude,
                    latitude,
                    altitude,
                    speed,
                });
            }
        } catch (e) {
            // satellite computation failed
        }
    }

    return results;
}
