// 👹 NPC System Types
// Core interfaces and enums for our NPC system

import * as THREE from 'three';

// Core NPC configuration
export interface NpcConfig {
  id: string;
  type: NpcType;
  position: { latitude: number; longitude: number; altitude?: number };
  health: { current: number; max: number };
  appearance?: NpcAppearanceConfig;
}

// NPC appearance customization
export interface NpcAppearanceConfig {
  palette: NpcColorPalette;
  size: number; // Scale multiplier
  variant?: number; // For randomization
}

// Color palette for NPC types
export interface NpcColorPalette {
  skin: string;
  clothing1: string;
  clothing2: string;
  accent: string;
  weapon?: string;
}

// Complete NPC model data
export interface NpcModel {
  id: string;
  type: NpcType;
  group: THREE.Group;
  parts: NpcBodyParts;
  config: NpcConfig;
  threeboxObject: any; // Threebox wrapper
}

// NPC body parts for animations
export interface NpcBodyParts {
  head: THREE.Group;
  body: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  weapon?: THREE.Group;
}

// Animation state tracking
export interface NpcAnimationState {
  current: NpcAnimation;
  isAnimating: boolean;
  timer: number;
  duration: number;
  loop: boolean;
}

// Voxel construction settings
export interface NpcVoxelSettings {
  baseSize: number; // Base voxel size in meters
  segments: number; // Geometry detail level
  bevelSize: number; // Edge rounding
}

// NPC types - expandable for new creatures
export enum NpcType {
  GOBLIN = 'Goblin',
  SKELETON = 'Skeleton', // Future
  ORC = 'Orc',           // Future
  DRAGON = 'Dragon'      // Future
}

// Animation types for NPCs
export enum NpcAnimation {
  IDLE = 'idle',
  WALKING = 'walking',
  ATTACKING = 'attacking',
  DYING = 'dying',
  DEAD = 'dead'
}

// Default color palettes for each NPC type
export const NPC_PALETTES: Record<NpcType, NpcColorPalette> = {
  [NpcType.GOBLIN]: {
    skin: '#2ecc71',      // Green
    clothing1: '#6e2c00', // Brown shirt
    clothing2: '#1b4f72', // Blue pants
    accent: '#b7950b',    // Gold accents
    weapon: '#7d6608'     // Dark brown club
  },
  [NpcType.SKELETON]: {
    skin: '#f8f9fa',      // Bone white
    clothing1: '#6c757d', // Gray rags
    clothing2: '#495057', // Darker gray
    accent: '#dc3545',    // Red accents
    weapon: '#343a40'     // Dark weapon
  },
  [NpcType.ORC]: {
    skin: '#8b5a2b',      // Brown-green
    clothing1: '#5d4e75', // Purple
    clothing2: '#2c3e50', // Dark blue
    accent: '#e74c3c',    // Red
    weapon: '#34495e'     // Steel
  },
  [NpcType.DRAGON]: {
    skin: '#c0392b',      // Deep red
    clothing1: '#8e44ad', // Purple
    clothing2: '#2c3e50', // Dark
    accent: '#f39c12',    // Gold
    weapon: '#e74c3c'     // Fire red
  }
};

// Default voxel settings optimized for NPCs
export const DEFAULT_NPC_VOXEL_SETTINGS: NpcVoxelSettings = {
  baseSize: 0.5,  // Larger than characters for visibility
  segments: 1,    // Keep blocky for performance
  bevelSize: 0.05 // Minimal rounding
};

// Default animation timings
export const NPC_ANIMATION_DURATIONS = {
  [NpcAnimation.IDLE]: 0, // Continuous
  [NpcAnimation.WALKING]: 0, // Continuous
  [NpcAnimation.ATTACKING]: 0.6, // 600ms attack
  [NpcAnimation.DYING]: 0.8, // 800ms death
  [NpcAnimation.DEAD]: 0 // Final state
};

// Idle animation settings (subtle breathing/bobbing)
// Tweak here to adjust all NPC idle behavior
export interface NpcIdleSettings {
  cycleSeconds: number;                 // Seconds per full idle cycle
  breathingScaleZAmplitude: number;     // Torso Z-scale amplitude (around 1.0)
  torsoPitchAmplitudeRad: number;       // Small pitch rotation amplitude (radians)
  headBobZAmplitude: number;            // Head vertical bob amplitude (meters)
  shoulderBobZAmplitude: number;        // Shoulder/arm vertical bob amplitude (meters)
}

export const NPC_IDLE_SETTINGS: NpcIdleSettings = {
  cycleSeconds: 4,
  breathingScaleZAmplitude: 0.06,
  torsoPitchAmplitudeRad: 0.04,
  headBobZAmplitude: 0.04,
  shoulderBobZAmplitude: 0.03
};

// Helper function to get random variant for NPC appearance
export function generateNpcVariant(npcId: string): number {
  // Simple hash from ID for deterministic but varied appearance
  const hash = Array.from(npcId).reduce((acc, char) => (acc * 31 + char.charCodeAt(0)) >>> 0, 0);
  return (hash % 1000) / 1000; // 0-1 range
}

// Helper function to create default NPC config
export function createDefaultNpcConfig(
  id: string, 
  type: NpcType, 
  latitude: number, 
  longitude: number,
  health: { current: number; max: number }
): NpcConfig {
  return {
    id,
    type,
    position: { latitude, longitude, altitude: 0 },
    health,
    appearance: {
      palette: NPC_PALETTES[type],
      size: 1.0,
      variant: generateNpcVariant(id)
    }
  };
}
