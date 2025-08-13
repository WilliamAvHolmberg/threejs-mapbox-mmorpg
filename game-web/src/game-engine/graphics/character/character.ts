// 🎮 Main Character Class - High-level API for voxel characters
// Clean interface for the entity renderer to use

import * as THREE from 'three';
import { CharacterBuilder } from './character-builder';
import { CharacterAnimator } from './character-animator';
import {
  CharacterConfig,
  CharacterModel,
  DEFAULT_CHARACTER_CONFIG,
  DEFAULT_VOXEL_SETTINGS,
  VoxelSettings
} from './character-types';

export class Character {
  private builder: CharacterBuilder;
  private model: CharacterModel | null = null;
  private animator: CharacterAnimator;
  private fishingRod: THREE.Group | null = null;

  constructor(voxelSettings: VoxelSettings = DEFAULT_VOXEL_SETTINGS) {
    this.builder = new CharacterBuilder(voxelSettings);
    this.animator = new CharacterAnimator();
    console.log('🎮 Character system initialized');
  }

  // 🎯 Creates a new character model
  createCharacter(config: CharacterConfig = DEFAULT_CHARACTER_CONFIG): THREE.Group {
    try {
      // Build the voxel character
      const characterGroup = this.builder.buildCharacter(config);

      // Store complete model
      this.model = {
        group: characterGroup,
        parts: (characterGroup as any).bodyParts,
        config
      };

      // Set initial scale and rotation for Threebox compatibility
      this.setupThreeboxCompatibility(characterGroup);

      // Initialize animator with body parts
      this.animator.initialize(this.model.parts);

      console.log(`✅ Character created successfully for ${config.playerId}`);
      return characterGroup;

    } catch (error) {
      console.error('❌ Failed to create character:', error);
      throw error;
    }
  }

  // 🎨 Updates character appearance
  updateAppearance(config: CharacterConfig): void {
    if (!this.model) {
      console.warn('⚠️ No character model exists to update');
      return;
    }

    try {
      this.builder.updateCharacterAppearance(this.model.group, config);
      this.model.config = config;
      console.log(`🎨 Character appearance updated for ${config.playerId}`);
    } catch (error) {
      console.error('❌ Failed to update character appearance:', error);
    }
  }

  // 🧭 Rotates character to face direction
  setRotation(rotation: number): void {
    if (!this.model) return;

    this.model.group.rotation.z = -rotation * (Math.PI / 180);
    console.log(`🧭 Character rotated to ${rotation.toFixed(1)}°`);
  }

  // 📍 Sets character position
  setPosition(longitude: number, latitude: number): void {
    if (!this.model) return;

    // This will be called by Threebox setCoords, but we can track it
    console.log(`📍 Character positioned at (${latitude.toFixed(6)}, ${longitude.toFixed(6)})`);
  }

  // 🔍 Gets character model for external use
  getModel(): THREE.Group | null {
    return this.model?.group || null;
  }

  // 🗂️ Gets character configuration
  getConfig(): CharacterConfig | null {
    return this.model?.config || null;
  }

  // 🚶‍♂️ Start walking animation
  startWalking(direction: number = 0, speed: number = 1.0): void {
    this.animator.startWalking(direction, speed);
  }

  // 🛑 Stop walking animation
  stopWalking(): void {
    this.animator.stopWalking();
  }

  // 🔄 Update animations (call from game loop)
  updateAnimations(deltaTime: number): void {
    this.animator.update(deltaTime);
  }

  // 🎛️ Set animation speed
  setAnimationSpeed(speed: number): void {
    this.animator.setSpeed(speed);
  }

  // 🧹 Cleanup when character is removed
  destroy(): void {
    if (this.model) {
      // Clean up animations
      this.animator.destroy();
      
      // Clean up Three.js objects
      this.disposeGroup(this.model.group);

      this.model = null;
      console.log('🧹 Character destroyed and cleaned up');
    }
  }

  // ⚔️ Trigger attack animation
  startAttackAnimation(durationSeconds: number = 0.4): void {
    this.animator.startAttack(durationSeconds);
  }

  // 🎣 Fishing animation controls
  startFishingAnimation(cycleSeconds: number = 1.2): void {
    this.animator.startFishing(cycleSeconds);
    this.attachFishingRod();
  }
  stopFishingAnimation(): void {
    this.animator.stopFishing();
    this.detachFishingRod();
  }

  // 🎣 Simple fishing rod prop (cylinder rod + line). Attaches to right hand.
  private attachFishingRod(): void {
    try {
      if (!this.model || this.fishingRod) return;
      const parts = this.model.parts as any;
      const rightArm: THREE.Object3D | undefined = parts?.rightArm;
      if (!rightArm) return;

      const grip = new THREE.Group();
      // Position grip near the hand (down the arm); tweak as needed per model proportions
      grip.position.set(0.0, 0.0, -0.45);

      const rodLength = 2.4; // 2x bigger
      const rod = new THREE.Mesh(
        new THREE.CylinderGeometry(0.03, 0.03, rodLength, 12),
        new THREE.MeshStandardMaterial({ color: 0x5b4636, metalness: 0.15, roughness: 0.65 })
      );
      // Cylinder points along Y by default, so extend forward from hand
      rod.position.set(0, rodLength / 2, 0.0);
      grip.add(rod);

      const lineLength = 1.1;
      const line = new THREE.Mesh(
        new THREE.CylinderGeometry(0.006, 0.006, lineLength, 8),
        new THREE.MeshStandardMaterial({ color: 0xdde6f0, metalness: 0.0, roughness: 0.35 })
      );
      // Drop line from rod tip downward
      line.rotation.x = Math.PI / 2;
      line.position.set(0, rodLength, -lineLength / 2);
      grip.add(line);

      // Attach to right arm so it follows arm rotation
      rightArm.add(grip);
      this.fishingRod = grip;
    } catch {}
  }

  private detachFishingRod(): void {
    try {
      if (!this.model || !this.fishingRod) return;
      const parts = this.model.parts as any;
      const rightArm: THREE.Object3D | undefined = parts?.rightArm;
      if (rightArm && this.fishingRod.parent === rightArm) {
        rightArm.remove(this.fishingRod);
      }
      this.fishingRod = null;
    } catch {}
  }

  // 🔧 Sets up compatibility with Threebox
  private setupThreeboxCompatibility(characterGroup: THREE.Group): void {
    // Calculate character dimensions for debugging
    const bbox = new THREE.Box3().setFromObject(characterGroup);
    const size = bbox.getSize(new THREE.Vector3());
    const center = bbox.getCenter(new THREE.Vector3());
    
    console.log('🔍 CHARACTER DEBUG:');
    console.log(`  📏 Size: ${size.x.toFixed(2)} x ${size.y.toFixed(2)} x ${size.z.toFixed(2)} meters`);
    console.log(`  📍 Center: (${center.x.toFixed(2)}, ${center.y.toFixed(2)}, ${center.z.toFixed(2)})`);
    console.log(`  🏠 BBox: min(${bbox.min.x.toFixed(2)}, ${bbox.min.y.toFixed(2)}, ${bbox.min.z.toFixed(2)}) max(${bbox.max.x.toFixed(2)}, ${bbox.max.y.toFixed(2)}, ${bbox.max.z.toFixed(2)})`);
    
    // Character is now built in map coordinates (Z-axis up)
    // Position feet at ground level (Z=0)
    characterGroup.position.z = -bbox.min.z;
    
    console.log(`  🔧 Z offset: ${-bbox.min.z.toFixed(2)} (feet at ground level)`);
    console.log(`  📐 Character orientation: NATIVE MAP COORDINATES (no rotation needed)`);
    console.log(`  ✅ Character should stand naturally`);
  }

  // 🧹 Recursively dispose of Three.js objects
  private disposeGroup(group: THREE.Group): void {
    group.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        if (object.geometry) {
          object.geometry.dispose();
        }
        if (object.material) {
          if (Array.isArray(object.material)) {
            object.material.forEach(material => material.dispose());
          } else {
            object.material.dispose();
          }
        }
      }
    });
  }
}
