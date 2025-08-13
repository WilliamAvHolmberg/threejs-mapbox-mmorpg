// Complete Type-Safe Event System for Central Park PvP
// ALL events in the entire application - game engine, React, everything!

import type { BackendCharacterConfig } from '../../types/game-types';

export interface GameEventMap {
  // ===== AUTHENTICATION EVENTS =====
  'auth-status-changed': { 
    isAuthenticated: boolean; 
    user: { email: string; playerName: string } | null;
  };
  'auth-error': { error: string };

  // ===== GAME STATE EVENTS =====
  'player-stats-changed': { 
    playerId: string;  // 🔥 CRITICAL: Must include playerId to prevent cross-player contamination
    hitPoints: number; 
    maxHitPoints: number;
    level?: number;
  };
  
  'player-moved': { 
    playerId: string; 
    playerName: string;
    latitude: number; 
    longitude: number;
    altitude?: number;
    finalTargetLatitude?: number; // 🎯 Where the user ultimately wants to go
    finalTargetLongitude?: number; // 🎯 Where the user ultimately wants to go
    isMoving: boolean; // 🎯 Whether the player is still moving
    totalMovementSteps: number; // 🎯 Total steps planned for movement (for precise animation duration)
  };
  
  'game-joined': { 
    playerId: string; 
    playerName: string;
    latitude: number; 
    longitude: number;
    hitPoints: number;
    maxHitPoints: number;
    characterConfig?: BackendCharacterConfig; // Character appearance config from backend
  };

  'game-left': { 
    playerId: string; 
    reason?: string;
  };

  // ===== MULTIPLAYER EVENTS =====
  'players-updated': Array<{
    id: string; 
    name: string; 
    position: { lat: number; lng: number };
    isOnline: boolean;
  }>;
  
  'player-joined': { 
    playerId: string; 
    playerName: string; 
    latitude: number; 
    longitude: number;
    altitude?: number;
    hitPoints: number;
    maxHitPoints: number;
    characterConfig?: BackendCharacterConfig; // Character appearance config from backend
  };
  
  'player-left': { 
    playerId: string; 
    playerName: string;
  };

  // ===== CHAT EVENTS =====
  'chat-received': { 
    id: string;
    playerName: string; 
    message: string; 
    latitude: number;
    longitude: number;
    timestamp: string;
  };
  'chat-history': Array<{
    id: string;
    playerName: string;
    message: string;
    latitude: number;
    longitude: number;
    timestamp: string;
  }>;
  
  'chat-sent': { 
    message: string;
    timestamp: string;
  };

  // ===== CONNECTION EVENTS =====
  'connection-status-changed': { 
    connected: boolean;
    reconnecting?: boolean;
  };
  
  'connection-error': { 
    error: string;
    reconnectAttempt?: number;
  };

  // ===== COMBAT EVENTS =====
  'damage-dealt': { 
    amount: number; 
    attacker: string;
    target: string;
    position: { lat: number; lng: number };
  };
  
  'combat-action': { 
    attackerId: string;
    targetId: string; 
    damage: number;
    timestamp: string;
  };

  // ===== XP/LEVEL EVENTS =====
  'xp-gained': {
    playerId: string;
    skill: string;
    amount: number;
    timestamp: string;
  };
  'level-up': {
    playerId: string;
    skill: string;
    level: number;
    timestamp: string;
  };

  // ===== MAP/GRAPHICS EVENTS =====
  'map-clicked': {
    latitude: number;
    longitude: number;
    altitude?: number;
  };

  'map-loaded': {
    center: { lat: number; lng: number };
    zoom: number;
  };

  'player-marker-updated': {
    playerId: string;
    position: { lat: number; lng: number };
    visible: boolean;
  };

  // ===== UI COMMAND EVENTS (React → Game Engine) =====
  'move-request': { 
    latitude: number; 
    longitude: number;
    altitude?: number;
  };
  
  'chat-request': { 
    message: string;
  };
  
  'join-game-request': { 
    playerName: string;
  };
  
  'attack-request': { 
    targetId: string;
  };

  // Fishing & Inventory UI commands
  'fishing-start-request': { spotId: string };
  'use-item-request': { itemKey: string };

  // Fishing state events
  'player-started-fishing': { playerId: string; spotId: string };
  'player-stopped-fishing': { playerId: string; reason?: string };

  'logout-request': {};

  // ===== NPC EVENTS =====
  'npc-spawned': {
    id: string;
    type: string;
    latitude: number;
    longitude: number;
    altitude?: number;
    hitPoints: number;
    maxHitPoints: number;
  };

  // ===== INVENTORY & FISHING EVENTS =====
  'inventory-updated': Array<{ item: string; quantity: number }>;
  'fishing-spots': Array<{ id: string; latitude: number; longitude: number; radiusMeters: number; cooldownSeconds: number }>;
  'fishing-result': { success: boolean; error?: string; item?: string; qty: number; cooldownMs: number };
  'item-used': { item: string; healed: number };

  'npc-updated': {
    id: string;
    hitPoints: number;
    maxHitPoints: number;
  };

  'npc-died': {
    id: string;
    type: string;
  };

  'npc-moved': {
    id: string;
    type: string;
    latitude: number;
    longitude: number;
    altitude?: number;
    isMoving?: boolean;
    totalMovementSteps?: number;
  };

  // Explicit rotation events
  'npc-rotated': {
    entityType: 'npc';
    id: string;
    facingDegrees: number;
  };
  'player-rotated': {
    entityType: 'player';
    id: string;
    facingDegrees: number;
  };

  // Player lifecycle
  'player-died': {
    playerId: string;
    deaths: number;
    reason?: string;
  };
  'player-teleported': {
    playerId: string;
    playerName: string;
    latitude: number;
    longitude: number;
    altitude?: number;
    reason?: string;
  };

  // ===== UI NPC COMMANDS =====
  'attack-npc-request': {
    npcId: string;
  };
  'lock-npc-request': {
    npcId: string;
  };

  // ===== ERROR EVENTS =====
  'game-error': {
    error: string;
    context?: string;
    recoverable: boolean;
  };

  'network-error': {
    error: string;
    endpoint?: string;
  };

  // ===== CHARACTER EVENTS =====
  'character-config-updated': {
    playerId: string;
    playerName: string;
    config: BackendCharacterConfig;
  };

  // Character creator requests
  'character-creator-open-request': {};
  'character-creator-save-request': {
    config: BackendCharacterConfig;
  };
  'character-creator-current-config': {
    config: BackendCharacterConfig | null;
  };
}

// Helper types for commonly used event data
export type ChatMessage = GameEventMap['chat-received'];
export type Player = {
  id: string;
  name: string;
  position: { lat: number; lng: number };
  isOnline: boolean;
};
export type PlayerStats = GameEventMap['player-stats-changed'];
export type ConnectionStatus = GameEventMap['connection-status-changed'];

// Type-safe event names
export type GameEventName = keyof GameEventMap;

// Type-safe event listener
export type GameEventListener<T extends GameEventName> = (detail: GameEventMap[T]) => void;