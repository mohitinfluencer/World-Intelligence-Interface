import React, { useEffect, useRef, useState } from 'react';
import { type CCTVCamera } from './CCTVData';

interface CCTVStreamProps {
    camera: CCTVCamera;
}

// High-res city images via Picsum — seeded by city, no CORS issues on canvas
const CITY_SEEDS: Record<string, string> = {
    'Austin': '1004',
    'New York': '1011',
    'London': '1019',
    'Tokyo': '1029',
    'San Francisco': '1037',
    'Dubai': '1043',
    'Paris': '1050',
    'Washington DC': '1058',
};

export const CCTVStream: React.FC<CCTVStreamProps> = ({ camera }) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const bgImgRef = useRef<HTMLImageElement | null>(null);
    const bgImg2Ref = useRef<HTMLImageElement | null>(null); // secondary scene
    const frameRef = useRef<number | null>(null);
    const frameCount = useRef(0);
    const panPhaseRef = useRef(Math.random() * Math.PI * 2); // randomize startup phase
    const [phase, setPhase] = useState<'connecting' | 'live'>('connecting');

    useEffect(() => {
        setPhase('connecting');
        frameCount.current = 0;
        panPhaseRef.current = Math.random() * Math.PI * 2;

        const seed = CITY_SEEDS[camera.city] ?? '1060';
        const seed2 = String(Number(seed) + 7);

        // Load two city images — we'll cross-dissolve between them
        const img1 = new Image();
        const img2 = new Image();
        img1.crossOrigin = 'anonymous';
        img2.crossOrigin = 'anonymous';
        // Use 1280×720 so we have room to pan
        img1.src = `https://picsum.photos/seed/${seed}/1280/720`;
        img2.src = `https://picsum.photos/seed/${seed2}/1280/720`;

        bgImgRef.current = img1;
        bgImg2Ref.current = img2;

        // Go live after 1.2 s regardless of load state
        const timer = setTimeout(() => setPhase('live'), 1200);
        img1.onload = () => { clearTimeout(timer); setPhase('live'); };
        img1.onerror = () => { clearTimeout(timer); setPhase('live'); };

        return () => clearTimeout(timer);
    }, [camera.id]);

    useEffect(() => {
        if (phase !== 'live') return;
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const W = canvas.width;   // 320
        const H = canvas.height;  // 180

        // ── Reusable noise buffer ──
        const noiseCanvas = document.createElement('canvas');
        noiseCanvas.width = W;
        noiseCanvas.height = H;
        const nCtx = noiseCanvas.getContext('2d')!;

        const render = () => {
            const fc = frameCount.current++;
            const t = fc * 0.016; // ~time in seconds at 60fps
            const ph = panPhaseRef.current;

            // ── 1. Pan / zoom offset (smooth PTZ motion) ──
            const panX = Math.sin(t * 0.07 + ph) * 130 + Math.sin(t * 0.19 + ph) * 40;
            const panY = Math.cos(t * 0.05 + ph * 1.3) * 70 + Math.cos(t * 0.13 + ph) * 25;
            const zoom = 1.0 + Math.sin(t * 0.04 + ph * 0.7) * 0.08; // gentle zoom 0.92 – 1.08×
            const srcW = Math.round(W / zoom);
            const srcH = Math.round(H / zoom);
            const srcX = Math.max(0, Math.min(1280 - srcW, 640 + panX - srcW / 2));
            const srcY = Math.max(0, Math.min(720 - srcH, 360 + panY - srcH / 2));

            // ── 2. Draw background ──
            ctx.clearRect(0, 0, W, H);

            const img1 = bgImgRef.current;
            const img2 = bgImg2Ref.current;
            const ready1 = img1 && img1.complete && img1.naturalWidth > 0;
            const ready2 = img2 && img2.complete && img2.naturalWidth > 0;

            // Cross-dissolve between the two images every 14 seconds
            const cycleLen = 14 * 60; // frames
            const cyclePos = fc % cycleLen;
            const fadeLen = 60; // 1-second dissolve
            const inFade = cyclePos < fadeLen;
            const afterFade = fc % cycleLen >= (cycleLen - fadeLen);

            const img = (Math.floor(fc / cycleLen) % 2 === 0) ? img1 : img2;
            const img_next = (Math.floor(fc / cycleLen) % 2 === 0) ? img2 : img1;

            ctx.save();
            ctx.filter = 'grayscale(20%) brightness(0.82) contrast(1.12) saturate(0.7)';

            if (ready1 || ready2) {
                try {
                    if (img && img.complete && img.naturalWidth > 0) {
                        ctx.globalAlpha = 1;
                        ctx.drawImage(img, srcX, srcY, srcW, srcH, 0, 0, W, H);
                    }
                    // Cross-dissolve overlay
                    if ((inFade || afterFade) && img_next && img_next.complete && img_next.naturalWidth > 0) {
                        const alpha = inFade ? cyclePos / fadeLen : (cycleLen - cyclePos) / fadeLen;
                        ctx.globalAlpha = alpha;
                        ctx.drawImage(img_next, srcX, srcY, srcW, srcH, 0, 0, W, H);
                    }
                } catch { drawFallback(ctx, W, H, t); }
            } else {
                drawFallback(ctx, W, H, t);
            }
            ctx.restore();

            // ── 3. Green surveillance tint ──
            ctx.fillStyle = 'rgba(0, 28, 6, 0.28)';
            ctx.fillRect(0, 0, W, H);

            // ── 4. Vignette ──
            const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.25, W / 2, H / 2, H * 0.9);
            vg.addColorStop(0, 'rgba(0,0,0,0)');
            vg.addColorStop(1, 'rgba(0,0,0,0.6)');
            ctx.fillStyle = vg;
            ctx.fillRect(0, 0, W, H);

            // ── 5. CRT Scanlines ──
            for (let y = 0; y < H; y += 3) {
                ctx.fillStyle = 'rgba(0,0,0,0.18)';
                ctx.fillRect(0, y, W, 1);
            }

            // ── 6. Grain/Noise (redraw each frame for animation) ──
            nCtx.clearRect(0, 0, W, H);
            const nImgData = nCtx.createImageData(W, H);
            const nData = nImgData.data;
            for (let i = 0; i < nData.length; i += 4) {
                const v = (Math.random() * 2 - 1) * 28;
                nData[i] = Math.max(0, v > 0 ? v : 0);         // R
                nData[i + 1] = Math.max(0, v > 0 ? v * 1.3 : 0);   // G (green bias)
                nData[i + 2] = 0;                                    // B
                nData[i + 3] = Math.random() * 60;                  // Alpha
            }
            nCtx.putImageData(nImgData, 0, 0);
            ctx.drawImage(noiseCanvas, 0, 0);

            // ── 7. Random horizontal signal-glitch bars ──
            if (Math.random() < 0.06) {
                const gy = Math.random() * H;
                const gh = 1 + Math.random() * 4;
                ctx.fillStyle = `rgba(0,255,80,${0.02 + Math.random() * 0.06})`;
                ctx.fillRect(0, gy, W, gh);
            }
            // Occasional full-width bright "magnetic interference" stripe
            if (Math.random() < 0.008) {
                const gy = Math.random() * H;
                ctx.fillStyle = `rgba(0,255,80,${0.04 + Math.random() * 0.08})`;
                ctx.fillRect(0, gy, W, 1 + Math.random() * 2);
                // Shift a small section horizontally
                const sliceY = Math.floor(gy);
                const sliceH2 = Math.min(3, H - sliceY);
                if (sliceH2 > 0) {
                    const shiftAmt = (Math.random() - 0.5) * 12;
                    const sliceData = ctx.getImageData(0, sliceY, W, sliceH2);
                    ctx.putImageData(sliceData, shiftAmt, sliceY);
                }
            }

            // ── 8. Subtle crosshair with slow drift ──
            const cxOff = Math.sin(t * 0.11 + ph) * 5;
            const cyOff = Math.cos(t * 0.09 + ph) * 3;
            const cx2 = W / 2 + cxOff;
            const cy2 = H / 2 + cyOff;

            ctx.strokeStyle = 'rgba(0,255,100,0.28)';
            ctx.lineWidth = 0.8;
            ctx.beginPath(); ctx.moveTo(cx2 - 22, cy2); ctx.lineTo(cx2 + 22, cy2); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(cx2, cy2 - 14); ctx.lineTo(cx2, cy2 + 14); ctx.stroke();

            // Corner brackets
            ctx.strokeStyle = 'rgba(0,255,100,0.45)';
            ctx.lineWidth = 1;
            const bSize = 8;
            [[cx2 - 24, cy2 - 16], [cx2 + 24, cy2 - 16], [cx2 - 24, cy2 + 16], [cx2 + 24, cy2 + 16]].forEach(([bx, by], i) => {
                const hDir = i % 2 === 0 ? bSize : -bSize;
                const vDir = i < 2 ? bSize : -bSize;
                ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + hDir, by); ctx.stroke();
                ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx, by + vDir); ctx.stroke();
            });

            ctx.strokeStyle = 'rgba(0,255,100,0.10)';
            ctx.lineWidth = 0.5;
            ctx.beginPath(); ctx.arc(cx2, cy2, 26, 0, Math.PI * 2); ctx.stroke();

            // ── 9. HUD text ──
            ctx.font = '8px "JetBrains Mono", monospace';
            const now = new Date();
            const utcStr = now.toISOString().replace('T', ' ').substring(0, 19) + 'Z';

            // Top-left
            ctx.fillStyle = 'rgba(0,255,100,0.80)';
            ctx.fillText(`CAM-${camera.id.substring(0, 9).toUpperCase()}`, 5, 12);
            ctx.fillStyle = 'rgba(0,255,100,0.55)';
            ctx.fillText(`HDG:${camera.heading}° FOV:${camera.fov}°`, 5, 23);
            ctx.fillStyle = 'rgba(0,255,100,0.35)';
            ctx.fillText(camera.city.toUpperCase(), 5, 34);

            // Bottom-left: timestamp + coords
            ctx.fillStyle = 'rgba(0,255,100,0.75)';
            ctx.fillText(utcStr, 5, H - 16);
            ctx.fillStyle = 'rgba(0,255,100,0.40)';
            ctx.fillText(`${camera.lat.toFixed(4)}° ${camera.lon.toFixed(4)}°`, 5, H - 5);

            // Top-right: LIVE blinker
            const live = Math.floor(t * 1.5) % 2 === 0;
            if (live) {
                ctx.fillStyle = 'rgba(255,40,40,0.92)';
                ctx.beginPath(); ctx.arc(W - 12, 10, 4, 0, Math.PI * 2); ctx.fill();
            }
            ctx.fillStyle = live ? 'rgba(255,80,80,0.9)' : 'rgba(255,80,80,0.3)';
            ctx.font = '7px "JetBrains Mono", monospace';
            ctx.fillText('● REC', W - 36, 14);
            ctx.font = '8px "JetBrains Mono", monospace';

            // Zoom indicator (top-right below REC)
            ctx.fillStyle = 'rgba(0,255,100,0.45)';
            ctx.fillText(`${(zoom * 4).toFixed(1)}× ZOOM`, W - 52, 26);

            // PTZ indicator
            ctx.fillStyle = 'rgba(0,255,100,0.30)';
            ctx.fillText(`PAN ${panX > 0 ? 'E' : 'W'} TILT ${panY > 0 ? 'D' : 'U'}`, W - 65, 36);

            // Bottom-right: signal bars
            const barLevels = 3 + Math.floor(Math.sin(t * 0.4 + ph) * 1.5);
            for (let b = 0; b < 5; b++) {
                const bh = 3 + b * 2.5;
                ctx.fillStyle = b < barLevels ? 'rgba(0,255,100,0.85)' : 'rgba(0,255,100,0.12)';
                ctx.fillRect(W - 38 + b * 7, H - 5 - bh, 5, bh);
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
                    background: 'linear-gradient(135deg, #010a01 0%, #001800 100%)'
                }}>
                    <div style={{
                        position: 'absolute', inset: 0,
                        display: 'flex', flexDirection: 'column',
                        alignItems: 'center', justifyContent: 'center', gap: 10
                    }}>
                        {/* Pulsing ring */}
                        <div style={{
                            width: 40, height: 40,
                            border: '2px solid rgba(0,255,100,0.3)',
                            borderTopColor: '#00ff64',
                            borderRadius: '50%',
                            animation: 'spin 0.9s linear infinite'
                        }} />
                        <div style={{ color: '#00ff64', fontSize: 8, fontFamily: '"JetBrains Mono", monospace', letterSpacing: '0.22em' }}>
                            ESTABLISHING LINK...
                        </div>
                        <div style={{ color: 'rgba(0,255,100,0.35)', fontSize: 7, fontFamily: '"JetBrains Mono", monospace', textAlign: 'center' }}>
                            {camera.name.toUpperCase()}
                        </div>
                    </div>
                </div>
            )}

            <canvas
                ref={canvasRef}
                width={320}
                height={180}
                style={{ width: '100%', display: phase === 'live' ? 'block' : 'none' }}
            />
        </div>
    );
};

// Animated fallback cityscape (when image load fails)
function drawFallback(ctx: CanvasRenderingContext2D, W: number, H: number, t: number) {
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#010d01');
    grad.addColorStop(1, '#001200');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Animated city lights
    const buildings = [
        { x: 0, w: 20, h: 80 }, { x: 22, w: 15, h: 60 }, { x: 39, w: 25, h: 110 },
        { x: 66, w: 18, h: 70 }, { x: 86, w: 30, h: 95 }, { x: 118, w: 12, h: 55 },
        { x: 132, w: 20, h: 130 }, { x: 154, w: 16, h: 75 }, { x: 172, w: 28, h: 90 },
        { x: 202, w: 14, h: 65 }, { x: 218, w: 22, h: 105 }, { x: 242, w: 18, h: 80 },
        { x: 262, w: 30, h: 120 }, { x: 294, w: 20, h: 70 }, { x: 316, w: 4, h: 85 },
    ];
    ctx.fillStyle = '#030f03';
    buildings.forEach(b => ctx.fillRect(b.x, H - b.h, b.w, b.h));

    // Animated window flicker
    buildings.forEach((b, bi) => {
        for (let r = 0; r < Math.floor(b.h / 10); r++) {
            for (let c = 0; c < Math.floor(b.w / 5); c++) {
                const on = Math.sin(t * 0.5 + bi * 3.7 + r * 1.1 + c * 2.3) > 0.6;
                if (on) {
                    ctx.fillStyle = `rgba(0,255,80,${0.1 + Math.random() * 0.15})`;
                    ctx.fillRect(b.x + 2 + c * 5, H - b.h + 4 + r * 10, 3, 5);
                }
            }
        }
    });
}
