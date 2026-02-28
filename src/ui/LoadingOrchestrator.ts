import { SystemBus } from '../core/SystemBus';

export class LoadingOrchestrator {
    private static timeouts: Record<string, any> = {};

    static startLoading(layer: 'flights' | 'satellites' | 'traffic', durationMs: number = 1500) {
        // Emit an event that sets the UI to "LOADING" for this layer
        SystemBus.events.emit('layerLoadingState', { layer, isLoading: true });

        if (this.timeouts[layer]) {
            clearTimeout(this.timeouts[layer]);
        }

        this.timeouts[layer] = setTimeout(() => {
            SystemBus.events.emit('layerLoadingState', { layer, isLoading: false });
        }, durationMs);
    }
}
