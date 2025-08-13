// Core React Hook for Type-Safe Game Events
import { useState, useEffect } from 'react';
import { EventBridge } from '../../shared/events/event-bridge';
import type { GameEventMap, GameEventName } from '../../shared/events/event-types';

/**
 * Core hook for listening to any game event with full type safety
 * 
 * @example
 * const chatMessage = useGameEvent('chat-received');
 * const playerStats = useGameEvent('player-stats-changed');
 */
export function useGameEvent<T extends GameEventName>(
  eventName: T
): GameEventMap[T] | null {
  const [eventData, setEventData] = useState<GameEventMap[T] | null>(null);
  useEffect(() => {
    const eventBridge = EventBridge.getInstance();
    
    // Subscribe with full type safety
    const unsubscribe = eventBridge.on(eventName, (detail) => {
      setEventData(detail);
    });

    // Cleanup subscription
    return unsubscribe;
  }, [eventName]);

  return eventData;
}

/**
 * Hook for listening to multiple events at once
 * 
 * @example
 * const [playerMoved, chatReceived] = useGameEvents(['player-moved', 'chat-received']);
 */
export function useGameEvents<T extends readonly GameEventName[]>(
  eventNames: T
): { [K in keyof T]: T[K] extends GameEventName ? GameEventMap[T[K]] | null : never } {
  const [eventsData, setEventsData] = useState<any>(() => 
    eventNames.map(() => null)
  );

  useEffect(() => {
    const eventBridge = EventBridge.getInstance();
    const unsubscribers: (() => void)[] = [];

    eventNames.forEach((eventName, index) => {
      const unsubscribe = eventBridge.on(eventName, (detail) => {
        setEventsData((prev: any[]) => {
          const newData = [...prev];
          newData[index] = detail;
          return newData;
        });
      });
      unsubscribers.push(unsubscribe);
    });

    return () => {
      unsubscribers.forEach(unsub => unsub());
    };
  }, [eventNames]);

  return eventsData as any;
}

/**
 * Hook for emitting events to the game engine
 * 
 * @example
 * const emitEvent = useGameEmitter();
 * emitEvent('move-request', { latitude: 40.7829, longitude: -73.9654 });
 */
export function useGameEmitter() {
  const eventBridge = EventBridge.getInstance();
  
  return function emit<T extends GameEventName>(
    eventName: T,
    detail: GameEventMap[T]
  ) {
    eventBridge.emit(eventName, detail);
  };
}