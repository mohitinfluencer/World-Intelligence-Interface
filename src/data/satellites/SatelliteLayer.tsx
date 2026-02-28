import React, { useEffect, useRef } from 'react';
import * as Cesium from 'cesium';
import * as satellite from 'satellite.js';
import { getGlobalViewer } from '../../world/ViewerState';
import { entityManager } from '../../core/EntityManager';
import { SystemBus } from '../../core/SystemBus';

export interface SatelliteLayerProps { enabled: boolean; }

interface TLEEntry { name: string; satrec: satellite.SatRec; }
interface SatPos { id: string; name: string; lat: number; lon: number; alt: number; spd: number; }

function parseTLEs(text: string, max = 200): TLEEntry[] {
    const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
    const out: TLEEntry[] = [];
    for (let i = 0; i + 2 < lines.length && out.length < max; i += 3) {
        const name = lines[i], l1 = lines[i + 1], l2 = lines[i + 2];
        if (!l1?.startsWith('1 ') || !l2?.startsWith('2 ')) continue;
        try { out.push({ name, satrec: satellite.twoline2satrec(l1, l2) }); } catch { /* skip */ }
    }
    return out;
}

function tleToPos(e: TLEEntry, d: Date): SatPos | null {
    try {
        const pv = satellite.propagate(e.satrec, d);
        if (!pv || !pv.position || typeof pv.position === 'boolean') return null;
        if (!pv.velocity || typeof pv.velocity === 'boolean') return null;
        const p = pv.position as satellite.EciVec3<number>;
        const v = pv.velocity as satellite.EciVec3<number>;
        const gmst = satellite.gstime(d);
        const geo = satellite.eciToGeodetic(p, gmst);
        return {
            id: e.name.replace(/[\s()[\]]/g, '_'),
            name: e.name.trim(),
            lat: satellite.degreesLat(geo.latitude),
            lon: satellite.degreesLong(geo.longitude),
            alt: geo.height * 1000,
            spd: Math.sqrt(v.x ** 2 + v.y ** 2 + v.z ** 2) * 1000,
        };
    } catch { return null; }
}

// Simulated constellation distributed across real orbital shells
function makeSimSats(count: number): SatPos[] {
    const shells = [
        { name: 'STARLINK', alt: 550000, inc: 53, n: Math.floor(count * 0.35) },
        { name: 'ONEWEB', alt: 1200000, inc: 87, n: Math.floor(count * 0.12) },
        { name: 'IRIDIUM', alt: 780000, inc: 86, n: Math.floor(count * 0.09) },
        { name: 'GPS', alt: 20200000, inc: 55, n: 12 },
        { name: 'GALILEO', alt: 23222000, inc: 56, n: 10 },
        { name: 'COSMOS', alt: 1000000, inc: 65, n: Math.floor(count * 0.12) },
        { name: 'ORBCOMM', alt: 700000, inc: 45, n: Math.floor(count * 0.08) },
        { name: 'NOAA', alt: 850000, inc: 99, n: 6 },
        { name: 'LANDSAT', alt: 710000, inc: 98, n: 4 },
        { name: 'ISS', alt: 410000, inc: 51.6, n: 1 },
        { name: 'TIANGONG', alt: 390000, inc: 41, n: 1 },
        { name: 'SENTINEL', alt: 786000, inc: 98, n: 6 },
    ];

    const sats: SatPos[] = [];
    const nowSec = Date.now() / 1000;

    for (const sh of shells) {
        const mu = 3.986e14;
        const R = 6371000 + sh.alt;
        const period = 2 * Math.PI * Math.sqrt(R ** 3 / mu);
        const spd = Math.sqrt(mu / R);

        for (let i = 0; i < sh.n && sats.length < count; i++) {
            const phase = (i / sh.n) * 2 * Math.PI;
            const t = nowSec + phase * (period / (2 * Math.PI));
            const angle = ((t / period) * 2 * Math.PI) % (2 * Math.PI);
            const incR = (sh.inc * Math.PI) / 180;
            const lat = Math.asin(Math.sin(incR) * Math.sin(angle)) * (180 / Math.PI);
            const lon = (((t / period) * 360 + i * (360 / sh.n)) % 360) - 180;
            sats.push({
                id: `${sh.name}_${1000 + i}`,
                name: `${sh.name}-${1000 + i}`,
                lat, lon, alt: sh.alt, spd,
            });
        }
    }
    return sats;
}

async function fetchLiveTLEs(): Promise<TLEEntry[]> {
    const urls = [
        'https://celestrak.org/NORAD/elements/gp.php?GROUP=active&FORMAT=tle',
        'https://celestrak.org/NORAD/elements/gp.php?GROUP=visual&FORMAT=tle',
    ];
    for (const url of urls) {
        try {
            const r = await fetch(url, { signal: AbortSignal.timeout(10000) });
            if (!r.ok) continue;
            const text = await r.text();
            const entries = parseTLEs(text, 200);
            if (entries.length > 10) { console.log(`[SatelliteLayer] ✓ TLEs from CelesTrak: ${entries.length}`); return entries; }
        } catch { continue; }
    }
    return [];
}

const SAT_SVG = `data:image/svg+xml;charset=utf-8,<svg xmlns='http://www.w3.org/2000/svg' width='14' height='14' viewBox='0 0 24 24'><path d='M7 2L2 7l5 5-1 4 4-1 5 5 5-5-5-5 1-4-4 1L7 2z' fill='%23ffffff' opacity='0.5'/><rect x='10' y='10' width='4' height='4' fill='%2300e5ff'/><line x1='0' y1='12' x2='10' y2='12' stroke='%2300e5ff' stroke-width='1' opacity='0.4'/><line x1='14' y1='12' x2='24' y2='12' stroke='%2300e5ff' stroke-width='1' opacity='0.4'/></svg>`;

export const SatelliteLayer: React.FC<SatelliteLayerProps> = ({ enabled }) => {
    const dsRef = useRef<Cesium.CustomDataSource | null>(null);
    const tlesRef = useRef<TLEEntry[]>([]);
    const simSatsRef = useRef<SatPos[]>([]);
    const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const usingLive = useRef(false);
    const mountedRef = useRef(false);

    useEffect(() => {
        if (!enabled) return;
        mountedRef.current = true;

        const poll = setInterval(() => {
            if (!mountedRef.current) { clearInterval(poll); return; }
            const viewer = getGlobalViewer();
            if (!viewer || viewer.isDestroyed()) return;
            clearInterval(poll);

            const ds = new Cesium.CustomDataSource('satellites');
            dsRef.current = ds;
            viewer.dataSources.add(ds);

            // Spawn simulated immediately
            simSatsRef.current = makeSimSats(180);
            console.log(`[SatelliteLayer] Spawned ${simSatsRef.current.length} simulated satellites`);
            renderSats(ds, simSatsRef.current);
            SystemBus.events.emit('entityCountChange', entityManager.getAllEntities().length);

            // Tick: animate positions
            tickRef.current = setInterval(() => {
                const v = getGlobalViewer();
                if (!v || v.isDestroyed() || !dsRef.current) return;
                const now = new Date();

                if (usingLive.current && tlesRef.current.length > 0) {
                    tlesRef.current.forEach(e => {
                        const pos = tleToPos(e, now);
                        if (!pos) return;
                        const ent = dsRef.current!.entities.getById(pos.id);
                        if (ent) {
                            (ent as any).position = new Cesium.ConstantPositionProperty(
                                Cesium.Cartesian3.fromDegrees(pos.lon, pos.lat, pos.alt)
                            );
                            entityManager.registerOrUpdate(pos.id, ent, 'satellite');
                        }
                    });
                } else {
                    simSatsRef.current.forEach(sat => {
                        // Orbital angular velocity in deg/sec × 3s step
                        const mu = 3.986e14, R = 6371000 + sat.alt;
                        const angVelDeg = (Math.sqrt(mu / R ** 3) * 180 / Math.PI) * 3;
                        sat.lon += angVelDeg * 0.6;
                        if (sat.lon > 180) sat.lon -= 360;
                        const ent = dsRef.current!.entities.getById(sat.id);
                        if (ent) {
                            (ent as any).position = new Cesium.ConstantPositionProperty(
                                Cesium.Cartesian3.fromDegrees(sat.lon, sat.lat, sat.alt)
                            );
                        }
                    });
                }
            }, 3000);

            // Try live TLEs
            fetchLiveTLEs().then(entries => {
                if (!mountedRef.current || !dsRef.current) return;
                if (entries.length > 10) {
                    tlesRef.current = entries;
                    usingLive.current = true;
                    const now = new Date();
                    const positions = entries.map(e => tleToPos(e, now)).filter(Boolean) as SatPos[];
                    console.log(`[SatelliteLayer] ✓ Live positions: ${positions.length}`);
                    dsRef.current.entities.removeAll();
                    renderSats(dsRef.current, positions);
                    SystemBus.events.emit('entityCountChange', entityManager.getAllEntities().length);
                    SystemBus.state.aiNarration.set(`Live satellite tracking: ${positions.length} objects via CelesTrak.`);
                } else {
                    console.log('[SatelliteLayer] CelesTrak unavailable, simulated active');
                    SystemBus.state.aiNarration.set('Simulated satellite constellation — 180 orbital objects tracked.');
                }
            });

        }, 200);

        return () => {
            mountedRef.current = false;
            clearInterval(poll);
            if (tickRef.current) clearInterval(tickRef.current);
            const v = getGlobalViewer();
            if (v && !v.isDestroyed() && dsRef.current) v.dataSources.remove(dsRef.current, true);
            dsRef.current = null;
        };
    }, [enabled]);

    return null;
};

function renderSats(ds: Cesium.CustomDataSource, sats: SatPos[]) {
    sats.forEach(sat => {
        const cart = Cesium.Cartesian3.fromDegrees(sat.lon, sat.lat, sat.alt);
        const ent = ds.entities.add({
            id: sat.id,
            position: new Cesium.ConstantPositionProperty(cart) as any,
            billboard: {
                image: SAT_SVG,
                scale: 1.0,
                color: Cesium.Color.WHITE.withAlpha(0.95) as any,
                disableDepthTestDistance: Number.POSITIVE_INFINITY,
                heightReference: Cesium.HeightReference.NONE,
            },
            label: {
                text: sat.name.substring(0, 14),
                font: '9px "JetBrains Mono", monospace',
                fillColor: Cesium.Color.fromCssColorString('#ffd700').withAlpha(0.7) as any,
                outlineColor: Cesium.Color.BLACK as any,
                outlineWidth: 2,
                style: Cesium.LabelStyle.FILL_AND_OUTLINE,
                pixelOffset: new Cesium.Cartesian2(10, -4) as any,
                distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 6000000) as any,
                disableDepthTestDistance: Number.POSITIVE_INFINITY,
            },
            properties: { type: 'satellite', callsign: sat.name, altitude: sat.alt, velocity: sat.spd, heading: 0 },
        });
        entityManager.registerOrUpdate(sat.id, ent, 'satellite');
    });
}
