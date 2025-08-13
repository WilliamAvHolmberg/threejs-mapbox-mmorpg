// React Hook for Core Game State
import { useState, useEffect, useMemo } from 'react';
import { useGameEvent, useGameEmitter } from './use-game-event';
import type { PlayerStats } from '../../shared/events/event-types';

/**
 * Hook for core game state - connection, players, current player stats
 */
export function useGameState() {
  const connectionStatus = useGameEvent('connection-status-changed');
  const playersUpdated = useGameEvent('players-updated');
  const playerStats = useGameEvent('player-stats-changed');
  const gameJoined = useGameEvent('game-joined');
  const gameLeft = useGameEvent('game-left');
  const emit = useGameEmitter();

  const [currentPlayer, setCurrentPlayer] = useState<{
    id: string;
    name: string;
    position: { lat: number; lng: number };
    stats: PlayerStats;
  } | null>(null);

  // Update current player when game is joined
  useEffect(() => {
    if (gameJoined) {
      setCurrentPlayer({
        id: gameJoined.playerId,
        name: gameJoined.playerName,
        position: { lat: gameJoined.latitude, lng: gameJoined.longitude },
        stats: {
          playerId: gameJoined.playerId,
          hitPoints: gameJoined.hitPoints,
          maxHitPoints: gameJoined.maxHitPoints,
          level: 3 // Default level
        }
      });
    }
  }, [gameJoined]);

  // Clear current player when game is left
  useEffect(() => {
    if (gameLeft) {
      setCurrentPlayer(null);
    }
  }, [gameLeft]);

  // Update current player stats
  useEffect(() => {
    if (playerStats && currentPlayer) {
      setCurrentPlayer(prev => prev ? {
        ...prev,
        stats: playerStats
      } : null);
    }
  }, [playerStats]);

  // Actions
  const joinGame = (playerName: string) => {
    emit('join-game-request', { playerName });
  };

  const leaveGame = () => {
    emit('logout-request', {});
  };

  const movePlayer = (latitude: number, longitude: number) => {
    emit('move-request', { latitude, longitude });
  };

  const returnState = useMemo(() => { 
    return {
      isConnected: connectionStatus?.connected ?? false,
      isReconnecting: connectionStatus?.reconnecting ?? false,
      playerCount: playersUpdated?.length ?? 0,
      otherPlayers: playersUpdated ?? [],
      currentPlayer,
      isInGame: !!currentPlayer,
      joinGame,
      leaveGame,
      movePlayer
    };
  }, [connectionStatus, playersUpdated, currentPlayer]);

  return returnState;
}

/**
 * Hook specifically for player stats and health
 */
export function usePlayerStats() {
  const playerStats = useGameEvent('player-stats-changed');
  const gameJoined = useGameEvent('game-joined');



  const returnState = useMemo(() => {
    const stats = playerStats || (gameJoined ? {
      hitPoints: gameJoined.hitPoints,
      maxHitPoints: gameJoined.maxHitPoints,
      level: 3
    } : null);
    console.log("stats", stats)
    return {
    hitPoints: stats?.hitPoints ?? 0,
    maxHitPoints: stats?.maxHitPoints ?? 10,
    level: stats?.level ?? 3,
    healthPercentage: stats ? (stats.hitPoints / stats.maxHitPoints) * 100 : 0,
    isLowHealth: stats ? stats.hitPoints < stats.maxHitPoints * 0.3 : false,
    isDead: stats ? stats.hitPoints <= 0 : false
  };
  }, [playerStats, gameJoined]);

  return returnState;
}

/**
 * Hook for connection status with reconnection logic
 */
export function useConnectionStatus() {
  const connectionStatus = useGameEvent('connection-status-changed');
  const connectionError = useGameEvent('connection-error');
  const [lastConnected, setLastConnected] = useState<Date | null>(null);

  useEffect(() => {
    if (connectionStatus?.connected) {
      setLastConnected(new Date());
    }
  }, [connectionStatus]);

  const returnState = useMemo(() => {
    return {
    isConnected: connectionStatus?.connected ?? false,
    isReconnecting: connectionStatus?.reconnecting ?? false,
    lastError: connectionError?.error,
    reconnectAttempt: connectionError?.reconnectAttempt ?? 0,
    lastConnected,
    connectionQuality: connectionStatus?.connected ? 'good' : 
                      connectionStatus?.reconnecting ? 'poor' : 'offline'
    };
  }, [connectionStatus, connectionError, lastConnected]);

  return returnState;
}