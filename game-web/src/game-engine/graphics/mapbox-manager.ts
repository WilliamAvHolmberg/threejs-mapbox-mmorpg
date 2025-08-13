// 🎭 Mapbox Manager - The Grand Orchestrator
// Conducts the symphony of world, entities, and UI

import { EventBridge } from '../../shared/events/event-bridge';
import { WorldRenderer } from './world-renderer';
import { EntityRenderer } from './entity-renderer';
import { UIRenderer } from './ui-renderer';
import { MovementSystem } from './movement-system';
import type { Position } from './types';
import { MovementInterpolator } from '../movement/movement-interpolator';
import type { BackendCharacterConfig } from '../../types/game-types';

export class MapboxManager {
  private eventBridge: EventBridge;

  // Our ensemble of renderers
  private world: WorldRenderer;
  private entities: EntityRenderer;
  private ui: UIRenderer;
  private movement: MovementSystem;
  private npcPositions: Map<string, Position> = new Map();
  private npcHealth: Map<string, { hitPoints: number; maxHitPoints: number }> = new Map();
  private npcInterpolators: Map<string, MovementInterpolator> = new Map();

  // State tracking
  private currentPlayerId: string | null = null;
  private isInitialized = false;
  private currentPlayerHp: { hitPoints: number; maxHitPoints: number } | null = null;
  private isPlayerInCombat = false;
  private combatClearTimeoutId: any = null;

  // Fishing spots rendering handled via 3D objects (no Mapbox layers)

  constructor() {
    this.eventBridge = EventBridge.getInstance();

    // Assemble our orchestra
    this.world = new WorldRenderer();
    this.entities = new EntityRenderer();
    this.ui = new UIRenderer();
    this.movement = new MovementSystem(this.eventBridge);

    // Connect the ensemble
    this.movement.setRenderers(this.entities, this.ui);

    this.setupEventHandlers();
  }

  // Small helper since we sometimes need local distance here
  private calculateDistanceMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
    const R = 6371000;
    const toRad = (deg: number) => deg * Math.PI / 180;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a = Math.sin(dLat/2)**2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng/2)**2;
    return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  }

  private setupEventHandlers(): void {
      // Player joins our world
    this.eventBridge.on('game-joined', (data) => {
      this.currentPlayerId = data.playerId;

      this.addCurrentPlayerMarker(data.playerId, data.latitude, data.longitude, data.characterConfig);
      // Select nearest NPC within 20m on click to attack
      const map = this.world.getMap?.() as any;
      if (map) {
        const isCoarsePointer = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(pointer: coarse)').matches;

        // Hover detection (mouse only) + touch hover emulation on coarse pointers
        map.on('mousemove', (e: any) => {
          const hovered = this.entities['pickEntityAtScreenPoint']?.(e.point);
          const normalized = hovered && (hovered.type === 'npc' || (hovered.type === 'object' && hovered.id?.startsWith('fishspot:'))) ? hovered : null;
          this.entities['setHoveredEntity']?.(normalized);
          const canvas = map.getCanvas();
          canvas.style.cursor = normalized ? 'pointer' : '';
        });

        if (isCoarsePointer) {
          // Emulate hover on touch move
          let rafId: number | null = null;
          let lastPoint: { x: number; y: number } | null = null;
          const scheduleHover = () => {
            if (rafId !== null || !lastPoint) return;
            const point = lastPoint; // capture snapshot for this frame
            rafId = requestAnimationFrame(() => {
              if (!point) { rafId = null; return; }
              const hovered = this.entities['pickEntityAtScreenPoint']?.(point);
              const normalized = hovered && (hovered.type === 'npc' || (hovered.type === 'object' && hovered.id?.startsWith('fishspot:'))) ? hovered : null;
              this.entities['setHoveredEntity']?.(normalized);
              rafId = null;
            });
          };
          map.on('touchmove', (e: any) => {
            // Mapbox GL gives e.point
            lastPoint = e.point;
            scheduleHover();
          });
          map.on('touchstart', (e: any) => {
            lastPoint = e.point;
            scheduleHover();
          });
          map.on('touchend', () => {
            lastPoint = null;
            this.entities['setHoveredEntity']?.(null);
          });
        }

        // Click/tap handling with tolerant picking on coarse pointers
        map.on('click', (e: any) => {
          const pixelRadius = isCoarsePointer ? 20 : 0; // be forgiving on phones
          const hovered = this.entities['pickEntityAtScreenPoint']?.(e.point, { pixelRadius });
          if (hovered && hovered.type === 'npc') {
            this.eventBridge.emitLockNpcRequest({ npcId: hovered.id });
            return;
          } else if (hovered && hovered.type === 'object' && hovered.id?.startsWith('fishspot:')) {
            const spotId = hovered.id.split(':')[1];
            this.eventBridge.emit('fishing-start-request' as any, { spotId } as any);
            return;
          }
          const { lat, lng } = e.lngLat;
          this.eventBridge.emitMoveRequest({ latitude: lat, longitude: lng, altitude: 0 });
        });
      }
      // Signal the world is ready
      this.eventBridge.emitMapLoaded({
        center: { lat: data.latitude, lng: data.longitude },
        zoom: 16
      });
    });

    // Render fishing spots as 3D objects via EntityRenderer for proper raycasting
    this.eventBridge.on('fishing-spots', (spots) => {
      try {
        const map = this.world.getMap?.();
        if (!map) return;
        // Create simple 3D markers using the entity renderer infrastructure
        (spots as any[]).forEach((s) => {
          this.entities['fishingSpots']?.createSpot?.(s.id, s.latitude, s.longitude);
        });
      } catch (e) {
        console.error('Failed to render fishing spots', e);
      }
    });

    // 🎣 FISHING ANIMATIONS - Support ALL players (current + others)
    this.eventBridge.on('player-started-fishing' as any, (data: any) => {
      console.log(`🎣 Player ${data.playerId} started fishing`);
      
      // Start fishing animation for ANY player
      this.entities.playPlayerFishing(data.playerId, 1.2);
      
      // Also rotate player towards the fishing spot if coordinates provided
      const spotLat = data.spotLatitude;
      const spotLng = data.spotLongitude;
      if (typeof spotLat === 'number' && typeof spotLng === 'number') {
        const pos = this.entities.getPlayerPosition(data.playerId);
        if (pos) {
          const dx = spotLng - pos.longitude;
          const dy = spotLat - pos.latitude;
          const degrees = (Math.atan2(dx, dy) * 180) / Math.PI;
          this.entities.facePlayer(data.playerId, (degrees + 360) % 360);
        }
      }
    });

    this.eventBridge.on('player-stopped-fishing' as any, (data: any) => {
      console.log(`🎣 Player ${data.playerId} stopped fishing: ${data.reason || 'unknown'}`);
      
      // Stop fishing animation for ANY player
      this.entities.stopPlayerFishing(data.playerId);
    });

    // Player marker visibility changes
    this.eventBridge.on('player-marker-updated', (data) => {
      if (data.visible) {
        this.updatePlayerMarker(data.playerId, data.position.lat, data.position.lng);
      } else {
        this.removePlayerMarker(data.playerId);
      }
    });

    // Player moved (to apply facing if provided)
    this.eventBridge.onPlayerMoved((data) => {
      if (typeof (data as any).facingDegrees === 'number') {
        this.entities['facePlayer']?.(data.playerId, (data as any).facingDegrees);
      }
      // Keep player health bar following current player's position
      if (this.currentPlayerId && data.playerId === this.currentPlayerId && this.currentPlayerHp && (this.isPlayerInCombat || this.currentPlayerHp.hitPoints < this.currentPlayerHp.maxHitPoints)) {
        const pos: Position = { latitude: data.latitude, longitude: data.longitude, altitude: data.altitude || 0 };
        this.ui.updatePlayerHealthBar(pos, this.currentPlayerHp.hitPoints, this.currentPlayerHp.maxHitPoints);
      }
      // If current player moved, ensure fishing animation stops as a safety net (in case upstream missed)
      if (this.currentPlayerId && data.playerId === this.currentPlayerId) {
        this.entities.stopPlayerFishing(this.currentPlayerId);
      }
    });

    // Instant teleport handling (no interpolation)
    this.eventBridge.onPlayerTeleported((data) => {
      console.log("player teleported", data);
      // Update current or other players instantly via EntityRenderer to also snap interpolators
      const pos: Position = { latitude: data.latitude, longitude: data.longitude, altitude: data.altitude || 0 };
      this.entities.teleportPlayer(data.playerId, pos);
      // Optional: fly camera if it's the current player
      if (data.playerId === this.currentPlayerId) {
        this.world.flyTo(pos, 18.0);
      }
    });

    // NPC events - Clean delegation through EntityRenderer → NpcManager
    this.eventBridge.onNpcSpawned((data) => {
      this.entities.createNpc(data.id, data.type, data.latitude, data.longitude);
      const pos: Position = { latitude: data.latitude, longitude: data.longitude, altitude: 0 };
      this.npcPositions.set(data.id, pos);
      this.npcHealth.set(data.id, { hitPoints: data.hitPoints, maxHitPoints: data.maxHitPoints });
      if (!this.npcInterpolators.has(data.id)) {
        const interpolator = new MovementInterpolator(pos, (p) => {
          this.entities.moveNpc(data.id, p.latitude, p.longitude, p.altitude || 0);
          const health = this.npcHealth.get(data.id);
          if (health && health.maxHitPoints > 0) {
            this.ui.updateNpcHealthBar(data.id, p, health.hitPoints, health.maxHitPoints);
          }
        });
        this.npcInterpolators.set(data.id, interpolator);
      }
      // Always show health for combat NPCs (hp > 0)
      if (data.maxHitPoints > 0) {
        this.ui.showNpcHealthBar(data.id, pos, data.hitPoints, data.maxHitPoints);
      }
    });
    this.eventBridge.onNpcUpdated((data) => {
      this.entities.updateNpc(data.id, data.hitPoints, data.maxHitPoints);
      const pos = this.npcPositions.get(data.id);
      this.npcHealth.set(data.id, { hitPoints: data.hitPoints, maxHitPoints: data.maxHitPoints });
      if (pos && data.maxHitPoints > 0) {
        this.ui.updateNpcHealthBar(data.id, pos, data.hitPoints, data.maxHitPoints);
      }
    });
    this.eventBridge.onNpcDied((data) => {
      console.log("npc died (animate)", data);
      // Trigger death animation through clean delegation chain
      this.entities.playNpcDeath(data.id, 0.8);
      // Hide health bar
      this.ui.hideNpcHealthBar(data.id);
      this.npcPositions.delete(data.id);
      this.npcHealth.delete(data.id);
      const interp = this.npcInterpolators.get(data.id);
      if (interp) {
        interp.stop();
        this.npcInterpolators.delete(data.id);
      }
    });

    // NPC movement updates
    this.eventBridge.onNpcMoved((data) => {
      const pos: Position = { latitude: data.latitude, longitude: data.longitude, altitude: data.altitude || 0 };
      const prev = this.npcPositions.get(data.id) || pos;
      this.npcPositions.set(data.id, pos);
      // Do not directly move here to avoid double-setting positions during interpolation
      // Ensure NPC exists
      if (!this.entities['npcManager']?.hasNpc(data.id)) {
        this.entities.createNpc(data.id, data.type, data.latitude, data.longitude);
      }

      // Interpolate movement for smoothness and control animation state
      let interp = this.npcInterpolators.get(data.id);
      if (!interp) {
        const start = this.npcPositions.get(data.id) || pos;
        interp = new MovementInterpolator(start, (p) => {
          this.entities.moveNpc(data.id, p.latitude, p.longitude, p.altitude || 0);
          const health = this.npcHealth.get(data.id);
          if (health && health.maxHitPoints > 0) {
            this.ui.updateNpcHealthBar(data.id, p, health.hitPoints, health.maxHitPoints);
          }
        });
        this.npcInterpolators.set(data.id, interp);
      }
      // Default NPC step duration ~1200ms (server tick * 2)
      interp.setTargetPosition(pos, 1200);
      // Determine actual movement distance
      const distanceMeters = this.calculateDistanceMeters(prev.latitude, prev.longitude, pos.latitude, pos.longitude);
      const movedEnough = distanceMeters > 0.05; // 5cm threshold
      // Animation state control
      if (data.isMoving && movedEnough) {
        // Ensure walking animation is active while actually moving
        interp.onAnimationComplete = undefined;
        this.entities.startNpcWalking?.(data.id);
      } else {
        // If not moving or movement is negligible, stop walking
        interp.onAnimationComplete = undefined;
        this.entities.stopNpcWalking?.(data.id);
      }
    });

    // Apply explicit rotation events
    this.eventBridge.onNpcRotated((data) => {
      const pos = this.npcPositions.get(data.id);
      if (pos) {
        this.entities.moveNpc(data.id, pos.latitude, pos.longitude, pos.altitude || 0, data.facingDegrees);
      }
    });
    this.eventBridge.onPlayerRotated((data) => {
      this.entities.facePlayer(data.id, data.facingDegrees);
    });

    // ⚔️ COMBAT ACTIONS - Support ALL players and NPCs
    this.eventBridge.on('combat-action', (action) => {
      console.log(`⚔️ Combat: ${action.attackerId} -> ${action.targetId} (${action.damage} damage)`);
      
      // Handle NPC attackers
      if (this.entities.hasNpc?.(action.attackerId)) {
        this.entities.stopNpcWalking?.(action.attackerId);
        this.entities.playNpcAttack?.(action.attackerId, 0.5);
      }
      
      // Handle PLAYER attackers (ANY player - current or other)
      if (this.entities.hasPlayer(action.attackerId)) {
        console.log(`⚔️ Player ${action.attackerId} is attacking - playing animation`);
        this.entities.playPlayerAttack(action.attackerId, 0.4);
      }

      // Update in-combat state for current player (health bar logic)
      if (this.currentPlayerId && (action.attackerId === this.currentPlayerId || action.targetId === this.currentPlayerId)) {
        this.isPlayerInCombat = true;
        if (this.combatClearTimeoutId) clearTimeout(this.combatClearTimeoutId);
        this.combatClearTimeoutId = setTimeout(() => {
          this.isPlayerInCombat = false;
          // If at full HP after combat window, hide bar
          if (this.currentPlayerHp && this.currentPlayerHp.hitPoints >= this.currentPlayerHp.maxHitPoints) {
            this.ui.hidePlayerHealthBar();
          }
        }, 5000);

        // Ensure bar is visible during combat
        const pos = this.entities.getPlayerPosition(this.currentPlayerId);
        if (pos && this.currentPlayerHp) {
          this.ui.showPlayerHealthBar(pos, this.currentPlayerHp.hitPoints, this.currentPlayerHp.maxHitPoints);
        }
      }
    });

    // Track player HP updates and show/hide bar based on combat or missing HP
    this.eventBridge.onPlayerStatsChanged((stats) => {
      this.currentPlayerHp = { hitPoints: stats.hitPoints, maxHitPoints: stats.maxHitPoints };
      if (!this.currentPlayerId) return;
      const pos = this.entities.getPlayerPosition(this.currentPlayerId);
      const shouldShow = this.isPlayerInCombat || stats.hitPoints < stats.maxHitPoints;
      if (pos && shouldShow) {
        this.ui.showPlayerHealthBar(pos, stats.hitPoints, stats.maxHitPoints);
      } else if (!shouldShow) {
        this.ui.hidePlayerHealthBar();
      }
    });

    // Show a quick death notification for current player only (with player ID filtering)
    this.eventBridge.onPlayerDied((data) => {
      console.log(`💀 Player death event received for: ${data.playerId} (current: ${this.currentPlayerId})`);
      
      // 🔥 CRITICAL: Only show death UI if it's for the current player
      if (data.playerId === this.currentPlayerId) {
        const map = this.world.getMap?.();
        const pos = map ? map.getCenter() : { lat: 40.7829, lng: -73.9654 } as any;
        this.ui.showFloatingText('You died!', { latitude: pos.lat, longitude: pos.lng, altitude: 0 }, '#ff4444', 2500);
        console.log(`💀 Showing death notification for current player: ${this.currentPlayerId}`);
      } else {
        console.log(`🚫 Ignoring death event for other player: ${data.playerId}`);
      }
    });
  }

  public async initializeMap(containerId: string, accessToken: string): Promise<void> {
    try {

      // Create the world foundation
      const map = await this.world.initialize(containerId, accessToken);

      // Initialize our renderers with the world
      this.entities.initialize(map);
      this.ui.initialize(map);

      this.isInitialized = true;

    } catch (error) {
      console.error('❌ Failed to raise the curtain:', error);
      throw error;
    }
  }

  // Removed GeoJSON-based fishing spot layer in favor of 3D objects

  // 🎯 Public API - Our stage directions

  public addCurrentPlayerMarker(playerId: string, latitude: number, longitude: number, characterConfig?: BackendCharacterConfig): void {
    if (!this.isInitialized) return;

    const position: Position = { latitude, longitude, altitude: 0 };

    this.entities.createPlayer(playerId, position, true, characterConfig);
  }

  public updatePlayerMarker(
    playerId: string,
    latitude: number,
    longitude: number,
    finalTargetLatitude?: number,
    finalTargetLongitude?: number,
    totalMovementSteps?: number,
    isMoving?: boolean
  ): void {
    if (!this.isInitialized) return;

    const currentPosition: Position = { latitude, longitude, altitude: 0 };
    const finalTarget = finalTargetLatitude && finalTargetLongitude
      ? { latitude: finalTargetLatitude, longitude: finalTargetLongitude, altitude: 0 }
      : undefined;

    // 🎯 Only create OTHER players here - current player is created by addCurrentPlayerMarker()
    const isCurrentPlayer = playerId === this.currentPlayerId;

    if (this.currentPlayerId && !isCurrentPlayer) {
      // // Make sure other player exists
      if (!this.entities.hasPlayer(playerId)) {
        // For other players, we don't have their character config yet - use defaults
        this.entities.createPlayer(playerId, currentPosition, false);
      }
    }

    // Handle the movement through our system
    this.movement.handlePlayerMovement(playerId, currentPosition, finalTarget, totalMovementSteps, isMoving);
  }

    public removePlayerMarker(playerId: string): void {
    if (!this.isInitialized) return;
    
    this.entities.removePlayer(playerId);
  }

  public updatePlayerCharacter(playerId: string, characterConfig: BackendCharacterConfig): void {
    if (!this.isInitialized) return;
    
    this.entities.updatePlayerCharacter(playerId, characterConfig);
  }

  public flyToLocation(latitude: number, longitude: number, zoom = 16): void {
    const position: Position = { latitude, longitude, altitude: 0 };
    this.world.flyTo(position, zoom);
  }

  public addChatBubble(message: string, latitude: number, longitude: number): void {
    const position: Position = { latitude, longitude, altitude: 0 };
    this.ui.showChatBubble(message, position);
  }

  public showDamageNumber(damage: number, latitude: number, longitude: number): void {
    const position: Position = { latitude, longitude, altitude: 0 };
    this.ui.showDamage(damage, position);
  }

  public destroy(): void {
    // Tear down the stage in order
    this.ui.destroy();
    this.entities.destroy();
    this.world.destroy();

    // Clear our state
    this.currentPlayerId = null;
    this.isInitialized = false;
  }
}