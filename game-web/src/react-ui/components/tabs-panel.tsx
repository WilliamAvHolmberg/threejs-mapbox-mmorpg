// TabsPanel Component - Tailwind version with desktop collapsible behavior
import { AuthPanel } from '../auth-panel';
import { useGameState, useCharacterCreator } from '../hooks';
import { useGameEvents } from '../hooks/use-game-event';
import { useStats } from '../contexts/stats-context';
import { CharacterCreator } from './character-creator';
import { EventBridge } from '../../shared/events/event-bridge';

type TabType = 'combat' | 'stats' | 'quest' | 'inventory' | 'equipment' | 'prayer' | 'magic' | 'options';

interface TabsPanelProps {
  activeTab: TabType;
  onTabChange: (tab: TabType) => void;
  isMobile: boolean;
  isPanelCollapsed: boolean;
  onToggleCollapse: () => void;
}

export function TabsPanel({ activeTab, onTabChange, isMobile, isPanelCollapsed, onToggleCollapse }: TabsPanelProps) {
  const gameState = useGameState();
  const characterCreator = useCharacterCreator();
  const stats = useStats();
  const [_, inventory, _1] = useGameEvents([
    'fishing-spots',
    'inventory-updated',
    'fishing-result'
  ] as const);

  const tabBase = 'flex-1 cursor-pointer select-none border-r border-[var(--rs-dark-brown)] text-center font-bold transition';
  const tabSize = isMobile ? 'px-1 py-1 text-[8px]' : 'px-1 py-1.5 text-[10px]';
  const tabInactive = 'bg-[var(--rs-brown)] text-[#DDD]';
  const tabActive = 'bg-[color-mix(in_olab, var(--rs-brown), white_15%)] text-[var(--rs-card-foreground)]';
  const tabDisabled = 'bg-[#666] text-[#888] cursor-not-allowed';

  const tabs = [
    { id: 'combat', icon: '⚔️', name: 'Combat', enabled: gameState.isInGame },
    { id: 'stats', icon: '📊', name: 'Stats', enabled: gameState.isInGame },
    { id: 'quest', icon: '📜', name: 'Quest', enabled: gameState.isInGame },
    { id: 'inventory', icon: '🎒', name: 'Inventory', enabled: gameState.isInGame },
    { id: 'equipment', icon: '🛡️', name: 'Equipment', enabled: gameState.isInGame },
    { id: 'prayer', icon: '🙏', name: 'Prayer', enabled: gameState.isInGame },
    { id: 'magic', icon: '✨', name: 'Magic', enabled: gameState.isInGame },
    { id: 'options', icon: '🔧', name: 'Options', enabled: true }
  ] as const;

  const handleTabClick = (tabId: TabType, enabled: boolean) => {
    if (!enabled) return;
    // If clicking the active tab, toggle collapse on both mobile and desktop
    if (tabId === activeTab) {
      onToggleCollapse();
      return;
    }
    onTabChange(tabId);
    // If was collapsed, open it
    if (isPanelCollapsed) onToggleCollapse();
  };

  const getTabClasses = (tabId: TabType, enabled: boolean) => {
    if (!enabled) return `${tabBase} ${tabSize} ${tabDisabled}`;
    return `${tabBase} ${tabSize} ${activeTab === tabId ? tabActive : tabInactive}`;
  };

  const renderTabContent = () => {
    switch (activeTab) {
      case 'options':
        return (
          <div>
            {/* Character Customization Section */}
            <div className="mb-5 rounded border border-[var(--rs-dark-brown)] bg-[color-mix(in_olab,var(--rs-dark-brown),transparent_70%)] p-3">
              <div className="mb-2 text-[14px] font-bold text-yellow-600 text-shadow">🎭 Character Options</div>
              <button
                className="mb-2 w-full rounded border-2 border-yellow-600 bg-[var(--rs-brown)] px-4 py-3 text-[12px] font-bold text-[var(--rs-card-foreground)] hover:bg-[color-mix(in_olab,var(--rs-brown),white_10%)]"
                onClick={characterCreator.openCreator}
              >
                🎮 Character Creator
              </button>
              <div className="text-center text-[11px] italic text-[#CCC]">Customize your character's appearance</div>
            </div>

            {/* Authentication Section */}
            <div className="rounded border border-[var(--rs-dark-brown)] bg-[color-mix(in_olab,var(--rs-dark-brown),transparent_70%)] p-3">
              <div className="mb-2 text-[14px] font-bold text-yellow-600 text-shadow">🔐 Account & Game</div>
              <AuthPanel />
            </div>
          </div>
        );

      case 'stats':
        if (!stats.skills) return <div>Loading...</div>;
        return (
          <div className="p-2">
            {/* Primary Combat Stats */}
            <div className="mb-4 mt-4">
              <div className="mb-2 text-center text-[13px] font-bold text-yellow-400 text-shadow">⚔️ Combat Skills</div>
              <div className="grid grid-cols-2 gap-3">
                {(['Attack', 'Strength', 'Defence', 'Fishing'] as const).map((skillName) => {
                  const skill = stats.skills?.[skillName];
                  if (!skill) return null;
                  const skillColors = {
                    Attack: 'from-red-600 to-red-400',
                    Strength: 'from-blue-600 to-blue-400',
                    Defence: 'from-green-600 to-green-400',
                    Fishing: 'from-cyan-600 to-cyan-400'
                  };

                  return (
                    <div key={skillName} className="rounded border-2 border-[var(--rs-border)] bg-gradient-to-b from-[#7D5E3F] to-[#5D4037] p-3 shadow-inner">
                      <div className="text-[11px] font-bold text-yellow-300">{skillName}</div>
                      <div className="text-[13px] font-bold text-white">{skill.level}</div>
                      <div className="mt-1 h-1 w-full rounded bg-[#3A2A1A]">
                        <div
                          className={`h-full rounded bg-gradient-to-r ${skillColors[skillName]}`}
                          style={{ width: `${(skill.xpIntoLevel / skill.nextLevelXp) * 100}%` }}
                        />
                      </div>
                      <div className="text-[10px] text-gray-300">{skill.xpIntoLevel}/{skill.nextLevelXp}</div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Other Skills */}
            {/*<div className="mb-4">
              <div className="mb-2 text-center text-[13px] font-bold text-yellow-400 text-shadow">🏹 Other Skills</div>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded border-2 border-[var(--rs-border)] bg-gradient-to-b from-[#6B5B4F] to-[#4A3F37] p-2 text-center shadow-inner">
                  <div className="text-[11px] font-bold text-gray-300">Ranged</div>
                  <div className="text-[13px] font-bold text-white">1</div>
                </div>
                
                <div className="rounded border-2 border-[var(--rs-border)] bg-gradient-to-b from-[#6B5B4F] to-[#4A3F37] p-2 text-center shadow-inner">
                  <div className="text-[11px] font-bold text-gray-300">Prayer</div>
                  <div className="text-[13px] font-bold text-white">1</div>
                </div>
                
                <div className="rounded border-2 border-[var(--rs-border)] bg-gradient-to-b from-[#6B5B4F] to-[#4A3F37] p-2 text-center shadow-inner">
                  <div className="text-[11px] font-bold text-gray-300">Magic</div>
                  <div className="text-[13px] font-bold text-white">1</div>
                </div>
                
                <div className="rounded border-2 border-[var(--rs-border)] bg-gradient-to-b from-[#8D6E3F] to-[#6D4E2F] p-2 text-center shadow-inner">
                  <div className="text-[11px] font-bold text-yellow-300">Combat Level</div>
                  <div className="text-[15px] font-bold text-yellow-200 text-shadow">3</div>
                </div>
              </div>
            </div>*/}
          </div>
        );

      case 'combat':
        return (
          <div className="text-[var(--rs-card-foreground)]">
            <h3>Combat Options</h3>
            <p>⚔️ Attack styles and special attacks will be available here.</p>
            <div className="px-5 py-10 text-center italic text-[#DDD]">Coming soon in the next update!</div>
          </div>
        );

      case 'inventory':
        // Render the i-th item instance if present (array of { item, quantity })
        const items = inventory || [];
        const eventBridge = EventBridge.getInstance();
        return (
          <div className="text-[var(--rs-card-foreground)]">
            <h3>Inventory</h3>
            <div className="mt-2 grid grid-cols-4 gap-1">
              {Array.from({ length: 28 }, (_, i) => {
                const entry = items[i];
                const key = entry?.item;
                const qty = entry?.quantity;
                const icon = key === 'raw_fish' ? '🍣' : (key ? '📦' : '');
                const title = key ? `${key}${qty && qty > 1 ? ` x${qty}` : ''}` : '';
                return (
                  <button
                    key={i}
                    className="flex h-10 w-10 items-center justify-center border border-[var(--rs-dark-brown)] bg-[var(--rs-darker-brown)]"
                    title={title}
                    onClick={() => { if (key) eventBridge.emitUseItemRequest({ itemKey: key }); }}
                    disabled={!key}
                  >
                    {icon}
                  </button>
                );
              })}
            </div>
          </div>
        );

      default:
        return (
          <div className="px-5 py-10 text-center italic text-[#DDD]">
            <h3>{tabs.find(t => t.id === activeTab)?.name} Tab</h3>
            <p>This feature is coming soon!</p>
            <p>Stay tuned for more RuneScape-style functionality.</p>
          </div>
        );
    }
  };

  return (
    <>
      <div className="relative flex h-full w-full flex-col border-2 border-[var(--rs-border)] bg-[var(--rs-brown)]">
        {/* Mobile Close Button */}
        {isMobile && !isPanelCollapsed && (
          <div
            className="absolute right-1 top-1 z-10 flex h-[25px] w-[25px] cursor-pointer select-none items-center justify-center rounded-full border-2 border-yellow-600 bg-[var(--rs-brown)] text-[14px] font-bold text-[var(--rs-card-foreground)]"
            onClick={onToggleCollapse}
            title="Close panel"
          >
            ×
          </div>
        )}

        {/* Panel Content Area (collapses height when closed but keeps flex-1 to push tabs to bottom) */}
        <div className={`min-h-0 flex-1 bg-[var(--rs-dark-brown)] ${isPanelCollapsed ? 'h-0 overflow-hidden p-0' : `${isMobile ? 'overflow-y-auto p-2' : 'min-h-[200px] overflow-y-auto p-3'}`}`}>
          {!isPanelCollapsed && renderTabContent()}
        </div>

        {/* Tabs anchored at bottom (two rows) */}
        <div className="mt-auto">
          <div className="flex border-t-2 border-[var(--rs-border)]">
            {tabs.slice(0, 4).map((tab) => (
              <div
                key={tab.id}
                className={getTabClasses(tab.id as TabType, tab.enabled)}
                onClick={() => handleTabClick(tab.id as TabType, tab.enabled)}
                title={tab.enabled ? `Open ${tab.name} tab` : `${tab.name} - Join game to unlock`}
              >
                <div className={`${isMobile ? 'block' : 'inline'} text-center`}>
                  <div>{tab.icon}</div>
                  {!isMobile && <span> {tab.name}</span>}
                </div>
              </div>
            ))}
          </div>
          <div className="flex border-t-2 border-[var(--rs-border)]">
            {tabs.slice(4, 8).map((tab) => (
              <div
                key={tab.id}
                className={getTabClasses(tab.id as TabType, tab.enabled)}
                onClick={() => handleTabClick(tab.id as TabType, tab.enabled)}
                title={tab.enabled ? `Open ${tab.name} tab` : `${tab.name} - Join game to unlock`}
              >
                <div className={`${isMobile ? 'block' : 'inline'} text-center`}>
                  <div>{tab.icon}</div>
                  {!isMobile && <span> {tab.name}</span>}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Character Creator Modal */}
      {characterCreator.currentConfig && (
        <CharacterCreator
          isOpen={characterCreator.isCreatorOpen}
          config={characterCreator.currentConfig}
          setConfig={characterCreator.updateCharacter}
          onCharacterChange={characterCreator.updateCharacter}
          onClose={characterCreator.closeCreator}
        />
      )}
    </>
  );
}