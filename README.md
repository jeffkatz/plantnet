# Procedural Planet Simulation

A high-end, premium web-based procedural planet simulation built with Three.js.

## Features
- **Procedural Spherical Terrain**: Multi-layered FBM noise for realistic mountains, plains, and valleys.
- **Dynamic Biomes**: Distinct regions for polar caps, deserts, grasslands, beaches, and rocky mountains.
- **Shaders-based Water**: Procedural waves, specular reflections, and fresnel-like transparency.
- **Atmospheric Scattering**: Smooth limb glow that reacts to sun position.
- **Celestial Bodies**:
  - **Procedural Moon**: Craters and displacement.
  - **Aurora Borealis/Australis**: Glowing green rings at the poles.
  - **Distant Planets**: Textured spheres in the starfield.
  - **High-Density Starfield**: Size-attenuated stars for depth.
- **Dual Control Modes**:
  - **Orbit Mode**: Fly around the planet and observe it from space.
  - **Player Mode**: Walk on the surface with gravity, jumping, and a jetpack.
- **Dynamic Day/Night Cycle**: Responsive lighting for all shaders.

## Controls
### Orbit Mode
- **Left Click + Drag**: Rotate planet.
- **Scroll**: Zoom in/out.

### Player Mode
- **W/A/S/D**: Move on surface.
- **Mouse Move**: Look around.
- **Space**: Jump.
- **Shift**: Jetpack.

## Technologies
- **Three.js**: 3D Rendering.
- **GLSL**: Custom shaders for Water, Atmosphere, and Aurora.
- **Vanilla JS**: Application logic and procedural generation.
- **Vite**: Build tool and dev server.

## Installation & Running
1. `npm install`
2. `npm run dev`
3. Open `http://localhost:5174/`

## Project Status
This project was built within a 60-minute time constraint.
- **Final Time**: T+45:00 (approx)
- **Iterations**: 3
- **Review Cycle**: Gemini-Supervised (Iteration screenshots verified)
