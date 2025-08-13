// 🏗️ NPC Builder - Voxel Construction System for NPCs
// Builds all types of NPCs using Three.js primitives

import * as THREE from 'three';
import {
  NpcConfig,
  NpcType,
  NpcBodyParts,
  NpcColorPalette,
  NpcVoxelSettings,
  DEFAULT_NPC_VOXEL_SETTINGS
} from './npc-types';
import {
  GOBLIN_PROPORTIONS,
  GOBLIN_POSITIONS,
  createGoblinConfig,
  addGoblinFaceFeatures,
  addGoblinEquipment
} from './types/goblin';
import { buildDragon, createDragonConfig } from './types/dragon';

export class NpcBuilder {
  private voxelSettings: NpcVoxelSettings;

  constructor(voxelSettings: NpcVoxelSettings = DEFAULT_NPC_VOXEL_SETTINGS) {
    this.voxelSettings = voxelSettings;
  }

  // 🎯 Main entry point - builds complete NPC
  buildNpc(config: NpcConfig): THREE.Group {
    const npcGroup = new THREE.Group();
    npcGroup.name = `npc-${config.id}`;

    let bodyParts: NpcBodyParts;

    // Build NPC based on type
    switch (config.type) {
      case NpcType.GOBLIN:
        bodyParts = this.buildGoblin(config);
        break;
      case NpcType.DRAGON:
        {
          // Build dragon as a pre-assembled group
          const dragonConfig = createDragonConfig(config.id, config.appearance?.size || 1.8, config.appearance?.palette!);
          const dragonGroup = buildDragon(dragonConfig);
          // Attach composed parts into the expected structure for animations (approximate mapping)
          const parts: NpcBodyParts = {
            head: dragonGroup.getObjectByName('dragon-head') as THREE.Group || new THREE.Group(),
            body: dragonGroup.getObjectByName('body') as THREE.Group || new THREE.Group(),
            leftArm: dragonGroup.getObjectByName('left-leg') as THREE.Group || new THREE.Group(),
            rightArm: dragonGroup.getObjectByName('right-leg') as THREE.Group || new THREE.Group(),
            leftLeg: dragonGroup.getObjectByName('left-leg') as THREE.Group || new THREE.Group(),
            rightLeg: dragonGroup.getObjectByName('right-leg') as THREE.Group || new THREE.Group(),
            weapon: dragonGroup.getObjectByName('left-wing') as THREE.Group // treat wing as weapon placeholder
          } as any;
          // Position main group on ground
          const bbox = new THREE.Box3().setFromObject(dragonGroup);
          dragonGroup.position.z = -bbox.min.z;
          // Store body parts reference for animations
          (dragonGroup as any).bodyParts = parts;
          return dragonGroup;
        }
      case NpcType.SKELETON:
        // Future implementation
        bodyParts = this.buildGoblin(config); // Fallback for now
        break;
      default:
        console.warn(`⚠️ Unknown NPC type: ${config.type}, using Goblin`);
        bodyParts = this.buildGoblin(config);
    }

    // Assemble NPC with proper positioning
    this.assembleNpc(npcGroup, bodyParts, config.type);

    // Store body parts reference for animations
    (npcGroup as any).bodyParts = bodyParts;

    console.log(`🏗️ Built ${config.type} NPC: ${config.id}`);
    return npcGroup;
  }

  // 👹 Builds a complete goblin NPC
  private buildGoblin(config: NpcConfig): NpcBodyParts {
    const goblinConfig = createGoblinConfig(config.id, config.appearance?.size || 1.0);
    const size = this.voxelSettings.baseSize * goblinConfig.size;
    const palette = goblinConfig.palette;

    return {
      head: this.buildGoblinHead(size, palette),
      body: this.buildGoblinBody(size, palette),
      leftArm: this.buildGoblinArm(size, palette, 'left'),
      rightArm: this.buildGoblinArm(size, palette, 'right'),
      leftLeg: this.buildGoblinLeg(size, palette, 'left'),
      rightLeg: this.buildGoblinLeg(size, palette, 'right'),
      weapon: this.buildGoblinWeapon(size, palette)
    };
  }

  // 👤 Builds goblin head with face features
  private buildGoblinHead(size: number, palette: NpcColorPalette): THREE.Group {
    const headGroup = new THREE.Group();
    headGroup.name = 'head';

    const proportions = GOBLIN_PROPORTIONS.head;

    // Main head cube
    const headGeometry = this.createVoxelGeometry(
      size * proportions.width,
      size * proportions.depth,
      size * proportions.height
    );
    const headMaterial = this.createVoxelMaterial(palette.skin);
    const headMesh = new THREE.Mesh(headGeometry, headMaterial);
    headMesh.name = 'head-main';
    headGroup.add(headMesh);

    // Add goblin-specific facial features
    addGoblinFaceFeatures(headGroup, size, palette);

    return headGroup;
  }

  // 💪 Builds goblin torso with equipment
  private buildGoblinBody(size: number, palette: NpcColorPalette): THREE.Group {
    const bodyGroup = new THREE.Group();
    bodyGroup.name = 'body';

    const bodyProps = GOBLIN_PROPORTIONS.body;
    const neckProps = GOBLIN_PROPORTIONS.neck;

    // Main body - centered in body group
    const bodyGeometry = this.createVoxelGeometry(
      size * bodyProps.width,
      size * bodyProps.depth,
      size * bodyProps.height
    );
    const bodyMaterial = this.createVoxelMaterial(palette.clothing1);
    const bodyMesh = new THREE.Mesh(bodyGeometry, bodyMaterial);
    bodyMesh.position.set(0, 0, 0); // Body centered at origin
    bodyMesh.name = 'body-main';
    bodyGroup.add(bodyMesh);

    // Neck connection - on top of body
    const neckGeometry = this.createVoxelGeometry(
      size * neckProps.width,
      size * neckProps.depth,
      size * neckProps.height
    );
    const neckMaterial = this.createVoxelMaterial(palette.skin);
    const neckMesh = new THREE.Mesh(neckGeometry, neckMaterial);
    neckMesh.position.set(0, 0, size * (bodyProps.height / 2 + neckProps.height / 2)); // On top of body
    neckMesh.name = 'neck';
    bodyGroup.add(neckMesh);

    // Add goblin equipment (shoulder pads, belt, etc.)
    addGoblinEquipment(bodyGroup, size, palette);

    return bodyGroup;
  }

  // 🦾 Builds goblin arm
  private buildGoblinArm(size: number, palette: NpcColorPalette, side: 'left' | 'right'): THREE.Group {
    const armGroup = new THREE.Group();
    armGroup.name = `${side}-arm`;

    const upperProps = GOBLIN_PROPORTIONS.upperArm;
    const lowerProps = GOBLIN_PROPORTIONS.lowerArm;
    const handProps = GOBLIN_PROPORTIONS.hand;

    // Upper arm (shirt sleeve) - positioned at arm center
    const upperArmGeometry = this.createVoxelGeometry(
      size * upperProps.width,
      size * upperProps.depth,
      size * upperProps.height
    );
    const upperArmMaterial = this.createVoxelMaterial(palette.clothing1);
    const upperArmMesh = new THREE.Mesh(upperArmGeometry, upperArmMaterial);
    upperArmMesh.position.set(0, 0, size * (upperProps.height / 2)); // Half height up
    upperArmMesh.name = `${side}-upper-arm`;
    armGroup.add(upperArmMesh);

    // Lower arm (skin) - below upper arm
    const lowerArmGeometry = this.createVoxelGeometry(
      size * lowerProps.width,
      size * lowerProps.depth,
      size * lowerProps.height
    );
    const lowerArmMaterial = this.createVoxelMaterial(palette.skin);
    const lowerArmMesh = new THREE.Mesh(lowerArmGeometry, lowerArmMaterial);
    lowerArmMesh.position.set(0, 0, -size * (lowerProps.height / 2)); // Half height down
    lowerArmMesh.name = `${side}-lower-arm`;
    armGroup.add(lowerArmMesh);

    // Hand - at the end of lower arm
    const handGeometry = this.createVoxelGeometry(
      size * handProps.width,
      size * handProps.depth,
      size * handProps.height
    );
    const handMaterial = this.createVoxelMaterial(palette.skin);
    const handMesh = new THREE.Mesh(handGeometry, handMaterial);
    handMesh.position.set(0, 0, -size * (lowerProps.height + handProps.height / 2)); // Below lower arm
    handMesh.name = `${side}-hand`;
    armGroup.add(handMesh);

    return armGroup;
  }

  // 🦵 Builds goblin leg
  private buildGoblinLeg(size: number, palette: NpcColorPalette, side: 'left' | 'right'): THREE.Group {
    const legGroup = new THREE.Group();
    legGroup.name = `${side}-leg`;

    const upperProps = GOBLIN_PROPORTIONS.upperLeg;
    const lowerProps = GOBLIN_PROPORTIONS.lowerLeg;
    const footProps = GOBLIN_PROPORTIONS.foot;

    // Upper leg (pants) - positioned at leg center
    const upperLegGeometry = this.createVoxelGeometry(
      size * upperProps.width,
      size * upperProps.depth,
      size * upperProps.height
    );
    const upperLegMaterial = this.createVoxelMaterial(palette.clothing2);
    const upperLegMesh = new THREE.Mesh(upperLegGeometry, upperLegMaterial);
    upperLegMesh.position.set(0, 0, size * (upperProps.height / 2)); // Half height up
    upperLegMesh.name = `${side}-upper-leg`;
    legGroup.add(upperLegMesh);

    // Lower leg (pants) - below upper leg
    const lowerLegGeometry = this.createVoxelGeometry(
      size * lowerProps.width,
      size * lowerProps.depth,
      size * lowerProps.height
    );
    const lowerLegMaterial = this.createVoxelMaterial(palette.clothing2);
    const lowerLegMesh = new THREE.Mesh(lowerLegGeometry, lowerLegMaterial);
    lowerLegMesh.position.set(0, 0, -size * (lowerProps.height / 2)); // Half height down
    lowerLegMesh.name = `${side}-lower-leg`;
    legGroup.add(lowerLegMesh);

    // Foot/boot - at the end of lower leg, slightly forward
    const footGeometry = this.createVoxelGeometry(
      size * footProps.width,
      size * footProps.depth,
      size * footProps.height
    );
    const footMaterial = this.createVoxelMaterial('#654321'); // Brown boots
    const footMesh = new THREE.Mesh(footGeometry, footMaterial);
    footMesh.position.set(0, size * 0.3, -size * (lowerProps.height + footProps.height / 2)); // Below lower leg, slightly forward
    footMesh.name = `${side}-foot`;
    legGroup.add(footMesh);

    return legGroup;
  }

  // ⚔️ Builds goblin weapon (club)
  private buildGoblinWeapon(size: number, palette: NpcColorPalette): THREE.Group {
    const weaponGroup = new THREE.Group();
    weaponGroup.name = 'weapon';

    const shaftProps = GOBLIN_PROPORTIONS.clubShaft;
    const headProps = GOBLIN_PROPORTIONS.clubHead;

    // Club shaft - extends downward from grip
    const shaftGeometry = this.createVoxelGeometry(
      size * shaftProps.width,
      size * shaftProps.depth,
      size * shaftProps.height
    );
    const shaftMaterial = this.createVoxelMaterial(palette.weapon!);
    const shaftMesh = new THREE.Mesh(shaftGeometry, shaftMaterial);
    shaftMesh.position.set(0, 0, -size * (shaftProps.height / 2)); // Center shaft below grip
    shaftMesh.name = 'club-shaft';
    weaponGroup.add(shaftMesh);

    // Club head - at the end of shaft
    const headGeometry = this.createVoxelGeometry(
      size * headProps.width,
      size * headProps.depth,
      size * headProps.height
    );
    const headMaterial = this.createVoxelMaterial(palette.weapon!);
    const headMesh = new THREE.Mesh(headGeometry, headMaterial);
    headMesh.position.set(0, 0, -size * (shaftProps.height + headProps.height / 2)); // At end of shaft
    headMesh.name = 'club-head';
    weaponGroup.add(headMesh);

    return weaponGroup;
  }

  // 🎯 Assembles all body parts into final NPC
  private assembleNpc(npcGroup: THREE.Group, parts: NpcBodyParts, npcType: NpcType): void {
    const size = this.voxelSettings.baseSize;

    // Use type-specific positioning (currently only goblin)
    const positions = GOBLIN_POSITIONS;

    // Position all body parts - positions are already in voxel units, just scale by baseSize
    parts.head.position.set(
      size * positions.head.x, 
      size * positions.head.y, 
      size * positions.head.z
    );
    npcGroup.add(parts.head);

    parts.body.position.set(
      size * positions.body.x, 
      size * positions.body.y, 
      size * positions.body.z
    );
    npcGroup.add(parts.body);

    parts.leftArm.position.set(
      size * positions.leftArm.x, 
      size * positions.leftArm.y, 
      size * positions.leftArm.z
    );
    npcGroup.add(parts.leftArm);

    parts.rightArm.position.set(
      size * positions.rightArm.x, 
      size * positions.rightArm.y, 
      size * positions.rightArm.z
    );
    npcGroup.add(parts.rightArm);

    parts.leftLeg.position.set(
      size * positions.leftLeg.x, 
      size * positions.leftLeg.y, 
      size * positions.leftLeg.z
    );
    npcGroup.add(parts.leftLeg);

    parts.rightLeg.position.set(
      size * positions.rightLeg.x, 
      size * positions.rightLeg.y, 
      size * positions.rightLeg.z
    );
    npcGroup.add(parts.rightLeg);

    // Attach weapon to right hand - position it in the hand
    if (parts.weapon) {
      const handProps = GOBLIN_PROPORTIONS.hand;
      const lowerArmProps = GOBLIN_PROPORTIONS.lowerArm;
      
      // Position weapon in the center of the hand (which is at the end of the arm)
      parts.weapon.position.set(
        0, // Centered in hand
        0, 
        -size * (lowerArmProps.height + handProps.height / 2) // At hand position
      );
      parts.rightArm.add(parts.weapon);
    }

    // Ground alignment - make sure feet touch the ground
    const bbox = new THREE.Box3().setFromObject(npcGroup);
    npcGroup.position.z = -bbox.min.z;

    console.log(`🎯 Assembled ${npcType} NPC with all body parts`);
    console.log(`📊 NPC bounding box: min(${bbox.min.x.toFixed(2)}, ${bbox.min.y.toFixed(2)}, ${bbox.min.z.toFixed(2)}) max(${bbox.max.x.toFixed(2)}, ${bbox.max.y.toFixed(2)}, ${bbox.max.z.toFixed(2)})`);
  }

  // 🔧 Creates voxel geometry with optional beveling
  private createVoxelGeometry(width: number, height: number, depth: number): THREE.BoxGeometry {
    const { segments, bevelSize } = this.voxelSettings;
    
    if (bevelSize > 0) {
      // Create geometry with segments for beveling
      const geometry = new THREE.BoxGeometry(width, height, depth, segments, segments, segments);
      
      // Apply slight bevel by modifying vertices
      const vertices = geometry.attributes.position.array;
      for (let i = 0; i < vertices.length; i += 3) {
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

  // 🔄 Updates NPC appearance (for future character customization)
  updateNpcAppearance(npcGroup: THREE.Group, config: NpcConfig): void {
    // Remove old NPC
    npcGroup.clear();
    
    // Rebuild with new config
    const newNpc = this.buildNpc(config);
    
    // Copy over the new parts
    newNpc.children.forEach(child => {
      npcGroup.add(child);
    });

    console.log(`🎨 Updated ${config.type} NPC appearance: ${config.id}`);
  }
}
