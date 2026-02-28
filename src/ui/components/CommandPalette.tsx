import React, { useState, useEffect, useRef } from 'react';
import { Search } from 'lucide-react';
import { SystemBus } from '../../core/SystemBus';
import { entityManager } from '../../core/EntityManager';
import * as Cesium from 'cesium';

export const CommandPalette: React.FC = () => {
    const [isOpen, setIsOpen] = useState(false);
    const [query, setQuery] = useState('');
    const inputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.ctrlKey && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                setIsOpen(prev => !prev);
            }
            if (e.key === 'Escape' && isOpen) {
                setIsOpen(false);
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isOpen]);

    useEffect(() => {
        if (isOpen && inputRef.current) {
            inputRef.current.focus();
        }
    }, [isOpen]);

    if (!isOpen) return null;

    const allFlights = entityManager.getAllEntities().filter(e => e.type === 'flight');
    const allSats = entityManager.getAllEntities().filter(e => e.type === 'satellite');

    const results = [...allFlights, ...allSats].filter(e => {
        const callsign = e.entity.properties?.callsign?.getValue(Cesium.JulianDate.now()) || '';
        return callsign.toLowerCase().includes(query.toLowerCase()) || e.id.toLowerCase().includes(query.toLowerCase());
    }).slice(0, 10); // Limit to 10 results

    const handleSelect = (id: string, _type: string) => {
        SystemBus.events.emit('spatialSearchJump', id);
        SystemBus.state.focusedEntityId.set(id);
        SystemBus.state.cameraMode.set('follow');
        SystemBus.state.aiNarration.set(`Command overriding spatial track. Locking target ID: ${id}.`);
        setIsOpen(false);
        setQuery('');
    };

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm">
            <div className="w-full max-w-xl bg-black/90 border border-cyan-500/50 rounded-lg shadow-[0_0_30px_rgba(0,255,255,0.1)] overflow-hidden">

                {/* Search Header */}
                <div className="flex items-center px-4 py-3 border-b border-cyan-500/30">
                    <Search className="text-cyan-400 mr-3" size={18} />
                    <input
                        ref={inputRef}
                        type="text"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Search IDs, flights, coordinates (Ctrl+K to close)"
                        className="w-full bg-transparent text-white font-mono text-sm outline-none placeholder:text-white/30"
                    />
                    <div className="bg-cyan-500/20 px-2 py-0.5 rounded text-[10px] font-mono text-cyan-400">ESC</div>
                </div>

                {/* Results Area */}
                <div className="max-h-80 overflow-y-auto">
                    {query.length > 0 && results.length === 0 && (
                        <div className="p-4 text-center text-white/50 text-xs font-mono">No intelligence targets found.</div>
                    )}

                    {results.map(r => {
                        const callsign = r.entity.properties?.callsign?.getValue(Cesium.JulianDate.now()) || 'UNKNOWN';
                        return (
                            <button
                                key={r.id}
                                onClick={() => handleSelect(r.id, r.type)}
                                className="w-full flex items-center justify-between px-4 py-3 border-b border-white/5 hover:bg-cyan-500/10 text-left transition-colors"
                            >
                                <div className="flex flex-col">
                                    <span className="text-cyan-300 font-bold text-sm tracking-wider uppercase">{callsign}</span>
                                    <span className="text-white/40 text-[10px] uppercase">{r.type} | ID: {r.id.substring(0, 8)}</span>
                                </div>
                                <div className="text-cyan-500/50 text-xs tracking-widest uppercase">Select ↵</div>
                            </button>
                        );
                    })}
                </div>

                {/* Footer UI */}
                <div className="px-4 py-2 bg-cyan-950/30 text-[9px] text-cyan-500/50 flex justify-between tracking-widest uppercase">
                    <span>Global Spatial Search Engine</span>
                    <span>v1.0.0</span>
                </div>
            </div>
        </div>
    );
};
