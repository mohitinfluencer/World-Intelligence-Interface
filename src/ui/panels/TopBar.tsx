import React, { useState, useEffect } from 'react';
import { GlassCard } from '../components/GlassCard';
import { Wifi, Activity, Plane, Satellite } from 'lucide-react';
import { SystemBus, useSystemState } from '../../core/SystemBus';

export const TopBar: React.FC = () => {
    const [time, setTime] = useState(new Date());
    const [tickerText, setTickerText] = useState('');
    const networkStatus = useSystemState(SystemBus.state.networkStatus);
    const perfState = useSystemState(SystemBus.state.performanceState);
    const demoModeActive = useSystemState(SystemBus.state.demoModeActive);
    const aiNarration = useSystemState(SystemBus.state.aiNarration);
    const healthState = useSystemState(SystemBus.state.healthState);

    useEffect(() => {
        const iv = setInterval(() => setTime(new Date()), 1000);
        const removeDemoHandler = SystemBus.events.on('demoModeText', (text: string) => setTickerText(text));
        return () => {
            clearInterval(iv);
            removeDemoHandler();
        };
    }, []);

    // Determine ticker display text
    const displayText = demoModeActive && tickerText
        ? tickerText
        : aiNarration || 'ORBITAL INTELLIGENCE INTERFACE ONLINE';

    const healthColor = healthState === 'green' ? 'bg-green-400' : healthState === 'yellow' ? 'bg-yellow-400' : 'bg-red-500';

    return (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20 w-[700px] max-w-[95vw] pointer-events-none">
            <GlassCard className="!p-2 flex justify-between items-center bg-black/40 backdrop-blur-xl border-x-cyan-400/50">

                {/* Live UTC Clock + Health LED */}
                <div className="flex items-center gap-2 font-mono text-[11px] text-cyan-200 shrink-0">
                    <div className={`w-2 h-2 rounded-full ${healthColor} shadow-sm`} title={`Health: ${healthState}`} />
                    <span className="text-white/40 mr-1">UTC:</span>
                    {time.toISOString().substring(11, 19)}
                </div>

                {/* Ticker / AI Narration */}
                <div className="flex-1 mx-4 overflow-hidden relative h-4 text-[10px] text-cyan-400 font-mono flex items-center justify-center">
                    <div className="truncate max-w-full">
                        {displayText}
                    </div>
                </div>

                {/* Status Indicators */}
                <div className="flex items-center gap-3 text-[10px] shrink-0">
                    {/* Entity counts */}
                    <div className="flex items-center gap-1" title="Live entities">
                        <Plane size={10} className="text-cyan-400" />
                        <Satellite size={10} className="text-cyan-400" />
                        <span className={perfState.entities > 0 ? 'text-white' : 'text-red-400'}>
                            {perfState.entities}
                        </span>
                    </div>

                    {/* FPS */}
                    <div className="flex items-center gap-1" title="Frames per second">
                        <Activity size={12} className={perfState.level === 'optimal' ? 'text-green-400' : 'text-orange-400'} />
                        <span className={perfState.level === 'optimal' ? 'text-white' : 'text-orange-400'}>{perfState.fps}Hz</span>
                    </div>

                    {/* Network */}
                    <div className="flex items-center gap-1" title="Network uplink">
                        <Wifi size={12} className={networkStatus === 'connected' ? 'text-cyan-400' : 'text-red-400'} />
                        <span className={networkStatus === 'connected' ? 'text-white' : 'text-red-400'}>
                            {networkStatus === 'connected' ? 'LIVE' : networkStatus.toUpperCase()}
                        </span>
                        <div className={`w-1.5 h-1.5 rounded-full ${networkStatus === 'connected' ? 'bg-cyan-400 animate-pulse' : 'bg-red-500'}`}
                            style={{ boxShadow: networkStatus === 'connected' ? '0 0 5px #0ff' : '0 0 5px #f00' }} />
                    </div>
                </div>
            </GlassCard>
        </div>
    );
};
