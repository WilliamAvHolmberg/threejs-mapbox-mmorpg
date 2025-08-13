// 🏗️ Character Builder - Voxel Construction System
// Builds beautiful voxel characters from Three.js primitives

import * as THREE from 'three';
import {
  CharacterConfig,
  BodyParts,
  VoxelSettings,
  SkinTone,
  HairStyle,
  DEFAULT_VOXEL_SETTINGS,
  ColorHex
} from './character-types';

export class CharacterBuilder {
  private voxelSettings: VoxelSettings;

  constructor(voxelSettings: VoxelSettings = DEFAULT_VOXEL_SETTINGS) {
    this.voxelSettings = voxelSettings;
  }

  // 🎯 Main entry point - builds complete character
  buildCharacter(config: CharacterConfig): THREE.Group {
    const characterGroup = new THREE.Group();
    characterGroup.name = `character-${config.playerId}`;

    // Build all body parts
    const parts = this.buildBodyParts(config);

    // Assemble character with proper positioning
    this.assembleCharacter(characterGroup, parts);

    console.log(`🎮 Built character for player ${config.playerId}`);
    return characterGroup;
  }

  // 🏗️ Builds all individual body parts
  private buildBodyParts(config: CharacterConfig): BodyParts {
    const { appearance } = config;

    return {
      head: this.buildHead(appearance.skinTone, appearance.hairStyle, appearance.hairColor),
      body: this.buildBody(appearance.skinTone, appearance.shirtColor),
      leftArm: this.buildArm(appearance.skinTone, appearance.shirtColor, 'left'),
      rightArm: this.buildArm(appearance.skinTone, appearance.shirtColor, 'right'),
      leftLeg: this.buildLeg(appearance.skinTone, appearance.pantsColor, 'left'),
      rightLeg: this.buildLeg(appearance.skinTone, appearance.pantsColor, 'right')
    };
  }

  // 👤 Builds character head with hair
  private buildHead(skinTone: SkinTone, hairStyle: HairStyle, hairColor: ColorHex): THREE.Group {
    const headGroup = new THREE.Group();
    headGroup.name = 'head';

    const { size } = this.voxelSettings;

    // Main head cube (8x8x8 voxels) - using map coordinates (width, depth, height)
    const headGeometry = this.createVoxelGeometry(size * 4, size * 4, size * 4);
    const headMaterial = this.createVoxelMaterial(skinTone);
    const headMesh = new THREE.Mesh(headGeometry, headMaterial);
    headMesh.name = 'head-main';
    headGroup.add(headMesh);

    // Add hair if not bald
    if (hairStyle !== HairStyle.BALD) {
      const hair = this.buildHair(hairStyle, hairColor);
      hair.position.set(0, 0, size * 0.5); // Slightly above head in Z
      headGroup.add(hair);
    }

    // Add simple face features
    this.addFaceFeatures(headGroup, size);

    return headGroup;
  }

  // 💪 Builds character torso
  private buildBody(skinTone: SkinTone, shirtColor: ColorHex): THREE.Group {
    const bodyGroup = new THREE.Group();
    bodyGroup.name = 'body';

    const { size } = this.voxelSettings;

    // Main body (8x4x12 voxels - wider and taller than head) - MAP COORDS: (width, depth, height)
    const bodyGeometry = this.createVoxelGeometry(size * 4, size * 2, size * 6);
    const bodyMaterial = this.createVoxelMaterial(shirtColor);
    const bodyMesh = new THREE.Mesh(bodyGeometry, bodyMaterial);
    bodyMesh.name = 'body-main';
    bodyGroup.add(bodyMesh);

    // Add neck (small connection to head) - MAP COORDS: (width, depth, height)
    const neckGeometry = this.createVoxelGeometry(size * 2, size * 2, size * 1);
    const neckMaterial = this.createVoxelMaterial(skinTone);
    const neckMesh = new THREE.Mesh(neckGeometry, neckMaterial);
    neckMesh.position.set(0, 0, size * 3.5); // Above body in Z
    neckMesh.name = 'neck';
    bodyGroup.add(neckMesh);

    return bodyGroup;
  }

  // 🦾 Builds character arm
  private buildArm(skinTone: SkinTone, shirtColor: ColorHex, side: 'left' | 'right'): THREE.Group {
    const armGroup = new THREE.Group();
    armGroup.name = `${side}-arm`;

    const { size } = this.voxelSettings;

    // Upper arm (shirt sleeve) - MAP COORDS: (width, depth, height)
    const upperArmGeometry = this.createVoxelGeometry(size * 2, size * 2, size * 3);
    const upperArmMaterial = this.createVoxelMaterial(shirtColor);
    const upperArmMesh = new THREE.Mesh(upperArmGeometry, upperArmMaterial);
    upperArmMesh.position.set(0, 0, size * 1.5);
    upperArmMesh.name = `${side}-upper-arm`;
    armGroup.add(upperArmMesh);

    // Lower arm (skin) - MAP COORDS: (width, depth, height)  
    const lowerArmGeometry = this.createVoxelGeometry(size * 2, size * 2, size * 3);
    const lowerArmMaterial = this.createVoxelMaterial(skinTone);
    const lowerArmMesh = new THREE.Mesh(lowerArmGeometry, lowerArmMaterial);
    lowerArmMesh.position.set(0, 0, -size * 1.5);
    lowerArmMesh.name = `${side}-lower-arm`;
    armGroup.add(lowerArmMesh);

    // Hand - cube so same dimensions
    const handGeometry = this.createVoxelGeometry(size * 1.5, size * 1.5, size * 1.5);
    const handMaterial = this.createVoxelMaterial(skinTone);
    const handMesh = new THREE.Mesh(handGeometry, handMaterial);
    handMesh.position.set(0, 0, -size * 3.5);
    handMesh.name = `${side}-hand`;
    armGroup.add(handMesh);

    return armGroup;
  }

  // 🦵 Builds character leg
  private buildLeg(_skinTone: SkinTone, pantsColor: ColorHex, side: 'left' | 'right'): THREE.Group {
    const legGroup = new THREE.Group();
    legGroup.name = `${side}-leg`;

    const { size } = this.voxelSettings;

    // Upper leg (pants) - MAP COORDS: (width, depth, height)
    const upperLegGeometry = this.createVoxelGeometry(size * 2, size * 2, size * 3);
    const upperLegMaterial = this.createVoxelMaterial(pantsColor);
    const upperLegMesh = new THREE.Mesh(upperLegGeometry, upperLegMaterial);
    upperLegMesh.position.set(0, 0, size * 1.5);
    upperLegMesh.name = `${side}-upper-leg`;
    legGroup.add(upperLegMesh);

    // Lower leg (pants) - MAP COORDS: (width, depth, height)
    const lowerLegGeometry = this.createVoxelGeometry(size * 2, size * 2, size * 3);
    const lowerLegMaterial = this.createVoxelMaterial(pantsColor);
    const lowerLegMesh = new THREE.Mesh(lowerLegGeometry, lowerLegMaterial);
    lowerLegMesh.position.set(0, 0, -size * 1.5);
    lowerLegMesh.name = `${side}-lower-leg`;
    legGroup.add(lowerLegMesh);

    // Foot/boot - MAP COORDS: (width, depth, height)
    const footGeometry = this.createVoxelGeometry(size * 2, size * 3, size * 1);
    const footMaterial = this.createVoxelMaterial('#654321'); // Brown boots
    const footMesh = new THREE.Mesh(footGeometry, footMaterial);
    footMesh.position.set(0, size * 0.5, -size * 3.5); // Slightly forward in Y
    footMesh.name = `${side}-foot`;
    legGroup.add(footMesh);

    return legGroup;
  }

  // 💇 Builds hair based on style
  private buildHair(style: HairStyle, color: ColorHex): THREE.Group {
    const hairGroup = new THREE.Group();
    hairGroup.name = 'hair';

    const { size } = this.voxelSettings;

    switch (style) {
      case HairStyle.SHORT:
        // Simple cap-like hair - MAP COORDS: (width, depth, height)
        const shortHairGeometry = this.createVoxelGeometry(size * 4.2, size * 4.2, size * 2);
        const shortHairMaterial = this.createVoxelMaterial(color);
        const shortHairMesh = new THREE.Mesh(shortHairGeometry, shortHairMaterial);
        shortHairMesh.position.set(0, 0, size * 1.7);
        hairGroup.add(shortHairMesh);
        break;

      case HairStyle.LONG:
        // Longer hair that goes down sides - MAP COORDS: (width, depth, height)
        const longHairGeometry = this.createVoxelGeometry(size * 4.5, size * 4.5, size * 3);
        const longHairMaterial = this.createVoxelMaterial(color);
        const longHairMesh = new THREE.Mesh(longHairGeometry, longHairMaterial);
        longHairMesh.position.set(0, 0, size * 1.5);
        hairGroup.add(longHairMesh);
        break;

      case HairStyle.CURLY:
        // Puffier, wider hair - MAP COORDS: (width, depth, height)
        const curlyHairGeometry = this.createVoxelGeometry(size * 5, size * 5, size * 2.5);
        const curlyHairMaterial = this.createVoxelMaterial(color);
        const curlyHairMesh = new THREE.Mesh(curlyHairGeometry, curlyHairMaterial);
        curlyHairMesh.position.set(0, 0, size * 1.5);
        hairGroup.add(curlyHairMesh);
        break;
    }

    return hairGroup;
  }

  // 👀 Adds simple face features
  private addFaceFeatures(headGroup: THREE.Group, size: number): void {
    // Simple pixel eyes - MAP COORDS: (width, depth, height)
    const eyeGeometry = this.createVoxelGeometry(size * 0.5, size * 0.1, size * 0.5);
    const eyeMaterial = this.createVoxelMaterial('#000000');

    // Left eye
    const leftEye = new THREE.Mesh(eyeGeometry, eyeMaterial);
    leftEye.position.set(-size * 0.8, size * 2.1, size * 0.5);
    leftEye.name = 'left-eye';
    headGroup.add(leftEye);

    // Right eye
    const rightEye = new THREE.Mesh(eyeGeometry, eyeMaterial);
    rightEye.position.set(size * 0.8, size * 2.1, size * 0.5);
    rightEye.name = 'right-eye';
    headGroup.add(rightEye);

    // Simple smile - MAP COORDS: (width, depth, height)
    const smileGeometry = this.createVoxelGeometry(size * 1.5, size * 0.1, size * 0.3);
    const smileMaterial = this.createVoxelMaterial('#000000');
    const smile = new THREE.Mesh(smileGeometry, smileMaterial);
    smile.position.set(0, size * 2.1, -size * 0.8);
    smile.name = 'smile';
    headGroup.add(smile);
  }

  // 🎯 Assembles all body parts into final character
  // BUILD FOR MAP COORDINATES: Z-axis is UP, Y-axis is NORTH/SOUTH
  private assembleCharacter(characterGroup: THREE.Group, parts: BodyParts): void {
    const { size } = this.voxelSettings;

    // Position head at top (Z-axis is UP in map coordinates)
    parts.head.position.set(0, 0, size * 10);
    characterGroup.add(parts.head);

    // Position body in center
    parts.body.position.set(0, 0, size * 4);
    characterGroup.add(parts.body);

    // Position arms on sides (X-axis is LEFT/RIGHT)
    parts.leftArm.position.set(-size * 3, 0, size * 4);
    parts.rightArm.position.set(size * 3, 0, size * 4);
    characterGroup.add(parts.leftArm);
    characterGroup.add(parts.rightArm);

    // Position legs at bottom
    parts.leftLeg.position.set(-size * 1, 0, -size * 2);
    parts.rightLeg.position.set(size * 1, 0, -size * 2);
    characterGroup.add(parts.leftLeg);
    characterGroup.add(parts.rightLeg);

    // Store parts reference for animations
    (characterGroup as any).bodyParts = parts;
  }

  // 🔧 Creates voxel geometry with optional beveling
  private createVoxelGeometry(width: number, height: number, depth: number): THREE.BoxGeometry {
    const { segments, bevelSize } = this.voxelSettings;
    
    if (bevelSize > 0) {
      // Create geometry with segments for beveling
      const geometry = new THREE.BoxGeometry(width, height, depth, segments, segments, segments);
      
      // Apply slight bevel by modifying vertices (simple approach)
      const vertices = geometry.attributes.position.array;
      for (let i = 0; i < vertices.length; i += 3) {
        // Slightly pull vertices toward center for rounding effect
        vertices[i] *= (1 - bevelSize * 0.1);     // X
        vertices[i + 1] *= (1 - bevelSize * 0.1); // Y  
        vertices[i + 2] *= (1 - bevelSize * 0.1); // Z
      }
      geometry.attributes.position.needsUpdate = true;
      geometry.computeVertexNormals();
      
      return geometry;
    }

    // Standard sharp voxel
    return new THREE.BoxGeometry(width, height, depth);
  }

  // 🎨 Creates voxel material with proper lighting
  private createVoxelMaterial(color: string): THREE.MeshLambertMaterial {
    return new THREE.MeshLambertMaterial({
      color: new THREE.Color(color)
    });
  }

  // 🔄 Updates character appearance
  updateCharacterAppearance(characterGroup: THREE.Group, config: CharacterConfig): void {
    // Remove old character
    characterGroup.clear();
    
    // Rebuild with new config
    const newCharacter = this.buildCharacter(config);
    
    // Copy over the new parts
    newCharacter.children.forEach(child => {
      characterGroup.add(child);
    });

    console.log(`🎨 Updated character appearance for ${config.playerId}`);
  }
}
