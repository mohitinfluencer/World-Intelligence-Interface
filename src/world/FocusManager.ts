import * as Cesium from 'cesium';
import { getGlobalViewer } from './ViewerState';
import { SystemBus } from '../core/SystemBus';

export class FocusManager {
    static init() {
        SystemBus.events.on('selectedEntityChanged', (id: string | null) => {
            const viewer = getGlobalViewer();
            if (!viewer) return;

            // Loop through all data sources and highlight the selected one
            // Dim others
            for (let i = 0; i < viewer.dataSources.length; i++) {
                const ds = viewer.dataSources.get(i);
                ds.entities.values.forEach((entity: Cesium.Entity) => {
                    if (entity.id === id) {
                        this.focusEntity(entity);
                    } else {
                        this.defocusEntity(entity, id !== null);
                    }
                });
            }
        });
    }

    private static focusEntity(entity: Cesium.Entity) {
        if (entity.billboard) {
            entity.billboard.color = Cesium.Color.fromCssColorString('#fff') as any;
            entity.billboard.scale = 1.2 as any;
        } else if (entity.point) {
            entity.point.pixelSize = 10 as any;
            entity.point.color = Cesium.Color.fromCssColorString('#fff') as any;
            entity.point.outlineWidth = 3 as any;
        }
    }

    private static defocusEntity(entity: Cesium.Entity, isAnythingFocused: boolean) {
        if (!isAnythingFocused) {
            // Restore to normal
            if (entity.billboard) {
                entity.billboard.color = Cesium.Color.fromCssColorString('#0ff').withAlpha(0.8) as any;
                entity.billboard.scale = 0.8 as any;
            } else if (entity.point) {
                entity.point.pixelSize = 4 as any;
                entity.point.color = Cesium.Color.fromCssColorString('#fff') as any;
                entity.point.outlineWidth = 2 as any;
            }
        } else {
            // Dim
            if (entity.billboard) {
                entity.billboard.color = Cesium.Color.fromCssColorString('#0ff').withAlpha(0.2) as any;
                entity.billboard.scale = 0.5 as any;
            } else if (entity.point) {
                entity.point.pixelSize = 2 as any;
                entity.point.color = Cesium.Color.fromCssColorString('#fff').withAlpha(0.2) as any;
                entity.point.outlineWidth = 1 as any;
            }
        }
    }
}
