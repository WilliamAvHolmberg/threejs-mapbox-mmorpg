// Player Info Component - Tailwind version
import { useGameState } from '../hooks';
import { useStats } from '../contexts/stats-context';

export function PlayerInfo() {
  const gameState = useGameState();
  const stats = useStats();

  const formatPosition = () => {
    if (gameState.isInGame && gameState.currentPlayer) {
      const lat = gameState.currentPlayer.position.lat.toFixed(4);
      const lng = gameState.currentPlayer.position.lng.toFixed(4);
      return `${lat}, ${lng}`;
    }
    return null;
  };

  return (
    <div
      className="min-w-[120px] cursor-pointer select-none rounded-none border-2 border-[var(--rs-border)] bg-[var(--rs-brown)] px-4 py-2 text-center font-bold text-[var(--rs-card-foreground)] transition"
      title={gameState.isInGame ? 'Click to view detailed stats' : 'Not connected to game'}
    >
      <div className="mb-0.5 text-[12px]">Lvl {stats.skills?.Strength.level ?? 1}</div>
      <div className={`text-[10px] ${gameState.isInGame ? 'text-[var(--rs-card-foreground)]' : 'text-[#AAA]'}`}>
        {gameState.isInGame ? gameState.currentPlayer?.name : 'Not in game'}
      </div>
      {formatPosition() && (
        <div className="mt-0.5 text-[8px] text-[#DDD] opacity-80">{formatPosition()}</div>
      )}
    </div>
  );
}