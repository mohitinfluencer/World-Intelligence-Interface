import { SystemBus } from '../core/SystemBus';
import type { IntelligenceEvent } from './FusionEngine';

export class AIAgent {
    private removeListeners: (() => void)[] = [];
    private typingTimeout: any;

    constructor() {
        this.removeListeners.push(
            SystemBus.events.on('intelligenceEvent', (event: IntelligenceEvent) => {
                this.narrate(event);
            })
        );

        // Idle thought process
        setInterval(() => this.idleThoughts(), 15000);
    }

    private narrate(event: IntelligenceEvent) {
        if (this.typingTimeout) clearTimeout(this.typingTimeout);

        let msg = "";
        if (event.type === 'traffic_spike') {
            msg = `Analyzing airspace... ${event.description} Assigning high-priority processing flag to region ${event.location?.lat.toFixed(2)}, ${event.location?.lon.toFixed(2)}.`;
        } else if (event.type === 'anomaly') {
            msg = `WARNING: ${event.title}. ${event.description}. Radar tracking locked and prioritizing.`;
        } else if (event.type === 'proximity') {
            msg = `${event.title}. Calculating trajectory intercept geometry. Monitoring closely.`;
        }

        SystemBus.state.aiNarration.set(msg);

        // Auto-clear or reset narration after 8s
        this.typingTimeout = setTimeout(() => {
            this.idleThoughts();
        }, 8000);
    }

    private idleThoughts() {
        if (SystemBus.state.healthState.get() !== 'green') {
            SystemBus.state.aiNarration.set("System under stress. Rerouting processing threads. Awaiting optimization stabilization.");
            return;
        }

        const msgs = [
            "Monitoring global streams. All sectors nominal.",
            "Analyzing historical variance. No anomalies detected.",
            "Scanning satellite passes. Telemetry uplink stable.",
            "Awaiting new intelligence fusion events.",
            "System nominal. Cross-referencing tracking databases."
        ];

        SystemBus.state.aiNarration.set(msgs[Math.floor(Math.random() * msgs.length)]);
    }

    destroy() {
        this.removeListeners.forEach(fn => fn());
        if (this.typingTimeout) clearTimeout(this.typingTimeout);
    }
}

export const aiAgent = new AIAgent();
