// Connection Status Component - Tailwind version
import { useConnectionStatus, useGameState } from '../hooks';

export function ConnectionStatus() {
  const connection = useConnectionStatus();
  const gameState = useGameState();

  const getStatusClasses = () => {
    if (connection.isConnected) return 'text-[var(--rs-light-green)]';
    if (connection.isReconnecting) return 'text-amber-400';
    return 'text-red-400';
  };

  const getStatusText = () => {
    if (connection.isConnected) return 'Connected';
    if (connection.isReconnecting) return 'Reconnecting...';
    return 'Disconnected';
  };

  const getStatusIcon = () => {
    if (connection.isConnected) return '🟢';
    if (connection.isReconnecting) return '🟡';
    return '🔴';
  };

  return (
    <div
      className="absolute left-2 top-2 min-w-[120px] cursor-pointer rounded-none border-2 border-[var(--rs-border)] bg-[var(--rs-brown)] px-3 py-2 font-bold text-[12px] text-[var(--rs-card-foreground)] pointer-events-auto"
      title={`Connection: ${getStatusText()}\nPlayers online: ${gameState.playerCount}`}
    >
      <div className="mb-0.5 flex items-center gap-1.5">
        <span className={getStatusClasses()}>
          {getStatusIcon()} {getStatusText()}
        </span>
      </div>

      {connection.isReconnecting && (
        <div className="text-[10px] text-amber-400 animate-spin">🔄 Reconnecting...</div>
      )}

      {gameState.isInGame && (
        <div className="mt-0.5 text-[9px] text-[#DDD]">👥 {gameState.playerCount} online</div>
      )}
    </div>
  );
}