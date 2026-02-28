import React from 'react';
import { SystemBus } from '../core/SystemBus';

export interface IntelligenceLayer {
    id: string;
    name: string;
    component: React.FC<{ enabled: boolean }>;
    defaultEnabled: boolean;
}

export interface IntelligenceExtension {
    id: string;
    name: string;
    init?: () => void;
    layers?: IntelligenceLayer[];
    customPanels?: React.FC[];
}

class PluginManager {
    private plugins: Map<string, IntelligenceExtension> = new Map();
    private activeLayers: IntelligenceLayer[] = [];

    public registerExtension(ext: IntelligenceExtension) {
        if (this.plugins.has(ext.id)) {
            console.warn(`Plugin ${ext.id} already registered.`);
            return;
        }

        this.plugins.set(ext.id, ext);

        if (ext.init) ext.init();

        if (ext.layers) {
            ext.layers.forEach(layer => {
                this.activeLayers.push(layer);
                // Dynamically create a toggle state in SystemBus
                (SystemBus as any).state[`${layer.id}Enabled`] = {
                    get: () => true,
                    set: () => { },
                    subscribe: () => () => { } // Mock reactivity for dynamic layers
                };
            });
        }

        SystemBus.state.aiNarration.set(`Platform extension '${ext.name}' successfully integrated.`);
    }

    public getDynamicLayers() {
        return this.activeLayers;
    }
}

export const pluginAPI = new PluginManager();
