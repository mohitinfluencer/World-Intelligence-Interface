# World Intelligence Interface (WORLDVIEW Clone)

A high-fidelity, data-driven intelligence interface built with CesiumJS and React.

## Features

- **Live Flight Tracking**: Monitoring aircraft globally using OpenSky Network API with real-time motion interpolation.
- **Satellite Surveillance**: Tracking satellites in real-time using TLE data from CelesTrak.
- **CCTV Mesh**: Integrated surveillance simulation with live-rendered city views, HUD overlays, and real-time telemetry.
- **Traffic Intelligence**: Real-time street traffic visualization using OpenStreetMap data.
- **Advanced Rendering**: Custom CRT, NVG, and FLIR post-processing shaders for a high-tech military aesthetic.
- **Cinematic Experience**: Intelligent camera management for "Demo Mode" presentations.

## Tech Stack

- **Frontend**: React, TypeScript, Vite, TailwindCSS
- **Mapping**: CesiumJS (3D Globe Engine)
- **State Management**: Reactive custom SystemBus
- **Animation**: Framer Motion
- **Data Layers**: Custom data pipelines for flights, satellites, and CCTV streams.

## Setup

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Run dev server**:
   ```bash
   npm run dev
   ```

3. **Backend server** (if needed):
   ```bash
   npm run server
   ```

## License

MIT - High-fidelity Clone for Educational/Research Purposes.
