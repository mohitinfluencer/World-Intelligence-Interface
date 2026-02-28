import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

export const BootSequence: React.FC = () => {
    const [phase, setPhase] = useState<number>(0);

    useEffect(() => {
        const sequence = async () => {
            await new Promise(r => setTimeout(r, 600));
            setPhase(1);
            await new Promise(r => setTimeout(r, 900));
            setPhase(2);
            await new Promise(r => setTimeout(r, 700));
            setPhase(3);
            await new Promise(r => setTimeout(r, 500));
            setPhase(4);
            await new Promise(r => setTimeout(r, 400));
            setPhase(5);
        };
        sequence();
    }, []);

    if (phase === 5) return null;

    const bootLines = [
        { label: 'CESIUM KERNEL', phase: 1 },
        { label: 'SPATIAL ENGINE', phase: 2 },
        { label: 'INTELLIGENCE FUSION', phase: 3 },
        { label: 'GLOBAL UPLINK', phase: 4 },
    ];

    return (
        <AnimatePresence>
            <motion.div
                initial={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-[1000] bg-[#030508] text-cyan-400 flex flex-col items-center justify-center overflow-hidden"
                style={{ fontFamily: "'JetBrains Mono', monospace" }}
            >
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_0%,rgba(0,0,0,0.9)_100%)] pointer-events-none" />

                {/* Scanline */}
                <motion.div
                    animate={{ y: ['-100vh', '100vh'] }}
                    transition={{ repeat: Infinity, duration: 2.5, ease: "linear" }}
                    className="absolute inset-x-0 h-2 bg-cyan-500/5 shadow-[0_0_15px_#0ff3]"
                />

                <div className="z-10 w-96 max-w-[80vw]">
                    <motion.div
                        initial={{ scale: 0.85, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ duration: 0.6 }}
                        className="mb-10 text-center"
                    >
                        <h1 className="text-2xl tracking-[0.5em] font-bold text-white/90 drop-shadow-[0_0_15px_rgba(0,229,255,0.3)]">
                            WORLDVIEW
                        </h1>
                        <div className="text-[8px] tracking-[0.5em] text-white/20 mt-2">NO PLACE LEFT BEHIND</div>
                        <div className="text-[9px] tracking-[0.2em] text-cyan-500/40 mt-1">v3.0.0 — PANOPTIC SYSTEMS</div>
                    </motion.div>

                    <div className="space-y-2.5 text-[10px] tracking-[0.2em] uppercase">
                        {bootLines.map(line => (
                            <motion.div
                                key={line.label}
                                initial={{ opacity: 0, x: -10 }}
                                animate={{ opacity: 1, x: 0 }}
                                transition={{ delay: line.phase * 0.15, duration: 0.3 }}
                                className="flex justify-between items-center"
                            >
                                <span className="text-white/50">{line.label}</span>
                                <span className={phase >= line.phase ? 'text-green-400' : 'text-white/15'}>
                                    {phase >= line.phase ? '● ONLINE' : '○ ...'}
                                </span>
                            </motion.div>
                        ))}
                    </div>

                    <div className="mt-8 h-0.5 w-full bg-white/5 rounded overflow-hidden">
                        <motion.div
                            className="h-full bg-gradient-to-r from-cyan-500 to-cyan-400"
                            style={{ boxShadow: '0 0 10px rgba(0,229,255,0.5)' }}
                            initial={{ width: "0%" }}
                            animate={{ width: `${(phase / 4) * 100}%` }}
                            transition={{ duration: 0.25 }}
                        />
                    </div>

                    <div className="text-center text-[8px] tracking-[0.3em] text-white/15 mt-4">
                        TOP SECRET // SI-TK // NOFORN
                    </div>
                </div>
            </motion.div>
        </AnimatePresence>
    );
};
