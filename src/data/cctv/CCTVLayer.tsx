import React, { useEffect, useRef } from 'react';
import * as Cesium from 'cesium';
import { getGlobalViewer } from '../../world/ViewerState';
import { SystemBus } from '../../core/SystemBus';
import { CCTV_CAMERAS, type CCTVCamera } from './CCTVData';

export interface CCTVLayerProps {
    enabled: boolean;
    onCameraSelect: (camera: CCTVCamera) => void;
}

// Camera marker icon (small surveillance camera SVG)
const CAMERA_ICON = `data:image/svg+xml;charset=utf-8,<svg xmlns='http://www.w3.org/2000/svg' width='22' height='22' viewBox='0 0 24 24'><circle cx='12' cy='12' r='11' fill='%23000000' fill-opacity='0.7' stroke='%2300ff88' stroke-width='1.5'/><path d='M8 9h8l2 2v4H8l-2-2V9z' fill='none' stroke='%2300ff88' stroke-width='1.2'/><circle cx='12' cy='13' r='2' fill='%2300ff88' opacity='0.8'/><line x1='6' y1='8' x2='4' y2='7' stroke='%2300ff88' stroke-width='1'/></svg>`;

// Active/selected camera marker
const CAMERA_ACTIVE_ICON = `data:image/svg+xml;charset=utf-8,<svg xmlns='http://www.w3.org/2000/svg' width='26' height='26' viewBox='0 0 24 24'><circle cx='12' cy='12' r='11' fill='%23000000' fill-opacity='0.85' stroke='%2300ffff' stroke-width='2'/><path d='M8 9h8l2 2v4H8l-2-2V9z' fill='none' stroke='%2300ffff' stroke-width='1.4'/><circle cx='12' cy='13' r='2.5' fill='%2300ffff'/><circle cx='12' cy='13' r='1' fill='white'/><line x1='6' y1='8' x2='4' y2='7' stroke='%2300ffff' stroke-width='1.2'/></svg>`;

export const CCTVLayer: React.FC<CCTVLayerProps> = ({ enabled, onCameraSelect }) => {
    const dsRef = useRef<Cesium.CustomDataSource | null>(null);
    const handlerRef = useRef<Cesium.ScreenSpaceEventHandler | null>(null);
    const mountedRef = useRef(false);

    useEffect(() => {
        if (!enabled) return;
        mountedRef.current = true;

        const poll = setInterval(() => {
            if (!mountedRef.current) { clearInterval(poll); return; }
            const viewer = getGlobalViewer();
            if (!viewer || viewer.isDestroyed()) return;
            clearInterval(poll);
            init(viewer);
        }, 300);

        return () => {
            mountedRef.current = false;
            clearInterval(poll);
            cleanup();
        };
    }, [enabled]);

    function cleanup() {
        if (handlerRef.current) { handlerRef.current.destroy(); handlerRef.current = null; }
        const viewer = getGlobalViewer();
        if (viewer && !viewer.isDestroyed() && dsRef.current) {
            viewer.dataSources.remove(dsRef.current, true);
            dsRef.current = null;
        }
    }

    function init(viewer: Cesium.Viewer) {
        const ds = new Cesium.CustomDataSource('cctv_cameras');
        dsRef.current = ds;
        viewer.dataSources.add(ds);

        // Place camera markers
        CCTV_CAMERAS.forEach(cam => {
            const pos = Cesium.Cartesian3.fromDegrees(cam.lon, cam.lat, 50);
            ds.entities.add({
                id: `cctv_${cam.id}`,
                position: new Cesium.ConstantPositionProperty(pos) as any,
                billboard: {
                    image: CAMERA_ICON,
                    scale: 1.0,
                    disableDepthTestDistance: Number.POSITIVE_INFINITY,
                    heightReference: Cesium.HeightReference.RELATIVE_TO_GROUND,
                },
                label: {
                    text: cam.name,
                    font: '10px "JetBrains Mono", monospace',
                    fillColor: Cesium.Color.fromCssColorString('#00ff88').withAlpha(0.8) as any,
                    outlineColor: Cesium.Color.BLACK as any,
                    outlineWidth: 2,
                    style: Cesium.LabelStyle.FILL_AND_OUTLINE,
                    pixelOffset: new Cesium.Cartesian2(14, -4) as any,
                    distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 800000) as any,
                    disableDepthTestDistance: Number.POSITIVE_INFINITY,
                },
                properties: {
                    type: 'cctv',
                    cameraId: cam.id,
                    callsign: cam.name,
                    altitude: 50,
                    velocity: 0,
                    heading: cam.heading,
                },
            });
        });

        // Click handler to select camera
        const handler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas);
        handlerRef.current = handler;

        handler.setInputAction((e: any) => {
            const picked = viewer.scene.pick(e.position);
            if (!Cesium.defined(picked) || !picked.id) return;
            const entity = picked.id as Cesium.Entity;
            if (!entity.properties?.hasProperty('cameraId')) return;

            const camId = entity.properties.cameraId.getValue();
            const cam = CCTV_CAMERAS.find(c => c.id === camId);
            if (!cam) return;

            // Highlight selected
            ds.entities.values.forEach(ent => {
                if (ent.billboard) {
                    (ent.billboard as any).image = CAMERA_ICON;
                    (ent.billboard as any).scale = 1.0;
                }
            });
            if (entity.billboard) {
                (entity.billboard as any).image = CAMERA_ACTIVE_ICON;
                (entity.billboard as any).scale = 1.2;
            }

            onCameraSelect(cam);
            SystemBus.state.aiNarration.set(`CCTV feed acquired: ${cam.description}`);

            // Fly close to camera
            viewer.camera.flyTo({
                destination: Cesium.Cartesian3.fromDegrees(cam.lon, cam.lat, 800),
                orientation: { heading: Cesium.Math.toRadians(cam.heading), pitch: Cesium.Math.toRadians(-35), roll: 0 },
                duration: 2.5,
            });
        }, Cesium.ScreenSpaceEventType.LEFT_CLICK);

        console.log(`[CCTVLayer] Placed ${CCTV_CAMERAS.length} camera markers`);
        SystemBus.state.aiNarration.set(`CCTV Mesh active — ${CCTV_CAMERAS.length} public cameras online across ${new Set(CCTV_CAMERAS.map(c => c.city)).size} cities.`);
    }

    return null;
};
