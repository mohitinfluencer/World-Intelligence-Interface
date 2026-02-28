import React from 'react';
import { GlassCard } from '../components/GlassCard';
import { motion, AnimatePresence } from 'framer-motion';

export interface InfoCardData {
    id: string;
    type: string;
    callsign: string;
    speed: number;
    altitude: number;
    heading: number;
    x: number;
    y: number;
}

interface InfoCardProps {
    data: InfoCardData | null;
    onClose: () => void;
}

export const InfoCard: React.FC<InfoCardProps> = ({ data, onClose }) => {
    return (
        <AnimatePresence>
            {data && (
                <motion.div
                    initial={{ opacity: 0, scale: 0.9, y: 10 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.9, y: -10 }}
                    transition={{ duration: 0.3, ease: 'easeOut' }}
                    className="absolute z-50 pointer-events-auto"
                    style={{ left: data.x + 20, top: data.y - 40 }}
                >
                    <GlassCard className="!p-4 min-w-[200px] shadow-[0_0_20px_#0ff3]">
                        <div className="flex justify-between items-center mb-2 pb-2 border-b border-cyan-400/30">
                            <span className="text-[10px] text-cyan-400 font-bold tracking-widest">{data.type.toUpperCase()} // TRACKING</span>
                            <button onClick={onClose} className="text-white/50 hover:text-white">✕</button>
                        </div>
                        <h3 className="text-lg font-bold text-white mb-3 shadow-cyan-500 text-shadow-glow">{data.callsign}</h3>

                        <div className="flex flex-col gap-1.5 text-xs text-white/70">
                            <div className="flex justify-between">
                                <span className="text-white/40">ALTITUDE</span>
                                <span className="font-mono text-cyan-50">{Math.round(data.altitude)} m</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-white/40">SPEED</span>
                                <span className="font-mono text-cyan-50">{Math.round(data.speed)} m/s</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-white/40">HEADING</span>
                                <span className="font-mono text-cyan-50">{Math.round(data.heading)}°</span>
                            </div>
                        </div>
                    </GlassCard>
                </motion.div>
            )}
        </AnimatePresence>
    );
};
