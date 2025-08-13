import * as THREE from 'three';
import { NpcColorPalette, generateNpcVariant } from '../npc-types';

export interface DragonConfig {
  id: string;
  palette: NpcColorPalette;
  variant: number;
  size: number;
}

export const DRAGON_PROPORTIONS = {
  head: { width: 3.0, depth: 3.4, height: 2.6 },
  body: { width: 4.0, depth: 6.0, height: 3.0 },
  neck: { width: 2.0, depth: 2.0, height: 2.0 },
  tail: { width: 1.4, depth: 6.0, height: 1.4 },
  upperLeg: { width: 1.6, depth: 1.6, height: 2.4 },
  lowerLeg: { width: 1.4, depth: 1.4, height: 2.0 },
  foot: { width: 1.8, depth: 2.2, height: 0.8 },
  wingBase: { width: 0.8, depth: 5.0, height: 0.6 },
  wingTip: { width: 0.6, depth: 4.0, height: 0.4 },
  horn: { width: 0.5, depth: 0.5, height: 1.2 }
};

export const DRAGON_POSITIONS = {
  head: { x: 0, y: 3.6, z: 4.5 },
  neck: { x: 0, y: 2.0, z: 3.6 },
  body: { x: 0, y: 0, z: 2.0 },
  leftLeg: { x: -1.8, y: -1.2, z: -0.6 },
  rightLeg: { x: 1.8, y: -1.2, z: -0.6 },
  tail: { x: 0, y: -3.5, z: 1.2 },
  leftWingBase: { x: -2.5, y: 0.5, z: 2.6 },
  rightWingBase: { x: 2.5, y: 0.5, z: 2.6 },
  leftWingTip: { x: -5.5, y: 0.5, z: 2.2 },
  rightWingTip: { x: 5.5, y: 0.5, z: 2.2 },
  hornLeft: { x: -1.0, y: 4.0, z: 5.1 },
  hornRight: { x: 1.0, y: 4.0, z: 5.1 }
};

export function createDragonConfig(id: string, size: number = 1.8, palette?: NpcColorPalette): DragonConfig {
  return {
    id,
    palette: palette || {
      skin: '#8B0000',        // dark red
      clothing1: '#4B0082',   // deep purple membranes
      clothing2: '#2c3e50',   // dark
      accent: '#f39c12',      // gold accents
      weapon: '#e25822'       // fiery orange
    },
    variant: generateNpcVariant(id),
    size
  };
}

export function buildDragonHead(size: number, palette: NpcColorPalette): THREE.Group {
  const group = new THREE.Group();
  group.name = 'dragon-head';
  const headProps = DRAGON_PROPORTIONS.head;

  const headGeo = new THREE.BoxGeometry(size * headProps.width, size * headProps.depth, size * headProps.height);
  const headMat = new THREE.MeshLambertMaterial({ color: new THREE.Color(palette.skin) });
  const head = new THREE.Mesh(headGeo, headMat);
  head.name = 'head';
  group.add(head);

  // Eyes
  const eyeGeo = new THREE.BoxGeometry(size * 0.3, size * 0.2, size * 0.2);
  const eyeMat = new THREE.MeshLambertMaterial({ color: new THREE.Color('#ffd700') });
  const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
  leftEye.position.set(-size * 0.8, size * (headProps.depth / 2 + 0.12), size * 0.4);
  const rightEye = leftEye.clone();
  rightEye.position.x = size * 0.8;
  group.add(leftEye, rightEye);

  // Horns
  const hornGeo = new THREE.BoxGeometry(size * DRAGON_PROPORTIONS.horn.width, size * DRAGON_PROPORTIONS.horn.depth, size * DRAGON_PROPORTIONS.horn.height);
  const hornMat = new THREE.MeshLambertMaterial({ color: new THREE.Color(palette.accent) });
  const leftHorn = new THREE.Mesh(hornGeo, hornMat);
  leftHorn.position.set(-size * 1.0, size * (headProps.depth / 2 + 0.1), size * 1.0);
  leftHorn.rotation.x = -0.3;
  const rightHorn = leftHorn.clone();
  rightHorn.position.x = size * 1.0;
  group.add(leftHorn, rightHorn);

  return group;
}

export function buildDragonWing(size: number, palette: NpcColorPalette, side: 'left' | 'right'): THREE.Group {
  const group = new THREE.Group();
  group.name = `${side}-wing`;

  const baseGeo = new THREE.BoxGeometry(size * DRAGON_PROPORTIONS.wingBase.width, size * DRAGON_PROPORTIONS.wingBase.depth, size * DRAGON_PROPORTIONS.wingBase.height);
  const tipGeo = new THREE.BoxGeometry(size * DRAGON_PROPORTIONS.wingTip.width, size * DRAGON_PROPORTIONS.wingTip.depth, size * DRAGON_PROPORTIONS.wingTip.height);
  const membraneMat = new THREE.MeshLambertMaterial({ color: new THREE.Color(palette.clothing1) });

  const base = new THREE.Mesh(baseGeo, membraneMat);
  base.name = `${side}-wing-base`;
  const tip = new THREE.Mesh(tipGeo, membraneMat);
  tip.name = `${side}-wing-tip`;
  tip.position.set(side === 'left' ? -size * 3.8 : size * 3.8, 0, -size * 0.3);

  group.add(base, tip);
  return group;
}

export function buildDragon(config: DragonConfig): THREE.Group {
  const g = new THREE.Group();
  g.name = `dragon-${config.id}`;
  const size = config.size;

  const bodyGeo = new THREE.BoxGeometry(size * DRAGON_PROPORTIONS.body.width, size * DRAGON_PROPORTIONS.body.depth, size * DRAGON_PROPORTIONS.body.height);
  const body = new THREE.Mesh(bodyGeo, new THREE.MeshLambertMaterial({ color: new THREE.Color(config.palette.skin) }));
  body.name = 'body';
  g.add(body);

  const neckGeo = new THREE.BoxGeometry(size * DRAGON_PROPORTIONS.neck.width, size * DRAGON_PROPORTIONS.neck.depth, size * DRAGON_PROPORTIONS.neck.height);
  const neck = new THREE.Mesh(neckGeo, new THREE.MeshLambertMaterial({ color: new THREE.Color(config.palette.skin) }));
  neck.name = 'neck';
  neck.position.set(0, size * (DRAGON_PROPORTIONS.body.depth / 2 + DRAGON_PROPORTIONS.neck.depth / 2), size * (DRAGON_PROPORTIONS.body.height / 2));
  g.add(neck);

  const head = buildDragonHead(size, config.palette);
  head.position.set(0, size * DRAGON_PROPORTIONS.head.depth, size * 0.4);
  neck.add(head);

  // Legs
  const leg = (side: 'left' | 'right') => {
    const upperGeo = new THREE.BoxGeometry(size * DRAGON_PROPORTIONS.upperLeg.width, size * DRAGON_PROPORTIONS.upperLeg.depth, size * DRAGON_PROPORTIONS.upperLeg.height);
    const upper = new THREE.Mesh(upperGeo, new THREE.MeshLambertMaterial({ color: new THREE.Color(config.palette.skin) }));
    const lowerGeo = new THREE.BoxGeometry(size * DRAGON_PROPORTIONS.lowerLeg.width, size * DRAGON_PROPORTIONS.lowerLeg.depth, size * DRAGON_PROPORTIONS.lowerLeg.height);
    const lower = new THREE.Mesh(lowerGeo, new THREE.MeshLambertMaterial({ color: new THREE.Color(config.palette.skin) }));
    const footGeo = new THREE.BoxGeometry(size * DRAGON_PROPORTIONS.foot.width, size * DRAGON_PROPORTIONS.foot.depth, size * DRAGON_PROPORTIONS.foot.height);
    const foot = new THREE.Mesh(footGeo, new THREE.MeshLambertMaterial({ color: new THREE.Color('#654321') }));

    lower.position.set(0, 0, -size * (DRAGON_PROPORTIONS.lowerLeg.height / 2));
    foot.position.set(0, size * 0.6, -size * (DRAGON_PROPORTIONS.lowerLeg.height + DRAGON_PROPORTIONS.foot.height / 2));

    const legGroup = new THREE.Group();
    legGroup.name = `${side}-leg`;
    upper.position.set(0, 0, size * (DRAGON_PROPORTIONS.upperLeg.height / 2));
    legGroup.add(upper);
    legGroup.add(lower);
    legGroup.add(foot);
    return legGroup;
  };

  const leftLeg = leg('left');
  leftLeg.position.set(-size * 2.0, -size * 1.6, 0);
  const rightLeg = leg('right');
  rightLeg.position.set(size * 2.0, -size * 1.6, 0);
  g.add(leftLeg, rightLeg);

  // Tail
  const tailGeo = new THREE.BoxGeometry(size * DRAGON_PROPORTIONS.tail.width, size * DRAGON_PROPORTIONS.tail.depth, size * DRAGON_PROPORTIONS.tail.height);
  const tail = new THREE.Mesh(tailGeo, new THREE.MeshLambertMaterial({ color: new THREE.Color(config.palette.skin) }));
  tail.position.set(0, -size * (DRAGON_PROPORTIONS.body.depth / 2 + DRAGON_PROPORTIONS.tail.depth / 2), size * 0.2);
  tail.name = 'tail';
  g.add(tail);

  // Wings
  const leftWing = buildDragonWing(size, config.palette, 'left');
  leftWing.position.set(-size * 2.2, size * 0.5, size * 1.2);
  const rightWing = buildDragonWing(size, config.palette, 'right');
  rightWing.position.set(size * 2.2, size * 0.5, size * 1.2);
  g.add(leftWing, rightWing);

  return g;
}


