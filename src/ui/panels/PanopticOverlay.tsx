import React, { useEffect, useRef, useState } from 'react';
import { getGlobalViewer } from '../../world/ViewerState';
import * as Cesium from 'cesium';

interface PanopticOverlayProps {
    active: boolean;
}

// Approximate MGRS zone/letters from lat/lon
function toMGRS(lat: number, lon: number): string {
    const zoneNum = Math.floor((lon + 180) / 6) + 1;
    const letters = 'CDEFGHJKLMNPQRSTUVWX';
    const zLetter = letters[Math.max(0, Math.min(Math.floor((lat + 80) / 8), 19))];
    const sq = 'ABCDEFGHJKLMNPQRSTUV';
    const sq1 = sq[Math.abs(Math.floor(lat * 11)) % 20];
    const sq2 = sq[Math.abs(Math.floor(lon * 11)) % 20];
    const e = (Math.abs(Math.round((lon % 6 + 6) * 16500)) % 100000).toString().padStart(5, '0');
    const n = (Math.abs(Math.round((lat % 8 + 8) * 13875)) % 100000).toString().padStart(5, '0');
    return `${zoneNum}${zLetter} ${sq1}${sq2} ${e} ${n}`;
}

function toDMS(deg: number, posChar: string, negChar: string): string {
    const abs = Math.abs(deg);
    const d = Math.floor(abs);
    const m = Math.floor((abs - d) * 60);
    const s = ((abs - d - m / 60) * 3600).toFixed(2);
    return `${d}°${m.toString().padStart(2, '0')}'${s.padStart(5, '0')}"${deg >= 0 ? posChar : negChar}`;
}

export const PanopticOverlay: React.FC<PanopticOverlayProps> = ({ active }) => {
    const [info, setInfo] = useState({ lat: 0, lon: 0, alt: 0, vis: 35, src: 1966, dens: 1.46 });
    const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const frameRef = useRef(0);

    useEffect(() => {
        if (!active) {
            if (tickRef.current) clearInterval(tickRef.current);
            return;
        }
        tickRef.current = setInterval(() => {
            const viewer = getGlobalViewer();
            if (!viewer || viewer.isDestroyed()) return;
            const cam = viewer.camera.positionCartographic;
            frameRef.current++;
            setInfo({
                lat: Cesium.Math.toDegrees(cam.latitude),
                lon: Cesium.Math.toDegrees(cam.longitude),
                alt: Math.round(cam.height),
                vis: 30 + Math.floor(Math.sin(frameRef.current * 0.07) * 8),
                src: 1900 + Math.floor(Math.random() * 200),
                dens: parseFloat((1.2 + Math.random() * 0.5).toFixed(2)),
            });
        }, 250);
        return () => { if (tickRef.current) clearInterval(tickRef.current); };
    }, [active]);

    if (!active) return null;

    const mgrs = toMGRS(info.lat, info.lon);
    const latDMS = toDMS(info.lat, 'N', 'S');
    const lonDMS = toDMS(info.lon, 'E', 'W');
    const altM = info.alt;
    const now = new Date();
    const utcStr = now.toISOString().replace('T', ' ').substring(0, 19) + 'Z';
    const frameMs = (2.5 + Math.random() * 1.5).toFixed(1);

    return (
        <div style={{
            position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 20,
            fontFamily: '"JetBrains Mono", monospace',
        }}>
            {/* ── Circular scope vigette mask ── */}
            <div style={{
                position: 'absolute', inset: 0,
                background: `radial-gradient(ellipse 48% 48% at 50% 50%, transparent 88%, rgba(0,0,0,0.85) 90%, rgba(0,0,0,0.97) 93%, #000 96%)`,
            }} />

            {/* ── Corner brackets ── */}
            {[
                { top: 16, left: 16, rotate: '0deg' },
                { top: 16, right: 16, rotate: '90deg' },
                { bottom: 16, left: 16, rotate: '-90deg' },
                { bottom: 16, right: 16, rotate: '180deg' },
            ].map((style, i) => (
                <div key={i} style={{ position: 'absolute', ...style, width: 28, height: 28 }}>
                    <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
                        <polyline points="28,0 0,0 0,28" stroke="rgba(0,255,136,0.6)" strokeWidth="1.5" />
                    </svg>
                </div>
            ))}

            {/* ── Top stats bar ── */}
            <div style={{
                position: 'absolute', top: 6, left: '50%', transform: 'translateX(-50%)',
                display: 'flex', gap: 16, alignItems: 'center',
            }}>
                {[
                    ['PANOPTIC', null],
                    ['VIS', info.vis],
                    ['SRC', info.src],
                    [`DENS:${info.dens}`, null],
                    [`${frameMs}ms`, null],
                ].map(([label, val]) => (
                    <span key={label as string} style={{ fontSize: 9, color: 'rgba(0,255,136,0.7)', letterSpacing: '0.15em' }}>
                        {val !== null ? <><span style={{ color: 'rgba(255,255,255,0.3)' }}>{label}:</span>{val}</> : label}
                    </span>
                ))}
            </div>

            {/* ── Left HUD ── */}
            <div style={{ position: 'absolute', left: 24, top: '50%', transform: 'translateY(-50%)', display: 'flex', flexDirection: 'column', gap: 5 }}>
                {[
                    utcStr,
                    ' ',
                    'TOP SECRET // SI-TK // NOFORN',
                    'KH11-4166 OPS-4117',
                    ' ',
                    'SUMMARY',
                    `PANOPTIC VIEW ALT:${Math.round(altM)}M`,
                ].map((line, i) => (
                    <div key={i} style={{
                        fontSize: line === ' ' ? 4 : line.startsWith('TOP') || line.startsWith('KH') ? 10 : line === 'SUMMARY' ? 7 : 9,
                        color: line.startsWith('TOP') ? 'white' :
                            line === 'SUMMARY' ? 'rgba(255,255,255,0.3)' :
                                'rgba(0,255,136,0.65)',
                        letterSpacing: '0.1em',
                    }}>{line}</div>
                ))}
            </div>

            {/* ── Bottom left: MGRS / DMS coords ── */}
            <div style={{ position: 'absolute', left: 24, bottom: 28, display: 'flex', flexDirection: 'column', gap: 3 }}>
                <div style={{ fontSize: 10, color: 'rgba(0,255,136,0.7)', letterSpacing: '0.15em' }}>
                    MGRS: {mgrs}
                </div>
                <div style={{ fontSize: 9, color: 'rgba(0,255,136,0.45)', letterSpacing: '0.1em' }}>
                    {latDMS} {lonDMS}
                </div>
            </div>

            {/* ── Bottom right: GSD / ALT / SUN ── */}
            <div style={{ position: 'absolute', right: 24, bottom: 28, textAlign: 'right', display: 'flex', flexDirection: 'column', gap: 3 }}>
                <div style={{ fontSize: 9, color: 'rgba(0,255,136,0.65)', letterSpacing: '0.1em' }}>
                    GSD: {(altM * 0.0000004).toFixed(2)}M NIIRS: {Math.max(2, Math.min(9, 9 - altM / 500)).toFixed(1)}
                </div>
                <div style={{ fontSize: 9, color: 'rgba(0,255,136,0.45)', letterSpacing: '0.1em' }}>
                    ALT: {altM}M SUN: -{(20 + Math.abs(info.lat * 0.4)).toFixed(1)}° EL
                </div>
            </div>

            {/* ── Scanning line animation ── */}
            <div style={{
                position: 'absolute',
                top: 0, left: 0, right: 0,
                height: '100%',
                background: 'linear-gradient(to bottom, transparent 0%, rgba(0,255,136,0.025) 49%, rgba(0,255,136,0.07) 50%, rgba(0,255,136,0.025) 51%, transparent 100%)',
                animation: 'panopticScan 4s linear infinite',
                pointerEvents: 'none',
            }} />

            {/* ── CSS keyframes injected ── */}
            <style>{`
                @keyframes panopticScan {
                    0%   { transform: translateY(-100%); }
                    100% { transform: translateY(100%); }
                }
            `}</style>

            {/* ── Centre crosshair ── */}
            <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%,-50%)' }}>
                <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
                    <line x1="0" y1="20" x2="14" y2="20" stroke="rgba(0,255,136,0.3)" strokeWidth="0.8" />
                    <line x1="26" y1="20" x2="40" y2="20" stroke="rgba(0,255,136,0.3)" strokeWidth="0.8" />
                    <line x1="20" y1="0" x2="20" y2="14" stroke="rgba(0,255,136,0.3)" strokeWidth="0.8" />
                    <line x1="20" y1="26" x2="20" y2="40" stroke="rgba(0,255,136,0.3)" strokeWidth="0.8" />
                    <circle cx="20" cy="20" r="4" stroke="rgba(0,255,136,0.25)" strokeWidth="0.8" />
                </svg>
            </div>
        </div>
    );
};
