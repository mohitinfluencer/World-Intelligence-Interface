export interface GeoEntity {
    id: string;
    latitude: number;
    longitude: number;
    [key: string]: any;
}

export interface ClientBounds {
    minLat: number;
    maxLat: number;
    minLon: number;
    maxLon: number;
}

export class StreamPartitioner {
    // Determine if an entity is within a client's bounds
    static isWithinBounds(entity: GeoEntity, bounds: ClientBounds | null): boolean {
        if (!bounds) return true; // Send all if no bounds provided yet

        let inLon = false;
        if (bounds.minLon > bounds.maxLon) {
            // Crossing the antimeridian
            inLon = entity.longitude >= bounds.minLon || entity.longitude <= bounds.maxLon;
        } else {
            inLon = entity.longitude >= bounds.minLon && entity.longitude <= bounds.maxLon;
        }

        const inLat = entity.latitude >= bounds.minLat && entity.latitude <= bounds.maxLat;
        return inLat && inLon;
    }

    // Process a full dataset against a specific client's reported bounds
    static partition(dataset: GeoEntity[], clientBounds: ClientBounds | null): GeoEntity[] {
        return dataset.filter(entity => this.isWithinBounds(entity, clientBounds));
    }
}
