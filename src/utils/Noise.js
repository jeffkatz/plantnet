// Simple 3D Noise (Perlin-ish)
export class Noise {
    static seed = Math.random();

    // Simple 3D hash
    static hash(p) {
        p = {
            x: p.x * 127.1 + p.y * 311.7 + p.z * 74.7,
            y: p.x * 269.5 + p.y * 183.3 + p.z * 246.1,
            z: p.x * 113.5 + p.y * 271.9 + p.z * 124.6
        };
        const sinX = Math.sin(p.x) * 43758.5453123;
        const sinY = Math.sin(p.y) * 43758.5453123;
        const sinZ = Math.sin(p.z) * 43758.5453123;
        return {
            x: sinX - Math.floor(sinX),
            y: sinY - Math.floor(sinY),
            z: sinZ - Math.floor(sinZ)
        };
    }

    // Rough Perlin-like noise
    static noise(v) {
        const i = { x: Math.floor(v.x), y: Math.floor(v.y), z: Math.floor(v.z) };
        const f = { x: v.x - i.x, y: v.y - i.y, z: v.z - i.z };

        // Quintic interpolation
        const u = {
            x: f.x * f.x * f.x * (f.x * (f.x * 6 - 15) + 10),
            y: f.y * f.y * f.y * (f.y * (f.y * 6 - 15) + 10),
            z: f.z * f.z * f.z * (f.z * (f.z * 6 - 15) + 10)
        };

        const getVal = (ix, iy, iz) => {
            const h = this.hash({ x: ix, y: iy, z: iz });
            return (h.x + h.y + h.z) / 3;
        };

        const res = this.lerp(
            this.lerp(
                this.lerp(getVal(i.x, i.y, i.z), getVal(i.x + 1, i.y, i.z), u.x),
                this.lerp(getVal(i.x, i.y + 1, i.z), getVal(i.x + 1, i.y + 1, i.z), u.x),
                u.y
            ),
            this.lerp(
                this.lerp(getVal(i.x, i.y, i.z + 1), getVal(i.x + 1, i.y, i.z + 1), u.x),
                this.lerp(getVal(i.x, i.y + 1, i.z + 1), getVal(i.x + 1, i.y + 1, i.z + 1), u.x),
                u.y
            ),
            u.z
        );
        return res;
    }

    static lerp(a, b, t) {
        return a + (b - a) * t;
    }

    static fbm(v, octaves = 5, persistence = 0.5, scale = 1.0) {
        let total = 0;
        let frequency = scale;
        let amplitude = 1;
        let maxValue = 0;
        for (let i = 0; i < octaves; i++) {
            total += this.noise({ x: v.x * frequency, y: v.y * frequency, z: v.z * frequency }) * amplitude;
            maxValue += amplitude;
            amplitude *= persistence;
            frequency *= 2;
        }
        return total / maxValue;
    }
}
