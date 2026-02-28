import type { IntelligenceEvent } from './FusionEngine';
import { SystemBus } from '../core/SystemBus';

class TimelineSystem {
    private history: IntelligenceEvent[] = [];
    private removeListeners: (() => void)[] = [];

    constructor() {
        this.removeListeners.push(
            SystemBus.events.on('intelligenceEvent', (ev: IntelligenceEvent) => {
                this.history.push(ev);

                // Trim older than 6 hours
                const cutoff = Date.now() - (6 * 60 * 60 * 1000);
                this.history = this.history.filter(h => h.timestamp > cutoff);
            })
        );
    }

    getHistory() {
        return this.history;
    }

    seek(timestamp: number) {
        SystemBus.state.playbackTime.set(timestamp);
        SystemBus.state.playbackMode.set('history');
        SystemBus.events.emit('timelineSeek', timestamp);
    }

    resumeLive() {
        SystemBus.state.playbackMode.set('live');
        SystemBus.state.playbackTime.set(Date.now());
    }

    destroy() {
        this.removeListeners.forEach(fn => fn());
    }
}

export const timelineSystem = new TimelineSystem();
