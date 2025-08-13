// 🌊 Movement System - The dance of entities
// Coordinates all movement in our world

import type { Position, MovementTarget } from './types';
import { EntityRenderer } from './entity-renderer';

export class MovementSystem {
  // EventBridge for future use
  private entityRenderer: EntityRenderer | null = null; // EntityRenderer instance
  private uiRenderer: any; // UIRenderer instance

  constructor(_eventBridge: any) {
    // EventBridge passed for future use
  }

  setRenderers(entityRenderer: EntityRenderer, uiRenderer: any): void {
    this.entityRenderer = entityRenderer;
    this.uiRenderer = uiRenderer;
  }

  handleMoveRequest(playerId: string, targetPosition: Position): void {
    // Show where we're going
    this.uiRenderer.showTarget(targetPosition);
    
    console.log(`🌊 Move request: ${playerId} → (${targetPosition.latitude.toFixed(6)}, ${targetPosition.longitude.toFixed(6)})`);
  }

  teleportPlayer(playerId: string, targetPosition: Position): void {
    if(!this.entityRenderer) return;
    // Use explicit teleport to avoid interpolation fighting the snap
    this.entityRenderer.teleportPlayer(playerId, targetPosition);
  }

  handlePlayerMovement(
    playerId: string,
    currentPosition: Position,
    finalTarget?: Position,
    steps?: number,
    isMoving?: boolean
  ): void {
    if (!this.entityRenderer) return;

    // Calculate movement timing
    const duration = steps ? steps * 600 : 2000; // 600ms per server tick
    
    const target: MovementTarget = {
      position: currentPosition,
      duration,
      steps
    };

    // Move the player entity
    this.entityRenderer.movePlayer(playerId, target, finalTarget);

    // 🎯 CRITICAL FIX: Only show target marker for current player
    const isCurrentPlayer = this.entityRenderer.getCurrentPlayerId() === playerId;
    
    if (isCurrentPlayer) {
      if (finalTarget && isMoving) {
        this.uiRenderer.showTarget(finalTarget);
      } else if (!isMoving) {
        this.uiRenderer.hideTarget();
      }
    }
  }

  stopMovement(playerId: string): void {
    // 🎯 Only hide target marker for current player
    const isCurrentPlayer = this.entityRenderer?.getCurrentPlayerId() === playerId;
    
    if (isCurrentPlayer) {
      this.uiRenderer.hideTarget();
    } else {
    }
  }

  getCurrentPlayerPosition(): Position | null {
    return this.entityRenderer?.getCurrentPlayerPosition() || null;
  }

  getPlayerPosition(playerId: string): Position | null {
    return this.entityRenderer?.getPlayerPosition(playerId) || null;
  }

  // Helper to calculate distance between positions
  calculateDistance(from: Position, to: Position): number {
    const R = 6371e3; // Earth's radius in meters
    const φ1 = from.latitude * Math.PI / 180;
    const φ2 = to.latitude * Math.PI / 180;
    const Δφ = (to.latitude - from.latitude) * Math.PI / 180;
    const Δλ = (to.longitude - from.longitude) * Math.PI / 180;

    const a = Math.sin(Δφ/2) * Math.sin(Δφ/2) +
              Math.cos(φ1) * Math.cos(φ2) *
              Math.sin(Δλ/2) * Math.sin(Δλ/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));

    return R * c; // Distance in meters
  }

  // Helper to estimate movement duration based on distance
  estimateMovementDuration(from: Position, to: Position): number {
    const distance = this.calculateDistance(from, to);
    const speed = 5; // meters per second (walking speed)
    return Math.max(1000, distance / speed * 1000); // minimum 1 second
  }
}