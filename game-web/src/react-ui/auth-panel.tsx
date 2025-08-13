// Auth Panel - Simple Status Component with Auto-Auth
import { useState, useEffect } from 'react';
import { useAuthState, useConnectionStatus } from './hooks';
import { AuthDialog } from './components';

export function AuthPanel() {
  const auth = useAuthState();
  const connectionStatus = useConnectionStatus();
  const [showAuthDialog, setShowAuthDialog] = useState(false);

  // Auto-show auth dialog when not authenticated
  useEffect(() => {
    if (!auth.user && auth.currentStep !== 'loading') {
      setShowAuthDialog(true);
    }
  }, [auth.user, auth.currentStep]);

  const styles = {
    panel: {
      padding: '20px',
      borderBottom: '2px solid #CD853F',
      background: '#654321',
      color: '#FFF8DC',
      fontFamily: "'Courier New', monospace",
      fontSize: '12px'
    },
    button: {
      width: '100%',
      padding: '12px',
      background: 'linear-gradient(145deg, #4169E1, #6495ED)',
      border: '2px outset #6495ED',
      color: 'white',
      fontWeight: 'bold' as const,
      cursor: 'pointer',
      borderRadius: '5px',
      fontFamily: "'Courier New', monospace",
      fontSize: '14px'
    },
    statusIndicator: {
      textAlign: 'center' as const,
      padding: '10px',
      borderRadius: '5px',
      marginBottom: '10px',
      fontSize: '12px'
    },
    connectedStatus: {
      background: 'rgba(144, 238, 144, 0.2)',
      border: '1px solid rgba(144, 238, 144, 0.5)',
      color: '#90EE90'
    },
    disconnectedStatus: {
      background: 'rgba(255, 107, 107, 0.2)',
      border: '1px solid rgba(255, 107, 107, 0.5)',
      color: '#FF6B6B'
    },
    authenticatedStatus: {
      background: 'rgba(240, 230, 140, 0.2)',
      border: '1px solid rgba(240, 230, 140, 0.5)',
      color: '#F0E68C'
    },
    logoutButton: {
      width: '100%',
      padding: '8px',
      background: 'transparent',
      border: '1px solid #CD853F',
      color: '#F0E68C',
      cursor: 'pointer',
      borderRadius: '3px',
      fontSize: '12px',
      fontFamily: "'Courier New', monospace"
    }
  };

  // Connected and In Game
  if (auth.user && connectionStatus.isConnected) {
    return (
      <div style={styles.panel}>
        <div style={{ ...styles.statusIndicator, ...styles.connectedStatus }}>
          🎮 IN BATTLE
        </div>
        <div style={{ fontSize: '12px', textAlign: 'center', marginBottom: '10px' }}>
          👤 {auth.user.playerName}
        </div>
        <button style={styles.logoutButton} onClick={auth.logout}>
          🚪 Logout
        </button>
      </div>
    );
  }

  // Authenticated but Not Connected
  if (auth.user && !connectionStatus.isConnected) {
    return (
      <div style={styles.panel}>
        <button style={styles.logoutButton} onClick={auth.logout}>
          🚪 Logout
        </button>
        
        <AuthDialog
          isOpen={showAuthDialog}
          onClose={() => setShowAuthDialog(false)}
        />
      </div>
    );
  }

  // Not Authenticated - Dialog shows automatically
  return (
    <div style={styles.panel}>
      <div style={{ ...styles.statusIndicator, ...styles.disconnectedStatus }}>
        🔒 AUTHENTICATION REQUIRED
      </div>
      <div style={{ fontSize: '11px', textAlign: 'center', opacity: 0.7 }}>
        Please complete authentication to enter the realm
      </div>
      
      <AuthDialog
        isOpen={showAuthDialog}
        onClose={() => setShowAuthDialog(false)}
      />
    </div>
  );
}