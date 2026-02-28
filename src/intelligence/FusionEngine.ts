import { SystemBus } from '../core/SystemBus';
import { entityManager } from '../core/EntityManager';
import * as Cesium from 'cesium';

export interface IntelligenceEvent {
    id: string;
    title: string;
    description: string;
    type: 'traffic_spike' | 'anomaly' | 'proximity';
    severity: 'low' | 'medium' | 'high';
    location?: { lat: number; lon: number };
    timestamp: number;
}

export class FusionEngine {
    private checkInterval: any;
    private recentEvents: Map<string, IntelligenceEvent> = new Map();

    constructor() {
        this.checkInterval = setInterval(() => this.analyze(), 5000);
    }

    private analyze() {
        if (!SystemBus.state.flightsEnabled.get()) return;

        const allFlights = entityManager.getAllEntities().filter(e => e.type === 'flight');

        // 1. Detect high traffic clusters
        // Simplified grid-based clustering
        const grid = new Map<string, number>();
        let highestDensity = 0;
        let denseLocation: { lat: number; lon: number } | null = null;

        allFlights.forEach(f => {
            const pos = f.entity.position?.getValue(Cesium.JulianDate.now());
            if (pos) {
                const carto = Cesium.Cartographic.fromCartesian(pos);
                // Grid cell approx 5x5 degrees
                const cellId = `${Math.floor(Cesium.Math.toDegrees(carto.latitude) / 5)}_${Math.floor(Cesium.Math.toDegrees(carto.longitude) / 5)}`;
                const count = (grid.get(cellId) || 0) + 1;
                grid.set(cellId, count);

                if (count > highestDensity) {
                    highestDensity = count;
                    denseLocation = { lat: Cesium.Math.toDegrees(carto.latitude), lon: Cesium.Math.toDegrees(carto.longitude) };
                }

                // 2. Detect speed anomalies (e.g. extremely fast moving object among flights)
                const velocity = f.entity.properties?.velocity?.getValue(Cesium.JulianDate.now()) || 0;
                if (velocity > 300) { // Rough threshold > 300 m/s is supersonic/unusual for commercial
                    this.emitEvent({
                        id: `anomaly_${f.id}`,
                        title: `HIGH SPEED ANOMALY: ${f.entity.properties?.callsign?.getValue(Cesium.JulianDate.now()) || 'UNKNOWN'}`,
                        description: `Velocity breached expected limits (${Math.round(velocity)} m/s)`,
                        type: 'anomaly',
                        severity: 'high',
                        location: { lat: Cesium.Math.toDegrees(carto.latitude), lon: Cesium.Math.toDegrees(carto.longitude) },
                        timestamp: Date.now()
                    });
                }
            }
        });

        const loc = denseLocation as any;
        if (highestDensity > 10 && loc) {
            this.emitEvent({
                id: `spike_${loc.lat}_${loc.lon}`,
                title: 'AIRSPACE ACTIVITY SPIKE',
                description: `High density of ${highestDensity} signals detected.`,
                type: 'traffic_spike',
                severity: 'medium',
                location: loc,
                timestamp: Date.now()
            });
        }
    }

    private emitEvent(event: IntelligenceEvent) {
        // Prevent spamming the same event
        if (this.recentEvents.has(event.id)) {
            const last = this.recentEvents.get(event.id)!;
            if (Date.now() - last.timestamp < 60000) return; // 1 min cooldown
        }

        this.recentEvents.set(event.id, event);
        SystemBus.events.emit('intelligenceEvent', event);
    }

    destroy() {
        clearInterval(this.checkInterval);
    }
}

export const fusionEngine = new FusionEngine();
