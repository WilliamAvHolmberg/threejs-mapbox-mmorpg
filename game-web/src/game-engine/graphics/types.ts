// 🎯 Core types for our rendering system
// Clean, composable, and extensible

export interface Position {
  latitude: number;
  longitude: number;
  altitude?: number;
}

export interface Bounds {
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
}

export interface Player3D {
  id: string;
  model: any; // Threebox model
  position: Position;
  rotation: number;
  mixer?: any; // Three.js AnimationMixer (legacy GLB support)
  walkAction?: any; // Walking animation action (legacy GLB support)
  characterSystem?: any; // Character system reference for voxel characters
  isAnimating?: boolean; // Track animation state
}

export interface RenderingOptions {
  mapStyle: string;
  defaultZoom: number;
  pitch: number;
  bearing: number;
}

export interface MovementTarget {
  position: Position;
  duration: number;
  steps?: number;
}