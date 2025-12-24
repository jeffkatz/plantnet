import * as THREE from 'three';
import { Noise } from '../utils/Noise.js';

export class Planet {
    constructor(scene) {
        this.scene = scene;
        this.params = {
            radius: 100,
            detail: 6,
            amplitude: 15,
            frequency: 0.02,
            oceanLevel: 0.45
        };

        this.group = new THREE.Group();
        this.scene.add(this.group);

        this.initTerrain();
        this.initOcean();
        this.initAtmosphere();
    }

    initTerrain() {
        if (this.terrain) {
            this.group.remove(this.terrain);
            this.terrain.geometry.dispose();
            this.terrain.material.dispose();
        }

        const geometry = new THREE.IcosahedronGeometry(this.params.radius, this.params.detail);
        const positions = geometry.attributes.position;
        const colors = [];
        const color = new THREE.Color();

        for (let i = 0; i < positions.count; i++) {
            const v = new THREE.Vector3().fromBufferAttribute(positions, i);
            const n = v.clone().normalize();

            // FBM for height
            const h = Noise.fbm(n.clone().multiplyScalar(50), 6, 0.5, 1.0);
            const heightFactor = Math.max(0, h - this.params.oceanLevel) / (1 - this.params.oceanLevel);

            // Displace vertex
            const displacement = h * this.params.amplitude;
            v.add(n.multiplyScalar(displacement));
            positions.setXYZ(i, v.x, v.y, v.z);

            // Biomes based on height and latitude
            const latitude = Math.abs(n.y);
            if (h < this.params.oceanLevel) {
                color.setHSL(0.6, 0.8, 0.4); // Deep water color (for bottom)
            } else if (h < this.params.oceanLevel + 0.05) {
                color.setHex(0xeedd88); // Sand
            } else if (latitude > 0.85) {
                color.setHex(0xffffff); // Ice caps
            } else if (h > 0.8) {
                color.setHex(0x888888); // Mountains
            } else {
                color.setHex(0x33aa33); // Grass
            }
            colors.push(color.r, color.g, color.b);
        }

        geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
        geometry.computeVertexNormals();

        const material = new THREE.MeshStandardMaterial({
            vertexColors: true,
            roughness: 0.8,
            metalness: 0.1
        });

        this.terrain = new THREE.Mesh(geometry, material);
        this.terrain.castShadow = true;
        this.terrain.receiveShadow = true;
        this.group.add(this.terrain);
    }

    initOcean() {
        const geo = new THREE.SphereGeometry(this.params.radius + (this.params.oceanLevel * this.params.amplitude), 128, 128);
        const mat = new THREE.MeshStandardMaterial({
            color: 0x0077ff,
            transparent: true,
            opacity: 0.6,
            roughness: 0.1,
            metalness: 0.5
        });
        this.ocean = new THREE.Mesh(geo, mat);
        this.group.add(this.ocean);
    }

    initAtmosphere() {
        const geo = new THREE.SphereGeometry(this.params.radius * 1.15, 64, 64);
        const mat = new THREE.ShaderMaterial({
            vertexShader: `
                varying vec3 vNormal;
                varying vec3 vPosition;
                void main() {
                    vNormal = normalize(normalMatrix * normal);
                    vPosition = (modelViewMatrix * vec4(position, 1.0)).xyz;
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }
            `,
            fragmentShader: `
                varying vec3 vNormal;
                varying vec3 vPosition;
                void main() {
                    float intensity = pow(0.7 - dot(vNormal, vec3(0, 0, 1.0)), 3.0);
                    gl_FragColor = vec4(0.3, 0.6, 1.0, 1.0) * intensity;
                }
            `,
            side: THREE.BackSide,
            transparent: true,
            blending: THREE.AdditiveBlending
        });
        this.atmosphere = new THREE.Mesh(geo, mat);
        this.group.add(this.atmosphere);
    }

    getHeightAt(position) {
        const n = position.clone().normalize();
        const h = Noise.fbm(n.clone().multiplyScalar(50), 6, 0.5, 1.0);
        const baseRadius = this.params.radius;
        const displacement = h * this.params.amplitude;
        const oceanRadius = baseRadius + (this.params.oceanLevel * this.params.amplitude);
        return Math.max(baseRadius + displacement, oceanRadius);
    }

    rebuild() {
        this.initTerrain();
        // Update ocean radius
        this.ocean.geometry.dispose();
        this.ocean.geometry = new THREE.SphereGeometry(this.params.radius + (this.params.oceanLevel * this.params.amplitude), 128, 128);
    }

    update(delta) {
        this.group.rotation.y += 0.05 * delta;
    }
}
