import React, { useEffect, useRef, useState } from 'react';
import { type CCTVCamera } from './CCTVData';

interface CCTVStreamProps {
    camera: CCTVCamera;
}

// City imagery via Picsum — seeded by city name for consistency, no API key, no CORS
const getCityImageUrl = (city: string): string =>
    `https://picsum.photos/seed/${encodeURIComponent(city.toLowerCase().replace(/\s/g, ''))}/640/360`;

export const CCTVStream: React.FC<CCTVStreamProps> = ({ camera }) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const bgImgRef = useRef<HTMLImageElement | null>(null);
    const frameRef = useRef<number | null>(null);
    const frameCount = useRef(0);
    const [phase, setPhase] = useState<'connecting' | 'live'>('connecting');

    // Load city background image
    useEffect(() => {
        setPhase('connecting');
        frameCount.current = 0;
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.src = getCityImageUrl(camera.city);
        bgImgRef.current = img;

        // Show live feed after 1.5s regardless of image status
        const timer = setTimeout(() => setPhase('live'), 1500);
        img.onload = () => { clearTimeout(timer); setPhase('live'); };
        img.onerror = () => { clearTimeout(timer); setPhase('live'); }; // still show canvas

        return () => clearTimeout(timer);
    }, [camera.id]);

    // Canvas rendering loop
    useEffect(() => {
        if (phase !== 'live') return;
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const W = canvas.width;  // 320
        const H = canvas.height; // 180

        const render = () => {
            const fc = frameCount.current++;
            ctx.clearRect(0, 0, W, H);

            // ── City background ──
            const img = bgImgRef.current;
            if (img && img.complete && img.naturalWidth > 0) {
                try {
                    ctx.save();
                    ctx.filter = 'grayscale(25%) brightness(0.85) contrast(1.1)';
                    ctx.drawImage(img, 0, 0, W, H);
                    ctx.restore();
                } catch {
                    drawFallback(ctx, W, H);
                }
            } else {
                drawFallback(ctx, W, H);
            }

            // ── Green surveillance tint overlay ──
            ctx.fillStyle = 'rgba(0, 30, 0, 0.22)';
            ctx.fillRect(0, 0, W, H);

            // ── CRT Scanlines ──
            for (let y = 0; y < H; y += 3) {
                ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
                ctx.fillRect(0, y, W, 1);
            }

            // ── Grain/Static noise ──
            for (let i = 0; i < 600; i++) {
                const nx = Math.random() * W;
                const ny = Math.random() * H;
                const brightness = Math.random() * 0.06;
                ctx.fillStyle = `rgba(0,255,80,${brightness})`;
                ctx.fillRect(nx, ny, 1, 1);
            }

            // ── Occasional signal "glitch" horizontal line ──
            if (Math.random() < 0.04) {
                const gy = Math.random() * H;
                const gH = 1 + Math.random() * 3;
                ctx.fillStyle = `rgba(0,255,100,${Math.random() * 0.06})`;
                ctx.fillRect(0, gy, W, gH);
            }

            // ── Vignette edges ──
            const vignette = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.85);
            vignette.addColorStop(0, 'rgba(0,0,0,0)');
            vignette.addColorStop(1, 'rgba(0,0,0,0.55)');
            ctx.fillStyle = vignette;
            ctx.fillRect(0, 0, W, H);

            // ── Grid overlay ──
            ctx.strokeStyle = 'rgba(0,255,80,0.04)';
            ctx.lineWidth = 0.5;
            for (let x = 0; x < W; x += 32) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
            for (let y = 0; y < H; y += 32) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

            // ── Targeting crosshair ──
            const cx = W / 2 + Math.sin(fc * 0.008) * 3;
            const cy = H / 2 + Math.cos(fc * 0.006) * 2;
            ctx.strokeStyle = 'rgba(0,255,100,0.35)';
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.moveTo(cx - 18, cy); ctx.lineTo(cx + 18, cy);
            ctx.moveTo(cx, cy - 18); ctx.lineTo(cx, cy + 18);
            ctx.stroke();
            // Corner brackets
            ctx.strokeStyle = 'rgba(0,255,100,0.5)';
            ctx.lineWidth = 1;
            for (const [sx, sy, ex1, ey1, ex2, ey2] of [
                [cx - 22, cy - 22, cx - 22, cy - 10, cx - 10, cy - 22],
                [cx + 22, cy - 22, cx + 22, cy - 10, cx + 10, cy - 22],
                [cx - 22, cy + 22, cx - 22, cy + 10, cx - 10, cy + 22],
                [cx + 22, cy + 22, cx + 22, cy + 10, cx + 10, cy + 22],
            ] as number[][]) {
                ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex1, ey1); ctx.stroke();
                ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex2, ey2); ctx.stroke();
            }
            ctx.strokeStyle = 'rgba(0,255,100,0.12)';
            ctx.lineWidth = 0.5;
            ctx.beginPath();
            ctx.arc(cx, cy, 28, 0, Math.PI * 2);
            ctx.stroke();

            // ── HUD telemetry ──
            ctx.font = '8px "JetBrains Mono", monospace';
            ctx.fillStyle = 'rgba(0,255,100,0.75)';
            const now = new Date();

            // Top left
            ctx.fillText(`CAM-${camera.id.substring(0, 10).toUpperCase()}`, 6, 12);
            ctx.fillText(`HDG:${camera.heading}° FOV:${camera.fov}°`, 6, 24);
            ctx.fillStyle = 'rgba(0,255,100,0.5)';
            ctx.fillText(camera.city.toUpperCase(), 6, 36);

            // Bottom left
            ctx.fillStyle = 'rgba(0,255,100,0.7)';
            ctx.fillText(now.toISOString().replace('T', ' ').substring(0, 19) + 'Z', 6, H - 14);
            ctx.fillStyle = 'rgba(0,255,100,0.4)';
            ctx.fillText(`LAT:${camera.lat.toFixed(4)} LON:${camera.lon.toFixed(4)}`, 6, H - 4);

            // Top right: LIVE indicator (blinking)
            if (Math.floor(fc / 25) % 2 === 0) {
                ctx.fillStyle = 'rgba(255,50,50,0.9)';
                ctx.beginPath();
                ctx.arc(W - 14, 10, 4, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.fillStyle = 'rgba(255,100,100,0.8)';
            ctx.font = '7px "JetBrains Mono", monospace';
            ctx.fillText('LIVE', W - 32, 14);

            // Bottom right: Signal bars
            const bars = 3 + Math.floor(Math.sin(fc * 0.04) * 1.2);
            for (let b = 0; b < 5; b++) {
                const bH = 3 + b * 2;
                ctx.fillStyle = b < bars ? 'rgba(0,255,100,0.85)' : 'rgba(0,255,100,0.15)';
                ctx.fillRect(W - 36 + b * 7, H - 4 - bH, 5, bH);
            }

            // ── Frame dropout simulation (rare) ──
            if (Math.random() < 0.008) {
                ctx.fillStyle = 'rgba(0,255,100,0.03)';
                ctx.fillRect(0, Math.random() * H, W, 1 + Math.random() * 2);
            }

            frameRef.current = requestAnimationFrame(render);
        };

        frameRef.current = requestAnimationFrame(render);
        return () => {
            if (frameRef.current) cancelAnimationFrame(frameRef.current);
        };
    }, [phase, camera]);

    return (
        <div style={{ width: '100%', background: '#010a01', position: 'relative' }}>
            {phase === 'connecting' && (
                <div style={{
                    width: '100%', paddingBottom: '56.25%', position: 'relative',
                    background: 'linear-gradient(135deg, #010a01 0%, #001a00 100%)'
                }}>
                    <div style={{
                        position: 'absolute', inset: 0,
                        display: 'flex', flexDirection: 'column',
                        alignItems: 'center', justifyContent: 'center', gap: 8
                    }}>
                        <div style={{
                            width: 36, height: 36, border: '1.5px solid rgba(0,255,100,0.4)',
                            borderTopColor: 'rgba(0,255,100,0.9)',
                            borderRadius: '50%',
                            animation: 'spin 1s linear infinite'
                        }} />
                        <div style={{ color: '#00ff64', fontSize: 8, fontFamily: 'JetBrains Mono', letterSpacing: '0.25em' }}>
                            ESTABLISHING LINK...
                        </div>
                        <div style={{ color: 'rgba(0,255,100,0.4)', fontSize: 7, fontFamily: 'JetBrains Mono' }}>
                            {camera.name.toUpperCase()}
                        </div>
                    </div>
                </div>
            )}
            {phase === 'live' && (
                <canvas
                    ref={canvasRef}
                    width={320}
                    height={180}
                    style={{ width: '100%', display: 'block' }}
                />
            )}
        </div>
    );
};

// Fallback cityscape drawing when image fetch fails
function drawFallback(ctx: CanvasRenderingContext2D, W: number, H: number) {
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#010d01');
    grad.addColorStop(1, '#001200');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Simple city skyline silhouette
    const buildings = [
        { x: 0, w: 20, h: 80 }, { x: 22, w: 15, h: 60 }, { x: 39, w: 25, h: 110 },
        { x: 66, w: 18, h: 70 }, { x: 86, w: 30, h: 95 }, { x: 118, w: 12, h: 55 },
        { x: 132, w: 20, h: 130 }, { x: 154, w: 16, h: 75 }, { x: 172, w: 28, h: 90 },
        { x: 202, w: 14, h: 65 }, { x: 218, w: 22, h: 105 }, { x: 242, w: 18, h: 80 },
        { x: 262, w: 30, h: 120 }, { x: 294, w: 20, h: 70 }, { x: 316, w: 4, h: 85 },
    ];
    ctx.fillStyle = '#030f03';
    buildings.forEach(b => ctx.fillRect(b.x, H - b.h, b.w, b.h));

    // Window lights
    ctx.fillStyle = 'rgba(0,255,80,0.25)';
    for (let i = 0; i < 60; i++) {
        const bld = buildings[Math.floor(Math.random() * buildings.length)];
        const wx = bld.x + 2 + Math.random() * (bld.w - 5);
        const wy = H - bld.h + 5 + Math.random() * (bld.h - 15);
        ctx.fillRect(wx, wy, 2, 2);
    }

    // Ground
    ctx.fillStyle = '#020c02';
    ctx.fillRect(0, H - 10, W, 10);
}
