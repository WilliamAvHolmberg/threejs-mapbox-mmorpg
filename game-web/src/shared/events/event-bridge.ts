// Fully Type-Safe Event Bridge for Central Park PvP
// Used by EVERYTHING - Game Engine, Mapbox, SignalR, React - ALL TYPED!

import type { GameEventMap, GameEventName, GameEventListener } from './event-types';

export class EventBridge extends EventTarget {
  private static instance: EventBridge;

  public static getInstance(): EventBridge {
    if (!EventBridge.instance) {
      EventBridge.instance = new EventBridge();
    }
    return EventBridge.instance;
  }

  // ===== CORE TYPE-SAFE API =====
  
  /**
   * Emit a type-safe event
   */
  public emit<T extends GameEventName>(
    eventName: T, 
    detail: GameEventMap[T]
  ): void {
    this.dispatchEvent(new CustomEvent(eventName, { detail }));
  }

  /**
   * Listen to a type-safe event - returns unsubscribe function
   */
  public on<T extends GameEventName>(
    eventName: T,
    callback: GameEventListener<T>
  ): () => void {
    const handler = (e: Event) => {
      callback((e as CustomEvent<GameEventMap[T]>).detail);
    };
    
    this.addEventListener(eventName, handler);
    
    // Return unsubscribe function
    return () => this.removeEventListener(eventName, handler);
  }

  /**
   * Listen to event once, then auto-unsubscribe
   */
  public once<T extends GameEventName>(
    eventName: T,
    callback: GameEventListener<T>
  ): void {
    const unsubscribe = this.on(eventName, (detail) => {
      callback(detail);
      unsubscribe();
    });
  }

  // ===== CONVENIENCE METHODS FOR GAME ENGINE =====
  // These make the game engine code cleaner to read
  
  // Authentication
  public emitAuthStatusChanged(data: GameEventMap['auth-status-changed']) {
    this.emit('auth-status-changed', data);
  }

  // Game State
  public emitPlayerStatsChanged(data: GameEventMap['player-stats-changed']) {
    this.emit('player-stats-changed', data);
  }

  public emitPlayerMoved(data: GameEventMap['player-moved']) {
    this.emit('player-moved', data);
  }

  public emitGameJoined(data: GameEventMap['game-joined']) {
    this.emit('game-joined', data);
  }

  public emitGameLeft(data: GameEventMap['game-left']) {
    this.emit('game-left', data);
  }

  // Multiplayer
  public emitPlayersUpdated(data: GameEventMap['players-updated']) {
    this.emit('players-updated', data);
  }

  public emitPlayerJoined(data: GameEventMap['player-joined']) {
    this.emit('player-joined', data);
  }

  public emitPlayerLeft(data: GameEventMap['player-left']) {
    this.emit('player-left', data);
  }

  // Chat
  public emitChatReceived(data: GameEventMap['chat-received']) {
    this.emit('chat-received', data);
  }

  public emitChatSent(data: GameEventMap['chat-sent']) {
    this.emit('chat-sent', data);
  }

  // Connection
  public emitConnectionStatusChanged(data: GameEventMap['connection-status-changed']) {
    this.emit('connection-status-changed', data);
  }

  public emitConnectionError(data: GameEventMap['connection-error']) {
    this.emit('connection-error', data);
  }

  // Combat
  public emitDamageDealt(data: GameEventMap['damage-dealt']) {
    this.emit('damage-dealt', data);
  }

  public emitCombatAction(data: GameEventMap['combat-action']) {
    this.emit('combat-action', data);
  }

  // XP/Level
  public emitXpGained(data: GameEventMap['xp-gained']) {
    this.emit('xp-gained', data);
  }
  public emitLevelUp(data: GameEventMap['level-up']) {
    this.emit('level-up', data);
  }

  // Character
  public emitCharacterConfigUpdated(data: GameEventMap['character-config-updated']) {
    this.emit('character-config-updated', data);
  }

  // Character Creator
  public emitCharacterCreatorOpenRequest(data: GameEventMap['character-creator-open-request']) {
    this.emit('character-creator-open-request', data);
  }

  public emitCharacterCreatorSaveRequest(data: GameEventMap['character-creator-save-request']) {
    this.emit('character-creator-save-request', data);
  }

  public emitCharacterCreatorCurrentConfig(data: GameEventMap['character-creator-current-config']) {
    this.emit('character-creator-current-config', data);
  }

  // Map/Graphics
  public emitMapClicked(data: GameEventMap['map-clicked']) {
    this.emit('map-clicked', data);
  }

  public emitMapLoaded(data: GameEventMap['map-loaded']) {
    this.emit('map-loaded', data);
  }

  public emitPlayerMarkerUpdated(data: GameEventMap['player-marker-updated']) {
    this.emit('player-marker-updated', data);
  }

  // UI Commands (React → Game Engine)
  public emitMoveRequest(data: GameEventMap['move-request']) {
    this.emit('move-request', data);
  }

  public emitChatRequest(data: GameEventMap['chat-request']) {
    this.emit('chat-request', data);
  }

  public emitJoinGameRequest(data: GameEventMap['join-game-request']) {
    this.emit('join-game-request', data);
  }

  public emitAttackRequest(data: GameEventMap['attack-request']) {
    this.emit('attack-request', data);
  }
  // Fishing & Inventory commands
  public emitFishingStartRequest(data: GameEventMap['fishing-start-request']) {
    this.emit('fishing-start-request', data);
  }
  public emitUseItemRequest(data: GameEventMap['use-item-request']) {
    this.emit('use-item-request', data);
  }

  // NPC
  public emitNpcSpawned(data: GameEventMap['npc-spawned']) {
    this.emit('npc-spawned', data);
  }

  public emitNpcUpdated(data: GameEventMap['npc-updated']) {
    this.emit('npc-updated', data);
  }

  public emitNpcDied(data: GameEventMap['npc-died']) {
    this.emit('npc-died', data);
  }

  public emitNpcMoved(data: GameEventMap['npc-moved']) {
    this.emit('npc-moved', data);
  }

  public emitAttackNpcRequest(data: GameEventMap['attack-npc-request']) {
    this.emit('attack-npc-request', data);
  }
  public emitLockNpcRequest(data: GameEventMap['lock-npc-request']) {
    this.emit('lock-npc-request', data);
  }

  public emitLogoutRequest() {
    this.emit('logout-request', {});
  }

  // Errors
  public emitGameError(data: GameEventMap['game-error']) {
    this.emit('game-error', data);
  }

  public emitNetworkError(data: GameEventMap['network-error']) {
    this.emit('network-error', data);
  }

  // ===== TYPED LISTENER SHORTCUTS =====
  // For cleaner game engine code

  public onPlayerStatsChanged(callback: GameEventListener<'player-stats-changed'>) {
    return this.on('player-stats-changed', callback);
  }

  public onPlayerMoved(callback: GameEventListener<'player-moved'>) {
    return this.on('player-moved', callback);
  }

  public onChatReceived(callback: GameEventListener<'chat-received'>) {
    return this.on('chat-received', callback);
  }

  public onCharacterConfigUpdated(callback: GameEventListener<'character-config-updated'>) {
    return this.on('character-config-updated', callback);
  }

  public onCharacterCreatorOpenRequest(callback: GameEventListener<'character-creator-open-request'>) {
    return this.on('character-creator-open-request', callback);
  }

  public onCharacterCreatorSaveRequest(callback: GameEventListener<'character-creator-save-request'>) {
    return this.on('character-creator-save-request', callback);
  }

  public onCharacterCreatorCurrentConfig(callback: GameEventListener<'character-creator-current-config'>) {
    return this.on('character-creator-current-config', callback);
  }

  public onPlayersUpdated(callback: GameEventListener<'players-updated'>) {
    return this.on('players-updated', callback);
  }

  public onConnectionStatusChanged(callback: GameEventListener<'connection-status-changed'>) {
    return this.on('connection-status-changed', callback);
  }

  public onMoveRequest(callback: GameEventListener<'move-request'>) {
    return this.on('move-request', callback);
  }

  public onChatRequest(callback: GameEventListener<'chat-request'>) {
    return this.on('chat-request', callback);
  }

  public onJoinGameRequest(callback: GameEventListener<'join-game-request'>) {
    return this.on('join-game-request', callback);
  }

  public onAttackRequest(callback: GameEventListener<'attack-request'>) {
    return this.on('attack-request', callback);
  }

  public onNpcSpawned(callback: GameEventListener<'npc-spawned'>) {
    return this.on('npc-spawned', callback);
  }

  public onNpcUpdated(callback: GameEventListener<'npc-updated'>) {
    return this.on('npc-updated', callback);
  }

  public onNpcDied(callback: GameEventListener<'npc-died'>) {
    return this.on('npc-died', callback);
  }

  public onNpcMoved(callback: GameEventListener<'npc-moved'>) {
    return this.on('npc-moved', callback);
  }
  public onPlayerStartedFishing(callback: GameEventListener<'player-started-fishing'>) {
    return this.on('player-started-fishing', callback);
  }
  public onPlayerStoppedFishing(callback: GameEventListener<'player-stopped-fishing'>) {
    return this.on('player-stopped-fishing', callback);
  }
  // Inventory & Fishing events
  public onInventoryUpdated(callback: GameEventListener<'inventory-updated'>) {
    return this.on('inventory-updated', callback);
  }
  public onFishingSpots(callback: GameEventListener<'fishing-spots'>) {
    return this.on('fishing-spots', callback);
  }
  public onFishingResult(callback: GameEventListener<'fishing-result'>) {
    return this.on('fishing-result', callback);
  }
  public onItemUsed(callback: GameEventListener<'item-used'>) {
    return this.on('item-used', callback);
  }

  // Rotation events
  public onNpcRotated(callback: GameEventListener<'npc-rotated'>) {
    return this.on('npc-rotated', callback);
  }
  public onPlayerRotated(callback: GameEventListener<'player-rotated'>) {
    return this.on('player-rotated', callback);
  }

  public emitPlayerDied(data: GameEventMap['player-died']) {
    this.emit('player-died', data);
  }
  public onPlayerDied(callback: GameEventListener<'player-died'>) {
    return this.on('player-died', callback);
  }

  public emitPlayerTeleported(data: GameEventMap['player-teleported']) {
    this.emit('player-teleported', data);
  }
  public onPlayerTeleported(callback: GameEventListener<'player-teleported'>) {
    return this.on('player-teleported', callback);
  }

  public onAttackNpcRequest(callback: GameEventListener<'attack-npc-request'>) {
    return this.on('attack-npc-request', callback);
  }
  public onLockNpcRequest(callback: GameEventListener<'lock-npc-request'>) {
    return this.on('lock-npc-request', callback);
  }

  public onMapClicked(callback: GameEventListener<'map-clicked'>) {
    return this.on('map-clicked', callback);
  }

  public onGameJoined(callback: GameEventListener<'game-joined'>) {
    return this.on('game-joined', callback);
  }

  public onDamageDealt(callback: GameEventListener<'damage-dealt'>) {
    return this.on('damage-dealt', callback);
  }
}