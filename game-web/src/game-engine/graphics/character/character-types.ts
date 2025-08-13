// 🎮 Character System Types
// All interfaces and enums for our voxel character system

import * as THREE from 'three';
import { BackendCharacterConfig } from '../../../types/game-types';

// Core character configuration
export interface CharacterConfig {
  playerId: string;
  appearance: AppearanceConfig;
  equipment?: EquipmentConfig;
}

// Visual appearance settings
export interface AppearanceConfig {
  skinTone: SkinTone;
  hairStyle: HairStyle;
  hairColor: ColorHex;
  shirtColor: ColorHex;
  pantsColor: ColorHex;
}

// Equipment system (future-ready)
export interface EquipmentConfig {
  helmet?: EquipmentItem;
  chestplate?: EquipmentItem;
  leggings?: EquipmentItem;
  boots?: EquipmentItem;
  weapon?: EquipmentItem;
  shield?: EquipmentItem;
}

export interface EquipmentItem {
  id: string;
  name: string;
  color: ColorHex;
  type: EquipmentType;
}

// Character model data
export interface CharacterModel {
  group: THREE.Group;
  parts: BodyParts;
  config: CharacterConfig;
}

export interface BodyParts {
  head: THREE.Group;
  body: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
}

export interface CharacterAnimations {
  mixer: THREE.AnimationMixer;
  clips: Map<AnimationType, THREE.AnimationClip>;
  activeAction?: THREE.AnimationAction;
}

// Enums for character customization
export enum SkinTone {
  LIGHT = '#fdbcb4',
  MEDIUM = '#eaac8b',
  DARK = '#c68642',
  DARKER = '#8d5524'
}

export enum HairStyle {
  SHORT = 'short',
  LONG = 'long',
  CURLY = 'curly',
  BALD = 'bald'
}

export enum AnimationType {
  IDLE = 'idle',
  WALK = 'walk',
  RUN = 'run',
  ATTACK = 'attack'
}

export enum EquipmentType {
  HELMET = 'helmet',
  CHESTPLATE = 'chestplate',
  LEGGINGS = 'leggings',
  BOOTS = 'boots',
  WEAPON = 'weapon',
  SHIELD = 'shield'
}

export enum EquipmentSlot {
  HEAD = 'head',
  CHEST = 'chest',
  LEGS = 'legs',
  FEET = 'feet',
  MAIN_HAND = 'mainHand',
  OFF_HAND = 'offHand'
}

// Utility types
export type ColorHex = string; // e.g., '#ff0000'

// Voxel construction settings
export interface VoxelSettings {
  size: number; // Base voxel size in meters
  segments: number; // Detail level for rounded edges
  bevelSize: number; // Edge rounding amount
}

// Default character settings
export const DEFAULT_CHARACTER_CONFIG: CharacterConfig = {
  playerId: '',
  appearance: {
    skinTone: SkinTone.MEDIUM,
    hairStyle: HairStyle.SHORT,
    hairColor: '#8B4513', // Brown
    shirtColor: '#4169E1', // Royal blue
    pantsColor: '#654321'  // Dark brown
  }
};

export const DEFAULT_VOXEL_SETTINGS: VoxelSettings = {
  size: 0.2, // 0.2 meter voxels - much smaller base size for Threebox
  segments: 1, // Keep it blocky initially
  bevelSize: 0.1 // Slight edge smoothing
};

// Animation configuration
export interface AnimationConfig {
  walkSpeed: number; // Animation playback speed
  idleVariation: number; // How much idle animation varies
  transitionDuration: number; // Time to blend between animations
}

export const DEFAULT_ANIMATION_CONFIG: AnimationConfig = {
  walkSpeed: 1.0,
  idleVariation: 0.3,
  transitionDuration: 0.2
};

// Idle animation configuration for characters (subtle breathing/bobbing)
export interface CharacterIdleSettings {
  cycleSeconds: number;                 // Seconds per full idle cycle
  breathingScaleZAmplitude: number;     // Torso Z-scale amplitude (around 1.0)
  torsoPitchAmplitudeRad: number;       // Small pitch rotation amplitude (radians)
  headBobZAmplitude: number;            // Head vertical bob amplitude (meters)
  shoulderBobZAmplitude: number;        // Shoulder/arm vertical bob amplitude (meters)
}

export const CHARACTER_IDLE_SETTINGS: CharacterIdleSettings = {
  cycleSeconds: 4.0,
  breathingScaleZAmplitude: 0.04,
  torsoPitchAmplitudeRad: 0.03,
  headBobZAmplitude: 0.03,
  shoulderBobZAmplitude: 0.02
};

// Converter functions between backend and frontend character config formats
export function backendToFrontendCharacterConfig(
  playerId: string, 
  backendConfig?: BackendCharacterConfig
): CharacterConfig {
  if (!backendConfig) {
    // Use default config if no backend config provided
    return {
      ...DEFAULT_CHARACTER_CONFIG,
      playerId
    };
  }

  return {
    playerId,
    appearance: {
      skinTone: backendConfig.skinTone as SkinTone,
      hairStyle: backendConfig.hairStyle as HairStyle,
      hairColor: backendConfig.hairColor,
      shirtColor: backendConfig.shirtColor,
      pantsColor: backendConfig.pantsColor
    }
  };
}

export function frontendToBackendCharacterConfig(
  frontendConfig: CharacterConfig
): BackendCharacterConfig {
  return {
    skinTone: frontendConfig.appearance.skinTone,
    hairStyle: frontendConfig.appearance.hairStyle,
    hairColor: frontendConfig.appearance.hairColor,
    shirtColor: frontendConfig.appearance.shirtColor,
    pantsColor: frontendConfig.appearance.pantsColor
  };
}
