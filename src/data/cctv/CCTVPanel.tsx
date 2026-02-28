import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { type CCTVCamera, getCamerasForCity } from './CCTVData';
import { CCTVStream } from './CCTVStream';
import { getGlobalViewer } from '../../world/ViewerState';
import * as Cesium from 'cesium';

interface CCTVPanelProps {
    camera: CCTVCamera | null;
    onClose: () => void;
    onCameraChange: (cam: CCTVCamera) => void;
}

const btn = (on: boolean, onColor = '#00ff88'): React.CSSProperties => ({
    background: on ? `rgba(0,255,136,0.15)` : 'rgba(255,255,255,0.04)',
    border: `1px solid ${on ? `rgba(0,255,136,0.45)` : 'rgba(255,255,255,0.1)'}`,
    color: on ? onColor : 'rgba(255,255,255,0.4)',
    borderRadius: 4,
    cursor: 'pointer',
    fontFamily: "'JetBrains Mono', monospace",
});

export const CCTVPanel: React.FC<CCTVPanelProps> = ({ camera, onClose, onCameraChange }) => {
    const [coverageOn, setCoverageOn] = useState(false);
    const [projectionOn, setProjectionOn] = useState(true);
    const [autoHop, setAutoHop] = useState(false);
    const [calValues] = useState({ heading: 0, roll: 0, fov: 90, range: 220, north: 0, east: 0, height: 0 });
    const autoHopRef = useRef<ReturnType<typeof setInterval> | null>(null);

    // Update calibration values when camera changes
    const heading = camera?.heading ?? 0;
    const fov = camera?.fov ?? 90;

    const cityChans = camera ? getCamerasForCity(camera.city) : [];
    const currentIndex = camera ? cityChans.findIndex(c => c.id === camera.id) : 0;

    useEffect(() => {
        if (autoHop && cityChans.length > 1) {
            autoHopRef.current = setInterval(() => {
                const next = cityChans[(currentIndex + 1) % cityChans.length];
                onCameraChange(next);
            }, 8000);
        } else {
            if (autoHopRef.current) clearInterval(autoHopRef.current);
        }
        return () => { if (autoHopRef.current) clearInterval(autoHopRef.current); };
    }, [autoHop, camera?.id, currentIndex, cityChans.length]);

    const flyToCamera = () => {
        if (!camera) return;
        const v = getGlobalViewer();
        if (!v) return;
        v.camera.flyTo({
            destination: Cesium.Cartesian3.fromDegrees(camera.lon, camera.lat, 350),
            orientation: { heading: Cesium.Math.toRadians(camera.heading), pitch: Cesium.Math.toRadians(-35), roll: 0 },
            duration: 2.2,
        });
    };

    const prev = () => {
        const idx = (currentIndex - 1 + cityChans.length) % cityChans.length;
        if (cityChans[idx]) onCameraChange(cityChans[idx]);
    };
    const next = () => {
        const idx = (currentIndex + 1) % cityChans.length;
        if (cityChans[idx]) onCameraChange(cityChans[idx]);
    };

    const panelBorder = '1px solid rgba(0,255,136,0.22)';
    const panelBg = 'rgba(0,8,2,0.94)';

    return (
        <AnimatePresence>
            {camera && (
                <motion.div
                    key={camera.id}
                    initial={{ opacity: 0, x: -24 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -24 }}
                    transition={{ duration: 0.22 }}
                    className="absolute left-4 top-28 z-30 pointer-events-auto"
                    style={{ width: 280, fontFamily: "'JetBrains Mono', monospace", maxHeight: 'calc(100vh - 160px)', overflowY: 'auto' }}
                >
                    {/* ── Header ── */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '7px 12px', background: panelBg, border: panelBorder, borderBottom: 'none', borderRadius: '6px 6px 0 0' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#00ff88', boxShadow: '0 0 6px #00ff88', animation: 'pulse 1.5s ease-in-out infinite' }} />
                            <span style={{ fontSize: 9, letterSpacing: '0.25em', color: '#00ff88', fontWeight: 'bold' }}>CCTV MESH</span>
                        </div>
                        <button onClick={onClose} style={{ color: 'rgba(255,255,255,0.3)', background: 'none', border: 'none', cursor: 'pointer', fontSize: 13 }}>✕</button>
                    </div>

                    {/* ── Controls row 1 ── */}
                    <div style={{ padding: '8px 10px 6px', background: panelBg, border: panelBorder, borderTop: 'none', borderBottom: 'none', display: 'flex', flexDirection: 'column', gap: 5 }}>
                        {/* ON + NEAREST */}
                        <div style={{ display: 'flex', gap: 5 }}>
                            <button style={{ ...btn(true), flex: 1, padding: '4px 0', fontSize: 8, letterSpacing: '0.2em', fontWeight: 'bold' }}>CCTV ON</button>
                            <button style={{ ...btn(false), flex: 1, padding: '4px 0', fontSize: 8, letterSpacing: '0.2em' }}>NEAREST</button>
                        </div>

                        {/* PREV / counter / NEXT */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                            <button onClick={prev} style={{ ...btn(false), padding: '4px 8px', fontSize: 8 }}>PREV</button>
                            <div style={{ flex: 1, textAlign: 'center', fontSize: 8, color: 'rgba(255,255,255,0.5)', padding: '0 4px' }}>
                                {camera.city}: {currentIndex + 1}/{cityChans.length}
                            </div>
                            <button onClick={next} style={{ ...btn(false), padding: '4px 8px', fontSize: 8 }}>NEXT</button>
                        </div>

                        {/* FOCUS + COVERAGE + AUTO HOP */}
                        <div style={{ display: 'flex', gap: 4 }}>
                            <button onClick={flyToCamera} style={{ ...btn(false, '#00e5ff'), flex: 1, padding: '4px 0', fontSize: 8, border: '1px solid rgba(0,229,255,0.3)', color: '#00e5ff' }}>FOCUS</button>
                            <button onClick={() => setCoverageOn(v => !v)} style={{ ...btn(coverageOn, '#00e5ff'), flex: 1, padding: '4px 0', fontSize: 8 }}>
                                COV {coverageOn ? 'ON' : 'OFF'}
                            </button>
                            <button onClick={() => setAutoHop(v => !v)} style={{ ...btn(autoHop, '#ff8c00'), padding: '4px 6px', fontSize: 7, border: `1px solid ${autoHop ? 'rgba(255,140,0,0.4)' : 'rgba(255,255,255,0.1)'}`, color: autoHop ? '#ff8c00' : 'rgba(255,255,255,0.4)', borderRadius: 4, cursor: 'pointer', fontFamily: 'inherit', background: autoHop ? 'rgba(255,140,0,0.12)' : 'rgba(255,255,255,0.03)' }}>
                                {autoHop ? 'AUTO HOP ON' : 'AUTO HOP OFF'}
                            </button>
                        </div>

                        {/* PROJECTION + AUTO CAL + ALIGN DRAPE */}
                        <div style={{ display: 'flex', gap: 4 }}>
                            <button onClick={() => setProjectionOn(v => !v)} style={{ ...btn(projectionOn), flex: 1, padding: '4px 0', fontSize: 7.5 }}>
                                PROJ {projectionOn ? 'ON' : 'OFF'}
                            </button>
                            <button style={{ ...btn(false), padding: '4px 6px', fontSize: 7.5 }}>AUTO CAL</button>
                            <button style={{ ...btn(false, '#00e5ff'), padding: '4px 6px', fontSize: 7, border: '1px solid rgba(0,229,255,0.28)', color: '#00e5ff', background: 'rgba(0,229,255,0.08)', borderRadius: 4, cursor: 'pointer', fontFamily: 'inherit' }}>
                                ALIGN·DRAPE
                            </button>
                        </div>
                    </div>

                    {/* ── Calibration ── */}
                    <div style={{ padding: '7px 10px', background: panelBg, border: panelBorder, borderTop: 'none', borderBottom: 'none' }}>
                        <div style={{ fontSize: 7, color: 'rgba(255,255,255,0.18)', letterSpacing: '0.25em', marginBottom: 5 }}>CALIBRATION</div>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2px 10px' }}>
                            {[
                                ['HEADING', `${heading}°`],
                                ['ROLL', `${calValues.roll}°`],
                                ['FOV', `${fov}°`],
                                ['RANGE', `${calValues.range}m`],
                                ['NORTH', `${calValues.north}m`],
                                ['EAST', `${calValues.east}m`],
                                ['HEIGHT', `${calValues.height}m`],
                            ].map(([label, val]) => (
                                <div key={label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '2px 0', borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                                    <span style={{ fontSize: 7.5, color: 'rgba(255,255,255,0.28)' }}>{label}</span>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                                        <div style={{ width: 28, height: 2, background: 'rgba(0,229,255,0.12)', borderRadius: 2, position: 'relative' }}>
                                            <div style={{ position: 'absolute', width: 5, height: 5, background: '#00e5ff', borderRadius: '50%', top: '50%', transform: 'translateY(-50%)', left: '45%' }} />
                                        </div>
                                        <span style={{ fontSize: 7.5, color: 'rgba(0,229,255,0.6)', width: 30, textAlign: 'right' }}>{val}</span>
                                    </div>
                                </div>
                            ))}
                        </div>
                        <div style={{ display: 'flex', gap: 5, marginTop: 6 }}>
                            <button style={{ ...btn(false), flex: 1, padding: '3px 0', fontSize: 7.5 }}>SAVE CAL</button>
                            <button style={{ ...btn(false), flex: 1, padding: '3px 0', fontSize: 7.5 }}>RESET CAL</button>
                        </div>
                    </div>

                    {/* ── Live CCTV Feed (Canvas renderer) ── */}
                    <div style={{ border: panelBorder, borderTop: 'none', borderBottom: 'none', overflow: 'hidden' }}>
                        <CCTVStream camera={camera} />
                    </div>

                    {/* ── Camera description / metadata ── */}
                    <div style={{ padding: '6px 10px 8px', background: panelBg, border: panelBorder, borderTop: '1px solid rgba(0,255,136,0.08)', borderRadius: '0 0 6px 6px' }}>
                        <div style={{ fontSize: 7, color: 'rgba(255,255,255,0.28)', lineHeight: 1.6, letterSpacing: '0.05em' }}>
                            {camera.description}
                        </div>
                    </div>
                </motion.div>
            )}
        </AnimatePresence>
    );
};
