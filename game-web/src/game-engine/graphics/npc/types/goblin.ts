// 👹 Goblin - Specific implementation for goblin NPCs
// Contains goblin-specific building logic and appearance details

import * as THREE from 'three';
import { NpcColorPalette, generateNpcVariant } from '../npc-types';

// Goblin-specific appearance configuration
export interface GoblinConfig {
  id: string;
  palette: NpcColorPalette;
  variant: number; // 0-1 for randomization
  size: number; // Scale multiplier
}

// Goblin body proportions (in voxel units, relative to baseSize)
export const GOBLIN_PROPORTIONS = {
  // Head - proportional to body
  head: { width: 1.8, depth: 1.8, height: 1.8 },
  
  // Body - main torso
  body: { width: 2.0, depth: 1.4, height: 2.8 },
  neck: { width: 0.8, depth: 0.8, height: 0.6 },
  
  // Arms - attached to shoulders
  upperArm: { width: 0.7, depth: 0.7, height: 1.4 },
  lowerArm: { width: 0.6, depth: 0.6, height: 1.2 },
  hand: { width: 0.8, depth: 0.8, height: 0.8 },
  
  // Legs - attached to hips
  upperLeg: { width: 0.8, depth: 0.8, height: 1.6 },
  lowerLeg: { width: 0.7, depth: 0.7, height: 1.4 },
  foot: { width: 1.0, depth: 1.6, height: 0.6 },
  
  // Weapon - club in hand
  clubShaft: { width: 0.2, depth: 0.2, height: 1.8 },
  clubHead: { width: 0.6, depth: 0.6, height: 0.6 }
};

// Goblin body positioning (in voxel units, NO multiplication needed)
export const GOBLIN_POSITIONS = {
  // Head on top of neck
  head: { x: 0, y: 0, z: 4.6 }, // Body height (2.8) + neck (0.6) + head center (1.4)
  
  // Body at center
  body: { x: 0, y: 0, z: 1.4 }, // Half body height up from ground
  neck: { x: 0, y: 0, z: 3.1 }, // Top of body + half neck
  
  // Arms at shoulder level
  leftArm: { x: -1.4, y: 0, z: 2.1 }, // Shoulder width + arm center height
  rightArm: { x: 1.4, y: 0, z: 2.1 },
  
  // Legs at hip level  
  leftLeg: { x: -0.5, y: 0, z: -0.8 }, // Hip width + leg center (negative = below ground)
  rightLeg: { x: 0.5, y: 0, z: -0.8 },
  
  // Weapon positions (relative to right arm)
  clubShaft: { x: 0, y: 0, z: -1.1 }, // Below right arm
  clubHead: { x: 0, y: 0, z: -2.2 }   // Below shaft
};

// Generate variant-specific colors for more diverse goblins
export function generateGoblinPalette(baseId: string): NpcColorPalette {
  const variant = generateNpcVariant(baseId);
  
  // Base goblin palette
  const basePalette = {
    skin: '#2ecc71',
    clothing1: '#6e2c00',
    clothing2: '#1b4f72', 
    accent: '#b7950b',
    weapon: '#7d6608'
  };
  
  // Add slight variations based on ID hash
  const variations = {
    skin: variant > 0.7 ? '#27ae60' : variant > 0.3 ? '#2ecc71' : '#239b56',
    clothing1: variant > 0.5 ? '#6e2c00' : '#7d3c06',
    clothing2: variant > 0.5 ? '#1b4f72' : '#154360',
    accent: basePalette.accent, // Keep accent consistent
    weapon: basePalette.weapon  // Keep weapon consistent
  };
  
  return variations;
}

// Create a complete goblin configuration
export function createGoblinConfig(id: string, size: number = 1.0): GoblinConfig {
  return {
    id,
    palette: generateGoblinPalette(id),
    variant: generateNpcVariant(id),
    size
  };
}

// Goblin-specific facial features
export function addGoblinFaceFeatures(headGroup: THREE.Group, size: number, palette: NpcColorPalette): void {
  const black = new THREE.MeshLambertMaterial({ color: new THREE.Color('#000000') });
  const toothMat = new THREE.MeshLambertMaterial({ color: new THREE.Color('#f0e68c') });
  const headProps = GOBLIN_PROPORTIONS.head;
  
  // Brow ridge (more pronounced for goblins) - relative to head size
  const browGeo = new THREE.BoxGeometry(size * (headProps.width * 0.8), size * 0.2, size * 0.2);
  const brow = new THREE.Mesh(browGeo, new THREE.MeshLambertMaterial({ color: palette.skin }));
  brow.position.set(0, size * (headProps.depth / 2 + 0.1), size * 0.2);
  brow.name = 'brow';
  headGroup.add(brow);

  // Pointy nose - on the front of head
  const noseGeo = new THREE.BoxGeometry(size * 0.3, size * 0.4, size * 0.4);
  const nose = new THREE.Mesh(noseGeo, new THREE.MeshLambertMaterial({ color: palette.skin }));
  nose.position.set(0, size * (headProps.depth / 2 + 0.2), size * 0);
  nose.name = 'nose';
  headGroup.add(nose);

  // Pointy ears - on sides of head
  const earGeo = new THREE.BoxGeometry(size * 0.4, size * 0.8, size * 0.4);
  const leftEar = new THREE.Mesh(earGeo, new THREE.MeshLambertMaterial({ color: palette.skin }));
  leftEar.position.set(-size * (headProps.width / 2 + 0.2), 0, size * 0.1);
  leftEar.name = 'left-ear';
  headGroup.add(leftEar);
  
  const rightEar = new THREE.Mesh(earGeo, new THREE.MeshLambertMaterial({ color: palette.skin }));
  rightEar.position.set(size * (headProps.width / 2 + 0.2), 0, size * 0.1);
  rightEar.name = 'right-ear';
  headGroup.add(rightEar);

  // Eyes - on front of head
  const eyeGeo = new THREE.BoxGeometry(size * 0.2, size * 0.1, size * 0.2);
  const leftEye = new THREE.Mesh(eyeGeo, black);
  leftEye.position.set(-size * 0.3, size * (headProps.depth / 2 + 0.05), size * 0.2);
  leftEye.name = 'left-eye';
  headGroup.add(leftEye);
  
  const rightEye = new THREE.Mesh(eyeGeo, black);
  rightEye.position.set(size * 0.3, size * (headProps.depth / 2 + 0.05), size * 0.2);
  rightEye.name = 'right-eye';
  headGroup.add(rightEye);

  // Tusks/teeth (goblin characteristic) - below mouth
  const toothGeo = new THREE.BoxGeometry(size * 0.1, size * 0.08, size * 0.25);
  const leftTusk = new THREE.Mesh(toothGeo, toothMat);
  leftTusk.position.set(-size * 0.2, size * (headProps.depth / 2 + 0.15), -size * 0.2);
  leftTusk.name = 'left-tusk';
  headGroup.add(leftTusk);
  
  const rightTusk = new THREE.Mesh(toothGeo, toothMat);
  rightTusk.position.set(size * 0.2, size * (headProps.depth / 2 + 0.15), -size * 0.2);
  rightTusk.name = 'right-tusk';
  headGroup.add(rightTusk);
}

// Add goblin-specific equipment (shoulder pads, belt, club)
export function addGoblinEquipment(bodyGroup: THREE.Group, size: number, palette: NpcColorPalette): void {
  const accent = new THREE.MeshLambertMaterial({ color: new THREE.Color(palette.accent) });
  const bodyProps = GOBLIN_PROPORTIONS.body;
  
  // Shoulder pads - relative to body size
  const padGeo = new THREE.BoxGeometry(size * 0.6, size * 0.5, size * 0.4);
  const leftPad = new THREE.Mesh(padGeo, accent);
  leftPad.position.set(-size * (bodyProps.width / 2 + 0.2), 0, size * (bodyProps.height / 2 - 0.2));
  leftPad.name = 'left-shoulder-pad';
  bodyGroup.add(leftPad);
  
  const rightPad = new THREE.Mesh(padGeo, accent);
  rightPad.position.set(size * (bodyProps.width / 2 + 0.2), 0, size * (bodyProps.height / 2 - 0.2));
  rightPad.name = 'right-shoulder-pad';
  bodyGroup.add(rightPad);

  // Belt - around the middle of body
  const beltGeo = new THREE.BoxGeometry(size * (bodyProps.width + 0.2), size * 0.2, size * 0.2);
  const belt = new THREE.Mesh(beltGeo, accent);
  belt.position.set(0, 0, -size * 0.3); // Slightly below center
  belt.name = 'belt';
  bodyGroup.add(belt);

  // Loincloth - hanging from belt
  const clothGeo = new THREE.BoxGeometry(size * 0.6, size * 0.1, size * 0.8);
  const cloth = new THREE.Mesh(clothGeo, new THREE.MeshLambertMaterial({ color: palette.clothing2 }));
  cloth.position.set(0, size * 0.5, -size * 0.8);
  cloth.name = 'loincloth';
  bodyGroup.add(cloth);
}
