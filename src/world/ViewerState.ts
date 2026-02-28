import * as Cesium from 'cesium';

let globalViewer: Cesium.Viewer | null = null;
const listeners: ((viewer: Cesium.Viewer) => void)[] = [];

export const setGlobalViewer = (v: Cesium.Viewer) => {
    globalViewer = v;
    listeners.forEach(cb => cb(v));
    // Clear listeners after they have been called
    listeners.length = 0;
};

export const getGlobalViewer = (): Cesium.Viewer | null => globalViewer;

export const onViewerReady = (cb: (viewer: Cesium.Viewer) => void) => {
    if (globalViewer) {
        cb(globalViewer);
    } else {
        listeners.push(cb);
    }
};
