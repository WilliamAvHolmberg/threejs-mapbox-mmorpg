// RuneScape-style UI Layout - Tailwind version with pointer-events fixes
import React, { useState } from 'react';
import { HpOrb, PlayerInfo, ConnectionStatus, ChatBox, TabsPanel } from './components';

// Minimap placeholder component
// function Minimap() {
//   const styles = {
//     container: {
//       width: '100%',
//       height: '100%',
//       background: '#2F5F2F',
//       border: '3px outset #CD853F',
//       borderRadius: '50%',
//       display: 'flex',
//       alignItems: 'center',
//       justifyContent: 'center',
//       position: 'relative' as const,
//       overflow: 'hidden'
//     },
//     compass: {
//       position: 'absolute' as const,
//       top: '10px',
//       fontSize: '12px',
//       fontWeight: 'bold' as const,
//       color: '#FFE4B5',
//       textShadow: '1px 1px 2px #000'
//     },
//     dots: {
//       position: 'absolute' as const,
//       width: '100%',
//       height: '100%'
//     },
//     dot: {
//       position: 'absolute' as const,
//       width: '4px',
//       height: '4px',
//       borderRadius: '50%'
//     },
//     runText: {
//       position: 'absolute' as const,
//       bottom: '8px',
//       fontSize: '10px',
//       fontWeight: 'bold' as const,
//       color: '#FFE4B5',
//       textShadow: '1px 1px 2px #000'
//     }
//   };

//   return (
//     <div style={styles.container}>
//       <div style={styles.compass}>N</div>
//       <div style={styles.dots}>
//         {/* Player dot (center, red) */}
//         <div style={{
//           ...styles.dot,
//           background: '#FF0000',
//           top: '50%',
//           left: '50%',
//           transform: 'translate(-50%, -50%)'
//         }} />
//         {/* Other players (white dots) */}
//         <div style={{...styles.dot, background: '#FFFFFF', top: '30%', left: '40%'}} />
//         <div style={{...styles.dot, background: '#FFFFFF', top: '60%', left: '70%'}} />
//         <div style={{...styles.dot, background: '#FFFFFF', top: '45%', left: '25%'}} />
//         {/* NPCs (yellow dots) */}
//         <div style={{...styles.dot, background: '#FFFF00', top: '35%', left: '60%'}} />
//         <div style={{...styles.dot, background: '#FFFF00', top: '65%', left: '30%'}} />
//       </div>
//       <div style={styles.runText}>Run: 100%</div>
//     </div>
//   );
// }

export function RuneScapeUI() {
  const [activeTab, setActiveTab] = useState<'combat' | 'stats' | 'quest' | 'inventory' | 'equipment' | 'prayer' | 'magic' | 'options'>('options');
  const [isMobile, setIsMobile] = useState(false);
  const [isPanelCollapsed, setIsPanelCollapsed] = useState(false);

  // Check for mobile viewport and reset panel state
  React.useEffect(() => {
    const checkMobile = () => {
      const wasMobile = isMobile;
      const nowMobile = window.innerWidth < 768;
      setIsMobile(nowMobile);
      
      // Reset panel when switching from mobile to desktop
      if (wasMobile && !nowMobile) {
        setIsPanelCollapsed(false);
      }
    };
    
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, [isMobile]);

  
  const rightPanelWidth = isMobile ? 280 : 420;

  return (
    <div className="fixed left-0 top-0 z-[1000] h-[100dvh] w-[100dvw] font-mono pointer-events-none">
      {/* TOP UI - HP/Prayer Orbs & Player Info */}
      <div className={`pointer-events-auto absolute left-1/2 top-2 flex -translate-x-1/2 flex-wrap justify-center ${isMobile ? 'gap-2' : 'gap-5'}`}>
        <HpOrb />
        <PlayerInfo />
        {/* Prayer Orb - static */}
        <div className={`flex items-center justify-center rounded-full border-2 border-[var(--rs-border)] text-[10px] font-bold text-[var(--rs-card-foreground)] ${isMobile ? 'h-[50px] w-[50px]' : 'h-[60px] w-[60px]'} rs-orb`}>
          <div className="flex flex-col items-center justify-center">
            <div>🙏</div>
            <div>1</div>
          </div>
        </div>
      </div>

      {/* CONNECTION STATUS (Top Left) */}
      <ConnectionStatus />

      {/* Right Side Panel */}
      <div
        className={`pointer-events-none absolute right-0 bottom-0 flex flex-col transition-transform pb-safe ${isMobile && isPanelCollapsed ? 'translate-x-full' : 'translate-x-0'}`}
        style={{ width: `${rightPanelWidth}px`, zIndex: isMobile ? 1001 : 'auto' as any }}
      >
        {/* Minimap container (hide when collapsed) */}
        {/*!isPanelCollapsed && (
          <div className={`pointer-events-none flex items-center justify-center ${isMobile ? 'h-[200px]' : 'h-[250px]'} p-2`}>
            <div className={`${isMobile ? 'h-[160px] w-[160px]' : 'h-[200px] w-[200px]'}`}>{/* Minimap }</div>
          </div>
        )*/}
        {/* Tab Panel (interactive) - always fill remaining height so tabs can anchor bottom */}
        <div className={"pointer-events-auto flex min-h-0 flex-1"}>
          <TabsPanel
            activeTab={activeTab}
            onTabChange={setActiveTab}
            isMobile={isMobile}
            isPanelCollapsed={isPanelCollapsed}
            onToggleCollapse={() => setIsPanelCollapsed(!isPanelCollapsed)}
          />
        </div>
      </div>

      {/* Bottom Chat Window - interactive */}
      <div
        className="pointer-events-auto absolute bottom-0 left-0 transition-[width,right] duration-300 pb-safe"
        style={{
          right: isMobile && !isPanelCollapsed ? `${rightPanelWidth}px` : '0px',
          width:
            isMobile && !isPanelCollapsed
              ? `calc(100vw - ${rightPanelWidth}px)`
              : isMobile && isPanelCollapsed
                ? '100vw'
                : `calc(100vw - ${rightPanelWidth}px)`,
          height: isMobile ? '245px' : '250px',
        }}
      >
        <ChatBox />
      </div>

      {/* Mobile Reopen Panel Button */}
      {isMobile && isPanelCollapsed && (
        <div
          className="pointer-events-auto absolute right-2 top-1/2 z-[1002] flex h-10 w-10 -translate-y-1/2 cursor-pointer select-none items-center justify-center rounded-full border-2 border-yellow-600 bg-[var(--rs-brown)] text-[16px] font-bold text-[var(--rs-card-foreground)]"
          onClick={() => setIsPanelCollapsed(false)}
          title="Open panel"
        >
          ☰
        </div>
      )}
    </div>
  );
}