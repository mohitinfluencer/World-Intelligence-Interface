import React, { useEffect, useRef } from 'react';
import * as Cesium from 'cesium';
import { getGlobalViewer } from '../../world/ViewerState';
import { entityManager } from '../../core/EntityManager';
import { SystemBus } from '../../core/SystemBus';

export interface FlightLayerProps { enabled: boolean; }

interface FlightData {
    id: string;
    callsign: string;
    latitude: number;
    longitude: number;
    altitude: number;
    velocity: number;    // m/s
    heading: number;     // degrees 0–360
    lastUpdateMs: number;// Date.now() of last real position sync
}

// ── Routes for simulated aircraft ──
const ROUTES = [
    { from: [-73.78, 40.64], to: [-0.46, 51.47], p: 'UAL' },
    { from: [-73.78, 40.64], to: [2.55, 49.01], p: 'AAL' },
    { from: [-87.90, 41.97], to: [-3.57, 40.49], p: 'DAL' },
    { from: [-80.29, 25.79], to: [2.55, 49.01], p: 'AMR' },
    { from: [-73.78, 40.64], to: [24.96, 60.32], p: 'FIN' },
    { from: [-122.37, 37.62], to: [139.78, 35.55], p: 'JAL' },
    { from: [-118.41, 33.94], to: [126.45, 37.47], p: 'KAL' },
    { from: [-122.37, 37.62], to: [103.99, 1.36], p: 'SIA' },
    { from: [-118.41, 33.94], to: [116.58, 40.08], p: 'CCA' },
    { from: [-122.37, 37.62], to: [151.18, -33.95], p: 'QFA' },
    { from: [-0.46, 51.47], to: [12.36, 41.80], p: 'BAW' },
    { from: [2.55, 49.01], to: [23.94, 37.94], p: 'AFR' },
    { from: [8.57, 50.03], to: [28.23, 61.24], p: 'DLH' },
    { from: [-0.46, 51.47], to: [37.62, 55.75], p: 'SAS' },
    { from: [2.55, 49.01], to: [28.23, 61.24], p: 'KLM' },
    { from: [55.36, 25.25], to: [100.75, 13.69], p: 'UAE' },
    { from: [51.56, 25.26], to: [103.99, 1.36], p: 'QTR' },
    { from: [55.36, 25.25], to: [37.62, 55.75], p: 'EKQ' },
    { from: [55.36, 25.25], to: [-0.46, 51.47], p: 'FDB' },
    { from: [116.58, 40.08], to: [113.91, 22.31], p: 'CCA2' },
    { from: [139.78, 35.55], to: [126.45, 37.47], p: 'ANA' },
    { from: [101.70, 3.12], to: [103.99, 1.36], p: 'MAS' },
    { from: [72.86, 19.09], to: [103.99, 1.36], p: 'AIC' },
    { from: [-73.78, 40.64], to: [-80.29, 25.79], p: 'JBU' },
    { from: [-118.41, 33.94], to: [-73.78, 40.64], p: 'SWA' },
    { from: [-73.78, 40.64], to: [-43.17, -22.81], p: 'GLO' },
    { from: [-118.41, 33.94], to: [-99.07, 19.44], p: 'AMX' },
    { from: [-43.17, -22.81], to: [-70.66, -33.46], p: 'LAN' },
    { from: [55.36, 25.25], to: [36.82, -1.32], p: 'ETH' },
    { from: [-0.46, 51.47], to: [18.60, -33.97], p: 'SAA' },
    { from: [151.18, -33.95], to: [174.79, -37.01], p: 'ANZ' },
    { from: [103.99, 1.36], to: [151.18, -33.95], p: 'SIB' },
    { from: [37.62, 55.75], to: [116.58, 40.08], p: 'AFL' },
];

function makeSimFlights(count: number): FlightData[] {
    const out: FlightData[] = [];
    for (let i = 0; i < count; i++) {
        const r = ROUTES[i % ROUTES.length];
        const t = 0.05 + Math.random() * 0.9;
        const lon = r.from[0] + (r.to[0] - r.from[0]) * t + (Math.random() - 0.5) * 2;
        const lat = r.from[1] + (r.to[1] - r.from[1]) * t + (Math.random() - 0.5) * 1.5;
        const alt = (28000 + Math.random() * 13000) * 0.3048;
        const vel = (400 + Math.random() * 180) * 0.514444;
        const dLon = r.to[0] - r.from[0];
        const dLat = r.to[1] - r.from[1];
        const hdg = (Math.atan2(dLon, dLat) * 180 / Math.PI + 360) % 360;
        out.push({
            id: `sim_${r.p}_${i}`,
            callsign: `${r.p}${100 + (i % 900)}`,
            longitude: lon, latitude: lat, altitude: alt,
            velocity: vel, heading: hdg + (Math.random() - 0.5) * 15,
            lastUpdateMs: Date.now(),
        });
    }
    return out;
}

async function getLiveFlights(): Promise<FlightData[] | null> {
    try {
        const r = await fetch('https://opensky-network.org/api/states/all', { signal: AbortSignal.timeout(9000) });
        if (!r.ok) return null;
        const d = await r.json();
        if (!d.states || d.states.length < 100) return null;
        return (d.states as any[][])
            .filter(s => s[5] != null && s[6] != null && s[9] != null)
            .slice(0, 3000)
            .map(s => ({
                id: `os_${s[0]?.trim() || Math.random().toString(36).slice(2)}`,
                callsign: (s[1] || '').trim() || 'UNKN',
                longitude: s[5], latitude: s[6],
                altitude: s[13] ?? s[7] ?? 10000,
                velocity: s[9] ?? 220,
                heading: s[10] ?? 0,
                lastUpdateMs: Date.now(),
            }));
    } catch { return null; }
}

// ── Plane SVG icon (cyan arrow pointing up) ──
const PLANE_SVG = `data:image/svg+xml;charset=utf-8,<svg xmlns='http://www.w3.org/2000/svg' width='20' height='20' viewBox='0 0 24 24' fill='%2300e5ff'><path d='M21 16v-2l-8-5V3.5c0-.83-.67-1.5-1.5-1.5S10 2.67 10 3.5V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z'/></svg>`;

export const FlightLayer: React.FC<FlightLayerProps> = ({ enabled }) => {
    const dsRef = useRef<Cesium.CustomDataSource | null>(null);
    const flightsRef = useRef<FlightData[]>([]);
    const retryRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const usingLive = useRef(false);
    const mountedRef = useRef(false);

    useEffect(() => {
        if (!enabled) return;
        mountedRef.current = true;

        // Poll until viewer is ready
        const poll = setInterval(() => {
            if (!mountedRef.current) { clearInterval(poll); return; }
            const viewer = getGlobalViewer();
            if (!viewer || viewer.isDestroyed()) return;
            clearInterval(poll);
            init(viewer);
        }, 200);

        return () => {
            mountedRef.current = false;
            clearInterval(poll);
            if (retryRef.current) clearInterval(retryRef.current);
            const v = getGlobalViewer();
            if (v && !v.isDestroyed() && dsRef.current) v.dataSources.remove(dsRef.current, true);
            dsRef.current = null;
            flightsRef.current = [];
        };
    }, [enabled]);

    function init(viewer: Cesium.Viewer) {
        const ds = new Cesium.CustomDataSource('flights');
        dsRef.current = ds;
        viewer.dataSources.add(ds);

        // Ensure Cesium clock animates (required for CallbackProperty)
        viewer.clock.shouldAnimate = true;
        viewer.clock.clockStep = Cesium.ClockStep.SYSTEM_CLOCK_MULTIPLIER;
        viewer.clock.multiplier = 1;

        // Spawn simulated flights in batches to avoid initial freeze
        flightsRef.current = makeSimFlights(1000);
        console.log(`[FlightLayer] Spawning ${flightsRef.current.length} simulated flights in batches…`);
        spawnBatched(ds, flightsRef.current);

        SystemBus.state.aiNarration.set('Air traffic surveillance active — live dead-reckoning enabled.');

        // Try live OpenSky
        getLiveFlights().then(live => {
            if (!mountedRef.current || !dsRef.current) return;
            if (live && live.length > 200) {
                usingLive.current = true;
                dsRef.current.entities.removeAll();
                flightsRef.current = live;
                spawnBatched(dsRef.current, live);
                console.log(`[FlightLayer] ✓ Live: ${live.length} flights from OpenSky`);
                SystemBus.state.aiNarration.set(`Live tracking ${live.length.toLocaleString()} aircraft via OpenSky Network.`);
            } else {
                console.log('[FlightLayer] OpenSky unavailable — simulated active');
            }
        });

        // Refresh live data every 60 s — only update the underlying data objects,
        // NOT the Cesium entities (CallbackProperty reads from them live)
        retryRef.current = setInterval(async () => {
            if (!mountedRef.current) return;
            const live = await getLiveFlights();
            if (!live || !mountedRef.current || !dsRef.current) return;
            if (live.length > 200) {
                if (!usingLive.current) {
                    // Switch from sim → live: rebuild entities
                    usingLive.current = true;
                    dsRef.current.entities.removeAll();
                    flightsRef.current = live;
                    spawnBatched(dsRef.current, live);
                    SystemBus.state.aiNarration.set(`Live tracking ${live.length.toLocaleString()} aircraft via OpenSky.`);
                } else {
                    // Already live: just patch underlying flight data
                    // CallbackProperties will read the new values on the next frame
                    const map = new Map(flightsRef.current.map(f => [f.id, f]));
                    live.forEach(lf => {
                        const existing = map.get(lf.id);
                        if (existing) {
                            // Update position baseline — CallbackProperty continues from here
                            existing.latitude = lf.latitude;
                            existing.longitude = lf.longitude;
                            existing.altitude = lf.altitude;
                            existing.velocity = lf.velocity;
                            existing.heading = lf.heading;
                            existing.lastUpdateMs = Date.now();
                        }
                    });
                }
            }
        }, 60000);
    }

    return null;
};

// ── Batch entity creation to avoid initial main-thread freeze ──
function spawnBatched(ds: Cesium.CustomDataSource, flights: FlightData[]) {
    const BATCH = 150;
    let idx = 0;
    function next() {
        if (!ds || ds.entities === undefined) return;
        const end = Math.min(idx + BATCH, flights.length);
        for (let i = idx; i < end; i++) {
            addFlightEntity(ds, flights[i]);
        }
        idx = end;
        if (idx < flights.length) {
            requestAnimationFrame(next);
        } else {
            SystemBus.events.emit('entityCountChange', flights.length);
            console.log(`[FlightLayer] All ${flights.length} entities spawned`);
        }
    }
    requestAnimationFrame(next);
}

// ── Create a single flight entity with CallbackProperty for real-time smooth motion ──
function addFlightEntity(ds: Cesium.CustomDataSource, f: FlightData) {
    // ONE CallbackProperty for position — dead-reckons every render frame
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const positionCB = new Cesium.CallbackProperty((_t: Cesium.JulianDate | undefined, result?: Cesium.Cartesian3) => {
        const elapsedSec = (Date.now() - f.lastUpdateMs) / 1000;
        const distDeg = (f.velocity / 111111) * elapsedSec;
        const headRad = (f.heading * Math.PI) / 180;
        let lat = f.latitude + Math.cos(headRad) * distDeg;
        let lon = f.longitude + Math.sin(headRad) * distDeg;
        lon = ((lon + 180) % 360 + 360) % 360 - 180;
        lat = Math.max(-85, Math.min(85, lat));
        return Cesium.Cartesian3.fromDegrees(lon, lat, f.altitude, Cesium.Ellipsoid.WGS84, result);
    }, false);

    // Pre-compute static values — no need to recalculate every frame
    const rotation = Cesium.Math.toRadians(-(f.heading - 90));
    const fl = Math.round(f.altitude * 3.28084 / 100);
    const kts = Math.round(f.velocity * 1.944);
    const labelText = `${f.callsign} · FL${fl} · ${kts}kts`;

    // 5_000_000 m (5000km): depth test ON when camera is far (global view → occludes back-of-globe)
    //                        depth test OFF when camera is close (prevents terrain z-clipping)
    const DDT = 5_000_000;

    const ent = ds.entities.add({
        id: f.id,
        position: positionCB as unknown as Cesium.PositionProperty,
        billboard: {
            image: PLANE_SVG,
            scale: 0.9,
            color: Cesium.Color.fromCssColorString('#00e5ff').withAlpha(0.9) as any,
            rotation: rotation as any,
            disableDepthTestDistance: DDT,
            heightReference: Cesium.HeightReference.NONE,
        },
        label: {
            text: labelText,
            font: '10px "JetBrains Mono", monospace',
            fillColor: Cesium.Color.fromCssColorString('#00e5ff').withAlpha(0.85) as any,
            outlineColor: Cesium.Color.BLACK as any,
            outlineWidth: 2,
            style: Cesium.LabelStyle.FILL_AND_OUTLINE,
            pixelOffset: new Cesium.Cartesian2(0, -22) as any,
            distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 1_000_000) as any,
            disableDepthTestDistance: DDT,
            verticalOrigin: Cesium.VerticalOrigin.BOTTOM as any,
        },
        properties: {
            type: 'flight',
            callsign: f.callsign,
            velocity: f.velocity,
            heading: f.heading,
            altitude: f.altitude,
        },
    });

    entityManager.registerOrUpdate(f.id, ent, 'flight');
}

