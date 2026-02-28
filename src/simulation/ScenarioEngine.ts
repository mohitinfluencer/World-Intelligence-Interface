import { wsClient } from '../networking/WebSocketClient';

export class ScenarioEngine {
    private intervals: any[] = [];
    public activeScenario: string | null = null;

    // An emergency situation with a surge of high-velocity synthetic traffic 
    // converging on a single point over mid-Atlantic
    public playEmergencySurge() {
        this.stop();
        this.activeScenario = 'surge';

        console.log("Starting Simulation Scenario: Emergency Surge");

        let centerLat = 35.0;
        let centerLon = -40.0;
        let syntheticFlights: any[] = [];

        // Spawn 15 synthetic targets heading towards center
        for (let i = 0; i < 15; i++) {
            syntheticFlights.push({
                id: `SIM_SURGE_${i}`,
                callsign: `TAC_${i}`,
                latitude: centerLat + (Math.random() * 10 - 5),
                longitude: centerLon + (Math.random() * 10 - 5),
                altitude: 12000,
                velocity: 350 + Math.random() * 100, // Very fast
                heading: 0
            });
        }

        const interval = setInterval(() => {
            // Move all synthetics incrementally toward center
            syntheticFlights = syntheticFlights.map(f => {
                const dx = centerLon - f.longitude;
                const dy = centerLat - f.latitude;
                const angle = Math.atan2(dx, dy); // Simplified

                // Move approx 500m/s -> roughly 0.005 degrees per tick
                const spd = 0.05;

                return {
                    ...f,
                    latitude: f.latitude + Math.cos(angle) * spd,
                    longitude: f.longitude + Math.sin(angle) * spd,
                    heading: (angle * 180 / Math.PI)
                };
            });

            wsClient.emitLocal('flights_update', syntheticFlights);
        }, 1000);

        this.intervals.push(interval);
    }

    public stop() {
        this.intervals.forEach(clearInterval);
        this.intervals = [];
        this.activeScenario = null;
    }
}

export const scenarioEngine = new ScenarioEngine();
