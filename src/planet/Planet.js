import * as THREE from 'three';
import { Noise } from '../utils/Noise.js';

export class Planet {
    constructor(scene) {
        this.scene = scene;
        this.params = {
            radius: 100,
            detail: 7, // Slightly higher for baseline
            amplitude: 20,
            frequency: 0.02,
            oceanLevel: 0.48,
            rotationSpeed: 0.03
        };

        this.group = new THREE.Group();
        this.scene.add(this.group);

        this.initTerrain();
        this.initOcean();
        this.initClouds();
        this.initAtmosphere();
        this.initAurora();
        this.initTrees();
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

            // Multi-layered noise
            const h = Noise.fbm(n.clone().multiplyScalar(40), 6, 0.5, 1.0);
            const detailH = Noise.fbm(n.clone().multiplyScalar(200), 3, 0.5, 1.0) * 0.1;
            const totalH = h + detailH;

            const displacement = totalH * this.params.amplitude;
            v.add(n.multiplyScalar(displacement));
            positions.setXYZ(i, v.x, v.y, v.z);

            // Improved biomes
            const latitude = Math.abs(n.y);
            const noiseVal = totalH;

            if (latitude > 0.85 + (Noise.noise(n.clone().multiplyScalar(10)) * 0.1)) {
                color.setHex(0xffffff); // Polar caps
            } else if (noiseVal < this.params.oceanLevel) {
                color.setHex(0x1a4d80); // Deep water base (visible if ocean is transparent)
            } else if (noiseVal < this.params.oceanLevel + 0.03) {
                color.setHex(0xeedd88); // Sand
            } else if (noiseVal > 0.85) {
                color.setHex(0x777777); // Rock/Mountain
            } else if (latitude < 0.3 && noiseVal > 0.6) {
                color.setHex(0xdaaa7b); // Desert
            } else {
                // Grasslands with variety
                const grassVar = Noise.noise(n.clone().multiplyScalar(50));
                color.setHSL(0.3 + grassVar * 0.05, 0.6, 0.4 - grassVar * 0.1);
            }
            colors.push(color.r, color.g, color.b);
        }

        geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
        geometry.computeVertexNormals();

        this.terrain = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
            vertexColors: true,
            roughness: 0.9,
            metalness: 0.05
        }));
        this.terrain.castShadow = true;
        this.terrain.receiveShadow = true;
        this.group.add(this.terrain);
    }

    initOcean() {
        const radius = this.params.radius + (this.params.oceanLevel * this.params.amplitude);
        const geo = new THREE.SphereGeometry(radius, 128, 128);

        const mat = new THREE.ShaderMaterial({
            uniforms: {
                uTime: { value: 0 },
                uSunDir: { value: new THREE.Vector3(1, 1, 1).normalize() },
                uColor: { value: new THREE.Color(0x0055aa) },
                uDeepColor: { value: new THREE.Color(0x001133) }
            },
            vertexShader: `
                varying vec3 vNormal;
                varying vec3 vWorldPos;
                varying vec3 vViewDir;
                uniform float uTime;

                void main() {
                    vNormal = normalize(normalMatrix * normal);
                    vec4 worldPos = modelMatrix * vec4(position, 1.0);
                    vWorldPos = worldPos.xyz;
                    vViewDir = normalize(cameraPosition - worldPos.xyz);
                    
                    // Subtle wave displacement
                    float wave = sin(position.x * 10.0 + uTime) * 0.1 + cos(position.z * 10.0 + uTime) * 0.1;
                    vec3 newPos = position + normal * wave;
                    
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(newPos, 1.0);
                }
            `,
            fragmentShader: `
                varying vec3 vNormal;
                varying vec3 vWorldPos;
                varying vec3 vViewDir;
                uniform vec3 uSunDir;
                uniform vec3 uColor;
                uniform vec3 uDeepColor;
                uniform float uTime;

                void main() {
                    vec3 n = normalize(vNormal);
                    vec3 l = normalize(uSunDir);
                    vec3 v = normalize(vViewDir);
                    
                    // Simple lighting
                    float diff = max(dot(n, l), 0.0);
                    float fresnel = pow(1.0 - max(dot(n, v), 0.0), 3.0);
                    
                    // Specular
                    vec3 h = normalize(l + v);
                    float spec = pow(max(dot(n, h), 0.0), 64.0);
                    
                    vec3 waterColor = mix(uDeepColor, uColor, diff);
                    waterColor += spec * 0.8;
                    waterColor = mix(waterColor, vec3(1.0), fresnel * 0.5);
                    
                    gl_FragColor = vec4(waterColor, 0.7);
                }
            `,
            transparent: true,
            depthWrite: false
        });

        this.ocean = new THREE.Mesh(geo, mat);
        this.group.add(this.ocean);
    }

    initClouds() {
        const radius = this.params.radius + (this.params.oceanLevel * this.params.amplitude) + 15;
        const geo = new THREE.SphereGeometry(radius, 64, 64);

        const mat = new THREE.ShaderMaterial({
            uniforms: {
                uTime: { value: 0 }
            },
            vertexShader: `
                varying vec2 vUv;
                void main() {
                    vUv = uv;
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }
            `,
            fragmentShader: `
                varying vec2 vUv;
                uniform float uTime;
                
                // Simple 2D noise for clouds
                float hash(vec2 p) {
                    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
                }
                float noise(vec2 p) {
                    vec2 i = floor(p);
                    vec2 f = fract(p);
                    vec2 u = f*f*(3.0-2.0*f);
                    return mix(mix(hash(i + vec2(0.0,0.0)), hash(i + vec2(1.0,0.0)), u.x),
                               mix(hash(i + vec2(0.0,1.0)), hash(i + vec2(1.0,1.0)), u.x), u.y);
                }
                
                void main() {
                    vec2 uv = vUv * 5.0;
                    uv.x += uTime * 0.05;
                    float n = noise(uv) * 0.5 + noise(uv * 2.1) * 0.25 + noise(uv * 4.4) * 0.125;
                    float cloud = smoothstep(0.4, 0.6, n);
                    gl_FragColor = vec4(1.0, 1.0, 1.0, cloud * 0.4);
                }
            `,
            transparent: true,
            depthWrite: false
        });

        this.clouds = new THREE.Mesh(geo, mat);
        this.group.add(this.clouds);
    }

    initAtmosphere() {
        const radius = this.params.radius * 1.25;
        const geo = new THREE.SphereGeometry(radius, 64, 64);

        const mat = new THREE.ShaderMaterial({
            uniforms: {
                uSunDir: { value: new THREE.Vector3(1, 1, 1).normalize() }
            },
            vertexShader: `
                varying vec3 vNormal;
                varying vec3 vViewDir;
                void main() {
                    vNormal = normalize(normalMatrix * normal);
                    vec4 worldPos = modelMatrix * vec4(position, 1.0);
                    vViewDir = normalize(cameraPosition - worldPos.xyz);
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }
            `,
            fragmentShader: `
                varying vec3 vNormal;
                varying vec3 vViewDir;
                uniform vec3 uSunDir;
                void main() {
                    float dotNV = dot(vNormal, vViewDir);
                    float atmosphere = pow(1.0 - max(dotNV, 0.0), 4.0);
                    
                    float light = max(dot(vNormal, uSunDir), 0.0);
                    vec3 color = mix(vec3(0.1, 0.2, 0.5), vec3(0.5, 0.8, 1.0), light);
                    
                    gl_FragColor = vec4(color, atmosphere * (0.5 + 0.5 * light));
                }
            `,
            side: THREE.BackSide,
            transparent: true,
            blending: THREE.AdditiveBlending
        });

        this.atmosphere = new THREE.Mesh(geo, mat);
        this.group.add(this.atmosphere);
    }

    initAurora() {
        // Transparent disk or cylinder near poles
        const geo = new THREE.TorusGeometry(80, 5, 16, 100);
        const mat = new THREE.ShaderMaterial({
            uniforms: { uTime: { value: 0 } },
            vertexShader: `
                varying vec2 vUv;
                void main() {
                    vUv = uv;
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }
            `,
            fragmentShader: `
                varying vec2 vUv;
                uniform float uTime;
                void main() {
                    float noise = sin(vUv.x * 50.0 + uTime * 2.0) * 0.5 + 0.5;
                    float alpha = smoothstep(0.0, 0.2, vUv.y) * (1.0 - smoothstep(0.8, 1.0, vUv.y));
                    gl_FragColor = vec4(0.2, 1.0, 0.5, alpha * noise * 0.5);
                }
            `,
            transparent: true,
            blending: THREE.AdditiveBlending,
            side: THREE.DoubleSide,
            depthWrite: false
        });

        this.auroraNorth = new THREE.Mesh(geo, mat);
        this.auroraNorth.position.y = 110;
        this.auroraNorth.rotation.x = Math.PI / 2;
        this.group.add(this.auroraNorth);

        this.auroraSouth = this.auroraNorth.clone();
        this.auroraSouth.position.y = -110;
        this.group.add(this.auroraSouth);
    }

    initTrees() {
        if (this.treesGroup) {
            this.group.remove(this.treesGroup);
        }
        this.treesGroup = new THREE.Group();
        this.group.add(this.treesGroup);

        const treeGeo = new THREE.ConeGeometry(0.5, 2, 8);
        const treeMat = new THREE.MeshStandardMaterial({ color: 0x224411 });

        for (let i = 0; i < 500; i++) {
            const theta = Math.random() * Math.PI * 2;
            const phi = Math.acos(2 * Math.random() - 1);
            const r = this.params.radius;
            const pos = new THREE.Vector3(
                r * Math.sin(phi) * Math.cos(theta),
                r * Math.sin(phi) * Math.sin(theta),
                r * Math.cos(phi)
            );

            const n = pos.clone().normalize();
            const h = Noise.fbm(n.clone().multiplyScalar(40), 6, 0.5, 1.0);

            // Only spawn on "grass" (height > oceanLevel + 0.05 and not rock/ice)
            const latitude = Math.abs(n.y);
            if (h > this.params.oceanLevel + 0.1 && h < 0.7 && latitude < 0.8) {
                const tree = new THREE.Mesh(treeGeo, treeMat);
                const actualH = this.getHeightAt(pos);
                tree.position.copy(n.multiplyScalar(actualH));
                tree.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n);
                tree.castShadow = true;
                this.treesGroup.add(tree);
            }
        }
    }

    getHeightAt(position) {
        const n = position.clone().normalize();
        const h = Noise.fbm(n.clone().multiplyScalar(40), 6, 0.5, 1.0);
        const detailH = Noise.fbm(n.clone().multiplyScalar(200), 3, 0.5, 1.0) * 0.1;
        const totalH = h + detailH;

        const baseRadius = this.params.radius;
        const displacement = totalH * this.params.amplitude;
        const oceanRadius = baseRadius + (this.params.oceanLevel * this.params.amplitude);
        return Math.max(baseRadius + displacement, oceanRadius);
    }

    rebuild() {
        this.initTerrain();
        // Ocean and Atmosphere rebuild can be simplified or refined here
    }

    update(delta) {
        this.group.rotation.y += this.params.rotationSpeed * delta;
        if (this.ocean.material.uniforms) {
            this.ocean.material.uniforms.uTime.value += delta;
        }
        if (this.auroraNorth.material.uniforms) {
            this.auroraNorth.material.uniforms.uTime.value += delta;
        }
        if (this.clouds.material.uniforms) {
            this.clouds.material.uniforms.uTime.value += delta;
        }
    }
}
