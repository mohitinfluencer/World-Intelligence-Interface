import React from 'react';
import { GlassCard } from '../components/GlassCard';
import { ToggleButton } from '../components/ToggleButton';
import { Terminal, Save, Download, Keyboard } from 'lucide-react';
import { SystemBus } from '../../core/SystemBus';
import { workspaceManager } from '../../user/WorkspaceManager';

interface RightPanelProps {
    crtEnabled: boolean;
    nvgEnabled: boolean;
    trafficDensity: number;
    onCrtToggle: () => void;
    onNvgToggle: () => void;
    onDensityChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

export const RightPanel: React.FC<RightPanelProps> = ({
    crtEnabled, nvgEnabled, trafficDensity,
    onCrtToggle, onNvgToggle, onDensityChange
}) => {
    return (
        <div className="absolute right-6 top-1/2 -translate-y-1/2 z-10 w-64 flex flex-col gap-4">
            <GlassCard>
                <div className="flex items-center gap-2 border-b border-white/10 pb-3 mb-2">
                    <Terminal size={18} className="text-cyan-400" />
                    <h2 className="text-xs font-bold tracking-widest text-white/80 m-0">VISUAL MODES</h2>
                </div>

                <div className="flex flex-col gap-3">
                    <ToggleButton
                        label="CRT SCANLINES"
                        isActive={crtEnabled}
                        onClick={onCrtToggle}
                    />
                    <ToggleButton
                        label="NIGHT VISION"
                        isActive={nvgEnabled}
                        onClick={onNvgToggle}
                    />
                </div>

                <div className="mt-4 pt-4 border-t border-white/10">
                    <h3 className="text-[10px] text-white/40 mb-3">SYSTEM PARAMETERS</h3>
                    <div className="flex flex-col gap-2">
                        <div className="flex items-center justify-between text-[10px]">
                            <span className="text-white/50">TRAFFIC DENSITY</span>
                            <span className="text-cyan-400">{(trafficDensity * 100).toFixed(0)}%</span>
                        </div>

                        <input
                            type="range"
                            min="0"
                            max="1"
                            step="0.05"
                            value={trafficDensity}
                            onChange={onDensityChange}
                            className="w-full accent-cyan-400 cursor-pointer h-1.5 bg-white/10 rounded-lg appearance-none"
                        />
                    </div>
                </div>

                <div className="mt-4 pt-4 border-t border-white/10">
                    <button
                        onClick={() => {
                            SystemBus.events.emit('runDemoSequence');
                        }}
                        className="w-full py-2 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-400 font-mono text-xs border border-cyan-500/30 rounded shadow-[0_0_10px_#0ff3] transition-all hover:shadow-[0_0_15px_#0ff6]"
                    >
                        CINEMATIC PRESENTATION
                    </button>
                    <div className="flex gap-2 mt-2">
                        <button
                            onClick={() => workspaceManager.savePreset()}
                            className="flex-1 py-1.5 flex items-center justify-center gap-2 bg-white/5 hover:bg-white/10 text-white/70 font-mono text-[10px] border border-white/20 rounded transition-colors"
                        >
                            <Save size={12} /> Save Wksp
                        </button>
                        <button
                            onClick={() => workspaceManager.loadPreset()}
                            className="flex-1 py-1.5 flex items-center justify-center gap-2 bg-white/5 hover:bg-white/10 text-white/70 font-mono text-[10px] border border-white/20 rounded transition-colors"
                        >
                            <Download size={12} /> Load Wksp
                        </button>
                    </div>
                </div>

                <div className="mt-4 p-3 bg-cyan-950/40 border border-cyan-500/20 rounded text-[9px] text-cyan-500/80 flex items-start gap-2">
                    <Keyboard size={12} className="shrink-0 mt-0.5" />
                    <span>Press <b className="text-cyan-300">CTRL+K</b> to open Global Command Palette.<br />Press <b className="text-cyan-300">CTRL+SHIFT+D</b> for Diagnostics.</span>
                </div>
            </GlassCard>
        </div>
    );
};
