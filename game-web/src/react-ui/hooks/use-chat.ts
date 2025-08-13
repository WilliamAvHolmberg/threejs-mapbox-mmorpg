// React Hook for Chat System
import { useState, useEffect } from 'react';
import { useGameEvent, useGameEmitter } from './use-game-event';
import type { ChatMessage } from '../../shared/events/event-types';

/**
 * Hook for chat functionality - receiving, sending, managing chat state
 */
export function useChat() {
  const chatReceived = useGameEvent('chat-received');
  const gameJoined = useGameEvent('game-joined');
  const emit = useGameEmitter();
  
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isVisible, setIsVisible] = useState(true);

  // Fetch latest chat on game join (REST) and merge with existing (dedupe by id)
  useEffect(() => {
    const fetchLatest = async () => {
      try {
        const resp = await fetch('/api/game/chat/latest', { credentials: 'include' });
        if (!resp.ok) return;
        const data = await resp.json();
        const mapped: ChatMessage[] = (data || []).map((c: any) => ({
          id: c.id,
          playerName: c.playerName,
          message: c.message,
          latitude: c.latitude,
          longitude: c.longitude,
          timestamp: typeof c.timestamp === 'string' ? c.timestamp : new Date(c.timestamp).toISOString()
        }));
        setMessages(prev => {
          const byId = new Map<string, ChatMessage>();
          [...prev, ...mapped].forEach(m => byId.set(m.id, m));
          return Array.from(byId.values()).sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
        });
      } catch (e) {
        console.warn('Failed to fetch latest chat', e);
      }
    };
    if (gameJoined) fetchLatest();
  }, [gameJoined]);

  // Add new message when received (skip duplicates)
  useEffect(() => {
    if (chatReceived) {
      setMessages(prev => {
        if (prev.some(m => m.id === chatReceived.id)) return prev;
        return [...prev, chatReceived];
      });
      
      // Increment unread count if chat is not visible
      if (!isVisible) {
        setUnreadCount(prev => prev + 1);
      }
    }
  }, [chatReceived, isVisible]);

  // Clear unread count when chat becomes visible
  useEffect(() => {
    if (isVisible) {
      setUnreadCount(0);
    }
  }, [isVisible]);

  // Actions
  const sendMessage = (message: string) => {
    console.log('Sending message:', message);
    if (message.trim()) {
      emit('chat-request', { message: message.trim() });
    }
  };

  const clearMessages = () => {
    setMessages([]);
    setUnreadCount(0);
  };

  const markAsRead = () => {
    setUnreadCount(0);
  };

  const setChatVisibility = (visible: boolean) => {
    setIsVisible(visible);
  };

  // Get recent messages (last N messages)
  const getRecentMessages = (count: number = 5) => {
    return messages.slice(-count);
  };

  // Get messages from last X minutes
  const getRecentTimeMessages = (minutes: number = 5) => {
    const cutoff = new Date(Date.now() - minutes * 60 * 1000);
    return messages.filter(msg => new Date(msg.timestamp) > cutoff);
  };

  return {
    // State
    messages,
    recentMessages: getRecentMessages(),
    unreadCount,
    isVisible,
    hasMessages: messages.length > 0,
    
    // Actions
    sendMessage,
    clearMessages,
    markAsRead,
    setChatVisibility,
    getRecentMessages,
    getRecentTimeMessages
  };
}

/**
 * Hook for chat input with typing indicators and validation
 */
export function useChatInput() {
  const [inputValue, setInputValue] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const { sendMessage } = useChat();

  const handleInputChange = (value: string) => {
    setInputValue(value);
    setIsTyping(value.length > 0);
  };

  const handleSend = () => {
    if (inputValue.trim()) {
      sendMessage(inputValue);
      setInputValue('');
      setIsTyping(false);
    }
  };

  const handleKeyPress = (event: React.KeyboardEvent) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      handleSend();
    }
  };

  return {
    inputValue,
    isTyping,
    canSend: inputValue.trim().length > 0,
    handleInputChange,
    handleSend,
    handleKeyPress,
    clear: () => {
      setInputValue('');
      setIsTyping(false);
    }
  };
}