import React, { useEffect, useRef } from 'react';
import * as Cesium from 'cesium';
import { getGlobalViewer } from '../../world/ViewerState';
import { entityManager } from '../../core/EntityManager';
import { SystemBus } from '../../core/SystemBus';

export interface FlightLayerProps { enabled: boolean; }

interface FlightData {
    id: string; callsign: string;
    longitude: number; latitude: number; altitude: number;
    velocity: number; heading: number;
}

// ─── Routes for simulated flights ───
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
    { from: [151.18, -33.95], to: [144.84, -37.67], p: 'QFB' },
    { from: [103.99, 1.36], to: [151.18, -33.95], p: 'SIB' },
    { from: [116.58, 40.08], to: [139.78, 35.55], p: 'ANB' },
    { from: [37.62, 55.75], to: [116.58, 40.08], p: 'AFL' },
];

function makeSimFlights(count: number): FlightData[] {
    const out: FlightData[] = [];
    for (let i = 0; i < count; i++) {
        const r = ROUTES[i % ROUTES.length];
        const t = ((i / ROUTES.length) * 0.3 + Math.random() * 0.7);
        const lon = r.from[0] + (r.to[0] - r.from[0]) * t + (Math.random() - 0.5) * 3;
        const lat = r.from[1] + (r.to[1] - r.from[1]) * t + (Math.random() - 0.5) * 2;
        const alt = (28000 + Math.random() * 13000) * 0.3048;
        const vel = (400 + Math.random() * 150) * 0.514444;
        const dLon = r.to[0] - r.from[0], dLat = r.to[1] - r.from[1];
        const hdg = (Math.atan2(dLon, dLat) * 180 / Math.PI + 360) % 360;
        out.push({ id: `${r.p}_${i}`, callsign: `${r.p}${100 + (i % 900)}`, longitude: lon, latitude: lat, altitude: alt, velocity: vel, heading: hdg + (Math.random() - 0.5) * 10 });
    }
    return out;
}

async function getLiveFlights(): Promise<FlightData[] | null> {
    try {
        const r = await fetch('https://opensky-network.org/api/states/all', { signal: AbortSignal.timeout(8000) });
        if (!r.ok) return null;
        const d = await r.json();
        if (!d.states || d.states.length < 50) return null;
        return d.states.filter((s: any[]) => s[5] != null && s[6] != null).slice(0, 4000).map((s: any[]) => ({
            id: s[0] || `os_${Math.random().toString(36).slice(2, 8)}`,
            callsign: (s[1] || '').trim() || 'UNKN',
            longitude: s[5], latitude: s[6],
            altitude: s[13] ?? s[7] ?? 10000,
            velocity: s[9] ?? 200, heading: s[10] ?? 0,
        }));
    } catch { return null; }
}

const PLANE_SVG = `data:image/svg+xml;charset=utf-8,<svg xmlns='http://www.w3.org/2000/svg' width='20' height='20' viewBox='0 0 24 24' fill='%2300e5ff'><path d='M21 16v-2l-8-5V3.5c0-.83-.67-1.5-1.5-1.5S10 2.67 10 3.5V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z'/></svg>`;

export const FlightLayer: React.FC<FlightLayerProps> = ({ enabled }) => {
    // Use refs so cleanup always has the latest values
    const dsRef = useRef<Cesium.CustomDataSource | null>(null);
    const flightsRef = useRef<FlightData[]>([]);
    const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const retryRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const usingLive = useRef(false);
    const mountedRef = useRef(false);

    useEffect(() => {
        if (!enabled) return;
        mountedRef.current = true;

        // Poll for viewer every 200ms (it's created async)
        const poll = setInterval(() => {
            if (!mountedRef.current) { clearInterval(poll); return; }
            const viewer = getGlobalViewer();
            if (!viewer || viewer.isDestroyed()) return;
            clearInterval(poll);

            // ── Init ──
            const ds = new Cesium.CustomDataSource('flights');
            dsRef.current = ds;
            viewer.dataSources.add(ds);

            flightsRef.current = makeSimFlights(2000);
            console.log(`[FlightLayer] Spawned ${flightsRef.current.length} simulated flights`);
            renderAll(ds, flightsRef.current);
            SystemBus.state.aiNarration.set(`Tracking ${flightsRef.current.length.toLocaleString()} aircraft globally.`);

            // ── Tick: animate positions ──
            tickRef.current = setInterval(() => {
                const v = getGlobalViewer();
                if (!v || v.isDestroyed() || !dsRef.current) return;
                flightsRef.current.forEach(f => {
                    const step = (f.velocity / 111000) * 1.5;
                    const rad = (f.heading * Math.PI) / 180;
                    f.latitude += Math.cos(rad) * step;
                    f.longitude += Math.sin(rad) * step;
                    if (f.longitude > 180) f.longitude -= 360;
                    if (f.longitude < -180) f.longitude += 360;
                    if (f.latitude > 85) { f.latitude = 85; f.heading = (540 - f.heading) % 360; }
                    if (f.latitude < -85) { f.latitude = -85; f.heading = (540 - f.heading) % 360; }
                    const ent = dsRef.current!.entities.getById(f.id);
                    if (ent) (ent as any).position = new Cesium.ConstantPositionProperty(
                        Cesium.Cartesian3.fromDegrees(f.longitude, f.latitude, f.altitude)
                    );
                });
            }, 1500);

            // ── Try live data ──
            getLiveFlights().then(live => {
                if (!mountedRef.current || !dsRef.current) return;
                if (live && live.length > 200) {
                    usingLive.current = true;
                    dsRef.current.entities.removeAll();
                    flightsRef.current = live;
                    renderAll(dsRef.current, live);
                    console.log(`[FlightLayer] ✓ Live: ${live.length} flights from OpenSky`);
                    SystemBus.state.aiNarration.set(`Live: tracking ${live.length.toLocaleString()} aircraft via OpenSky.`);
                } else {
                    console.log('[FlightLayer] OpenSky unavailable, simulated active');
                }
            });

            // ── Retry live every 90s ──
            retryRef.current = setInterval(async () => {
                if (usingLive.current || !mountedRef.current) return;
                const live = await getLiveFlights();
                if (live && live.length > 200 && dsRef.current) {
                    usingLive.current = true;
                    dsRef.current.entities.removeAll();
                    flightsRef.current = live;
                    renderAll(dsRef.current, live);
                }
            }, 90000);

        }, 200);

        return () => {
            mountedRef.current = false;
            clearInterval(poll);
            if (tickRef.current) clearInterval(tickRef.current);
            if (retryRef.current) clearInterval(retryRef.current);
            const v = getGlobalViewer();
            if (v && !v.isDestroyed() && dsRef.current) v.dataSources.remove(dsRef.current, true);
            dsRef.current = null;
        };
    }, [enabled]);

    return null;
};

function renderAll(ds: Cesium.CustomDataSource, flights: FlightData[]) {
    flights.forEach(f => {
        const pos = Cesium.Cartesian3.fromDegrees(f.longitude, f.latitude, f.altitude);
        const ent = ds.entities.add({
            id: f.id,
            position: new Cesium.ConstantPositionProperty(pos) as any,
            billboard: {
                image: PLANE_SVG,
                scale: 0.9,
                color: Cesium.Color.fromCssColorString('#00e5ff').withAlpha(0.88) as any,
                rotation: Cesium.Math.toRadians(-(f.heading - 90)) as any,
                disableDepthTestDistance: Number.POSITIVE_INFINITY,
                heightReference: Cesium.HeightReference.NONE,
            },
            label: {
                text: f.callsign,
                font: '10px "JetBrains Mono", monospace',
                fillColor: Cesium.Color.fromCssColorString('#00e5ff').withAlpha(0.65) as any,
                outlineColor: Cesium.Color.BLACK as any,
                outlineWidth: 2,
                style: Cesium.LabelStyle.FILL_AND_OUTLINE,
                pixelOffset: new Cesium.Cartesian2(14, -4) as any,
                distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 2000000) as any,
                disableDepthTestDistance: Number.POSITIVE_INFINITY,
            },
            properties: { type: 'flight', callsign: f.callsign, velocity: f.velocity, heading: f.heading, altitude: f.altitude },
        });
        entityManager.registerOrUpdate(f.id, ent, 'flight');
    });
    SystemBus.events.emit('entityCountChange', entityManager.getAllEntities().length);
}
