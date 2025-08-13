// HP Orb Component - Tailwind version
import { usePlayerStats } from '../hooks';

export function HpOrb() {
  const playerStats = usePlayerStats();

  const getHealthClass = () => {
    if (playerStats.hitPoints > 0 && playerStats.maxHitPoints > 0) {
      const healthPercent = (playerStats.hitPoints / playerStats.maxHitPoints) * 100;
      if (healthPercent <= 10) return 'rs-hp-orb-critical';
      if (healthPercent <= 25) return 'rs-hp-orb-low';
    }
    return 'rs-hp-orb-normal';
  };

  return (
    <div
      className={`flex h-[60px] w-[60px] cursor-pointer select-none flex-col items-center justify-center rounded-full border-2 border-[var(--rs-border)] font-bold text-[10px] text-[var(--rs-card-foreground)] text-shadow transition ${getHealthClass()}`}
      title={`Health: ${playerStats.hitPoints}/${playerStats.maxHitPoints}`}
    >
      <div>❤️</div>
      <div>{playerStats.hitPoints}</div>
    </div>
  );
}