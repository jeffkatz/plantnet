import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

export class Controller {
    constructor(camera, domElement, planet) {
        this.camera = camera;
        this.domElement = domElement;
        this.planet = planet;
        this.mode = 'Orbit';

        this.orbitControls = new OrbitControls(this.camera, this.domElement);
        this.orbitControls.enableDamping = true;
        this.orbitControls.minDistance = 120;
        this.orbitControls.maxDistance = 1000;

        this.playerData = {
            position: new THREE.Vector3(0, 0, 250),
            velocity: new THREE.Vector3(),
            height: 2.0,
            phi: 0,
            theta: 0,
            moveSpeed: 20,
            lookSpeed: 0.002,
            isJumping: false,
            jumpForce: 15,
            jetpackForce: 40
        };

        this.keys = {};
        window.addEventListener('keydown', (e) => this.keys[e.code] = true);
        window.addEventListener('keyup', (e) => this.keys[e.code] = false);

        this.domElement.addEventListener('mousedown', (e) => {
            if (this.mode === 'Player') {
                this.domElement.requestPointerLock();
            }
        });

        document.addEventListener('mousemove', (e) => {
            if (this.mode === 'Player' && document.pointerLockElement === this.domElement) {
                this.playerData.theta -= e.movementX * this.playerData.lookSpeed;
                this.playerData.phi -= e.movementY * this.playerData.lookSpeed;
                this.playerData.phi = Math.max(-Math.PI / 2 + 0.1, Math.min(Math.PI / 2 - 0.1, this.playerData.phi));
            }
        });

        this.setMode('Orbit');
    }

    setMode(mode) {
        this.mode = mode;
        if (mode === 'Orbit') {
            this.orbitControls.enabled = true;
            document.exitPointerLock?.();
        } else {
            this.orbitControls.enabled = false;
            // Snap to surface
            const n = this.camera.position.clone().normalize();
            const h = this.planet.getHeightAt(n);
            this.playerData.position.copy(n.multiplyScalar(h + this.playerData.height));
            this.playerData.velocity.set(0, 0, 0);
        }
    }

    update(delta) {
        if (this.mode === 'Orbit') {
            this.orbitControls.update();
        } else {
            this.updatePlayer(delta);
        }
    }

    updatePlayer(delta) {
        const up = this.playerData.position.clone().normalize();

        // Forward vector (perpendicular to up)
        const forward = new THREE.Vector3(0, 0, -1);
        const right = new THREE.Vector3(1, 0, 0);

        // Apply rotation based on theta/phi (local space)
        // This is tricky because we are on a sphere.
        // We'll use a local basis.
        const basisQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), up);

        const moveDir = new THREE.Vector3();
        if (this.keys['KeyW']) moveDir.z -= 1;
        if (this.keys['KeyS']) moveDir.z += 1;
        if (this.keys['KeyA']) moveDir.x -= 1;
        if (this.keys['KeyD']) moveDir.x += 1;
        moveDir.normalize();

        // Rotate moveDir by our look rotation
        const lookRot = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), this.playerData.theta);
        moveDir.applyQuaternion(lookRot);

        // Transform to world space on sphere
        moveDir.applyQuaternion(basisQuat);

        // Movement
        this.playerData.position.add(moveDir.multiplyScalar(this.playerData.moveSpeed * delta));

        // Gravity
        const gravityStrength = 30;
        const gravity = up.clone().multiplyScalar(-gravityStrength * delta);
        this.playerData.velocity.add(gravity);

        // Jump & Jetpack
        if (this.keys['Space'] && !this.playerData.isJumping) {
            this.playerData.velocity.add(up.clone().multiplyScalar(this.playerData.jumpForce));
            this.playerData.isJumping = true;
        }
        if (this.keys['ShiftLeft']) {
            this.playerData.velocity.add(up.clone().multiplyScalar(this.playerData.jetpackForce * delta));
        }

        this.playerData.position.add(this.playerData.velocity.clone().multiplyScalar(delta));

        // Ground constraint
        const currentUp = this.playerData.position.clone().normalize();
        const groundHeight = this.planet.getHeightAt(currentUp);
        const altitude = this.playerData.position.length() - groundHeight;

        if (altitude < this.playerData.height) {
            this.playerData.position.copy(currentUp.multiplyScalar(groundHeight + this.playerData.height));
            this.playerData.velocity.set(0, 0, 0);
            this.playerData.isJumping = false;
        }

        // Update Camera
        this.camera.position.copy(this.playerData.position);
        const lookQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(this.playerData.phi, this.playerData.theta, 0, 'YXZ'));
        this.camera.quaternion.copy(basisQuat).multiply(lookQuat);
    }
}
