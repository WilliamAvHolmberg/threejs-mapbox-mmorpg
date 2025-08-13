// 🎮 Entity Renderer - Bringing life to our world
// Handles voxel characters, players, and all living things
// @ts-ignore - threebox-plugin doesn't have types
import { Threebox } from 'threebox-plugin';
import * as THREE from 'three';
import { MovementInterpolator } from '../movement/movement-interpolator';
import type { Position, Player3D, MovementTarget } from './types';
import { Character, backendToFrontendCharacterConfig } from './character';
import { BackendCharacterConfig } from '../../types/game-types';
import { NpcManager } from './npc';
import { FishingSpotManager } from './objects/fishing-spot-manager';

export class EntityRenderer {
  private map: mapboxgl.Map | null = null;
  private threebox: any = null;
  private raycaster: THREE.Raycaster | null = null;
  private hoveredEntity: { type: 'npc' | 'player' | 'object'; id: string } | null = null;

  // Player management
  private currentPlayerId: string | null = null;
  private currentPlayer: Player3D | null = null;
  private otherPlayers: Map<string, Player3D> = new Map();

  // Movement system
  private currentPlayerInterpolator: MovementInterpolator | null = null;
  private otherPlayerInterpolators: Map<string, MovementInterpolator> = new Map();
  
  // Animation system
  private lastUpdateTime: number = 0;

  // Character system
  private characterSystemClass: typeof Character | null = null;

  // 👹 NPC system - clean delegation
  private npcManager: NpcManager;
  private fishingSpots: FishingSpotManager;

  constructor() {
    this.npcManager = new NpcManager();
    this.fishingSpots = new FishingSpotManager();
  }

  initialize(map: mapboxgl.Map): void {
    this.map = map;
    this.createThreeboxWorld();
    this.initializeCharacterSystem();
    this.initializeNpcSystem();
    this.initializeRaycaster();
  }

  private initializeCharacterSystem(): void {
    this.characterSystemClass = Character;
  }

  private initializeNpcSystem(): void {
    if (this.threebox) {
      this.npcManager.initialize(this.threebox);
      this.fishingSpots.initialize(this.threebox);
    }
  }

  // ===== NPC RENDERING - Clean delegation to NpcManager =====
  public createNpc(id: string, type: string, latitude: number, longitude: number): void {
    this.npcManager.createNpc(id, type, latitude, longitude);
  }

  public updateNpc(id: string, hp: number, maxHp: number): void {
    this.npcManager.updateNpc(id, hp, maxHp);
  }

  public removeNpc(id: string): void {
    this.npcManager.removeNpc(id);
  }

  public findNearestNpc(latitude: number, longitude: number, maxMeters: number): string | null {
    return this.npcManager.findNearestNpc(latitude, longitude, maxMeters);
  }

  public moveNpc(id: string, latitude: number, longitude: number, altitude: number = 0, facingDegrees?: number): void {
    this.npcManager.moveNpc(id, latitude, longitude, altitude, facingDegrees);
  }

  // 🚶 NPC animation controls
  public startNpcWalking(id: string): void {
    this.npcManager.startWalking(id);
  }

  public stopNpcWalking(id: string): void {
    this.npcManager.stopWalking(id);
  }



  private createThreeboxWorld(): void {
    if (!this.map) return;

    // Initialize our 3D world
    this.threebox = new Threebox(
      this.map,
      this.map.getCanvas().getContext('webgl'),
      {
        defaultLights: true,
        enableSelectingObjects: false,
        enableTooltips: false
      }
    );

    // Expose for debugging
    (window as any).tb = this.threebox;

    // Add to map as a layer
    this.map.addLayer({
      id: 'threebox-world',
      type: 'custom',
      renderingMode: '3d',
      onAdd: () => {
        console.log('🎲 3D world layer added');
        this.lastUpdateTime = performance.now();
      },
      render: () => {
        this.threebox.update();
        this.updateAnimations();
        // Ensure continuous frames so idle/other animations tick even when map is static
        this.map?.triggerRepaint?.();
      }
    });

    console.log('🎲 3D world initialized');
  }

  private initializeRaycaster(): void {
    this.raycaster = new THREE.Raycaster();
  }



  setCurrentPlayer(playerId: string): void {
    this.currentPlayerId = playerId;
  }

  createPlayer(playerId: string, position: Position, isCurrentPlayer: boolean, backendCharacterConfig?: BackendCharacterConfig): void {
    if (isCurrentPlayer) {
      this.currentPlayerId = playerId;
    }
    if (!this.threebox || !this.characterSystemClass) return;

    // Check if player already exists
    if (playerId === this.currentPlayerId && this.currentPlayer) {
      return;
    }

    if (this.otherPlayers.has(playerId)) {
      return;
    }

    try {
      // Create individual character system for this player
      const playerCharacterSystem = new this.characterSystemClass();

      // Convert backend character config to frontend format
      const characterConfig = backendToFrontendCharacterConfig(playerId, backendCharacterConfig);
      
      console.log('🎨 Creating player with character config:', {
        playerId,
        backendConfig: backendCharacterConfig,
        frontendConfig: characterConfig
      });

      // Create voxel character
      const characterModel = playerCharacterSystem.createCharacter(characterConfig);

      // Convert to Threebox object
      const threeboxCharacter = this.threebox.Object3D({
        obj: characterModel,
        units: 'meters'
      });

      // Tag for picking
      (characterModel as any).userData = {
        entityType: 'player',
        entityId: playerId
      };
      
      // Position the character in our world
      threeboxCharacter.setCoords([position.longitude, position.latitude, 0.5]);
      this.threebox.add(threeboxCharacter);

      const player: Player3D = {
        id: playerId,
        model: threeboxCharacter,
        position,
        rotation: 0,
        characterSystem: playerCharacterSystem, // Store individual instance for animations
        isAnimating: false
      };

      if (isCurrentPlayer || playerId === this.currentPlayerId) {
        this.currentPlayer = player;
        this.createMovementSystem(playerId, position);
      } else {
        this.otherPlayers.set(playerId, player);
        this.createOtherPlayerMovement(playerId, position);
      }

    } catch (error) {
      console.error(`❌ Failed to create character for ${playerId}:`, error);
    }
  }

  private createMovementSystem(_playerId: string, position: Position): void {
    if (!this.currentPlayer) return;

    this.currentPlayerInterpolator = new MovementInterpolator(
      position,
      (pos: Position) => {
        if (this.currentPlayer?.model) {
          this.currentPlayer.model.setCoords([pos.longitude, pos.latitude, 0.5]);
          this.currentPlayer.position = pos;
        }
      }
    );
    
    // Set completion callback
    this.currentPlayerInterpolator.onAnimationComplete = () => {
      if (this.currentPlayer?.characterSystem) {
        this.currentPlayer.characterSystem.stopWalking();
      }
    };

  }

  private createOtherPlayerMovement(playerId: string, position: Position): void {
    const player = this.otherPlayers.get(playerId);
    if (!player) return;

    const interpolator = new MovementInterpolator(
      position,
      (pos: Position) => {
        if (player.model) {
          player.model.setCoords([pos.longitude, pos.latitude, 0.5]);
          player.position = pos;
        }
      }
    );
    
    // Set completion callback
    interpolator.onAnimationComplete = () => {
      if (player.characterSystem) {
        player.characterSystem.stopWalking();
      }
    };

    this.otherPlayerInterpolators.set(playerId, interpolator);
  }

  teleportPlayer(playerId: string, position: Position): void {
    const isCurrentPlayer = playerId === this.currentPlayerId;
    const player = isCurrentPlayer ? this.currentPlayer : this.otherPlayers.get(playerId) || null;

    if (!player || !player.model) return;

    // Snap any active interpolator to the new position so it doesn't override the teleport
    if (isCurrentPlayer && this.currentPlayerInterpolator) {
      this.currentPlayerInterpolator.teleportTo(position);
    } else if (!isCurrentPlayer) {
      const interpolator = this.otherPlayerInterpolators.get(playerId);
      if (interpolator) {
        interpolator.teleportTo(position);
      } else {
        // Fallback: directly move the model
        player.model.setCoords([position.longitude, position.latitude, 0.5]);
      }
    } else {
      // Fallback: directly move the model
      player.model.setCoords([position.longitude, position.latitude, 0.5]);
    }

    // Update stored position
    player.position = position;

    // Stop walking animation upon teleport
    if (player.characterSystem) {
      player.characterSystem.stopWalking();
    }

    console.log('🌀 Teleported player', playerId, position);
  }

  movePlayer(
    playerId: string,
    target: MovementTarget,
    finalTarget?: Position
  ): void {
    const isCurrentPlayer = playerId === this.currentPlayerId;

    if (isCurrentPlayer) {
      // Handle current player movement
      if (!this.currentPlayer || !this.currentPlayerInterpolator) {
        return;
      }

      // Move current player
      if (finalTarget) {
        const direction = this.calculateDirection(this.currentPlayer.position, finalTarget);
        this.rotatePlayer(this.currentPlayer, direction);
        
        // Start walking animation
        if (this.currentPlayer.characterSystem) {
          this.currentPlayer.characterSystem.startWalking(direction, 1.0);
        }
        
        this.currentPlayerInterpolator.setFinalTarget(finalTarget, target.duration);
      }
    } else {
      // Handle other players
      const player = this.otherPlayers.get(playerId);
      const interpolator = this.otherPlayerInterpolators.get(playerId);

      if (!player || !interpolator) {
        //this.createPlayer(playerId, target.position, false);
        return;
      }

      // Move other player
      if (finalTarget) {
        const direction = this.calculateDirection(player.position, finalTarget);
        this.rotatePlayer(player, direction);
        
        // Start walking animation
        if (player.characterSystem) {
          player.characterSystem.startWalking(direction, 1.0);
        }
        
        interpolator.setFinalTarget(finalTarget, target.duration);
      }
    }
  }

  private calculateDirection(from: Position, to: Position): number {
    const deltaLat = to.latitude - from.latitude;
    const deltaLng = to.longitude - from.longitude;

    const radians = Math.atan2(deltaLng, deltaLat);
    const degrees = radians * 180 / Math.PI;

    return (degrees + 360) % 360;
  }

  private rotatePlayer(player: Player3D, direction: number): void {
    if (!player.model) return;

    player.rotation = direction;
    player.model.setRotation({ x: 0, y: 0, z: -direction + 180});

  }

  // Face player to a specific bearing without moving
  public facePlayer(playerId: string, facingDegrees: number): void {
    const isCurrentPlayer = playerId === this.currentPlayerId;
    const player = isCurrentPlayer ? this.currentPlayer : this.otherPlayers.get(playerId) || null;
    if (!player || !player.model) return;
    player.rotation = facingDegrees;
    player.model.setRotation({ x: 0, y: 0, z: -facingDegrees + 180 });
  }

  removePlayer(playerId: string): void {
    // Remove current player
    if (playerId === this.currentPlayerId && this.currentPlayer) {
      if (this.currentPlayer.characterSystem) {
        this.currentPlayer.characterSystem.destroy();
      }
      if (this.threebox && this.currentPlayer.model) {
        this.threebox.remove(this.currentPlayer.model);
      }
      if (this.currentPlayerInterpolator) {
        this.currentPlayerInterpolator.stop();
        this.currentPlayerInterpolator = null;
      }
      this.currentPlayer = null;
      return;
    }

    // Remove other player
    const player = this.otherPlayers.get(playerId);
    if (player) {
      if (player.characterSystem) {
        player.characterSystem.destroy();
      }
      if (this.threebox && player.model) {
        this.threebox.remove(player.model);
      }
      this.otherPlayers.delete(playerId);
    }

    const interpolator = this.otherPlayerInterpolators.get(playerId);
    if (interpolator) {
      interpolator.stop();
      this.otherPlayerInterpolators.delete(playerId);
    }

  }

  getCurrentPlayerId(): string | null {
    return this.currentPlayerId;
  }

  getCurrentPlayerPosition(): Position | null {
    return this.currentPlayer?.position || null;
  }

  hasCurrentPlayer(): boolean {
    return this.currentPlayer !== null;
  }

  hasPlayer(playerId: string): boolean {
    if (playerId === this.currentPlayerId) {
      return this.currentPlayer !== null;
    }
    return this.otherPlayers.has(playerId);
  }

  getPlayerPosition(playerId: string): Position | null {
    if (playerId === this.currentPlayerId) {
      return this.currentPlayer?.position || null;
    }
    return this.otherPlayers.get(playerId)?.position || null;
  }

  // 🎭 Helper method to get any player (current or other)
  private getPlayer(playerId: string): Player3D | null {
    if (playerId === this.currentPlayerId) {
      return this.currentPlayer;
    }
    return this.otherPlayers.get(playerId) || null;
  }

  // ===== Picking & Hover =====
  public pickEntityAtScreenPoint(point: { x: number; y: number }, options?: { pixelRadius?: number }): { type: 'npc' | 'player' | 'object'; id: string } | null {
    if (!this.map || !this.threebox || !this.raycaster) return null;

    const pixelRadius = Math.max(0, options?.pixelRadius || 0);

    const tryPick = (screenPoint: { x: number; y: number }): { type: 'npc' | 'player' | 'object'; id: string } | null => {
      // Convert screen to NDC
      const canvas = this.map!.getCanvas();
      const rect = canvas.getBoundingClientRect();
      const ndcX = ((screenPoint.x - rect.left) / rect.width) * 2 - 1;
      const ndcY = -(((screenPoint.y - rect.top) / rect.height) * 2 - 1);

      const camera = this.threebox!.camera as THREE.Camera; // Threebox exposes camera
      const scene: THREE.Scene | undefined = (this.threebox!.world as THREE.Scene) || (this.threebox!.scene as THREE.Scene);
      if (!camera || !scene) return null;

      const mouse = new THREE.Vector2(ndcX, ndcY);
      this.raycaster!.setFromCamera(mouse, camera as THREE.Camera);

      // Intersect entire scene, we'll filter by userData
      const intersects = this.raycaster!.intersectObjects(scene.children, true);
      if (!intersects.length) return null;

      // Find first ancestor with userData
      const hit = intersects[0];
      let obj: THREE.Object3D | null = hit.object;
      while (obj) {
        const ud: any = (obj as any).userData;
        if (ud && ud.entityType && ud.entityId) {
          return { type: ud.entityType, id: ud.entityId };
        }
        obj = obj.parent;
      }
      return null;
    };

    // First, try exact point
    const exact = tryPick(point);
    if (exact) return exact;

    // If a radius is provided, sample around the point to be forgiving on mobile taps
    if (pixelRadius > 0) {
      // Prefer NPCs if multiple results are found
      let npcCandidate: { type: 'npc' | 'player' | 'object'; id: string } | null = null;
      let objectCandidate: { type: 'npc' | 'player' | 'object'; id: string } | null = null;

      // Sample concentric rings: half radius and full radius; 8 directions each
      const radii = [Math.floor(pixelRadius * 0.5), pixelRadius];
      const angles = [0, 45, 90, 135, 180, 225, 270, 315];
      for (const r of radii) {
        for (const a of angles) {
          const rad = (a * Math.PI) / 180;
          const dx = Math.cos(rad) * r;
          const dy = Math.sin(rad) * r;
          const candidate = tryPick({ x: point.x + dx, y: point.y + dy });
          if (candidate) {
            if (candidate.type === 'npc') return candidate; // immediate priority
            if (candidate.type === 'object' && (candidate.id?.startsWith?.('fishspot:') || true)) {
              // keep first object candidate; continue searching for npc
              if (!objectCandidate) objectCandidate = candidate;
            } else if (!npcCandidate) {
              // not npc and not recognized object; keep as very last resort
              npcCandidate = candidate;
            }
          }
        }
      }

      // Prefer fishing spot/object if found, else any other candidate
      if (objectCandidate) return objectCandidate;
      if (npcCandidate) return npcCandidate;
    }

    return null;
  }

  public setHoveredEntity(entity: { type: 'npc' | 'player' | 'object'; id: string } | null): void {
    if (
      this.hoveredEntity &&
      (!entity || entity.id !== this.hoveredEntity.id || entity.type !== this.hoveredEntity.type)
    ) {
      // Clear previous hover
      if (this.hoveredEntity.type === 'npc') {
        this.npcManager.setHoverState(this.hoveredEntity.id, false);
      } else if (this.hoveredEntity.type === 'object' && this.hoveredEntity.id.startsWith('fishspot:')) {
        const prevSpotId = this.hoveredEntity.id.split(':')[1];
        this.fishingSpots.setHoverState(prevSpotId, false);
      }
    }

    this.hoveredEntity = entity;

    if (!entity) return;
    if (entity.type === 'npc') {
      this.npcManager.setHoverState(entity.id, true);
    } else if (entity.type === 'object' && entity.id.startsWith('fishspot:')) {
      const spotId = entity.id.split(':')[1];
      this.fishingSpots.setHoverState(spotId, true);
    }
  }

  // Player hover visuals disabled for now

  updatePlayerCharacter(playerId: string, backendCharacterConfig: BackendCharacterConfig): void {
    console.log(`🎨 Updating character for player ${playerId}:`, backendCharacterConfig);
    
    // Check if player exists
    const isCurrentPlayer = playerId === this.currentPlayerId;
    const otherPlayer = this.otherPlayers.get(playerId);
    
    if (!isCurrentPlayer && !otherPlayer) {
      console.log(`⚠️ Player ${playerId} not found, skipping character update`);
      return;
    }

    // Get current position before removing
    const currentPosition = this.getPlayerPosition(playerId);
    if (!currentPosition) {
      console.log(`⚠️ Could not get position for player ${playerId}, skipping character update`);
      return;
    }

    console.log(`🔄 Recreating player ${playerId} at position:`, currentPosition);
    
    // Simple destroy and recreate approach
    this.removePlayer(playerId);
    this.createPlayer(playerId, currentPosition, isCurrentPlayer, backendCharacterConfig);
    
    console.log(`✅ Player ${playerId} character updated successfully`);
  }

  // 🔄 Update all character animations
  private updateAnimations(): void {
    const currentTime = performance.now();
    const deltaTime = (currentTime - this.lastUpdateTime) / 1000; // Convert to seconds
    this.lastUpdateTime = currentTime;

    // Update current player animations
    if (this.currentPlayer?.characterSystem) {
      this.currentPlayer.characterSystem.updateAnimations(deltaTime);
    }

    // Update other players animations
    this.otherPlayers.forEach(player => {
      if (player.characterSystem) {
        player.characterSystem.updateAnimations(deltaTime);
      }
    });

    // Update NPC animations - Clean delegation
    this.npcManager.updateAnimations();

    // Animate fishing spots visuals
    this.fishingSpots.updateAnimations(deltaTime);
  }

  // 🎣 UNIFIED FISHING ANIMATIONS - Works for any player (current or other)
  public playPlayerFishing(playerId: string, durationSeconds: number = 1.2): void {
    const player = this.getPlayer(playerId);
    if (!player?.characterSystem) {
      console.warn(`⚠️ Cannot play fishing animation for player ${playerId} - not found`);
      return;
    }
    
    console.log(`🎣 Starting fishing animation for player ${playerId}`);
    player.characterSystem.startFishingAnimation(durationSeconds);
  }

  public stopPlayerFishing(playerId: string): void {
    const player = this.getPlayer(playerId);
    if (!player?.characterSystem) {
      console.warn(`⚠️ Cannot stop fishing animation for player ${playerId} - not found`);
      return;
    }
    
    player.characterSystem.stopFishingAnimation();
  }

  // ⚔️ UNIFIED COMBAT ANIMATIONS - Works for any player (current or other)
  public playPlayerAttack(playerId: string, durationSeconds: number = 0.4): void {
    const player = this.getPlayer(playerId);
    if (!player?.characterSystem) {
      console.warn(`⚠️ Cannot play attack animation for player ${playerId} - not found`);
      return;
    }
    
    console.log(`⚔️ Starting attack animation for player ${playerId}`);
    player.characterSystem.startAttackAnimation(durationSeconds);
  }

  // 🔄 LEGACY METHODS - Keep for backward compatibility
  public playCurrentPlayerFishing(durationSeconds: number = 1.2): void {
    if (!this.currentPlayerId) return;
    this.playPlayerFishing(this.currentPlayerId, durationSeconds);
  }

  public stopCurrentPlayerFishing(): void {
    if (!this.currentPlayerId) return;
    this.stopPlayerFishing(this.currentPlayerId);
  }

  public playCurrentPlayerAttack(durationSeconds: number = 0.4): void {
    if (!this.currentPlayerId) return;
    this.playPlayerAttack(this.currentPlayerId, durationSeconds);
  }

  // 💀 Trigger NPC death animation - Clean delegation
  public playNpcDeath(id: string, durationSeconds: number = 0.8): void {
    this.npcManager.playNpcDeath(id, durationSeconds);
  }

  // ⚔️ Trigger NPC attack animation
  public playNpcAttack(id: string, durationSeconds: number = 0.6): void {
    this.npcManager.playNpcAttack(id, durationSeconds);
  }

  // 🔎 Public convenience to check if an NPC exists
  public hasNpc(id: string): boolean {
    return this.npcManager.hasNpc(id);
  }

  destroy(): void {
    // Clean up current player
    if (this.currentPlayer) {
      if (this.currentPlayer.characterSystem) {
        this.currentPlayer.characterSystem.destroy();
      }
      if (this.currentPlayer.model && this.threebox) {
        this.threebox.remove(this.currentPlayer.model);
      }
    }
    if (this.currentPlayerInterpolator) {
      this.currentPlayerInterpolator.stop();
    }

    // Clean up other players
    this.otherPlayers.forEach(player => {
      if (player.characterSystem) {
        player.characterSystem.destroy();
      }
      if (player.model && this.threebox) {
        this.threebox.remove(player.model);
      }
    });

    this.otherPlayerInterpolators.forEach(interpolator => {
      interpolator.stop();
    });

    // Clean up NPC system
    this.npcManager.destroy();

    // Clear all state
    this.currentPlayer = null;
    this.currentPlayerInterpolator = null;
    this.otherPlayers.clear();
    this.otherPlayerInterpolators.clear();
    this.characterSystemClass = null;
    this.threebox = null;
    this.map = null;

  }
}