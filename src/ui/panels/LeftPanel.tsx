import React from 'react';
import { GlassCard } from '../components/GlassCard';
import { Plane, Satellite, CarTaxiFront } from 'lucide-react';
import { motion } from 'framer-motion';

export interface LeftPanelProps {
    flightsEnabled: boolean;
    satellitesEnabled: boolean;
    trafficEnabled: boolean;
    onToggleFlights: () => void;
    onToggleSatellites: () => void;
    onToggleTraffic: () => void;
}

export const LeftPanel: React.FC<LeftPanelProps> = ({
    flightsEnabled, satellitesEnabled, trafficEnabled,
    onToggleFlights, onToggleSatellites, onToggleTraffic
}) => {
    const items = [
        { icon: Plane, key: 'flights', active: flightsEnabled, toggle: onToggleFlights },
        { icon: Satellite, key: 'satellites', active: satellitesEnabled, toggle: onToggleSatellites },
        { icon: CarTaxiFront, key: 'traffic', active: trafficEnabled, toggle: onToggleTraffic },
    ];

    return (
        <div className="absolute left-6 top-1/2 -translate-y-1/2 z-10 flex flex-col gap-4">
            <GlassCard className="!p-2 flex flex-col gap-2">
                {items.map(({ icon: Icon, key, active, toggle }) => (
                    <motion.button
                        key={key}
                        onClick={toggle}
                        whileHover={{ scale: 1.1 }}
                        whileTap={{ scale: 0.95 }}
                        className={`p-3 rounded-lg transition-all outline-none ${active
                            ? 'text-cyan-400 bg-cyan-900/20 shadow-[0_0_15px_#0ff4]'
                            : 'text-white/40 hover:text-cyan-200 hover:bg-white/5'
                            }`}
                    >
                        <Icon size={24} strokeWidth={active ? 2 : 1.5} className={active ? "drop-shadow-[0_0_5px_#0ff]" : ""} />
                    </motion.button>
                ))}
            </GlassCard>
        </div>
    );
};
