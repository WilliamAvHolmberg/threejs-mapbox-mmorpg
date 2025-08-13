// 🌍 World Renderer - The foundation of our reality
// Handles map, boundaries, and the world itself

import mapboxgl from 'mapbox-gl';
import { DEFAULT_SPAWN, CENTRAL_PARK_BOUNDS } from '../../types/game-types';
import { EventBridge } from '../../shared/events/event-bridge';
import type { Position, RenderingOptions } from './types';

export class WorldRenderer {
  private map: mapboxgl.Map | null = null;
  private eventBridge: EventBridge;
  private clickHandler: ((e: mapboxgl.MapMouseEvent) => void) | null = null;

  constructor() {
    this.eventBridge = EventBridge.getInstance();
  }

  async initialize(containerId: string, accessToken: string): Promise<mapboxgl.Map> {
    // Set the stage for our world
    mapboxgl.accessToken = accessToken;

    const options: RenderingOptions = {
      mapStyle: 'mapbox://styles/wavh/cma00p05j00d801sidut082jr',
      defaultZoom: 15,
      pitch: 75,
      bearing: 190
    };

    // Create our world canvas
    this.map = new mapboxgl.Map({
      container: containerId,
      style: options.mapStyle,
      center: [DEFAULT_SPAWN.longitude, DEFAULT_SPAWN.latitude],
      zoom: options.defaultZoom,
      pitch: options.pitch,
      bearing: options.bearing,
      antialias: true
    });

    // Wait for the world to load
    await new Promise<void>((resolve) => {
      this.map!.on('load', () => {
        console.log('🌍 World loaded and ready');
        resolve();
      });
    });

    // Paint our world
    this.paintBoundaries();
    this.addControls();
    this.listenToWorld();

    return this.map;
  }

  private paintBoundaries(): void {
    if (!this.map) return;

    const boundaries = this.createBoundaryGeometry();
    
    // Add the data source
    this.map.addSource('world-boundary', {
      type: 'geojson',
      data: boundaries
    });

    // Paint the border
    this.map.addLayer({
      id: 'world-border',
      type: 'line',
      source: 'world-boundary',
      paint: {
        'line-color': '#ff0000',
        'line-width': 3,
        'line-opacity': 0.8
      }
    });

    // Paint the arena
    this.map.addLayer({
      id: 'world-arena',
      type: 'fill',
      source: 'world-boundary',
      paint: {
        'fill-color': '#ff0000',
        'fill-opacity': 0.1
      }
    });
  }

  private createBoundaryGeometry() {
    return {
      type: 'Feature' as const,
      geometry: {
        type: 'Polygon' as const,
        coordinates: [[
          [CENTRAL_PARK_BOUNDS.minLng, CENTRAL_PARK_BOUNDS.minLat],
          [CENTRAL_PARK_BOUNDS.maxLng, CENTRAL_PARK_BOUNDS.minLat],
          [CENTRAL_PARK_BOUNDS.maxLng, CENTRAL_PARK_BOUNDS.maxLat],
          [CENTRAL_PARK_BOUNDS.minLng, CENTRAL_PARK_BOUNDS.maxLat],
          [CENTRAL_PARK_BOUNDS.minLng, CENTRAL_PARK_BOUNDS.minLat]
        ]]
      },
      properties: {}
    };
  }

  private addControls(): void {
    if (!this.map) return;

    // Navigation, fullscreen, and scale - the essentials
    this.map.addControl(new mapboxgl.NavigationControl(), 'top-right');
    //this.map.addControl(new mapboxgl.FullscreenControl(), 'top-right');
  }

  private listenToWorld(): void {
    if (!this.map) return;

    this.clickHandler = (e: mapboxgl.MapMouseEvent) => {
      const { lng, lat } = e.lngLat;

      if (this.isWithinBounds(lat, lng)) {
        // Valid click in our world
        this.eventBridge.emitMapClicked({
          latitude: lat,
          longitude: lng,
          altitude: 0
        });

      } else {
        // Out of bounds
        this.eventBridge.emitGameError({
          error: 'Cannot venture outside the arena',
          context: 'world-bounds',
          recoverable: true
        });

        console.warn('❌ Click outside arena bounds');
      }
    };

    this.map.on('click', this.clickHandler);
  }

  isWithinBounds(lat: number, lng: number): boolean {
    return lat >= CENTRAL_PARK_BOUNDS.minLat &&
           lat <= CENTRAL_PARK_BOUNDS.maxLat &&
           lng >= CENTRAL_PARK_BOUNDS.minLng &&
           lng <= CENTRAL_PARK_BOUNDS.maxLng;
  }

  flyTo(position: Position, zoom = 16): void {
    if (!this.map) return;
    console.log(`🎯 World clicked: (${position.longitude.toFixed(6)}, ${position.latitude.toFixed(6)})`);
    this.map.flyTo({
      center: [position.longitude, position.latitude],
      zoom,
      essential: true
    });
  }

  getMap(): mapboxgl.Map | null {
    return this.map;
  }

  destroy(): void {
    if (this.map && this.clickHandler) {
      this.map.off('click', this.clickHandler);
    }
    
    if (this.map) {
      this.map.remove();
      this.map = null;
    }

    console.log('🌍 World renderer destroyed');
  }
}