import * as Cesium from 'cesium';

import crtShader from './shaders/crt.glsl?raw';
import nvgShader from './shaders/nvg.glsl?raw';
import flirShader from './shaders/flir.glsl?raw';

export type ShaderMode = 'normal' | 'crt' | 'nvg' | 'flir';

export class PostProcessManager {
    private viewer: Cesium.Viewer;
    private crtStage: Cesium.PostProcessStage | null = null;
    private nvgStage: Cesium.PostProcessStage | null = null;
    private flirStage: Cesium.PostProcessStage | null = null;

    constructor(viewer: Cesium.Viewer) {
        this.viewer = viewer;
        this.initProcessStages();
    }

    private initProcessStages() {
        this.crtStage = new Cesium.PostProcessStage({ fragmentShader: crtShader });
        this.nvgStage = new Cesium.PostProcessStage({ fragmentShader: nvgShader });
        this.flirStage = new Cesium.PostProcessStage({ fragmentShader: flirShader });

        this.viewer.scene.postProcessStages.add(this.crtStage);
        this.crtStage.enabled = false;

        this.viewer.scene.postProcessStages.add(this.nvgStage);
        this.nvgStage.enabled = false;

        this.viewer.scene.postProcessStages.add(this.flirStage);
        this.flirStage.enabled = false;
    }

    public setMode(mode: ShaderMode) {
        if (this.crtStage) this.crtStage.enabled = mode === 'crt';
        if (this.nvgStage) this.nvgStage.enabled = mode === 'nvg';
        if (this.flirStage) this.flirStage.enabled = mode === 'flir';
    }

    // Legacy compat
    public enableCrt(enabled: boolean) { if (this.crtStage) this.crtStage.enabled = enabled; }
    public enableNvg(enabled: boolean) { if (this.nvgStage) this.nvgStage.enabled = enabled; }
}
