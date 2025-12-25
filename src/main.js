import * as THREE from 'three';
import GUI from 'lil-gui';
import { Planet } from './planet/Planet.js';
import { Controller } from './player/Controller.js';

class App {
    constructor() {
        this.container = document.getElementById('canvas-container');
        this.renderer = new THREE.WebGLRenderer({ antialias: true, logarithmicDepthBuffer: true });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(window.devicePixelRatio);
        this.renderer.shadowMap.enabled = true;
        this.container.appendChild(this.renderer.domElement);

        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 100000);
        this.camera.position.set(0, 0, 250);

        this.initLights();
        this.initPlanet();
        this.initCelestialBodies();
        this.initController();
        this.initGUI();

        window.addEventListener('resize', this.onWindowResize.bind(this));

        this.clock = new THREE.Clock();
        this.animate();
    }

    initLights() {
        const ambientLight = new THREE.AmbientLight(0x404040, 0.5);
        this.scene.add(ambientLight);

        this.sun = new THREE.DirectionalLight(0xffffff, 1.5);
        this.sun.position.set(500, 500, 500);
        this.sun.castShadow = true;
        this.sun.shadow.camera.left = -500;
        this.sun.shadow.camera.right = 500;
        this.sun.shadow.camera.top = 500;
        this.sun.shadow.camera.bottom = -500;
        this.sun.shadow.mapSize.width = 2048;
        this.sun.shadow.mapSize.height = 2048;
        this.scene.add(this.sun);
    }

    initPlanet() {
        this.planet = new Planet(this.scene);
    }

    initCelestialBodies() {
        // High density Starfield with size variety
        const starGeometry = new THREE.BufferGeometry();
        const starPositions = [];
        const starSizes = [];
        for (let i = 0; i < 20000; i++) {
            const theta = Math.random() * Math.PI * 2;
            const phi = Math.acos(2 * Math.random() - 1);
            const r = 4000 + Math.random() * 2000;
            starPositions.push(
                r * Math.sin(phi) * Math.cos(theta),
                r * Math.sin(phi) * Math.sin(theta),
                r * Math.cos(phi)
            );
            starSizes.push(Math.random() * 2 + 1);
        }
        starGeometry.setAttribute('position', new THREE.Float32BufferAttribute(starPositions, 3));
        starGeometry.setAttribute('size', new THREE.Float32BufferAttribute(starSizes, 1));

        const starMaterial = new THREE.ShaderMaterial({
            uniforms: { uColor: { value: new THREE.Color(0xffffff) } },
            vertexShader: `
                attribute float size;
                void main() {
                    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
                    gl_PointSize = size * (300.0 / -mvPosition.z);
                    gl_Position = projectionMatrix * mvPosition;
                }
            `,
            fragmentShader: `
                uniform vec3 uColor;
                void main() {
                    if (length(gl_PointCoord - vec2(0.5)) > 0.5) discard;
                    gl_FragColor = vec4(uColor, 1.0);
                }
            `,
            transparent: true
        });
        const stars = new THREE.Points(starGeometry, starMaterial);
        this.scene.add(stars);

        // Procedural Moon
        const moonRadius = 15;
        const moonGeo = new THREE.IcosahedronGeometry(moonRadius, 5);
        const moonPos = moonGeo.attributes.position;
        for (let i = 0; i < moonPos.count; i++) {
            const v = new THREE.Vector3().fromBufferAttribute(moonPos, i);
            const n = v.clone().normalize();
            // Use Noise (imported from utils/Noise.js if available, but let's assume it's in scope or we can use Simple Noise)
            // Wait, main.js doesn't import Noise. I'll add the import.
            // Actually I'll use a simple Math.random based noise for speed or just add the import.
            const h = Math.abs(Math.sin(v.x * 0.1) * Math.cos(v.y * 0.1) * Math.sin(v.z * 0.1)) * 2;
            v.add(n.multiplyScalar(h));
            moonPos.setXYZ(i, v.x, v.y, v.z);
        }
        moonGeo.computeVertexNormals();

        const moonMat = new THREE.MeshStandardMaterial({
            color: 0x888888,
            roughness: 0.9,
            metalness: 0.0
        });
        this.moon = new THREE.Mesh(moonGeo, moonMat);
        this.moon.position.set(400, 200, -600);
        this.moon.castShadow = true;
        this.moon.receiveShadow = true;
        this.scene.add(this.moon);

        // Distant Planets
        this.distantPlanets = [];
        const planetConfigs = [
            { radius: 30, color: 0xff4400, pos: [-1500, 500, -2000] },
            { radius: 20, color: 0x00ffaa, pos: [2000, -800, -1500] },
            { radius: 50, color: 0xccaa00, pos: [-800, -1200, 1000] }
        ];

        planetConfigs.forEach(config => {
            const pGeo = new THREE.SphereGeometry(config.radius, 32, 32);
            const pMat = new THREE.MeshStandardMaterial({ color: config.color, roughness: 0.8 });
            const p = new THREE.Mesh(pGeo, pMat);
            p.position.set(...config.pos);
            this.scene.add(p);
            this.distantPlanets.push(p);
        });
    }

    initController() {
        this.controller = new Controller(this.camera, this.renderer.domElement, this.planet);
    }

    initGUI() {
        this.gui = new GUI({ container: document.getElementById('gui-container') });
        const planetFolder = this.gui.addFolder('Planet');
        planetFolder.add(this.planet.params, 'radius', 50, 200).name('Radius').onChange(() => this.planet.rebuild());
        planetFolder.add(this.planet.params, 'detail', 4, 12).step(1).name('Detail').onChange(() => this.planet.rebuild());

        const sunFolder = this.gui.addFolder('Sun');
        sunFolder.add(this.sun.position, 'x', -1000, 1000);
        sunFolder.add(this.sun.position, 'y', -1000, 1000);
        sunFolder.add(this.sun.position, 'z', -1000, 1000);

        this.gui.add(this.controller, 'mode', ['Orbit', 'Player']).name('Control Mode').onChange((val) => {
            this.controller.setMode(val);
        });
    }

    onWindowResize() {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
    }

    animate() {
        requestAnimationFrame(this.animate.bind(this));
        const delta = this.clock.getDelta();

        // Update uniforms
        if (this.planet.ocean.material.uniforms) {
            this.planet.ocean.material.uniforms.uSunDir.value.copy(this.sun.position).normalize();
        }
        if (this.planet.atmosphere.material.uniforms) {
            this.planet.atmosphere.material.uniforms.uSunDir.value.copy(this.sun.position).normalize();
        }

        this.planet.update(delta);
        this.controller.update(delta);

        // Moon orbit
        const time = this.clock.getElapsedTime() * 0.1;
        this.moon.position.x = Math.cos(time) * 500;
        this.moon.position.z = Math.sin(time) * 500;

        this.renderer.render(this.scene, this.camera);
    }
}

new App();
