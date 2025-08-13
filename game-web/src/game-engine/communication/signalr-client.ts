// SignalR Client for Central Park PvP Backend Communication
import * as signalR from '@microsoft/signalr';
import { 
  type Player, 
  type PlayerMovedEvent, 
  type PlayerJoinedEvent, 
  type PlayerLeftEvent, 
  type GameChatMessage, 
  type CombatActionEvent,
  type BackendCharacterConfig,
  GAME_CONFIG
} from '../../types/game-types';
import { EventBridge } from '../../shared/events/event-bridge';

export class SignalRGameClient {
  private connection: signalR.HubConnection;
  private eventBridge: EventBridge;
  private isConnected = false;

  constructor() {
    this.eventBridge = EventBridge.getInstance();
    
    // Build SignalR connection with cookie-based auth
    this.connection = new signalR.HubConnectionBuilder()
      .withUrl(`${GAME_CONFIG.BACKEND_URL}${GAME_CONFIG.SIGNALR_HUB}`, {
        withCredentials: true
      })
      .withAutomaticReconnect()
      .configureLogging(signalR.LogLevel.Information)
      .build();

    this.setupEventHandlers();
    this.setupUIEventHandlers();
  }

  private setupEventHandlers() {
    // Connection events - FULLY TYPED!
    this.connection.onreconnecting(() => {
      console.log('🔄 Reconnecting to game server...');
      this.isConnected = false;
      this.eventBridge.emitConnectionStatusChanged({ 
        connected: false, 
        reconnecting: true 
      });
    });

    this.connection.onreconnected(() => {
      console.log('✅ Reconnected to game server');
      this.isConnected = true;
      this.eventBridge.emitConnectionStatusChanged({ 
        connected: true, 
        reconnecting: false 
      });
    });

    this.connection.onclose((error) => {
      console.log('❌ Disconnected from game server');
      this.isConnected = false;
      this.eventBridge.emitConnectionStatusChanged({ 
        connected: false, 
        reconnecting: false 
      });
      
      if (error) {
        this.eventBridge.emitConnectionError({
          error: error.toString(),
          reconnectAttempt: 0
        });
      }
    });

    // Game events from backend - FULLY TYPED!
    this.connection.on('GameJoined', (player: Player) => {
      console.log('🎮 Game joined:', player);
      console.log('🎨 Character config received:', player.characterConfig);
      
      // Emit complete game join event - FULLY TYPED!
      this.eventBridge.emitGameJoined({
        playerId: player.playerId,
        playerName: player.playerName,
        latitude: player.latitude,
        longitude: player.longitude,
        hitPoints: player.hitPoints,
        maxHitPoints: player.maxHitPoints,
        characterConfig: player.characterConfig // Pass character config to game engine
      });

      // Inventory payload (if included by backend)
      if (player.inventory) {
        this.eventBridge.emit('inventory-updated', player.inventory as any);
      }
      
      // 🎯 Trigger initial player position/marker!
      console.log(`📍 Initial position: ${player.latitude}, ${player.longitude}`);
      this.eventBridge.emitPlayerMoved({
        playerId: player.playerId,
        playerName: player.playerName,
        latitude: player.latitude,
        longitude: player.longitude,
        altitude: player.altitude || 0,
        isMoving: false,
        totalMovementSteps: 0
      });
    });

    this.connection.on('PlayerMoved', (data: PlayerMovedEvent) => {
      this.eventBridge.emitPlayerMoved({
        playerId: data.playerId,
        playerName: data.playerName,
        latitude: data.latitude,
        longitude: data.longitude,
        altitude: data.altitude || 0,
        isMoving: data.isMoving,
        finalTargetLatitude: data.finalTargetLatitude,
        finalTargetLongitude: data.finalTargetLongitude,
        totalMovementSteps: data.totalMovementSteps
      });
    });

    this.connection.on('PlayerJoined', (data: PlayerJoinedEvent) => {
      console.log('👋 Player joined:', data);
      this.eventBridge.emitPlayerJoined({
        playerId: data.playerId,
        playerName: data.playerName,
        latitude: data.latitude,
        longitude: data.longitude,
        altitude: data.altitude || 0,
        hitPoints: data.hitPoints,
        maxHitPoints: data.maxHitPoints,
        characterConfig: data.characterConfig
      });
    });

    this.connection.on('PlayerLeft', (data: PlayerLeftEvent) => {
      console.log('👋 Player left:', data);
      this.eventBridge.emitPlayerLeft({
        playerId: data.playerId,
        playerName: 'Unkown'
      });
    });

    this.connection.on('ChatMessage', (message: GameChatMessage) => {
      console.log('💬 Chat message:', message);
      this.eventBridge.emitChatReceived({
        id: message.id,
        playerName: message.playerName,
        message: message.message,
        latitude: message.latitude,
        longitude: message.longitude,
        timestamp: message.timestamp
      });
    });

    this.connection.on('CombatAction', (action: CombatActionEvent) => {
      console.log('⚔️ Combat action:', action);
      
      // Emit complete combat action - FULLY TYPED!
      this.eventBridge.emitCombatAction({
        attackerId: action.attackerId,
        targetId: action.targetId,
        damage: action.damage,
        timestamp: new Date().toISOString()
      });
      
      // Also emit damage dealt for visual effects - FULLY TYPED!
      this.eventBridge.emitDamageDealt({
        amount: action.damage,
        attacker: action.attackerId,
        target: action.targetId,
        position: { lat: action.targetPosition.latitude, lng: action.targetPosition.longitude }
      });
    });

    // Player stats change (HP updates) - Now includes playerId to prevent cross-player contamination
    this.connection.on('PlayerStatsChanged', (data: { playerId?: string; hitPoints: number; maxHitPoints: number }) => {
      this.eventBridge.emitPlayerStatsChanged({
        playerId: data.playerId || 'unknown', // Fallback for old events without playerId
        hitPoints: data.hitPoints,
        maxHitPoints: data.maxHitPoints
      });
    });

    // Fishing & Inventory events
    this.connection.on(
      'FishingSpots',
      (spots: { id: string; latitude: number; longitude: number; radiusMeters: number; cooldownSeconds: number }[]) => {
        this.eventBridge.emit('fishing-spots', spots);
      }
    );
    this.connection.on('PlayerStartedFishing', (data: { playerId: string; spotId: string; spotLatitude?: number; spotLongitude?: number }) => {
      this.eventBridge.emit('player-started-fishing' as any, data as any);
    });
    this.connection.on('PlayerStoppedFishing', (data: { playerId: string; reason?: string }) => {
      this.eventBridge.emit('player-stopped-fishing' as any, data as any);
    });
    this.connection.on(
      'FishingResult',
      (payload: { success: boolean; error?: string; item?: string; qty: number; cooldownMs: number }) => {
        this.eventBridge.emit('fishing-result', payload);
      }
    );
    this.connection.on('InventoryUpdated', (inv: Array<{ item: string; quantity: number }>) => {
      this.eventBridge.emit('inventory-updated', inv);
    });
    this.connection.on('ItemUsed', (payload: { item: string; healed: number }) => {
      this.eventBridge.emit('item-used', payload);
    });

    // Player death + respawn notification
    this.connection.on('PlayerDied', (data: { playerId: string; deaths: number }) => {
      // Show quick floating message; engine/UI can also react if desired
      console.log(`☠️ Player died: ${data.playerId} (deaths=${data.deaths})`);
      this.eventBridge.emitPlayerDied({ playerId: data.playerId, deaths: data.deaths });
    });

    this.connection.on('PlayerTeleported', (data: { playerId: string; playerName: string; latitude: number; longitude: number; altitude?: number; reason?: string }) => {
      this.eventBridge.emitPlayerTeleported({
        playerId: data.playerId,
        playerName: data.playerName,
        latitude: data.latitude,
        longitude: data.longitude,
        altitude: data.altitude || 0,
        reason: data.reason
      });
    });

    // XP / Level events
    this.connection.on('XpGained', (data: { playerId: string; skill: string; amount: number; timestamp: string }) => {
      this.eventBridge.emitXpGained({
        playerId: data.playerId,
        skill: data.skill,
        amount: data.amount,
        timestamp: data.timestamp
      });
    });

    // NPC events
    this.connection.on('NpcSpawned', (data: { id: string; type: string; latitude: number; longitude: number; altitude?: number; hitPoints: number; maxHitPoints: number }) => {
      console.log('👹 NPC spawned:', data);
      this.eventBridge.emitNpcSpawned({
        id: data.id,
        type: data.type,
        latitude: data.latitude,
        longitude: data.longitude,
        altitude: data.altitude || 0,
        hitPoints: data.hitPoints,
        maxHitPoints: data.maxHitPoints
      });
    });

    this.connection.on('NpcUpdated', (data: { id: string; hitPoints: number; maxHitPoints: number }) => {
      this.eventBridge.emitNpcUpdated(data);
    });

    this.connection.on('NpcDied', (data: { id: string; type: string }) => {
      console.log('💀 NPC died:', data);
      this.eventBridge.emitNpcDied(data);
    });

    this.connection.on('NpcMoved', (data: { id: string; type: string; latitude: number; longitude: number; altitude?: number; isMoving?: boolean; totalMovementSteps?: number }) => {
      this.eventBridge.emitNpcMoved({
        id: data.id,
        type: data.type,
        latitude: data.latitude,
        longitude: data.longitude,
        altitude: data.altitude || 0,
        isMoving: !!data.isMoving,
        totalMovementSteps: data.totalMovementSteps || 0
      });
    });

    // Explicit rotation event for both NPCs and players
    this.connection.on('EntityRotated', (data: { entityType: 'npc' | 'player'; id: string; facingDegrees: number }) => {
      if (data.entityType === 'npc') {
        // Emit as npc-moved with zero steps? Better: forward a dedicated event through EventBridge
        this.eventBridge.emit('npc-rotated' as any, data as any);
      } else {
        this.eventBridge.emit('player-rotated' as any, data as any);
      }
    });

    // Defensive: if server tells us to remove a dead/unknown NPC during lock attempts
    // we still forward to renderer for cleanup

    this.connection.on('Error', (error: string) => {
      console.error('❌ Server error:', error);
      this.eventBridge.emitGameError({
        error: error,
        context: 'signalr-server',
        recoverable: false
      });
    });

    // Character config updates from other players
    this.connection.on('CharacterConfigUpdated', (data: { playerId: string; playerName: string; config: BackendCharacterConfig; }) => {
      console.log('🎨 Character config updated:', data);
      this.eventBridge.emitCharacterConfigUpdated({
        playerId: data.playerId,
        playerName: data.playerName,
        config: data.config
      });
    });
  }

  private setupUIEventHandlers() {
    // 🎯 CLEAN ARCHITECTURE: All UI events now handled by Game Engine
    // SignalR is now a pure transport layer - no direct UI event handling
    console.log('🔌 SignalR: UI event handling delegated to Game Engine for clean architecture');
  }

  public async connect(): Promise<boolean> {
    try {
      console.log('🔌 Connecting to game server...');
      await this.connection.start();
      this.isConnected = true;
      
      // Emit typed connection status - FULLY TYPED!
      this.eventBridge.emitConnectionStatusChanged({ 
        connected: true, 
        reconnecting: false 
      });
      
      console.log('✅ Connected to Central Park PvP server!');
      return true;
    } catch (error) {
      console.error('❌ Connection failed:', error);
      this.isConnected = false;
      
      // Emit typed connection error - FULLY TYPED!
      this.eventBridge.emitConnectionStatusChanged({ 
        connected: false, 
        reconnecting: false 
      });
      this.eventBridge.emitNetworkError({
        error: (error as Error).message,
        endpoint: 'signalr-connect'
      });
      
      return false;
    }
  }

  public async disconnect(): Promise<void> {
    if (this.connection) {
      await this.connection.stop();
      this.isConnected = false;
      
      // Emit typed disconnection - FULLY TYPED!
      this.eventBridge.emitConnectionStatusChanged({ 
        connected: false, 
        reconnecting: false 
      });
    }
  }

  public async joinGame(playerName: string): Promise<void> {
    if (!this.isConnected) {
      throw new Error('Not connected to server');
    }

    try {
      console.log(`🎮 Joining game as: ${playerName}`);
      await this.connection.invoke('JoinGame', playerName);
    } catch (error) {
      console.error('❌ Failed to join game:', error);
      throw error;
    }
  }

  public async moveTo(latitude: number, longitude: number, altitude = 0): Promise<void> {
    if (!this.isConnected) {
      throw new Error('Not connected to server');
    }

    try {
      console.log(`🚶 Moving to: ${latitude}, ${longitude}`);
      await this.connection.invoke('MoveTo', latitude, longitude, altitude);
    } catch (error) {
      console.error('❌ Failed to move:', error);
      throw error;
    }
  }

  public async sendProximityChat(message: string): Promise<void> {
    if (!this.isConnected) {
      throw new Error('Not connected to server');
    }

    try {
      console.log(`💬 Sending chat: ${message}`);
      await this.connection.invoke('SendProximityChat', message);
    } catch (error) {
      console.error('❌ Failed to send chat:', error);
      throw error;
    }
  }

  public async sendGameChat(message: string): Promise<void> {
    if (!this.isConnected) {
      throw new Error('Not connected to server');
    }

    try {
      console.log(`💬 Sending global chat: ${message}`);
      await this.connection.invoke('SendGameChat', message);
    } catch (error) {
      console.error('❌ Failed to send global chat:', error);
      throw error;
    }
  }

  public async updateCharacterConfig(config: BackendCharacterConfig): Promise<void> {
    if (!this.isConnected) {
      throw new Error('Not connected to server');
    }

    try {
      console.log('🎨 Updating character config:', config);
      await this.connection.invoke('UpdateCharacterConfig', config);
    } catch (error) {
      console.error('❌ Failed to update character config:', error);
      throw error;
    }
  }

  // METHOD ALIASES for Game Engine compatibility - FULLY TYPED!
  public async movePlayer(latitude: number, longitude: number): Promise<void> {
    return this.moveTo(latitude, longitude);
  }

  public async sendChatMessage(message: string): Promise<void> {
    return this.sendGameChat(message);
  }

  public async attackPlayer(targetId: string): Promise<void> {
    if (!this.isConnected) {
      throw new Error('Not connected to server');
    }

    try {
      console.log(`⚔️ Attacking player: ${targetId}`);
      await this.connection.invoke('AttackPlayer', targetId);
    } catch (error) {
      console.error('❌ Failed to attack player:', error);
      throw error;
    }
  }

  public async lockNpc(npcId: string): Promise<void> {
    if (!this.isConnected) {
      throw new Error('Not connected to server');
    }
    try {
      await this.connection.invoke('LockNpc', npcId, 3);
    } catch (error) {
      console.error('❌ Failed to lock NPC:', error);
      throw error;
    }
  }

  public async attackNpc(npcId: string): Promise<void> {
    if (!this.isConnected) {
      throw new Error('Not connected to server');
    }

    try {
      console.log(`⚔️ Attacking NPC: ${npcId}`);
      await this.connection.invoke('AttackNpc', npcId);
    } catch (error) {
      console.error('❌ Failed to attack NPC:', error);
      throw error;
    }
  }

  // Fishing & Inventory actions
  public async getFishingSpots(): Promise<void> {
    await this.connection.invoke('GetFishingSpots');
  }
  public async startFishing(spotId: string): Promise<void> {
    await this.connection.invoke('StartFishing', spotId);
  }
  public async stopFishing(): Promise<void> {
    await this.connection.invoke('StopFishing');
  }
  public async useItem(itemKey: string): Promise<void> {
    await this.connection.invoke('UseItem', itemKey);
  }

  public isConnectedToServer(): boolean {
    return this.isConnected;
  }

  public getConnectionState(): signalR.HubConnectionState {
    return this.connection.state;
  }
}