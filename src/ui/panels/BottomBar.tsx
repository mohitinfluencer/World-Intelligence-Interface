import React from 'react';
import { GlassCard } from '../components/GlassCard';
import { CAMERA_PRESETS } from '../../config/cameraPresets';
import { LocateFixed } from 'lucide-react';
import * as Cesium from 'cesium';

interface BottomBarProps {
    onLocationSelect: (dest: Cesium.Cartesian3, orientation: any) => void;
}

export const BottomBar: React.FC<BottomBarProps> = ({ onLocationSelect }) => {
    return (
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-10 w-full max-w-2xl px-8">
            <GlassCard className="flex-row items-center justify-between !py-2 !px-4 backdrop-blur-md">
                <div className="flex items-center gap-3 border-r border-white/20 pr-4">
                    <LocateFixed size={18} className="text-cyan-400 animate-pulse" />
                    <span className="text-[10px] text-white/50 tracking-[0.2em] font-bold">AQUISITION MODE</span>
                </div>

                <div className="flex items-center gap-1 flex-1 px-4 justify-around">
                    {CAMERA_PRESETS.map((preset) => (
                        <button
                            key={preset.id}
                            onClick={() => onLocationSelect(preset.destination, preset.orientation)}
                            className="text-white/60 text-xs font-mono tracking-widest px-4 py-2 rounded transition-all duration-300 hover:bg-cyan-900/30 hover:text-cyan-400 hover:shadow-[0_0_15px_rgba(0,255,255,0.2)] focus:outline-none"
                        >
                            [ {preset.name.toUpperCase()} ]
                        </button>
                    ))}
                </div>
            </GlassCard>
        </div>
    );
};
