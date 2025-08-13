// Central Park PvP Game Engine
// This is the main orchestrator for our vanilla JS game engine
import { SignalRGameClient } from '../communication/signalr-client';
import { MapboxManager } from '../graphics/mapbox-manager';
import { EventBridge } from '../../shared/events/event-bridge';
import type { BackendCharacterConfig } from '../../types/game-types';

export class CentralParkPvPEngine {
  private signalrClient: SignalRGameClient;
  private mapboxManager: MapboxManager;
  private eventBridge: EventBridge;
  private isInitialized = false;
  private gameLoopId: number | null = null;

  // Game state
  private currentPlayer: {
    id: string;
    name: string;
    position: { lat: number; lng: number };
    stats: { hitPoints: number; maxHitPoints: number };
    isAttacking?: boolean;
    isLocked?: boolean;
  } | null = null;

  private otherPlayers: Map<string, {
    id: string;
    name: string;
    position: { lat: number; lng: number };
  }> = new Map();

  // Character config tracking
  private playerCharacterConfigs = new Map<string, BackendCharacterConfig>();

  constructor() {
    this.eventBridge = EventBridge.getInstance();
    this.signalrClient = new SignalRGameClient();
    this.mapboxManager = new MapboxManager();

    this.setupEventHandlers();
    this.setupUIEventHandlers();
    console.log('🎮 Central Park PvP Engine initialized');
  }

  private setupUIEventHandlers(): void {
    // Listen for join game requests from UI - FULLY TYPED!
    this.eventBridge.onJoinGameRequest(async (data) => {
      try {
        console.log('🎯 Join game request received for:', data.playerName);
        await this.joinGame(data.playerName);
      } catch (error) {
        console.error('❌ Failed to join game from UI:', error);
        this.eventBridge.emitGameError({
          error: `Failed to join game: ${error}`,
          context: 'join-game',
          recoverable: true
        });
      }
    });

    // Listen for move requests from UI - FULLY TYPED!
    this.eventBridge.onMoveRequest(async (data) => {
      try {
        if (this.currentPlayer?.isAttacking) {
          console.warn('⏳ Skipping move: player is attacking');
          return;
        }
        // Stop fishing when movement is requested
        try { await this.signalrClient.stopFishing(); } catch {}
        // Immediate local stop to avoid animation lag
        if (this.currentPlayer) {
          this.eventBridge.emit('player-stopped-fishing' as any, { playerId: this.currentPlayer.id, reason: 'move' } as any);
        }
        await this.movePlayer(data.latitude, data.longitude);
      } catch (error) {
        console.error('❌ Failed to move player:', error);
        this.eventBridge.emitGameError({
          error: `Failed to move player: ${error}`,
          context: 'move-player',
          recoverable: true
        });
      }
    });

    // Listen for chat requests from UI - FULLY TYPED!
    this.eventBridge.onChatRequest(async (data) => {
      try {
        console.log('🎯 Chat request received:', data.message);
        await this.sendChatMessage(data.message);
      } catch (error) {
        console.error('❌ Failed to send chat:', error);
        this.eventBridge.emitGameError({
          error: `Failed to send chat: ${error}`,
          context: 'send-chat',
          recoverable: true
        });
      }
    });

    // Fishing & Inventory UI commands (spots auto-sent on join)
    this.eventBridge.on('fishing-start-request', async (data) => {
      try { await this.signalrClient.startFishing(data.spotId); } catch (e) { console.error(e); }
    });
    this.eventBridge.on('use-item-request', async (data) => {
      try { await this.signalrClient.useItem(data.itemKey); } catch (e) { console.error(e); }
    });

    // Listen for attack requests from UI - FULLY TYPED!
    this.eventBridge.onAttackRequest(async (data) => {
      try {
        console.log('🎯 Attack request received:', data.targetId);
        // Stop fishing immediately on player attack
        try { await this.signalrClient.stopFishing(); } catch {}
        if (this.currentPlayer) {
          this.eventBridge.emit('player-stopped-fishing' as any, { playerId: this.currentPlayer.id, reason: 'attack' } as any);
        }
        await this.attackPlayer(data.targetId);
      } catch (error) {
        console.error('❌ Failed to attack player:', error);
        this.eventBridge.emitGameError({
          error: `Failed to attack: ${error}`,
          context: 'attack-player',
          recoverable: true
        });
      }
    });

    // Attack NPC request
    this.eventBridge.onAttackNpcRequest(async (data) => {
      try {
        console.log('🎯 Attack NPC request received:', data.npcId);
        // Stop fishing immediately on NPC attack
        try { await this.signalrClient.stopFishing(); } catch {}
        if (this.currentPlayer) {
          this.eventBridge.emit('player-stopped-fishing' as any, { playerId: this.currentPlayer.id, reason: 'attack_npc' } as any);
        }
        await this.attackNpc(data.npcId);
      } catch (error) {
        console.error('❌ Failed to attack NPC:', error);
        this.eventBridge.emitGameError({
          error: `Failed to attack NPC: ${error}`,
          context: 'attack-npc',
          recoverable: true
        });
      }
    });

    // Lock NPC request
    this.eventBridge.onLockNpcRequest(async (data) => {
      try {
        console.log('🎯 Lock NPC request received:', data.npcId);
        // Stop fishing when entering combat lock
        try { await this.signalrClient.stopFishing(); } catch {}
        if (this.currentPlayer) {
          this.eventBridge.emit('player-stopped-fishing' as any, { playerId: this.currentPlayer.id, reason: 'lock_npc' } as any);
        }
        if (this.currentPlayer) this.currentPlayer.isLocked = true;
        await this.signalrClient.lockNpc(data.npcId);
      } catch (error) {
        console.error('❌ Failed to lock NPC:', error);
        this.eventBridge.emitGameError({
          error: `Failed to lock NPC: ${error}`,
          context: 'lock-npc',
          recoverable: true
        });
      }
    });
  }

  private setupEventHandlers(): void {
    // Handle successful game join - FULLY TYPED!
    this.eventBridge.onGameJoined((data) => {
      // Update current player with full game join data
      this.currentPlayer = {
        id: data.playerId,
        name: data.playerName,
        position: { lat: data.latitude, lng: data.longitude },
        stats: { hitPoints: data.hitPoints, maxHitPoints: data.maxHitPoints }
      };

      // Store character config if provided
      if (data.characterConfig) {
        this.playerCharacterConfigs.set(data.playerId, data.characterConfig);
        console.log(`🎨 Stored character config for ${data.playerName}:`, data.characterConfig);
      }

      this.mapboxManager.flyToLocation(data.latitude, data.longitude, 18.5);

      console.log(`✅ Game joined: ${data.playerName} (${data.playerId}) at (${data.latitude}, ${data.longitude})`);

      // Update map with current player
      //this.mapboxManager.addCurrentPlayerMarker(data.latitude, data.longitude);
    });

    // Handle player stats updates - FULLY TYPED! (with player ID filtering)
    this.eventBridge.onPlayerStatsChanged((stats) => {
      // 🔥 CRITICAL: Only update stats if it's for the current player
      if (this.currentPlayer && stats.playerId === this.currentPlayer.id) {
        this.currentPlayer.stats = { hitPoints: stats.hitPoints, maxHitPoints: stats.maxHitPoints };
        console.log(`❤️ Player stats updated for ${this.currentPlayer.name}: ${stats.hitPoints}/${stats.maxHitPoints} HP`);
      } else if (stats.playerId !== this.currentPlayer?.id) {
        console.log(`🚫 Ignoring stats update for other player: ${stats.playerId} (current: ${this.currentPlayer?.id})`);
      }
    });

    // Handle player movement - FULLY TYPED!
    this.eventBridge.onPlayerMoved((data) => {
      if (this.currentPlayer && data.playerId === this.currentPlayer.id) {
        // Update current player position
        this.currentPlayer.position = { lat: data.latitude, lng: data.longitude };

        // 🎯 Use final target approach for current player too
        this.mapboxManager.updatePlayerMarker(
          data.playerId,
          data.latitude,
          data.longitude,
          data.finalTargetLatitude,
          data.finalTargetLongitude,
          data.totalMovementSteps,
          data.isMoving
        );
      } else {
        // Update other player
        const otherPlayer = this.otherPlayers.get(data.playerId);
        if (otherPlayer) {
          otherPlayer.position = { lat: data.latitude, lng: data.longitude };
        }
        this.mapboxManager.updatePlayerMarker(
          data.playerId,
          data.latitude,
          data.longitude,
          data.finalTargetLatitude,
          data.finalTargetLongitude,
          data.totalMovementSteps,
          data.isMoving
        );
      }
    });

    // Handle player joining - FULLY TYPED!
    this.eventBridge.on('player-joined', (data) => {
      const newPlayer = {
        id: data.playerId,
        name: data.playerName,
        position: { lat: data.latitude, lng: data.longitude },
        stats: { hitPoints: data.hitPoints, maxHitPoints: data.maxHitPoints },
        characterConfig: data.characterConfig
      };

      this.otherPlayers.set(data.playerId, newPlayer);
      this.mapboxManager.updatePlayerMarker(data.playerId, data.latitude, data.longitude);

      if (data.characterConfig) {
        this.playerCharacterConfigs.set(data.playerId, data.characterConfig);
        this.mapboxManager.updatePlayerCharacter(data.playerId, data.characterConfig);
      }
      console.log(`👋 Player joined: ${data.playerName}`);

      // Emit updated players list
      this.emitPlayersUpdate();
    });

    // Handle character config updates - FULLY TYPED!
    this.eventBridge.onCharacterConfigUpdated((data) => {
      console.log(`🎨 Character config updated for ${data.playerName} (${data.playerId}):`, data.config);

      // Store updated config
      this.playerCharacterConfigs.set(data.playerId, data.config);

      // Update character model in 3D world (destroy and recreate approach)
      this.mapboxManager.updatePlayerCharacter(data.playerId, data.config);
    });

    // Handle character creator requests - FULLY TYPED!
    this.eventBridge.onCharacterCreatorOpenRequest(() => {
      console.log('🎨 Character creator open request received');

      // Send current player's character config
      const currentConfig = this.getCurrentPlayerCharacterConfig();
      this.eventBridge.emitCharacterCreatorCurrentConfig({ config: currentConfig });
    });

    this.eventBridge.onCharacterCreatorSaveRequest(async (data) => {
      console.log('🎨 Character creator save request received:', data.config);

      try {
        await this.updateCharacterConfig(data.config);
        console.log('✅ Character config saved successfully');
      } catch (error) {
        console.error('❌ Failed to save character config:', error);
        // TODO: Emit error event back to UI
      }
    });

    // Handle player leaving - FULLY TYPED!
    this.eventBridge.on('player-left', (data) => {
      this.otherPlayers.delete(data.playerId);
      this.mapboxManager.removePlayerMarker(data.playerId);
      console.log(`👋 Player left: ${data.playerName}`);

      // Emit updated players list
      this.emitPlayersUpdate();
    });

    // Handle chat messages - FULLY TYPED!
    this.eventBridge.onChatReceived((message) => {
      console.log(`💬 ${message.playerName}: ${message.message}`);
      this.mapboxManager.addChatBubble(
        `${message.message}`,
        message.latitude,
        message.longitude
      );
    });

    // Handle connection status - FULLY TYPED!
    this.eventBridge.onConnectionStatusChanged((status) => {
      console.log(`🔌 Connection: ${status.connected ? 'Connected' : 'Disconnected'}`);
      if (status.reconnecting) {
        console.log('🔄 Reconnecting...');
      }
    });

    // Fishing & Inventory events
    this.eventBridge.on('fishing-spots', (spots) => {
      console.log('🎣 Fishing spots received:', spots.length);
    });
    this.eventBridge.on('inventory-updated', (inv) => {
      console.log('🎒 Inventory updated:', inv);
    });
    this.eventBridge.on('fishing-result', (payload) => {
      if (payload.success) {
        console.log(`✅ Caught ${payload.qty} ${payload.item}`);
        // Toast notification
        const pos = this.mapboxManager['world']?.getMap?.()?.getCenter();
        if (pos) {
          this.mapboxManager['ui']?.showToast?.(`Caught ${payload.qty} ${payload.item}`, '#8be28b');
        } else {
          this.mapboxManager['ui']?.showToast?.(`Caught ${payload.qty} ${payload.item}`, '#8be28b');
        }
      } else {
        console.log(`❌ Fishing failed: ${payload.error}`);
        this.mapboxManager['ui']?.showToast?.(payload.error || 'Fishing failed', '#ff9e9e');
      }
    });
    this.eventBridge.on('item-used', (payload) => {
      console.log(`🍽️ Used ${payload.item}, healed ${payload.healed}`);
    });

    // Handle combat actions - FULLY TYPED!
    // NOTE: Combat animations are now handled in MapboxManager for ALL players
    this.eventBridge.on('combat-action', (action) => {
      console.log(`⚔️ Combat: ${action.attackerId} -> ${action.targetId} (${action.damage} damage)`);
      // Animation handling is now delegated to MapboxManager for consistency
    });

    // Handle damage display - FULLY TYPED!
    this.eventBridge.onDamageDealt((damage) => {
      console.log(`💥 Damage: ${damage.attacker} dealt ${damage.amount} to ${damage.target}`);
      // Could add damage number animations here
      this.mapboxManager.showDamageNumber(damage.amount, damage.position.lat, damage.position.lng);
    });
  }

  public async initialize(mapContainerId: string, mapboxToken: string): Promise<void> {
    try {
      console.log('🚀 Initializing Central Park PvP (without SignalR)...');

      // Initialize Mapbox only
      await this.mapboxManager.initializeMap(mapContainerId, mapboxToken);

      this.isInitialized = true;
      console.log('✅ Game engine ready (map only)!');

      // Start game loop (but SignalR will connect later after auth)
      this.startGameLoop();

    } catch (error) {
      console.error('❌ Failed to initialize game engine:', error);
      throw error;
    }
  }

  public async connectToGameServer(): Promise<boolean> {
    try {
      // Check if already connected
      if (this.signalrClient.isConnectedToServer()) {
        console.log('ℹ️ Already connected to game server');
        return true;
      }

      console.log('🔌 Connecting to game server (authenticated)...');

      const connected = await this.signalrClient.connect();
      if (!connected) {
        throw new Error('Failed to connect to game server');
      }

      console.log('✅ Connected to game server!');
      return true;
    } catch (error) {
      console.error('❌ Failed to connect to game server:', error);
      throw error;
    }
  }

  public async joinGame(playerName: string): Promise<void> {
    if (!this.isInitialized) {
      const retry = async (attempt = 1, maxAttempts = 4): Promise<void> => {
        if (attempt > maxAttempts) {
          throw new Error('Game engine not initialized after 4 retries');
        }
        
        if (!this.isInitialized) {
          const delay = Math.min(1000 * Math.pow(2, attempt - 1), 8000);
          console.log(`⏳ Game engine not ready, retrying in ${delay}ms (attempt ${attempt}/${maxAttempts})`);
          await new Promise(resolve => setTimeout(resolve, delay));
          return retry(attempt + 1, maxAttempts);
        }
        
        // Engine is ready, we can proceed
        return;
      };
      
      await retry();
    }

    try {
      // First, connect to SignalR (now that user is authenticated)
      const connected = await this.connectToGameServer();
      if (!connected) {
        throw new Error('Failed to connect to game server');
      }

      // Set current player (will be updated when server responds)
      //   this.currentPlayer = {
      //     id: 'temp', // Will be updated by server
      //     name: playerName,
      //     position: { lat: 40.7829, lng: -73.9654 }, // Default spawn
      //     stats: { hitPoints: 10, maxHitPoints: 10 }
      //   };

      console.log(`🎮 Joining game as: ${playerName}`);

      // Call SignalR directly (no event loop)
      await this.signalrClient.joinGame(playerName);

    } catch (error) {
      console.error('❌ Failed to join game:', error);
      throw error;
    }
  }

  private startGameLoop(): void {
    if (this.gameLoopId) return;

    // Simple game loop for future enhancements
    const gameLoop = () => {
      // Update game state
      this.updateGameState();

      // Update UI
      this.updateUI();

      // Continue loop
      this.gameLoopId = requestAnimationFrame(gameLoop);
    };

    this.gameLoopId = requestAnimationFrame(gameLoop);
    console.log('🔄 Game loop started');
  }

  private updateGameState(): void {
    // Update any local game state here
    // For now, we rely on server updates
  }

  private updateUI(): void {
    // Emit events for UI updates (React layer will listen to these)
    if (this.currentPlayer) {
      // Update player list for UI - FULLY TYPED!
      const allPlayers = [
        {
          id: this.currentPlayer.id,
          name: this.currentPlayer.name,
          position: this.currentPlayer.position,
          isOnline: true
        },
        ...Array.from(this.otherPlayers.values()).map(player => ({
          id: player.id,
          name: player.name,
          position: player.position,
          isOnline: true
        }))
      ];

      this.eventBridge.emitPlayersUpdated(allPlayers);
    }
  }

  // Legacy UI methods removed - React handles all UI now!

  // Helper method to emit players update - FULLY TYPED!
  private emitPlayersUpdate(): void {
    const allPlayers = Array.from(this.otherPlayers.values()).map(player => ({
      id: player.id,
      name: player.name,
      position: player.position,
      isOnline: true
    }));

    this.eventBridge.emitPlayersUpdated(allPlayers);
  }

  // TYPED ACTION METHODS - Used by UI components
  public async movePlayer(latitude: number, longitude: number): Promise<void> {
    if (!this.currentPlayer || !this.signalrClient.isConnectedToServer()) {
      throw new Error('Cannot move player - not connected');
    }
    if (this.currentPlayer.isAttacking) {
      console.warn('⏳ Ignoring move: currently attacking');
      return;
    }

    try {
      await this.signalrClient.movePlayer(latitude, longitude);
    } catch (error) {
      console.error('❌ Failed to send move request:', error);
      throw error;
    }
  }

  public async sendChatMessage(message: string): Promise<void> {
    if (!this.currentPlayer || !this.signalrClient.isConnectedToServer()) {
      throw new Error('Cannot send chat - not connected');
    }

    try {
      await this.signalrClient.sendChatMessage(message);

      // Emit chat sent event - FULLY TYPED!
      this.eventBridge.emitChatSent({
        message,
        timestamp: new Date().toISOString()
      });

      console.log(`💬 Chat sent: ${message}`);
    } catch (error) {
      console.error('❌ Failed to send chat:', error);
      throw error;
    }
  }

  public async attackPlayer(targetId: string): Promise<void> {
    if (!this.currentPlayer || !this.signalrClient.isConnectedToServer()) {
      throw new Error('Cannot attack - not connected');
    }

    try {
      await this.signalrClient.attackPlayer(targetId);
      console.log(`⚔️ Attack sent to: ${targetId}`);
    } catch (error) {
      console.error('❌ Failed to attack:', error);
      throw error;
    }
  }

  public async attackNpc(npcId: string): Promise<void> {
    if (!this.currentPlayer || !this.signalrClient.isConnectedToServer()) {
      throw new Error('Cannot attack - not connected');
    }

    try {
      this.currentPlayer.isAttacking = true;
      await this.signalrClient.attackNpc(npcId);
      console.log(`⚔️ Attack NPC sent to: ${npcId}`);
    } catch (error) {
      console.error('❌ Failed to attack NPC:', error);
      throw error;
    } finally {
      // Small client-side lock to match server stun window
      setTimeout(() => {
        if (this.currentPlayer) this.currentPlayer.isAttacking = false;
      }, 600);
    }
  }

  // LEGACY METHOD - will be deprecated when React takes over
  public sendChat(message: string): void {
    if (!this.currentPlayer) {
      console.warn('Cannot send chat: not in game');
      return;
    }

    this.eventBridge.emitChatRequest({ message });
  }

  public getGameState() {
    return {
      currentPlayer: this.currentPlayer,
      otherPlayers: Array.from(this.otherPlayers.values()),
      isInitialized: this.isInitialized,
      isConnected: this.signalrClient.isConnectedToServer()
    };
  }

  // ===== CHARACTER CONFIG METHODS =====

  /**
   * Get current player's character configuration
   */
  public getCurrentPlayerCharacterConfig(): BackendCharacterConfig | null {
    if (!this.currentPlayer) return null;
    return this.playerCharacterConfigs.get(this.currentPlayer.id) || null;
  }

  /**
   * Update current player's character configuration
   */
  public async updateCharacterConfig(config: BackendCharacterConfig): Promise<void> {
    if (!this.currentPlayer) {
      throw new Error('No current player - must join game first');
    }

    try {
      console.log('🎨 Updating character config for current player:', config);
      await this.signalrClient.updateCharacterConfig(config);

      // Optimistically update local state (will be confirmed by server broadcast)
      this.playerCharacterConfigs.set(this.currentPlayer.id, config);
    } catch (error) {
      console.error('❌ Failed to update character config:', error);
      throw error;
    }
  }

  /**
   * Get character config for any player by ID
   */
  public getPlayerCharacterConfig(playerId: string): BackendCharacterConfig | null {
    return this.playerCharacterConfigs.get(playerId) || null;
  }

  public destroy(): void {
    // Stop game loop
    if (this.gameLoopId) {
      cancelAnimationFrame(this.gameLoopId);
      this.gameLoopId = null;
    }

    // Cleanup resources
    this.signalrClient.disconnect();
    this.mapboxManager.destroy();

    // Clear state
    this.currentPlayer = null;
    this.otherPlayers.clear();
    this.isInitialized = false;

    console.log('🛑 Game engine destroyed');
  }
}