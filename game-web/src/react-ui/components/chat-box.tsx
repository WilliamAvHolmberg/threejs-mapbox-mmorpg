// ChatBox Component - Tailwind version
import React, { useState, useRef, useEffect } from 'react';
import { useChat, useGameState, useConnectionStatus } from '../hooks';

export function ChatBox() {
  const { messages, sendMessage } = useChat();
  const gameState = useGameState();
  const { isConnected } = useConnectionStatus();
  const [inputValue, setInputValue] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const messagesRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    if (messagesRef.current) {
      messagesRef.current.scrollTop = messagesRef.current.scrollHeight;
    }
  }, [messages]);

  // Focus input when component mounts
  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.focus();
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!inputValue.trim() || !isConnected || !gameState.isInGame) {
      return;
    }

    try {
      await sendMessage(inputValue.trim());
      setInputValue('');
      setIsTyping(false);
    } catch (error) {
      console.error('Failed to send message:', error);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setInputValue(e.target.value);
    setIsTyping(e.target.value.length > 0);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSubmit(e);
    }
  };

  const formatTime = (timestamp: string) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const canSendMessage = isConnected && gameState.isInGame && inputValue.trim().length > 0;

  return (
    <div className="flex h-[250px] flex-col border-2 border-[var(--rs-border)] bg-[var(--rs-brown)] pointer-events-auto">
      {/* Header */}
      <div className="flex items-center justify-between border-b-2 border-[var(--rs-border)] bg-[var(--rs-dark-brown)] px-2 py-1 font-bold text-[12px] text-[var(--rs-card-foreground)]">
        <span>💬 Public Chat</span>
        <span className={`text-[10px] ${isConnected ? 'text-[var(--rs-light-green)]' : 'text-red-400'}`}>
          {isConnected ? '🟢' : '🔴'} {messages.length} msgs
        </span>
      </div>

      {/* Messages */}
      <div id="chat-messages" ref={messagesRef} className="min-h-0 flex-1 overflow-y-auto bg-[var(--rs-darker-brown)] p-2 text-[11px] leading-tight text-[var(--rs-card-foreground)]">
        {messages.length === 0 ? (
          <div className="italic text-amber-400">
            Welcome to GlennScape! {gameState.isInGame ? 'Start chatting!' : 'Join the game to chat.'}
          </div>
        ) : (
          messages.map((message, index) => {
            return (
              <div
                key={index}
                className="mb-1 cursor-pointer break-words text-[var(--rs-card-foreground)]"
                title={`Click to reply to ${message.playerName}`}
              >
                <span className="mr-1 text-[9px] text-[#888]">{formatTime(message.timestamp)}</span>
                <span className="mr-1 font-bold text-white">{message.playerName}:</span>
                <span className="text-white">{message.message}</span>
              </div>
            );
          })
        )}
      </div>

      {/* Typing Indicator */}
      {isTyping && gameState.isInGame && (
        <div className="bg-[#3F2B1E] px-2 py-0.5 text-[9px] italic text-amber-400">✍️ Typing...</div>
      )}

      {/* Input */}
      <form onSubmit={handleSubmit} className="flex items-center gap-2 border-t-2 border-[var(--rs-border)] bg-[var(--rs-dark-brown)] p-2 md:gap-1 md:p-1">
        <input
          ref={inputRef}
          type="text"
          value={inputValue}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          placeholder={!gameState.isInGame ? 'Join the game to chat...' : !isConnected ? 'Connecting...' : 'Press Enter to chat...'}
          className="flex-1 bg-[var(--rs-darker-brown)] px-3 py-2 text-[13px] text-[var(--rs-card-foreground)] outline-none md:px-1.5 md:py-1 md:text-[11px]"
          disabled={!isConnected || !gameState.isInGame}
          maxLength={100}
        />
        <button
          type="submit"
          className={`px-3 py-2 text-[12px] font-bold md:px-2 md:py-1 md:text-[10px] ${canSendMessage ? 'cursor-pointer bg-[var(--rs-brown)] text-[var(--rs-card-foreground)]' : 'cursor-not-allowed bg-[#555] text-[#888]'}`}
          disabled={!canSendMessage}
        >
          Send
        </button>
      </form>
    </div>
  );
}