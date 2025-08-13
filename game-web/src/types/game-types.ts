// Central Park PvP - Shared Types
// These match our .NET backend DTOs exactly

export interface Player {
  playerId: string;
  playerName: string;
  latitude: number;
  longitude: number;
  altitude: number;
  hitPoints: number;
  maxHitPoints: number;
  isOnline: boolean;
  lastActive: string;
  characterConfig?: BackendCharacterConfig; // Added character config from backend
  inventory?: Array<{ item: string; quantity: number }>; // Optional inventory payload from backend
}

// Backend character config structure (matches .NET CharacterConfig)
export interface BackendCharacterConfig {
  skinTone: string;
  hairStyle: string;
  hairColor: string;
  shirtColor: string;
  pantsColor: string;
}

export interface OnlinePlayerResponse {
  id: string;
  playerName: string;
  latitude: number;
  longitude: number;
  altitude: number;
}

export interface GameChatMessage {
  id: string;
  playerName: string;
  message: string;
  latitude: number;
  longitude: number;
  timestamp: string;
}

// SignalR Events from backend
export interface SignalREvents {
  // Received from server
  GameJoined: (data: Player) => void;
  PlayerMoved: (data: PlayerMovedEvent) => void;
  PlayerJoined: (data: PlayerJoinedEvent) => void;
  PlayerLeft: (data: PlayerLeftEvent) => void;
  ChatMessage: (data: GameChatMessage) => void;
  CombatAction: (data: CombatActionEvent) => void;
  Error: (message: string) => void;
}

export interface PlayerMovedEvent {
  playerId: string;
  playerName: string;
  latitude: number;
  longitude: number;
  altitude: number;
  finalTargetLatitude?: number; // 🎯 Where the user ultimately wants to go
  finalTargetLongitude?: number; // 🎯 Where the user ultimately wants to go
  totalMovementSteps: number; // 🎯 Total steps planned for movement (for precise animation duration)
  isMoving: boolean; // 🎯 Whether the player is still moving
  timestamp: string;
}

export interface PlayerJoinedEvent {
  playerId: string;
  playerName: string;
  latitude: number;
  longitude: number;
  altitude: number;
  hitPoints: number;
  maxHitPoints: number;
  characterConfig?: BackendCharacterConfig; // Added character config from backend
}

export interface PlayerLeftEvent {
  playerId: string;
  timestamp: string;
}

export interface CombatActionEvent {
  attackerId: string;
  attackerName: string;
  targetId: string;
  targetName: string;
  damage: number;
  actionType: string;
  attackerPosition: {
    latitude: number;
    longitude: number;
    altitude: number;
  };
  targetPosition: {
    latitude: number;
    longitude: number;
    altitude: number;
  };
  timestamp: string;
}

// Central Park boundaries (geo-fence)
export const CENTRAL_PARK_BOUNDS = {
  minLat: 40.7644,  // South boundary
  maxLat: 40.8003,  // North boundary  
  minLng: -73.9817, // West boundary
  maxLng: -73.9484  // East boundary
};

// Default spawn location (Bethesda Fountain)
export const DEFAULT_SPAWN = {
  latitude: 40.7829,
  longitude: -73.9654,
  altitude: 0
};

// Game constants
export const GAME_CONFIG = {
  MAX_MOVE_DISTANCE: 50, // meters
  PROXIMITY_CHAT_RANGE: 100, // meters
  VISIBILITY_RANGE: 500, // meters
  BACKEND_URL: '', // Empty = use current origin (proxied by Vite)
  SIGNALR_HUB: '/hubs/game'
};