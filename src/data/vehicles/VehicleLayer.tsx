import React, { useEffect, useRef } from 'react';
import * as Cesium from 'cesium';
import { getGlobalViewer } from '../../world/ViewerState';

export interface VehicleLayerProps { enabled: boolean; }

// ── OSM Road Graph ──────────────────────────────────────────────
interface OSMNode { lat: number; lon: number; adjacents: Set<number>; }
type RoadGraph = Map<number, OSMNode>;

async function fetchRoadGraph(lat: number, lon: number, radiusKm: number): Promise<RoadGraph | null> {
    try {
        const d = radiusKm / 111;
        const bb = `${(lat - d).toFixed(5)},${(lon - d).toFixed(5)},${(lat + d).toFixed(5)},${(lon + d).toFixed(5)}`;
        const q = `[out:json][timeout:15];(way["highway"~"^(primary|secondary|tertiary|residential|unclassified|service|trunk|motorway)$"](${bb}););out body;>;out skel qt;`;
        const resp = await fetch(`https://overpass-api.de/api/interpreter?data=${encodeURIComponent(q)}`, {
            signal: AbortSignal.timeout(12000),
        });
        if (!resp.ok) return null;
        const data = await resp.json();

        const graph: RoadGraph = new Map();

        // First pass: build nodes
        for (const el of data.elements) {
            if (el.type === 'node') {
                graph.set(el.id, { lat: el.lat, lon: el.lon, adjacents: new Set() });
            }
        }
        // Second pass: connect nodes via ways
        for (const el of data.elements) {
            if (el.type === 'way' && el.nodes?.length >= 2) {
                for (let i = 0; i < el.nodes.length - 1; i++) {
                    const a = el.nodes[i], b = el.nodes[i + 1];
                    if (graph.has(a) && graph.has(b)) {
                        graph.get(a)!.adjacents.add(b);
                        graph.get(b)!.adjacents.add(a);
                    }
                }
            }
        }

        // Filter out isolated nodes
        for (const [id, node] of graph) {
            if (node.adjacents.size === 0) graph.delete(id);
        }

        console.log(`[VehicleLayer] Road graph: ${graph.size} connected nodes`);
        return graph.size > 10 ? graph : null;
    } catch (e) {
        console.warn('[VehicleLayer] Overpass fetch failed:', e);
        return null;
    }
}

// ── Vehicle State ────────────────────────────────────────────────
interface Vehicle {
    id: string;
    label: string;
    category: 'CAR' | 'TRUCK' | 'VAN';
    fromId: number; fromLat: number; fromLon: number;
    toId: number; toLat: number; toLon: number;
    progress: number;  // 0→1 along current from→to segment
    speed: number;     // m/s
    segLen: number;    // metres of current segment
    lastMs: number;    // timestamp of progress=0
    heading: number;   // degrees for icon rotation
}

function haversineM(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371000, dLat = (lat2 - lat1) * Math.PI / 180, dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(a));
}

function headingDeg(fromLat: number, fromLon: number, toLat: number, toLon: number): number {
    const dLon = (toLon - fromLon) * Math.PI / 180;
    const lat1 = fromLat * Math.PI / 180, lat2 = toLat * Math.PI / 180;
    const x = Math.sin(dLon) * Math.cos(lat2);
    const y = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
    return (Math.atan2(x, y) * 180 / Math.PI + 360) % 360;
}

function randId() { return 1000 + Math.floor(Math.random() * 8999); }

function spawnVehicles(graph: RoadGraph, count: number): Vehicle[] {
    const nodeIds = Array.from(graph.keys());
    if (nodeIds.length < 2) return [];
    const vehicles: Vehicle[] = [];
    const cats: ('CAR' | 'TRUCK' | 'VAN')[] = ['CAR', 'CAR', 'CAR', 'TRUCK', 'VAN'];

    for (let i = 0; i < count; i++) {
        const fromId = nodeIds[Math.floor(Math.random() * nodeIds.length)];
        const fromNode = graph.get(fromId)!;
        const adjArr = Array.from(fromNode.adjacents);
        if (adjArr.length === 0) continue;
        const toId = adjArr[Math.floor(Math.random() * adjArr.length)];
        const toNode = graph.get(toId)!;
        const segLen = haversineM(fromNode.lat, fromNode.lon, toNode.lat, toNode.lon);
        if (segLen < 1) continue;

        const cat = cats[Math.floor(Math.random() * cats.length)];
        const speed = cat === 'TRUCK' ? 6 + Math.random() * 8 : cat === 'VAN' ? 7 + Math.random() * 10 : 8 + Math.random() * 12;

        vehicles.push({
            id: `veh_${randId()}_${i}`,
            label: `VEH-${randId()}`,
            category: cat,
            fromId, fromLat: fromNode.lat, fromLon: fromNode.lon,
            toId, toLat: toNode.lat, toLon: toNode.lon,
            progress: Math.random(), // start at random point along segment
            speed,
            segLen,
            lastMs: Date.now() - Math.random() * (segLen / speed) * 1000, // stagger start times
            heading: headingDeg(fromNode.lat, fromNode.lon, toNode.lat, toNode.lon),
        });
    }
    return vehicles;
}

// ── Icons ────────────────────────────────────────────────────────
const COLORS = { CAR: '%2300ff88', TRUCK: '%23ffd700', VAN: '%2300e5ff' };

const VEH_ICON = (c: string) =>
    `data:image/svg+xml;charset=utf-8,<svg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'><rect x='1' y='2' width='10' height='8' rx='1' fill='${c}' opacity='0.3'/><rect x='2' y='3' width='8' height='6' rx='1' fill='none' stroke='${c}' stroke-width='1.5'/><line x1='6' y1='0' x2='6' y2='2' stroke='${c}' stroke-width='1'/><line x1='6' y1='10' x2='6' y2='12' stroke='${c}' stroke-width='1'/></svg>`;

// ── Main Component ────────────────────────────────────────────────
export const VehicleLayer: React.FC<VehicleLayerProps> = ({ enabled }) => {
    const dsRef = useRef<Cesium.CustomDataSource | null>(null);
    const vehiclesRef = useRef<Vehicle[]>([]);
    const graphRef = useRef<RoadGraph | null>(null);
    const spawnCenterRef = useRef<{ lat: number; lon: number } | null>(null);
    const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const mountedRef = useRef(false);

    useEffect(() => {
        if (!enabled) return;
        mountedRef.current = true;

        const poll = setInterval(() => {
            if (!mountedRef.current) { clearInterval(poll); return; }
            const viewer = getGlobalViewer();
            if (!viewer || viewer.isDestroyed()) return;
            clearInterval(poll);

            const ds = new Cesium.CustomDataSource('vehicles');
            dsRef.current = ds;
            viewer.dataSources.add(ds);
            viewer.clock.shouldAnimate = true;

            // Poll camera altitude + respawn logic
            tickRef.current = setInterval(async () => {
                if (!mountedRef.current || !dsRef.current) return;
                const v = getGlobalViewer();
                if (!v || v.isDestroyed()) return;

                const pos = v.camera.positionCartographic;
                const altM = pos.height;
                const lat = Cesium.Math.toDegrees(pos.latitude);
                const lon = Cesium.Math.toDegrees(pos.longitude);

                if (altM < 4000) {
                    const center = spawnCenterRef.current;
                    const dist = center ? haversineM(lat, lon, center.lat, center.lon) : Infinity;

                    // Re-fetch road if camera moved >500m from spawn center
                    if (dist > 500) {
                        spawnCenterRef.current = { lat, lon };
                        dsRef.current.entities.removeAll();
                        vehiclesRef.current = [];

                        // Fetch new road graph for current area
                        const radiusKm = altM < 1000 ? 0.5 : 1.0;
                        const graph = await fetchRoadGraph(lat, lon, radiusKm);
                        graphRef.current = graph;

                        if (graph && graph.size > 10) {
                            const vehCount = Math.min(80, Math.floor(graph.size / 3));
                            vehiclesRef.current = spawnVehicles(graph, vehCount);
                            vehiclesRef.current.forEach(veh => addVehicleEntity(dsRef.current!, veh, graph));
                            console.log(`[VehicleLayer] Spawned ${vehiclesRef.current.length} road vehicles`);
                        } else {
                            // Fallback: simulated grid vehicles when Overpass fails
                            const gridVehicles = spawnGridVehicles(lat, lon, 60);
                            vehiclesRef.current = gridVehicles;
                            gridVehicles.forEach(veh => addVehicleEntity(dsRef.current!, veh, null));
                            console.log('[VehicleLayer] Fallback: grid vehicles');
                        }
                    }
                } else {
                    // Zoomed out: clear vehicles
                    if (vehiclesRef.current.length > 0) {
                        dsRef.current.entities.removeAll();
                        vehiclesRef.current = [];
                        spawnCenterRef.current = null;
                        graphRef.current = null;
                    }
                }
            }, 1000);
        }, 200);

        return () => {
            mountedRef.current = false;
            clearInterval(poll);
            if (tickRef.current) clearInterval(tickRef.current);
            const v = getGlobalViewer();
            if (v && !v.isDestroyed() && dsRef.current) v.dataSources.remove(dsRef.current, true);
            dsRef.current = null;
            vehiclesRef.current = [];
        };
    }, [enabled]);

    return null;
};

// ── Fallback: Grid-based vehicles for when Overpass is unavailable ──
function spawnGridVehicles(centerLat: number, centerLon: number, count: number): Vehicle[] {
    const vehicles: Vehicle[] = [];
    const gridSizeM = 200; // grid spacing in meters
    const gridDeg = gridSizeM / 111111;
    const cats: ('CAR' | 'TRUCK' | 'VAN')[] = ['CAR', 'CAR', 'CAR', 'TRUCK', 'VAN'];

    for (let i = 0; i < count; i++) {
        const isHoriz = Math.random() < 0.5;
        const gridRow = Math.round((Math.random() - 0.5) * 6);
        const gridCol = Math.round((Math.random() - 0.5) * 6);
        const fromLat = centerLat + gridRow * gridDeg;
        const fromLon = centerLon + gridCol * gridDeg;
        const toLat = fromLat + (isHoriz ? 0 : gridDeg * (Math.random() < 0.5 ? 1 : -1));
        const toLon = fromLon + (isHoriz ? gridDeg * (Math.random() < 0.5 ? 1 : -1) : 0);
        const cat = cats[Math.floor(Math.random() * cats.length)];
        const speed = 7 + Math.random() * 10;
        const segLen = haversineM(fromLat, fromLon, toLat, toLon);
        if (segLen < 1) continue;

        vehicles.push({
            id: `gveh_${randId()}_${i}`,
            label: `VEH-${randId()}`,
            category: cat,
            fromId: 0, fromLat, fromLon,
            toId: 1, toLat, toLon,
            progress: Math.random(),
            speed, segLen,
            lastMs: Date.now() - Math.random() * (segLen / speed) * 1000,
            heading: headingDeg(fromLat, fromLon, toLat, toLon),
        });
    }
    return vehicles;
}

// ── Cesium Entity (CallbackProperty navigates road graph each frame) ──
function addVehicleEntity(ds: Cesium.CustomDataSource, v: Vehicle, graph: RoadGraph | null) {
    const color = COLORS[v.category];

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const posCB = new Cesium.CallbackProperty((_t: Cesium.JulianDate | undefined, result?: Cesium.Cartesian3) => {
        const now = Date.now();
        const elapsed = (now - v.lastMs) / 1000;
        let progress = v.progress + (v.speed * elapsed) / v.segLen;

        // Reached end of current segment — advance to next road node
        while (progress >= 1) {
            progress -= 1;
            v.fromId = v.toId;
            v.fromLat = v.toLat;
            v.fromLon = v.toLon;

            // Pick next node from graph, or reverse if no graph
            let nextId: number | null = null;
            if (graph) {
                const node = graph.get(v.toId);
                if (node && node.adjacents.size > 0) {
                    const adjArr = Array.from(node.adjacents).filter(id => id !== v.fromId);
                    const pool = adjArr.length > 0 ? adjArr : Array.from(node.adjacents);
                    nextId = pool[Math.floor(Math.random() * pool.length)];
                }
            }

            if (nextId !== null && graph?.has(nextId)) {
                const nextNode = graph!.get(nextId)!;
                v.toId = nextId;
                v.toLat = nextNode.lat;
                v.toLon = nextNode.lon;
            } else {
                // Reverse: swap from/to for grid vehicles
                [v.fromId, v.toId] = [v.toId, v.fromId];
                [v.fromLat, v.toLat] = [v.toLat, v.fromLat];
                [v.fromLon, v.toLon] = [v.toLon, v.fromLon];
            }

            v.segLen = haversineM(v.fromLat, v.fromLon, v.toLat, v.toLon);
            v.heading = headingDeg(v.fromLat, v.fromLon, v.toLat, v.toLon);
            v.lastMs = now;
            v.progress = 0;

            if (v.segLen < 1) break;
        }

        v.progress = Math.min(progress, 1);
        const p = v.progress;
        const lat = v.fromLat + (v.toLat - v.fromLat) * p;
        const lon = v.fromLon + (v.toLon - v.fromLon) * p;
        return Cesium.Cartesian3.fromDegrees(lon, lat, 1, Cesium.Ellipsoid.WGS84, result);
    }, false);

    ds.entities.add({
        id: v.id,
        position: posCB as unknown as Cesium.PositionProperty,
        billboard: {
            image: VEH_ICON(color),
            scale: 1.3,
            color: Cesium.Color.fromCssColorString(decodeURIComponent(color)).withAlpha(0.95) as any,
            rotation: Cesium.Math.toRadians(-(v.heading - 90)) as any,
            disableDepthTestDistance: 5_000_000,
            heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
        },
        label: {
            text: v.label,
            font: '9px "JetBrains Mono", monospace',
            fillColor: Cesium.Color.fromCssColorString(decodeURIComponent(color)).withAlpha(0.9) as any,
            outlineColor: Cesium.Color.BLACK as any,
            outlineWidth: 2,
            style: Cesium.LabelStyle.FILL_AND_OUTLINE,
            pixelOffset: new Cesium.Cartesian2(10, -10) as any,
            disableDepthTestDistance: 5_000_000,
            distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 3000) as any,
            verticalOrigin: Cesium.VerticalOrigin.BOTTOM as any,
        },
        properties: {
            type: 'vehicle', category: v.category,
            speed: Math.round(v.speed * 3.6),
            heading: v.heading,
        },
    });
}
