// 👹 NPC Manager - Main orchestrator for all NPC operations
// Clean interface that EntityRenderer delegates to

import * as THREE from 'three';
import { NpcBuilder } from './npc-builder';
import { NpcAnimator } from './npc-animator';
import {
  NpcModel,
  NpcType,
  createDefaultNpcConfig,
  DEFAULT_NPC_VOXEL_SETTINGS,
  NpcAnimation
} from './npc-types';

export class NpcManager {
  private builder: NpcBuilder;
  private npcs: Map<string, NpcModel> = new Map();
  private threebox: any = null;
  private hoveredNpcIds: Set<string> = new Set();
  
  // Animation system
  private animators: Map<string, NpcAnimator> = new Map();
  private lastUpdateTime: number = 0;

  constructor() {
    this.builder = new NpcBuilder(DEFAULT_NPC_VOXEL_SETTINGS);
    console.log('👹 NPC Manager initialized');
  }

  // 🎯 Initialize with Threebox instance
  initialize(threebox: any): void {
    this.threebox = threebox;
    this.lastUpdateTime = performance.now();
    console.log('👹 NPC Manager connected to Threebox');
  }

  // ➕ Create a new NPC
  createNpc(
    id: string, 
    type: string, 
    latitude: number, 
    longitude: number,
    health?: { current: number; max: number }
  ): void {
    if (!this.threebox) {
      console.warn('⚠️ Cannot create NPC - Threebox not initialized');
      return;
    }

    if (this.npcs.has(id)) {
      console.log(`👹 NPC ${id} already exists, skipping creation`);
      return;
    }

    try {
      // Convert string type to enum
      const npcType = this.parseNpcType(type);
      
      // Create NPC configuration
      const config = createDefaultNpcConfig(
        id, 
        npcType, 
        latitude, 
        longitude,
        health || { current: 100, max: 100 }
      );

      // Build the NPC model
      const npcGroup = this.builder.buildNpc(config);

      // Tag for picking
      (npcGroup as any).userData = {
        entityType: 'npc',
        entityId: id
      };

      // Create Threebox object
      const threeboxObject = this.threebox.Object3D({
        obj: npcGroup,
        units: 'meters'
      });

      // Position in world
      threeboxObject.setCoords([longitude, latitude, 0.5]);
      this.threebox.add(threeboxObject);

      // Create complete NPC model
      const npcModel: NpcModel = {
        id,
        type: npcType,
        group: npcGroup,
        parts: (npcGroup as any).bodyParts,
        config,
        threeboxObject
      };

      // Store NPC
      this.npcs.set(id, npcModel);

      // Create animator for this NPC
      const animator = new NpcAnimator();
      animator.initialize(npcModel.parts);
      this.animators.set(id, animator);

      console.log(`✅ Created ${npcType} NPC: ${id} at (${latitude.toFixed(6)}, ${longitude.toFixed(6)})`);

    } catch (error) {
      console.error(`❌ Failed to create NPC ${id}:`, error);
    }
  }

  // 🔄 Update NPC state (health, etc.)
  updateNpc(id: string, hitPoints: number, maxHitPoints: number): void {
    const npc = this.npcs.get(id);
    if (!npc) {
      console.warn(`⚠️ Cannot update NPC ${id} - not found`);
      return;
    }

    // Update health
    npc.config.health.current = hitPoints;
    npc.config.health.max = maxHitPoints;

    // Could add visual health indicator here in the future
    console.log(`🔄 Updated NPC ${id} health: ${hitPoints}/${maxHitPoints}`);
  }

  // 🚶 Move NPC to new world position
  moveNpc(id: string, latitude: number, longitude: number, altitude: number = 0, facingDegrees?: number): void {
    const npc = this.npcs.get(id);
    if (!npc) {
      console.warn(`⚠️ Cannot move NPC ${id} - not found`);
      return;
    }
    try {
      const prevLat = npc.config.position.latitude;
      const prevLng = npc.config.position.longitude;
      npc.config.position.latitude = latitude;
      npc.config.position.longitude = longitude;
      npc.config.position.altitude = altitude;
      if (npc.threeboxObject) {
        npc.threeboxObject.setCoords([longitude, latitude, 0.5]);
        // If server provided explicit facing, apply it; else use movement-based facing
        if (typeof facingDegrees === 'number') {
          npc.threeboxObject.setRotation({ x: 0, y: 0, z: -facingDegrees + 180 });
        } else {
          const distance = this.calculateDistance(prevLat, prevLng, latitude, longitude);
          if (distance > 0.05) {
            const dx = longitude - prevLng;
            const dy = latitude - prevLat;
            const angleRad = Math.atan2(dx, dy);
            npc.threeboxObject.setRotation({ x: 0, y: 0, z: -angleRad * 180 / Math.PI + 180 });
          }
        }
      }
    } catch (error) {
      console.warn(`⚠️ Failed to move NPC ${id}:`, error);
    }
  }

  // 💀 Play death animation and remove NPC
  playNpcDeath(id: string, durationSeconds: number = 0.8): void {
    const npc = this.npcs.get(id);
    const animator = this.animators.get(id);

    if (!npc || !animator) {
      console.warn(`⚠️ Cannot play death animation for NPC ${id} - not found`);
      return;
    }

    console.log(`💀 Playing death animation for NPC ${id}`);
    
    // Start death animation
    animator.startDeathAnimation(durationSeconds);
    // Stop walking if was walking
    animator.stopWalking();

    // Schedule removal after animation completes
    setTimeout(() => {
      this.removeNpc(id);
    }, durationSeconds * 1000);
  }

  // ⚔️ Play attack animation
  playNpcAttack(id: string, durationSeconds: number = 0.6): void {
    const animator = this.animators.get(id);
    
    if (!animator) {
      console.warn(`⚠️ Cannot play attack animation for NPC ${id} - not found`);
      return;
    }

    console.log(`⚔️ Playing attack animation for NPC ${id}`);
    animator.startAttackAnimation(durationSeconds);
    // Briefly stop walking during attack
    animator.stopWalking();
  }

  // 🛑 Expose stop walking to external controllers (e.g., when interpolation completes)
  stopWalking(id: string): void {
    console.log("stop walking", id);
    const animator = this.animators.get(id);
    if (animator) {
      console.log("stop walking", id);
      animator.stopWalking();
    }
  }

  // 🚶 Expose start walking to external controllers (e.g., when server reports moving)
  startWalking(id: string): void {
    const animator = this.animators.get(id);
    if (!animator) return;
    // Do not allow walking to override critical animations
    const current = animator.getCurrentAnimation();
    if (animator.isAnimating() || current === NpcAnimation.ATTACKING || current === NpcAnimation.DYING || current === NpcAnimation.DEAD) {
      return;
    }
    animator.startWalking();
  }

  // ➖ Remove NPC completely
  removeNpc(id: string): void {
    const npc = this.npcs.get(id);
    const animator = this.animators.get(id);

    if (npc) {
      try {
        // Remove from Threebox
        if (this.threebox && npc.threeboxObject) {
          this.threebox.remove(npc.threeboxObject);
        }

        // Clean up Three.js objects
        this.disposeNpcGroup(npc.group);

        console.log(`🗑️ Removed NPC ${id} from world`);
      } catch (error) {
        console.warn(`⚠️ Error removing NPC ${id}:`, error);
      }

      // Remove from storage
      this.npcs.delete(id);
    }

    if (animator) {
      // Clean up animator
      animator.destroy();
      this.animators.delete(id);
    }

    console.log(`✅ NPC ${id} completely removed`);
  }

  // ✨ Hover visuals for NPCs
  setHoverState(id: string, hovered: boolean): void {
    const npc = this.npcs.get(id);
    if (!npc) return;

    try {
      // Scale effect
      const targetScale = hovered ? 1.05 : 1.0;
      npc.group.scale.set(targetScale, targetScale, targetScale);

      // Emissive tint on all meshes
      const emissiveColor = hovered ? new THREE.Color('#FF3B30') : new THREE.Color('#000000');
      npc.group.traverse((object) => {
        if ((object as any).isMesh && (object as any).material) {
          const material = (object as any).material;
          if (Array.isArray(material)) {
            material.forEach((m) => {
              if ('emissive' in m) {
                (m as any).emissive = emissiveColor;
              }
            });
          } else if ('emissive' in material) {
            (material as any).emissive = emissiveColor;
          }
        }
      });

      if (hovered) this.hoveredNpcIds.add(id); else this.hoveredNpcIds.delete(id);
    } catch (error) {
      console.warn(`⚠️ Failed to set hover state for NPC ${id}:`, error);
    }
  }

  // 🔎 Expose root groups for raycasting
  getAllNpcRootGroups(): THREE.Object3D[] {
    return Array.from(this.npcs.values()).map(n => n.group);
  }

  // 🎯 Find nearest NPC to a position
  findNearestNpc(latitude: number, longitude: number, maxMeters: number): string | null {
    let bestId: string | null = null;
    let bestDistance = Number.POSITIVE_INFINITY;

    for (const [id, npc] of this.npcs.entries()) {
      const distance = this.calculateDistance(
        latitude, longitude,
        npc.config.position.latitude, npc.config.position.longitude
      );

      if (distance < bestDistance && distance <= maxMeters) {
        bestDistance = distance;
        bestId = id;
      }
    }

    return bestId;
  }

  // 🔄 Update all NPC animations (call from render loop)
  updateAnimations(): void {
    const currentTime = performance.now();
    const deltaTime = (currentTime - this.lastUpdateTime) / 1000;
    this.lastUpdateTime = currentTime;

    // Update all NPC animators
    this.animators.forEach((animator) => {
      animator.update(deltaTime);
    });
  }

  // 📊 Get NPC count
  getNpcCount(): number {
    return this.npcs.size;
  }

  // 📊 Check if NPC exists
  hasNpc(id: string): boolean {
    return this.npcs.has(id);
  }

  // 📊 Get NPC info
  getNpc(id: string): NpcModel | undefined {
    return this.npcs.get(id);
  }

  // 📊 Get all NPCs
  getAllNpcs(): Map<string, NpcModel> {
    return new Map(this.npcs);
  }

  // 🔧 Helper: Parse string type to NPC enum
  private parseNpcType(type: string): NpcType {
    switch (type.toLowerCase()) {
      case 'goblin':
        return NpcType.GOBLIN;
      case 'skeleton':
        return NpcType.SKELETON;
      case 'orc':
        return NpcType.ORC;
      case 'dragon':
        return NpcType.DRAGON;
      default:
        console.warn(`⚠️ Unknown NPC type: ${type}, defaulting to Goblin`);
        return NpcType.GOBLIN;
    }
  }

  // 🔧 Helper: Calculate distance between two points
  private calculateDistance(lat1: number, lng1: number, lat2: number, lng2: number): number {
    const R = 6371000; // Earth's radius in meters
    const toRad = (deg: number) => deg * Math.PI / 180;
    
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    
    const a = Math.sin(dLat/2)**2 + 
              Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * 
              Math.sin(dLng/2)**2;
    
    return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  }

  // 🧹 Helper: Dispose of Three.js objects properly
  private disposeNpcGroup(group: THREE.Group): void {
    group.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        // Dispose geometry
        if (object.geometry) {
          object.geometry.dispose();
        }
        
        // Dispose materials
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

  // 🧹 Cleanup everything
  destroy(): void {
    console.log(`🧹 Destroying NPC Manager - cleaning up ${this.npcs.size} NPCs`);

    // Remove all NPCs
    const npcIds = Array.from(this.npcs.keys());
    npcIds.forEach(id => this.removeNpc(id));

    // Clear all state
    this.npcs.clear();
    this.animators.clear();
    this.threebox = null;

    console.log('✅ NPC Manager destroyed');
  }
}
