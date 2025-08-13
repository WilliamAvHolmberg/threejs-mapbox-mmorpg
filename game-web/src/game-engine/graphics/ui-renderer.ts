// 🎨 UI Renderer - The soul of our interface
// Handles markers, popups, and visual feedback

import mapboxgl from 'mapbox-gl';
import type { Position } from './types';

// UI vertical offsets (in screen pixels)
const HEALTH_BAR_OFFSET_PX = -70; // raise health bar higher above head  
const PLAYER_HEALTH_BAR_OFFSET_PX = -110; // player health bar positioned much higher than NPCs
const DAMAGE_OFFSET_PX = -70;     // raise floating damage number higher (used via CSS transform below)

export class UIRenderer {
  private map: mapboxgl.Map | null = null;
  private targetMarker: mapboxgl.Marker | null = null;
  private npcHealthBars: Map<string, { marker: mapboxgl.Marker; element: HTMLElement; lastHp: number; maxHp: number } > = new Map();
  private playerHealthBar: { marker: mapboxgl.Marker; element: HTMLElement; lastHp: number; maxHp: number } | null = null;

  initialize(map: mapboxgl.Map): void {
    this.map = map;
    // Ensure an overlay container exists for toasts
    let container = document.querySelector('#ui-toast-container') as HTMLDivElement | null;
    if (!container) {
      container = document.createElement('div');
      container.id = 'ui-toast-container';
      container.style.position = 'fixed';
      container.style.left = '50%';
      container.style.bottom = '80px';
      container.style.transform = 'translateX(-50%)';
      container.style.pointerEvents = 'none';
      container.style.zIndex = '2000';
      document.body.appendChild(container);
    }
  }

  public showToast(message: string, color: string = '#ffd166', duration = 1800): void {
    const container = document.querySelector('#ui-toast-container');
    if (!container) return;
    const el = document.createElement('div');
    el.style.marginTop = '6px';
    el.style.padding = '8px 12px';
    el.style.border = '2px solid #5c3b12';
    el.style.borderRadius = '6px';
    el.style.background = 'rgba(44, 29, 16, 0.95)';
    el.style.color = color;
    el.style.fontWeight = 'bold';
    el.style.fontSize = '12px';
    el.style.pointerEvents = 'none';
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => {
      if (el.parentElement) el.parentElement.removeChild(el);
    }, duration);
  }

  // ===== NPC HEALTH BAR UI =====
  public showNpcHealthBar(
    npcId: string,
    position: Position,
    hitPoints: number,
    maxHitPoints: number
  ): void {
    if (!this.map) return;
    if (maxHitPoints <= 0) return; // Non-combat NPCs

    // Create element if not exists
    let existing = this.npcHealthBars.get(npcId);
    if (!existing) {
      const element = this.createHealthBarElement();
      const marker = new mapboxgl.Marker({ element, offset: [0, HEALTH_BAR_OFFSET_PX] })
        .setLngLat([position.longitude, position.latitude])
        .addTo(this.map);
      existing = { marker, element, lastHp: hitPoints, maxHp: maxHitPoints };
      this.npcHealthBars.set(npcId, existing);
    } else {
      existing.marker.setLngLat([position.longitude, position.latitude]);
      existing.maxHp = maxHitPoints;
    }

    // Update bar visuals
    this.updateHealthBarElement(existing.element, hitPoints, maxHitPoints);
    existing.lastHp = hitPoints;
  }

  public updateNpcHealthBar(
    npcId: string,
    position: Position,
    hitPoints: number,
    maxHitPoints: number
  ): void {
    if (!this.map) return;
    if (maxHitPoints <= 0) return;

    const existing = this.npcHealthBars.get(npcId);
    if (!existing) {
      this.showNpcHealthBar(npcId, position, hitPoints, maxHitPoints);
      return;
    }

    existing.marker.setLngLat([position.longitude, position.latitude]);
    existing.maxHp = maxHitPoints;
    this.updateHealthBarElement(existing.element, hitPoints, maxHitPoints);
    existing.lastHp = hitPoints;
  }

  public hideNpcHealthBar(npcId: string): void {
    const existing = this.npcHealthBars.get(npcId);
    if (existing) {
      existing.marker.remove();
      this.npcHealthBars.delete(npcId);
    }
  }

  private createHealthBarElement(): HTMLElement {
    const container = document.createElement('div');
    container.style.pointerEvents = 'none';
    container.style.transform = 'translate(-50%, -100%)';

    container.innerHTML = `
      <div style="
        position: relative;
        width: 80px;
        height: 10px;
        background: rgba(0,0,0,0.5);
        border: 1px solid rgba(255,255,255,0.6);
        border-radius: 6px;
        overflow: hidden;
        box-shadow: 0 1px 3px rgba(0,0,0,0.4);
      ">
        <div class="hp-fill" style="
          position: absolute;
          left: 0; top: 0; bottom: 0;
          width: 100%;
          background: linear-gradient(90deg, #2ecc71, #27ae60);
          transition: width 150ms ease, background-color 150ms ease;
        "></div>
        <div class="hp-text" style="
          position: absolute;
          width: 100%; height: 100%; left: 0; top: 0;
          display: flex; align-items: center; justify-content: center;
          color: #fff; font-weight: 600; font-size: 10px;
          text-shadow: 0 1px 2px rgba(0,0,0,0.8);
        "></div>
      </div>
    `;

    return container;
  }

  private updateHealthBarElement(element: HTMLElement, hitPoints: number, maxHitPoints: number): void {
    const fill = element.querySelector('.hp-fill') as HTMLDivElement | null;
    const text = element.querySelector('.hp-text') as HTMLDivElement | null;
    if (!fill || !text) return;

    const clampedHp = Math.max(0, Math.min(hitPoints, maxHitPoints));
    const pct = maxHitPoints > 0 ? clampedHp / maxHitPoints : 0;
    fill.style.width = `${Math.round(pct * 100)}%`;

    // Color by thresholds (green→yellow→red)
    if (pct > 0.6) {
      fill.style.background = 'linear-gradient(90deg, #2ecc71, #27ae60)';
    } else if (pct > 0.3) {
      fill.style.background = 'linear-gradient(90deg, #f1c40f, #f39c12)';
    } else {
      fill.style.background = 'linear-gradient(90deg, #e74c3c, #c0392b)';
    }

    text.textContent = `${clampedHp}/${maxHitPoints}`;
  }

  // ===== PLAYER HEALTH BAR UI =====
  public showPlayerHealthBar(position: Position, hitPoints: number, maxHitPoints: number): void {
    if (!this.map) return;
    if (maxHitPoints <= 0) return;

    if (!this.playerHealthBar) {
      const element = this.createPlayerHealthBarElement();
      const marker = new mapboxgl.Marker({ element, offset: [0, PLAYER_HEALTH_BAR_OFFSET_PX] })
        .setLngLat([position.longitude, position.latitude])
        .addTo(this.map);
      this.playerHealthBar = { marker, element, lastHp: hitPoints, maxHp: maxHitPoints };
    } else {
      this.playerHealthBar.marker.setLngLat([position.longitude, position.latitude]);
      this.playerHealthBar.maxHp = maxHitPoints;
    }

    this.updateHealthBarElement(this.playerHealthBar.element, hitPoints, maxHitPoints);
    this.playerHealthBar.lastHp = hitPoints;
  }

  public updatePlayerHealthBar(position: Position, hitPoints: number, maxHitPoints: number): void {
    if (!this.map || !this.playerHealthBar) return;
    this.playerHealthBar.marker.setLngLat([position.longitude, position.latitude]);
    this.playerHealthBar.maxHp = maxHitPoints;
    this.updateHealthBarElement(this.playerHealthBar.element, hitPoints, maxHitPoints);
    this.playerHealthBar.lastHp = hitPoints;
  }

  public hidePlayerHealthBar(): void {
    if (this.playerHealthBar) {
      this.playerHealthBar.marker.remove();
      this.playerHealthBar = null;
    }
  }

  private createPlayerHealthBarElement(): HTMLElement {
    const container = document.createElement('div');
    container.style.pointerEvents = 'none';
    container.style.transform = 'translate(-50%, -100%)';

    // Much bigger than NPC bars - significantly larger and more prominent
    container.innerHTML = `
      <div style="
        position: relative;
        width: 140px;
        height: 20px;
        background: rgba(0,0,0,0.7);
        border: 2px solid rgba(255,255,255,0.9);
        border-radius: 12px;
        overflow: hidden;
        box-shadow: 0 2px 6px rgba(0,0,0,0.6);
      ">
        <div class="hp-fill" style="
          position: absolute;
          left: 0; top: 0; bottom: 0;
          width: 100%;
          background: linear-gradient(90deg, #2ecc71, #27ae60);
          transition: width 150ms ease, background-color 150ms ease;
        "></div>
        <div class="hp-text" style="
          position: absolute;
          width: 100%; height: 100%; left: 0; top: 0;
          display: flex; align-items: center; justify-content: center;
          color: #fff; font-weight: 800; font-size: 14px;
          text-shadow: 0 1px 3px rgba(0,0,0,1);
        "></div>
      </div>
    `;

    return container;
  }

  showTarget(position: Position): void {
    if (!this.map) return;

    // Clear existing target
    this.hideTarget();

    // Create a beautiful target marker
    const targetElement = this.createTargetElement();

    this.targetMarker = new mapboxgl.Marker({
      element: targetElement,
      anchor: 'center'
    })
      .setLngLat([position.longitude, position.latitude])
      .addTo(this.map);

  }

  private createTargetElement(): HTMLElement {
    const element = document.createElement('div');
    element.className = 'game-target-pin';
    element.innerHTML = `
      <div style="
        width: 20px; 
        height: 26px; 
        position: relative;
        animation: targetPulse 2s ease-in-out infinite;
      ">
        <!-- Pin head -->
        <div style="
          width: 20px;
          height: 20px;
          border: 2px solid #b8860b;
          border-radius: 50%;
          background: linear-gradient(135deg, #daa520 0%, #b8860b 100%);
          position: relative;
          box-shadow: 0 2px 4px rgba(0,0,0,0.3);
        ">
          <div style="
            position: absolute;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            width: 6px;
            height: 6px;
            background: #8b4513;
            border-radius: 50%;
          "></div>
        </div>
        <!-- Pin spike -->
        <div style="
          position: absolute;
          bottom: -6px;
          left: 50%;
          transform: translateX(-50%);
          width: 0;
          height: 0;
          border-left: 4px solid transparent;
          border-right: 4px solid transparent;
          border-top: 8px solid #b8860b;
          filter: drop-shadow(0 1px 2px rgba(0,0,0,0.3));
        "></div>
      </div>
      <style>
        @keyframes targetPulse {
          0%, 100% { transform: scale(1); opacity: 0.9; }
          50% { transform: scale(1.05); opacity: 1; }
        }
      </style>
    `;

    return element;
  }

  hideTarget(): void {
    if (this.targetMarker) {
      this.targetMarker.remove();
      this.targetMarker = null;
    }
  }

  showChatBubble(message: string, position: Position, duration = 5000): void {
    if (!this.map) return;

    const popup = new mapboxgl.Popup({
      closeButton: false,
      closeOnClick: false,
      className: 'chat-bubble'
    })
      .setLngLat([position.longitude, position.latitude])
      .setText(message)
      .addTo(this.map);

    // Auto-fade after duration
    setTimeout(() => {
      popup.remove();
    }, duration);
  }

  showDamage(amount: number, position: Position, duration = 2000): void {
    if (!this.map) return;

    const popup = new mapboxgl.Popup({
      closeButton: false,
      closeOnClick: false,
      className: 'damage-number',
      offset: [0, DAMAGE_OFFSET_PX]
    })
      .setLngLat([position.longitude, position.latitude])
      .setHTML(`
        <div style="
          color: #ff0000; 
          font-weight: bold; 
          font-size: 18px;
          background: transparent;
          text-shadow: 1px 1px 2px rgba(0,0,0,0.8);
          animation: damageFloat 2s ease-out;
          pointer-events: none;
        ">
          -${amount}
        </div>
        <style>
          /* Ensure this popup has no chrome/background */
          .mapboxgl-popup.damage-number { background: transparent !important; box-shadow: none !important; }
          .mapboxgl-popup.damage-number .mapboxgl-popup-content { background: transparent !important; box-shadow: none !important; border: none !important; padding: 0 !important; }
          .mapboxgl-popup.damage-number .mapboxgl-popup-tip { display: none !important; }
          @keyframes damageFloat {
            0% { transform: translate(-50%, -20px); opacity: 1; }
            100% { transform: translate(-50%, -50px); opacity: 0; }
          }
        </style>
      `)
      .addTo(this.map);

    // Auto-remove after animation
    setTimeout(() => {
      popup.remove();
    }, duration);

  }

  showFloatingText(
    text: string, 
    position: Position, 
    color = '#ffffff',
    duration = 3000
  ): void {
    if (!this.map) return;

    const popup = new mapboxgl.Popup({
      closeButton: false,
      closeOnClick: false,
      className: 'floating-text'
    })
      .setLngLat([position.longitude, position.latitude])
      .setHTML(`
        <div style="
          color: ${color}; 
          font-weight: bold; 
          font-size: 14px;
          text-shadow: 1px 1px 2px rgba(0,0,0,0.8);
          animation: textFloat 3s ease-out;
          pointer-events: none;
        ">
          ${text}
        </div>
        <style>
          @keyframes textFloat {
            0% { transform: translateY(0px); opacity: 1; }
            100% { transform: translateY(-20px); opacity: 0; }
          }
        </style>
      `)
      .addTo(this.map);

    setTimeout(() => {
      popup.remove();
    }, duration);

  }

  destroy(): void {
    this.hideTarget();
    this.map = null;
  }
}