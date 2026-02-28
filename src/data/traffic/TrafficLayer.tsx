import React, { useEffect } from 'react';
import * as Cesium from 'cesium';
import { getGlobalViewer } from '../../world/ViewerState';
import { getRoadGeometry, samplePath } from './RoadParser';

export interface TrafficLayerProps {
    enabled: boolean;
    density?: number; // 0 to 1
}

export const TrafficLayer: React.FC<TrafficLayerProps> = ({ enabled, density = 0.5 }) => {
    useEffect(() => {
        if (!enabled) return;
        const viewer = getGlobalViewer();
        if (!viewer) return;

        const collection = viewer.scene.primitives.add(new Cesium.PointPrimitiveCollection());
        const totalParticles = Math.floor(density * 2000); // Max 2000 particles

        const roads = getRoadGeometry();
        const particles: { point: Cesium.PointPrimitive, fraction: number, speed: number, roadIndex: number }[] = [];

        for (let i = 0; i < totalParticles; i++) {
            const roadIndex = Math.floor(Math.random() * roads.length);
            const fraction = Math.random();
            const point = collection.add({
                pixelSize: 3,
                color: Math.random() > 0.5 ? Cesium.Color.RED : Cesium.Color.WHITE,
                outlineColor: Cesium.Color.fromCssColorString('#0ff').withAlpha(0.5),
                outlineWidth: 1,
                distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 500000)
            });

            particles.push({
                point,
                fraction,
                speed: (0.0005 + Math.random() * 0.001),
                roadIndex
            });
        }

        const onTick = () => {
            for (const p of particles) {
                p.fraction += p.speed;
                if (p.fraction > 1.0) p.fraction = 0.0;
                // Set position
                const newPos = samplePath(roads[p.roadIndex].coords, p.fraction);
                p.point.position = newPos;
            }
        };

        // Attach to cesium gameloop
        viewer.clock.onTick.addEventListener(onTick);

        return () => {
            if (viewer && !viewer.isDestroyed()) {
                viewer.clock.onTick.removeEventListener(onTick);
                viewer.scene.primitives.remove(collection);
            }
        };

    }, [enabled, density]);

    return null;
}
