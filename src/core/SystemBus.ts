type Listener<T> = (value: T) => void;

class ReactiveStore<T> {
    private value: T;
    private listeners: Set<Listener<T>> = new Set();

    constructor(initialValue: T) {
        this.value = initialValue;
    }

    get(): T {
        return this.value;
    }

    set(newValue: T | ((prev: T) => T)) {
        this.value = typeof newValue === 'function' ? (newValue as any)(this.value) : newValue;
        this.notify();
    }

    subscribe(listener: Listener<T>): () => void {
        this.listeners.add(listener);
        return () => { this.listeners.delete(listener); };
    }

    private notify() {
        this.listeners.forEach(listener => listener(this.value));
    }
}

export const SystemBus = {
    state: {
        flightsEnabled: new ReactiveStore<boolean>(true),
        satellitesEnabled: new ReactiveStore<boolean>(true),
        trafficEnabled: new ReactiveStore<boolean>(true),
        cctvEnabled: new ReactiveStore<boolean>(false),

        selectedEntityId: new ReactiveStore<string | null>(null),
        focusedEntityId: new ReactiveStore<string | null>(null),

        cameraMode: new ReactiveStore<'manual' | 'follow' | 'tour' | 'demo'>('manual'),
        shaderMode: new ReactiveStore<'normal' | 'crt' | 'nvg' | 'flir'>('normal'),

        performanceState: new ReactiveStore<{ fps: number; entities: number; level: 'optimal' | 'degraded' | 'critical' }>({ fps: 60, entities: 0, level: 'optimal' }),
        networkStatus: new ReactiveStore<'connected' | 'reconnecting' | 'offline' | 'degraded'>('offline'),

        demoModeActive: new ReactiveStore<boolean>(false),

        renderTier: new ReactiveStore<'high' | 'medium' | 'low'>('high'),
        healthState: new ReactiveStore<'green' | 'yellow' | 'red'>('green'),

        aiNarration: new ReactiveStore<string>('System initializing...'),
        playbackMode: new ReactiveStore<'live' | 'history'>('live'),
        playbackTime: new ReactiveStore<number>(Date.now()),
    },

    events: {
        emit: (event: string, payload?: any) => {
            document.dispatchEvent(new CustomEvent(`sysbus:${event}`, { detail: payload }));
        },
        on: (event: string, callback: (payload: any) => void) => {
            const handler = (e: Event) => callback((e as CustomEvent).detail);
            document.addEventListener(`sysbus:${event}`, handler);
            return () => document.removeEventListener(`sysbus:${event}`, handler);
        }
    }
};

import { useState, useEffect } from 'react';

export function useSystemState<T>(store: ReactiveStore<T>): T {
    const [state, setState] = useState(store.get());

    useEffect(() => {
        return store.subscribe(setState);
    }, [store]);

    return state;
}
