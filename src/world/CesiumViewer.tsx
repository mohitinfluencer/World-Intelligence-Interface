import { useEffect, useRef, useImperativeHandle, forwardRef } from 'react';
import * as Cesium from 'cesium';
import { CameraController } from './CameraController';
import { SceneLighting } from './SceneLighting';
import { PostProcessManager } from '../effects/PostProcessManager';
import { setGlobalViewer } from './ViewerState';
import { wsClient } from '../networking/WebSocketClient';

import type { ShaderMode } from '../effects/PostProcessManager';

export interface CesiumViewerRef {
    flyTo: (destination: Cesium.Cartesian3, orientation: any) => void;
    orbit: (center: Cesium.Cartesian3, heading: number, pitch: number, range: number) => void;
    enableCrt: (enabled: boolean) => void;
    enableNvg: (enabled: boolean) => void;
    setShaderMode: (mode: ShaderMode) => void;
}

const CesiumViewerLayer = forwardRef<CesiumViewerRef, {}>((_props, ref) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const controllerRef = useRef<CameraController | null>(null);
    const postProcessRef = useRef<PostProcessManager | null>(null);

    useImperativeHandle(ref, () => ({
        flyTo: (destination, orientation) => controllerRef.current?.flyTo(destination, orientation),
        orbit: (center, heading, pitch, range) => controllerRef.current?.orbit(center, heading, pitch, range),
        enableCrt: (enabled) => postProcessRef.current?.enableCrt(enabled),
        enableNvg: (enabled) => postProcessRef.current?.enableNvg(enabled),
        setShaderMode: (mode) => postProcessRef.current?.setMode(mode),
    }));

    useEffect(() => {
        if (!containerRef.current) return;

        const viewer = new Cesium.Viewer(containerRef.current, {
            animation: false,
            baseLayerPicker: false,
            fullscreenButton: false,
            vrButton: false,
            geocoder: false,
            homeButton: false,
            infoBox: false,
            sceneModePicker: false,
            selectionIndicator: false,
            timeline: false,
            navigationHelpButton: false,
            navigationInstructionsInitiallyVisible: false,
            scene3DOnly: true,
            shadows: true,
            // MUST be false for continuous entity animation (flights, satellites, traffic)
            requestRenderMode: false,
        });

        setGlobalViewer(viewer);

        // Camera inertia & zoom limits — makes control feel stable
        const ssc = viewer.scene.screenSpaceCameraController;
        ssc.inertiaSpin = 0.85;
        ssc.inertiaTranslate = 0.85;
        ssc.inertiaZoom = 0.6;
        ssc.maximumZoomDistance = 25000000;
        ssc.minimumZoomDistance = 500;

        // Remove credits for cinematic effect
        (viewer.cesiumWidget.creditContainer as HTMLElement).style.display = 'none';

        // Enable Terrain & Photorealistic buildings
        async function loadEnvironment() {
            try {
                viewer.scene.setTerrain(Cesium.Terrain.fromWorldTerrain());
                viewer.scene.primitives.add(await Cesium.createOsmBuildingsAsync());
            } catch (err) {
                console.error("Failed to load environment", err);
            }
        }
        loadEnvironment();

        // Setup Lighting
        SceneLighting.configure(viewer.scene);

        // Setup Controllers
        controllerRef.current = new CameraController(viewer.scene);
        postProcessRef.current = new PostProcessManager(viewer);

        // Core Systems Initialization
        import('../core/EntityManager').then(({ entityManager }) => {
            entityManager.startCleanupInterval(viewer);
        });
        import('./FocusManager').then(({ FocusManager }) => {
            FocusManager.init();
        });

        let cinematicDirector: any;
        let perfMonitor: any;
        let demoDirector: any;
        let renderOptimizer: any;
        let memoryGuardian: any;

        Promise.all([
            import('./CinematicDirector'),
            import('../core/PerformanceMonitor'),
            import('./DemoDirector'),
            import('../core/RenderOptimizer'),
            import('../core/MemoryGuardian')
        ]).then(([{ CinematicDirector }, { PerformanceMonitor }, { DemoDirector }, { RenderOptimizer }, { MemoryGuardian }]) => {
            cinematicDirector = new CinematicDirector();
            cinematicDirector.attach(viewer);

            perfMonitor = new PerformanceMonitor(viewer);

            demoDirector = new DemoDirector();
            demoDirector.attach(viewer);

            renderOptimizer = new RenderOptimizer(viewer);
            memoryGuardian = new MemoryGuardian(viewer);
        });

        // Initial view: Globe
        controllerRef.current.flyTo(
            Cesium.Cartesian3.fromDegrees(-0.0, 30.0, 15000000.0),
            { heading: 0, pitch: Cesium.Math.toRadians(-90), roll: 0 }
        );

        // Tell server where we are looking to partition data streams (System 2)
        const emitBounds = () => {
            const rect = viewer.camera.computeViewRectangle();
            if (rect) {
                wsClient.send({
                    type: 'updateBounds',
                    bounds: {
                        minLat: Cesium.Math.toDegrees(rect.south) - 10,
                        maxLat: Cesium.Math.toDegrees(rect.north) + 10,
                        minLon: Cesium.Math.toDegrees(rect.west) - 10,
                        maxLon: Cesium.Math.toDegrees(rect.east) + 10
                    }
                });
            }
        };

        viewer.camera.moveEnd.addEventListener(emitBounds);

        // Initial bounds
        setTimeout(emitBounds, 2000);

        return () => {
            if (cinematicDirector) cinematicDirector.destroy();
            if (perfMonitor) perfMonitor.destroy();
            if (demoDirector) demoDirector.destroy();
            if (renderOptimizer) renderOptimizer.destroy();
            if (memoryGuardian) memoryGuardian.destroy();

            import('../core/EntityManager').then(({ entityManager }) => {
                entityManager.destroy();
            });
            viewer.camera.moveEnd.removeEventListener(emitBounds);
            viewer.destroy();
        };
    }, []);

    return (
        <div id="cesiumContainer" ref={containerRef} className="cesium-viewer" />
    );
});

export default CesiumViewerLayer;
