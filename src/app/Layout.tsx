import React, { useState, useRef, useEffect, useCallback } from 'react';
import CesiumViewerLayer, { type CesiumViewerRef } from '../world/CesiumViewer';
import { FlightLayer } from '../data/flights/FlightLayer';
import { SatelliteLayer } from '../data/satellites/SatelliteLayer';
import { TrafficLayer } from '../data/traffic/TrafficLayer';
import { CCTVLayer } from '../data/cctv/CCTVLayer';
import { CCTVPanel } from '../data/cctv/CCTVPanel';
import { type CCTVCamera } from '../data/cctv/CCTVData';
import { VehicleLayer } from '../data/vehicles/VehicleLayer';
import { PanopticOverlay } from '../ui/panels/PanopticOverlay';
import { InfoCard, type InfoCardData } from '../ui/panels/InfoCard';
import { getGlobalViewer } from '../world/ViewerState';
import { SystemBus, useSystemState } from '../core/SystemBus';
import { SystemDiagnostics } from '../dev/SystemDiagnostics';
import { CAMERA_PRESETS } from '../config/cameraPresets';
import { entityManager } from '../core/EntityManager';
import * as Cesium from 'cesium';
import {
    Plane, Satellite, CarTaxiFront, CloudRain, Radio, Eye,
    Monitor, Moon, Flame, Sparkles, ChevronDown, ChevronRight
} from 'lucide-react';

// ─── DATA LAYER CONFIG ───
const DATA_LAYERS = [
    { key: 'flights', icon: Plane, label: 'Live Flights', source: 'OpenSky Network', stateKey: 'flightsEnabled' as const, hasCount: true },
    { key: 'satellites', icon: Satellite, label: 'Satellites', source: 'CelesTrak', stateKey: 'satellitesEnabled' as const, hasCount: true },
    { key: 'traffic', icon: CarTaxiFront, label: 'Street Traffic', source: 'OpenStreetMap', stateKey: 'trafficEnabled' as const },
    { key: 'weather', icon: CloudRain, label: 'Weather Radar', source: 'NOAA NEXRAD (globe overlay)', disabled: true },
    { key: 'cctv', icon: Radio, label: 'CCTV Mesh', source: 'YouTube Live · City DOT Cams', stateKey: 'cctvEnabled' as const },
];

// ─── STYLE PRESETS ───
const STYLE_PRESETS: { id: string; label: string; icon: React.ElementType; mode: string }[] = [
    { id: 'normal', label: 'Normal', icon: Eye, mode: 'normal' },
    { id: 'crt', label: 'CRT', icon: Monitor, mode: 'crt' },
    { id: 'nvg', label: 'NVG', icon: Moon, mode: 'nvg' },
    { id: 'flir', label: 'FLIR', icon: Flame, mode: 'flir' },
];

export const Layout: React.FC = () => {
    const cesiumRef = useRef<CesiumViewerRef>(null);
    const flightsEnabled = useSystemState(SystemBus.state.flightsEnabled);
    const satellitesEnabled = useSystemState(SystemBus.state.satellitesEnabled);
    const trafficEnabled = useSystemState(SystemBus.state.trafficEnabled);
    const cctvEnabled = useSystemState(SystemBus.state.cctvEnabled);
    const shaderMode = useSystemState(SystemBus.state.shaderMode);
    const perfState = useSystemState(SystemBus.state.performanceState);
    const networkStatus = useSystemState(SystemBus.state.networkStatus);
    const aiNarration = useSystemState(SystemBus.state.aiNarration);

    const [trafficDensity, setTrafficDensity] = useState(0.5);
    const [infoCardData, setInfoCardData] = useState<InfoCardData | null>(null);
    const [activeCity, setActiveCity] = useState<string | null>(null);
    const [leftPanelOpen, setLeftPanelOpen] = useState(true);
    const [time, setTime] = useState(new Date());
    const [activeCCTVCamera, setActiveCCTVCamera] = useState<CCTVCamera | null>(null);
    const [panopticActive, setPanopticActive] = useState(false);

    const selectedCesiumEntityRef = useRef<Cesium.Entity | null>(null);
    const selectedCardDataRef = useRef<InfoCardData | null>(null);

    // Clock
    useEffect(() => {
        const iv = setInterval(() => setTime(new Date()), 1000);
        return () => clearInterval(iv);
    }, []);

    // Shader sync
    useEffect(() => {
        if (!cesiumRef.current) return;
        cesiumRef.current.setShaderMode(shaderMode);
    }, [shaderMode]);

    // Traffic density from performance
    useEffect(() => {
        const r = SystemBus.events.on('decreaseTrafficDensity', (amount: number) => {
            setTrafficDensity(prev => Math.max(0, prev - amount));
        });
        return () => r();
    }, []);

    // Entity picking
    const syncCardPosition = useCallback(() => {
        if (!selectedCesiumEntityRef.current || !selectedCardDataRef.current) return;
        const viewer = getGlobalViewer();
        if (!viewer) return;
        const entity = selectedCesiumEntityRef.current;
        const pos = entity.position?.getValue(viewer.clock.currentTime);
        if (pos) {
            const sc = Cesium.SceneTransforms.worldToWindowCoordinates(viewer.scene, pos);
            if (sc) setInfoCardData({ ...selectedCardDataRef.current, x: sc.x, y: sc.y });
        }
    }, []);

    useEffect(() => {
        const viewer = getGlobalViewer();
        if (!viewer) return;
        const handler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas);

        handler.setInputAction((movement: any) => {
            const picked = viewer.scene.pick(movement.position);
            if (Cesium.defined(picked) && picked.id) {
                const entity = picked.id as Cesium.Entity;
                if (entity.properties?.hasProperty('type')) {
                    selectedCesiumEntityRef.current = entity;
                    const data: InfoCardData = {
                        id: entity.id,
                        type: entity.properties.type.getValue() as string,
                        callsign: entity.properties.callsign?.getValue() as string,
                        speed: entity.properties.velocity?.getValue() as number,
                        altitude: entity.properties.altitude?.getValue() as number,
                        heading: entity.properties.heading?.getValue() as number,
                        x: movement.position.x, y: movement.position.y
                    };
                    selectedCardDataRef.current = data;
                    setInfoCardData(data);
                }
            } else {
                setInfoCardData(null);
                selectedCesiumEntityRef.current = null;
                selectedCardDataRef.current = null;
            }
        }, Cesium.ScreenSpaceEventType.LEFT_CLICK);

        viewer.scene.preRender.addEventListener(syncCardPosition);
        return () => {
            handler.destroy();
            if (viewer && !viewer.isDestroyed()) viewer.scene.preRender.removeEventListener(syncCardPosition);
        };
    }, [syncCardPosition]);

    // Await viewer init
    useEffect(() => {
        const iv = setInterval(() => {
            if (getGlobalViewer()) { clearInterval(iv); setTrafficDensity(p => p); }
        }, 100);
        return () => clearInterval(iv);
    }, []);

    const handleCityJump = (presetId: string) => {
        const preset = CAMERA_PRESETS.find(p => p.id === presetId);
        if (preset) {
            cesiumRef.current?.flyTo(preset.destination, preset.orientation);
            setActiveCity(presetId);
        }
    };

    const getLayerState = (key: string) => {
        if (key === 'flights') return flightsEnabled;
        if (key === 'satellites') return satellitesEnabled;
        if (key === 'traffic') return trafficEnabled;
        if (key === 'cctv') return cctvEnabled;
        return false;
    };
    const toggleLayer = (key: string) => {
        if (key === 'flights') SystemBus.state.flightsEnabled.set(!flightsEnabled);
        if (key === 'satellites') SystemBus.state.satellitesEnabled.set(!satellitesEnabled);
        if (key === 'traffic') SystemBus.state.trafficEnabled.set(!trafficEnabled);
        if (key === 'cctv') {
            const next = !cctvEnabled;
            SystemBus.state.cctvEnabled.set(next);
            if (!next) setActiveCCTVCamera(null);
        }
    };
    const getCount = (key: string) => {
        const all = entityManager.getAllEntities();
        if (key === 'flights') return all.filter(e => e.type === 'flight').length;
        if (key === 'satellites') return all.filter(e => e.type === 'satellite').length;
        return 0;
    };

    const activePOIs = activeCity ? CAMERA_PRESETS.find(p => p.id === activeCity)?.pois || [] : [];

    return (
        <div className="relative w-screen h-screen overflow-hidden bg-black text-white">
            <CesiumViewerLayer ref={cesiumRef} />
            <FlightLayer enabled={flightsEnabled} />
            <SatelliteLayer enabled={satellitesEnabled} />
            <TrafficLayer enabled={trafficEnabled} density={trafficDensity} />
            <CCTVLayer enabled={cctvEnabled} onCameraSelect={setActiveCCTVCamera} />
            <VehicleLayer enabled={panopticActive} />
            <PanopticOverlay active={panopticActive} />
            <SystemDiagnostics />
            {/* CCTV Panel */}
            <CCTVPanel
                camera={activeCCTVCamera}
                onClose={() => setActiveCCTVCamera(null)}
                onCameraChange={setActiveCCTVCamera}
            />

            {/* ═══ TOP BAR — WORLDVIEW HEADER ═══ */}
            <div className="absolute top-0 left-0 right-0 z-20 flex items-start justify-between px-5 pt-3 pointer-events-none">
                {/* Left: Branding + Classification */}
                <div className="pointer-events-auto">
                    <div className="flex items-center gap-3 mb-1">
                        <div className="w-8 h-8 rounded-full border border-cyan-500/40 flex items-center justify-center">
                            <Sparkles size={16} className="text-cyan-400" />
                        </div>
                        <h1 className="text-xl tracking-[0.35em] font-bold text-white/90" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
                            WORLDVIEW
                        </h1>
                    </div>
                    <p className="text-[8px] tracking-[0.4em] text-white/25 ml-11">NO PLACE LEFT BEHIND</p>
                    <div className="mt-3 ml-0">
                        <div className="text-[8px] text-amber-500/70 tracking-[0.15em]">TOP SECRET // SI-TK // NOFORN</div>
                        <div className="text-[9px] text-white/30 tracking-wider mt-0.5">
                            {shaderMode.toUpperCase()} GLOBAL NEAR {activeCity ? CAMERA_PRESETS.find(p => p.id === activeCity)?.name.toUpperCase() : 'OVERVIEW'}
                        </div>
                    </div>
                </div>
                {/* Center: AI ticker */}
                <div className="flex-1 mx-8 mt-2">
                    <div className="text-center text-[9px] tracking-[0.15em] text-cyan-400/60 truncate max-w-lg mx-auto">
                        {aiNarration}
                    </div>
                </div>
                {/* Right: Active Style + REC */}
                <div className="text-right pointer-events-auto">
                    <div className="text-[8px] tracking-[0.2em] text-white/30 mb-1">ACTIVE STYLE</div>
                    <div className="text-lg tracking-[0.3em] font-bold text-cyan-400">{shaderMode.toUpperCase()}</div>
                    <div className="mt-2 flex items-center justify-end gap-2">
                        <div className="w-2 h-2 rounded-full bg-red-500 rec-dot" />
                        <span className="text-[9px] text-red-400 tracking-wider">REC {time.toISOString().substring(0, 19).replace('T', ' ')}Z</span>
                    </div>
                    <div className="text-[8px] text-white/20 tracking-wider mt-1">
                        ORB: {(47000 + Math.floor(time.getSeconds() * 7)).toLocaleString()} PASS: DESC-{179 + Math.floor(time.getMinutes() / 10)}
                    </div>
                </div>
            </div>

            {/* ═══ LEFT PANEL — DATA LAYERS (shifts right when CCTV is open) ═══ */}
            <div className={`absolute top-28 z-10 w-64 pointer-events-auto transition-all duration-300 ${activeCCTVCamera ? 'left-[300px]' : 'left-4'}`}>
                <div className="glass-panel rounded-lg overflow-hidden">
                    <button
                        onClick={() => setLeftPanelOpen(!leftPanelOpen)}
                        className="w-full flex items-center justify-between px-4 py-2.5 hover:bg-white/5 transition-colors"
                    >
                        <span className="wv-section-header !border-0 !pb-0 !mb-0">DATA LAYERS</span>
                        {leftPanelOpen ? <ChevronDown size={14} className="text-white/30" /> : <ChevronRight size={14} className="text-white/30" />}
                    </button>

                    {leftPanelOpen && (
                        <div className="px-3 pb-3 space-y-1">
                            {DATA_LAYERS.map(layer => {
                                const Icon = layer.icon;
                                const isOn = layer.disabled ? false : getLayerState(layer.key);
                                const count = layer.hasCount ? getCount(layer.key) : null;
                                return (
                                    <div key={layer.key} className={`flex items-center gap-3 py-2 px-2 rounded transition-colors ${layer.disabled ? 'opacity-30' : 'hover:bg-white/5 cursor-pointer'}`}
                                        onClick={() => !layer.disabled && toggleLayer(layer.key)}>
                                        <Icon size={16} className={isOn ? 'text-cyan-400' : 'text-white/30'} />
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center gap-2">
                                                <span className="text-[11px] font-semibold tracking-wider text-white/80">{layer.label}</span>
                                                {count !== null && count > 0 && (
                                                    <span className="text-[10px] text-cyan-400 font-bold">
                                                        {count > 1000 ? `${(count / 1000).toFixed(1)}K` : count}
                                                    </span>
                                                )}
                                            </div>
                                            <div className="text-[8px] text-white/25 tracking-wider truncate">{layer.source}</div>
                                        </div>
                                        <button
                                            className={`wv-toggle ${isOn ? 'wv-toggle-on' : 'wv-toggle-off'}`}
                                            onClick={(e) => { e.stopPropagation(); if (!layer.disabled) toggleLayer(layer.key); }}
                                        >
                                            {isOn ? 'ON' : 'OFF'}
                                        </button>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            </div>

            {/* ═══ RIGHT PANEL — EFFECTS + CONTROLS ═══ */}
            <div className="absolute right-4 top-28 z-10 w-52 pointer-events-auto space-y-2">
                {/* Quick effect toggles */}
                {['BLOOM', 'SHARPEN', 'HUD'].map((label, i) => (
                    <button key={label} className={`w-full text-left px-3 py-2 rounded text-[10px] tracking-[0.15em] font-semibold transition-all
                        ${i === 2 ? 'bg-green-500/15 text-green-400 border border-green-500/30' : 'glass-panel hover:border-cyan-500/30'}
                        ${i === 0 ? 'text-cyan-400' : i === 1 ? 'text-amber-400' : ''}`}>
                        {i === 0 ? '✦' : i === 1 ? '◉' : '◈'} {label}
                    </button>
                ))}

                {/* Panoptic mode */}
                <button
                    className={`w-full text-left px-3 py-2 rounded text-[10px] tracking-[0.15em] font-semibold transition-all ${panopticActive ? 'bg-green-500/20 text-green-300 border border-green-500/50' : 'bg-cyan-500/15 text-cyan-400 border border-cyan-500/30 hover:border-cyan-400/50'}`}
                    onClick={() => {
                        const next = !panopticActive;
                        setPanopticActive(next);
                        if (next) {
                            // Fly camera to 700m altitude (city street-level ISR view)
                            const viewer = getGlobalViewer();
                            if (viewer) {
                                const cam = viewer.camera.positionCartographic;
                                viewer.camera.flyTo({
                                    destination: Cesium.Cartesian3.fromRadians(cam.longitude, cam.latitude, 700),
                                    orientation: { heading: viewer.camera.heading, pitch: Cesium.Math.toRadians(-90), roll: 0 },
                                    duration: 2.5,
                                });
                            }
                        }
                    }}
                >
                    ◈ PANOPTIC {panopticActive ? '● ACTIVE' : ''}
                </button>

                {/* Layout dropdown */}
                <div className="glass-panel rounded px-3 py-2">
                    <div className="text-[8px] text-white/30 tracking-[0.2em] mb-1">LAYOUT</div>
                    <select className="w-full bg-transparent text-[10px] text-white/70 outline-none border border-white/10 rounded px-2 py-1">
                        <option value="tactical">Tactical</option>
                        <option value="clean">Clean</option>
                        <option value="minimal">Minimal</option>
                    </select>
                </div>

                {/* Parameters */}
                <div className="glass-panel rounded px-3 py-3">
                    <div className="wv-section-header">PARAMETERS</div>
                    {[
                        { label: 'Pixelation', value: 50 },
                        { label: 'Distortion', value: 70 },
                        { label: 'Instability', value: 30 },
                    ].map(p => (
                        <div key={p.label} className="flex items-center justify-between gap-2 mb-2">
                            <span className="text-[9px] text-white/40 tracking-wider w-20">{p.label}</span>
                            <input type="range" min="0" max="100" defaultValue={p.value} className="flex-1" />
                        </div>
                    ))}
                </div>

                {/* Telemetry readout */}
                <div className="glass-panel rounded px-3 py-2 text-[9px] text-white/30 tracking-wider space-y-0.5">
                    <div>GSD: {(Math.random() * 2000 + 100).toFixed(1)}M NIIRS: {(Math.random() * 8).toFixed(1)}</div>
                    <div>ALT: {perfState.entities > 0 ? '12000' : '0'}M SUN: -{(20 + Math.random() * 20).toFixed(1)}° EL</div>
                </div>

                {/* Demo button */}
                <button onClick={() => SystemBus.events.emit('runDemoSequence')}
                    className="w-full py-2 text-[10px] tracking-[0.15em] font-semibold bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 rounded transition-all hover:shadow-[0_0_15px_rgba(0,229,255,0.15)]">
                    ▶ CINEMATIC PRESENTATION
                </button>
            </div>

            {/* ═══ BOTTOM BAR ═══ */}
            <div className="absolute bottom-0 left-0 right-0 z-10 pointer-events-auto">
                {/* POI chips (contextual) */}
                {activePOIs.length > 0 && (
                    <div className="flex items-center justify-center gap-2 mb-2 px-8">
                        <span className="text-[8px] text-white/20 tracking-[0.2em] mr-2">LOCATIONS</span>
                        {activePOIs.map(poi => (
                            <button key={poi.name}
                                onClick={() => cesiumRef.current?.flyTo(
                                    Cesium.Cartesian3.fromDegrees(poi.lon, poi.lat, poi.alt),
                                    { heading: 0, pitch: Cesium.Math.toRadians(-40), roll: 0 }
                                )}
                                className="wv-city-chip text-[9px]">
                                {poi.name}
                            </button>
                        ))}
                    </div>
                )}

                {/* City quick-jump chips */}
                <div className="flex items-center justify-center gap-2 mb-3 px-8">
                    {CAMERA_PRESETS.map(preset => (
                        <button key={preset.id}
                            onClick={() => handleCityJump(preset.id)}
                            className={`wv-city-chip ${activeCity === preset.id ? 'active' : ''}`}>
                            {preset.name}
                        </button>
                    ))}
                </div>

                {/* Style presets bar */}
                <div className="flex items-center justify-center gap-1 pb-4 px-8">
                    <span className="text-[7px] text-white/15 tracking-[0.3em] mr-3">STYLE PRESETS</span>
                    {STYLE_PRESETS.map(preset => {
                        const Icon = preset.icon;
                        return (
                            <button key={preset.id}
                                onClick={() => SystemBus.state.shaderMode.set(preset.mode as any)}
                                className={`wv-preset ${shaderMode === preset.mode ? 'active' : ''}`}>
                                <Icon size={18} />
                                <span>{preset.label}</span>
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* ═══ BOTTOM-LEFT: Coordinates ═══ */}
            <div className="absolute bottom-20 left-5 z-10 text-[9px] text-white/25 tracking-wider pointer-events-none space-y-0.5">
                <div>FPS: {perfState.fps} | ENTITIES: {perfState.entities}</div>
                <div>NET: {networkStatus.toUpperCase()}</div>
            </div>

            {/* ═══ CENTER: Reticle ═══ */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none opacity-25 z-10">
                <div className="w-10 h-10 border border-cyan-400/40 rounded-full flex items-center justify-center relative">
                    <div className="w-1 h-1 bg-cyan-400 rounded-full" />
                    <div className="w-3 h-px bg-cyan-400/40 absolute -left-1" />
                    <div className="w-3 h-px bg-cyan-400/40 absolute -right-1" />
                    <div className="w-px h-3 bg-cyan-400/40 absolute -top-1" />
                    <div className="w-px h-3 bg-cyan-400/40 absolute -bottom-1" />
                </div>
            </div>

            <InfoCard data={infoCardData} onClose={() => setInfoCardData(null)} />
        </div>
    );
};
