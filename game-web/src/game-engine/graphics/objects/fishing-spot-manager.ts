import * as THREE from 'three';

type FishingSpotModel = {
  id: string;
  group: THREE.Group;
  threeboxObject: any;
  water: THREE.Mesh | null;
  ring: THREE.Mesh | null;
  fish: THREE.Mesh | null;
  time: number;
};

export class FishingSpotManager {
  private threebox: any = null;
  private spots: Map<string, FishingSpotModel> = new Map();

  initialize(threebox: any): void {
    this.threebox = threebox;
  }

  createSpot(id: string, latitude: number, longitude: number): void {
    if (!this.threebox) return;
    if (this.spots.has(id)) return;

    // Realistic water marker: translucent circle + soft ripple ring + tiny orbiting fish
    const group = new THREE.Group();

    // Water surface (flat circle)
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x2a74ff,
      emissive: 0x082a40,
      metalness: 0.2,
      roughness: 0.6,
      transparent: true,
      opacity: 0.55
    });
    const water = new THREE.Mesh(new THREE.CircleGeometry(2.4, 64), waterMat);
    water.position.set(0, 0, 0.01); // slight z to avoid z-fight
    group.add(water);

    // Ripple ring
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0x9fd4ff,
      emissive: 0x082a40,
      transparent: true,
      opacity: 0.6
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.06, 16, 64), ringMat);
    ring.rotation.x = 0;
    ring.position.set(0, 0, 0.03);
    group.add(ring);

    // Tiny moving fish (simple sphere)
    const fish = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xffaa33, emissive: 0x331a00 })
    );
    fish.position.set(0.9, 0, 0.06);
    group.add(fish);

    // Tag for raycasting
    (group as any).userData = {
      entityType: 'object',
      entityId: `fishspot:${id}`,
      entitySubType: 'fishing-spot'
    };

    const tbObj = this.threebox.Object3D({ obj: group, units: 'meters' });
    tbObj.setCoords([longitude, latitude, 0.0]);
    this.threebox.add(tbObj);

    this.spots.set(id, { id, group, threeboxObject: tbObj, water, ring, fish, time: 0 });
  }

  removeSpot(id: string): void {
    const spot = this.spots.get(id);
    if (!spot) return;
    try {
      if (this.threebox && spot.threeboxObject) this.threebox.remove(spot.threeboxObject);
    } catch {}
    this.spots.delete(id);
  }

  setHoverState(id: string, hovered: boolean): void {
    const spot = this.spots.get(id);
    if (!spot) return;
    const targetScale = hovered ? 1.25 : 1.0;
    spot.group.scale.set(targetScale, targetScale, targetScale);
    // Emissive pulse for better feedback
    spot.group.traverse((obj) => {
      const mesh = obj as any;
      if (mesh.isMesh && mesh.material) {
        const mat = mesh.material;
        if (Array.isArray(mat)) {
          mat.forEach((m: any) => {
            if ('emissive' in m) m.emissive.setHex(hovered ? 0x1a73e8 : 0x000000);
          });
        } else if ('emissive' in mat) {
          (mat as any).emissive.setHex(hovered ? 0x1a73e8 : 0x000000);
        }
      }
    });
  }

  // Animate water/fish/ripple each frame
  updateAnimations(deltaSeconds: number = 0.016): void {
    this.spots.forEach((spot) => {
      spot.time += deltaSeconds;
      const t = spot.time;

      // Water subtle opacity and emissive pulse
      if (spot.water && (spot.water.material as any)) {
        const wm = spot.water.material as THREE.MeshStandardMaterial;
        wm.opacity = 0.5 + 0.08 * Math.sin(t * 1.6);
        wm.emissiveIntensity = 0.6 + 0.2 * Math.sin(t * 0.9);
      }

      // Ripple ring: slow rotation and breathing scale
      if (spot.ring) {
        spot.ring.rotation.z = t * 0.4;
        const s = 1.0 + 0.08 * Math.sin(t * 2.2);
        spot.ring.scale.set(s, s, s);
        const rm = spot.ring.material as THREE.MeshStandardMaterial;
        rm.opacity = 0.45 + 0.15 * Math.max(0, Math.sin(t * 2.2));
      }

      // Tiny fish orbit with gentle bob
      if (spot.fish) {
        const r = 0.9 + 0.22 * Math.sin(t * 1.4);
        const angle = t * 1.2;
        const x = Math.cos(angle) * r;
        const y = Math.sin(angle) * r;
        const z = 0.06 + 0.05 * Math.sin(t * 3.5);
        spot.fish.position.set(x, y, z);
      }
    });
  }

  destroy(): void {
    for (const id of this.spots.keys()) {
      this.removeSpot(id);
    }
    this.spots.clear();
    this.threebox = null;
  }
}


