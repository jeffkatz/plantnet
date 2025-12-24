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
        // Starfield
        const starGeometry = new THREE.BufferGeometry();
        const starMaterial = new THREE.PointsMaterial({ color: 0xffffff, size: 0.5 });
        const starVertices = [];
        for (let i = 0; i < 10000; i++) {
            const x = THREE.MathUtils.randFloatSpread(20000);
            const y = THREE.MathUtils.randFloatSpread(20000);
            const z = THREE.MathUtils.randFloatSpread(20000);
            starVertices.push(x, y, z);
        }
        starGeometry.setAttribute('position', new THREE.Float32BufferAttribute(starVertices, 3));
        const stars = new THREE.Points(starGeometry, starMaterial);
        this.scene.add(stars);

        // Moon
        const moonGeo = new THREE.SphereGeometry(10, 32, 32);
        const moonMat = new THREE.MeshStandardMaterial({ color: 0xaaaaaa, roughness: 0.8 });
        this.moon = new THREE.Mesh(moonGeo, moonMat);
        this.moon.position.set(300, 100, -200);
        this.scene.add(this.moon);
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

        this.planet.update(delta);
        this.controller.update(delta);
        this.renderer.render(this.scene, this.camera);
    }
}

new App();
