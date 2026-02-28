import React from 'react';

interface ToggleButtonProps {
    label: string;
    isActive: boolean;
    onClick: () => void;
}

export const ToggleButton: React.FC<ToggleButtonProps> = ({ label, isActive, onClick }) => {
    return (
        <button
            className={`relative px-4 py-2 font-mono text-xs uppercase tracking-widest border transition-all duration-300 rounded overflow-hidden flex items-center justify-between ${isActive
                    ? 'bg-cyan-900/40 border-cyan-400 text-cyan-50 shadow-[0_0_15px_rgba(0,255,255,0.4)]'
                    : 'bg-transparent border-white/10 text-white/60 hover:border-cyan-400/50 hover:text-white'
                }`}
            onClick={onClick}
        >
            <span className="z-10">{label}</span>
            <div className={`w-2 h-2 rounded-full z-10 transition-colors duration-300 ${isActive ? 'bg-cyan-400 shadow-[0_0_8px_#0ff]' : 'bg-white/20'}`} />
        </button>
    );
};
