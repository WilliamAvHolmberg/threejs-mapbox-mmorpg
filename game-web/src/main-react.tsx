// React + Game Engine Hybrid Entry Point
import './style.css';
import 'mapbox-gl/dist/mapbox-gl.css';
import React from 'react';
import ReactDOM from 'react-dom/client';
import { CentralParkPvPEngine } from './game-engine/core/game-engine';
import { AuthManager } from './shared/auth/auth-manager';
import { RuneScapeUI } from './react-ui/runescape-ui';
import { StatsProvider } from './react-ui/contexts/stats-context';
import { Toaster } from './components/ui/sonner';

// Game configuration (Vite exposes env vars via import.meta.env with VITE_ prefix)
const MAPBOX_ACCESS_TOKEN = import.meta.env.VITE_PUBLIC_MAPBOX_TOKEN;

class HybridPvPApp {
  private gameEngine: CentralParkPvPEngine;
  private authManager: AuthManager;
  private reactRoot: ReactDOM.Root | null = null;

  constructor() {
    this.gameEngine = new CentralParkPvPEngine();
    this.authManager = AuthManager.getInstance();
  }

  public async initialize(): Promise<void> {
    try {

      // 1. Initialize React UI overlay first
      this.initializeReactOverlay();

      // 2. Initialize auth
      await this.authManager.initialize();

      // 3. Initialize game engine (map in background)
      if (MAPBOX_ACCESS_TOKEN && !MAPBOX_ACCESS_TOKEN.includes('placeholder')) {
        await this.gameEngine.initialize('app', MAPBOX_ACCESS_TOKEN);
      } else {
        window.alert("MISSING MAPBOX_ACCESS_TOKEN");
        throw new Error("MISSING MAPBOX_ACCESS_TOKEN");
      }

      console.log('✅ Hybrid app ready!');
    } catch (error) {
      console.error('❌ Failed to initialize hybrid app:', error);
    }
  }

  private initializeReactOverlay(): void {
    const reactContainer = document.getElementById('react-overlay');
    if (reactContainer) {
      this.reactRoot = ReactDOM.createRoot(reactContainer);
      this.reactRoot.render(
        <React.StrictMode>
          <StatsProvider>
            <RuneScapeUI />
            <Toaster />
          </StatsProvider>
        </React.StrictMode>
      );
    }
  }

  public destroy(): void {
    this.gameEngine.destroy();
    if (this.reactRoot) {
      this.reactRoot.unmount();
    }
  }
}

// Initialize the hybrid app
const app = new HybridPvPApp();

document.addEventListener('DOMContentLoaded', () => {
  app.initialize().catch(console.error);
});

window.addEventListener('beforeunload', () => {
  app.destroy();
});

// Make app globally available for debugging
(window as any).hybridApp = app;