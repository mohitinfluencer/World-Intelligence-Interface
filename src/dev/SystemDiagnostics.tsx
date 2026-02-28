import React, { useState, useEffect } from 'react';
import { SystemBus, useSystemState } from '../core/SystemBus';
import { Activity, Server, Cpu, Database } from 'lucide-react';

export const SystemDiagnostics: React.FC = () => {
    const [isVisible, setIsVisible] = useState(false);
    const [memoryEst, setMemoryEst] = useState(0);
    const [latency, setLatency] = useState(0);

    const perfState = useSystemState(SystemBus.state.performanceState);
    const networkStatus = useSystemState(SystemBus.state.networkStatus);
    const renderTier = useSystemState(SystemBus.state.renderTier);
    const healthState = useSystemState(SystemBus.state.healthState);

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'd') {
                e.preventDefault();
                setIsVisible(prev => !prev);
            }
        };

        window.addEventListener('keydown', handleKeyDown);

        // Mock latency simulation based on connection 
        const interval = setInterval(() => {
            if (networkStatus === 'connected') {
                setLatency(Math.floor(20 + Math.random() * 40));
            } else {
                setLatency(999);
            }

            // Very rough memory estimate from browser performance API (Chrome only usually)
            const perf = (performance as any).memory;
            if (perf) {
                setMemoryEst(Math.round(perf.usedJSHeapSize / 1024 / 1024));
            } else {
                setMemoryEst(Math.round(150 + (perfState.entities * 0.05)));
            }
        }, 1000);

        return () => {
            window.removeEventListener('keydown', handleKeyDown);
            clearInterval(interval);
        };
    }, [networkStatus, perfState.entities]);

    if (!isVisible) return null;

    return (
        <div className="absolute top-20 right-6 z-50 w-80 bg-black/90 backdrop-blur-xl border border-cyan-500/50 rounded-lg p-4 font-mono text-[10px] text-white shadow-[0_0_20px_rgba(0,255,255,0.1)]">
            <div className="flex justify-between items-center border-b border-cyan-500/30 pb-2 mb-3">
                <div className="flex items-center gap-2">
                    <Activity size={14} className="text-cyan-400" />
                    <span className="font-bold text-cyan-400 uppercase tracking-widest text-xs">Sys Diagnostics</span>
                </div>
                <div className={`px-2 py-0.5 rounded text-black font-bold uppercase ${healthState === 'green' ? 'bg-green-400' : healthState === 'yellow' ? 'bg-yellow-400' : 'bg-red-500 animate-pulse'}`}>
                    {healthState}
                </div>
            </div>

            <div className="space-y-3">
                <div className="flex justify-between items-center">
                    <div className="flex gap-2 items-center text-white/50"><Cpu size={12} /> Render Tier</div>
                    <span className="text-cyan-300 uppercase">{renderTier}</span>
                </div>

                <div className="flex justify-between items-center">
                    <div className="flex gap-2 items-center text-white/50"><Activity size={12} /> Frame Rate (fps)</div>
                    <span className={perfState.level === 'optimal' ? 'text-green-400' : 'text-red-400'}>{perfState.fps}</span>
                </div>

                <div className="flex justify-between items-center">
                    <div className="flex gap-2 items-center text-white/50"><Database size={12} /> Live Entities</div>
                    <span className="text-orange-400">{perfState.entities.toLocaleString()}</span>
                </div>

                <div className="flex justify-between items-center">
                    <div className="flex gap-2 items-center text-white/50"><Server size={12} /> Memory Est.</div>
                    <span className="text-purple-400">{memoryEst} MB</span>
                </div>

                <div className="flex justify-between items-center">
                    <div className="flex gap-2 items-center text-white/50"><Activity size={12} /> Net Latency</div>
                    <span className={latency > 150 ? 'text-red-400' : 'text-green-400'}>{latency} ms</span>
                </div>

                <div className="mt-3 pt-3 border-t border-cyan-500/20 text-white/30 text-[9px] text-center">
                    Press CTRL+SHIFT+D to hide
                </div>
            </div>
        </div>
    );
};
