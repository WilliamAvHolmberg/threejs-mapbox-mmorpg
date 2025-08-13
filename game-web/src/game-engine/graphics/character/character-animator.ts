// 🚶‍♂️ Character Animator - Smooth walking animations for voxel characters
// Simple, satisfying animations using our separated body parts

import * as THREE from 'three';
import { BodyParts, CHARACTER_IDLE_SETTINGS } from './character-types';

export interface AnimationState {
  isWalking: boolean;
  walkCycle: number; // 0-1, represents position in walk cycle
  direction: number; // Movement direction in degrees
  speed: number; // Animation speed multiplier
  isAttacking?: boolean;
  attackTimer?: number; // seconds elapsed in current attack
  attackDuration?: number; // total seconds for attack animation
  isFishing?: boolean;
  fishingTimer?: number;
  fishingCycleSeconds?: number; // full down-up cycle duration
}

export class CharacterAnimator {
  private animationState: AnimationState;
  private bodyParts: BodyParts | null = null;
  private originalPositions: Map<string, THREE.Vector3> = new Map();
  private originalRotations: Map<string, THREE.Euler> = new Map();
  private idleTimerSeconds: number = 0;

  constructor() {
    this.animationState = {
      isWalking: false,
      walkCycle: 0,
      direction: 0,
      speed: 1.0,
      isAttacking: false,
      attackTimer: 0,
      attackDuration: 0.4, // default 400ms
      isFishing: false,
      fishingTimer: 0,
      fishingCycleSeconds: 1.2
    };
  }

  // 🎯 Initialize with character body parts
  initialize(bodyParts: BodyParts): void {
    this.bodyParts = bodyParts;
    this.storeOriginalTransforms();
    console.log('🚶‍♂️ Character animator initialized');
  }

  // 💾 Store original positions for reset
  private storeOriginalTransforms(): void {
    if (!this.bodyParts) return;

    Object.entries(this.bodyParts).forEach(([partName, part]) => {
      this.originalPositions.set(partName, part.position.clone());
      this.originalRotations.set(partName, part.rotation.clone());
    });
  }

  // 🚶‍♂️ Start walking animation
  startWalking(direction: number = 0, speed: number = 1.0): void {
    // Neutralize any idle offsets before starting
    this.resetToNeutralPose();
    this.animationState.isWalking = true;
    this.animationState.direction = direction;
    this.animationState.speed = speed;
    console.log(`🚶‍♂️ Started walking animation - Direction: ${direction.toFixed(1)}°, Speed: ${speed}`);
  }

  // 🛑 Stop walking animation
  stopWalking(): void {
    this.animationState.isWalking = false;
    this.resetToNeutralPose();
    console.log('🛑 Stopped walking animation');
  }

  // 🔄 Update animation (call from game loop)
  update(deltaTime: number): void {
    if (!this.bodyParts) return;

    // Always advance idle timer
    this.idleTimerSeconds += deltaTime;

    // Attack has priority over walking
    if (this.animationState.isAttacking) {
      this.animationState.attackTimer = (this.animationState.attackTimer || 0) + deltaTime;
      const t = Math.min(1, (this.animationState.attackTimer || 0) / (this.animationState.attackDuration || 0.4));
      this.applyAttackAnimation(t);
      if (t >= 1) {
        this.animationState.isAttacking = false;
        this.animationState.attackTimer = 0;
        this.resetToNeutralPose();
      }
      return;
    }

    // Fishing has priority over walking (but lower than attack)
    if (this.animationState.isFishing) {
      this.animationState.fishingTimer = (this.animationState.fishingTimer || 0) + deltaTime;
      const cycle = this.animationState.fishingCycleSeconds || 1.2;
      // t cycles 0..1 repeatedly to create continuous motion
      const t = ((this.animationState.fishingTimer % cycle) / cycle);
      this.applyFishingAnimation(t);
      return;
    }

    if (!this.animationState.isWalking) {
      // Apply idle breathing when not walking/attacking
      this.applyIdleAnimation();
      return;
    }

    // Advance walk cycle
    this.animationState.walkCycle += deltaTime * 2.0 * this.animationState.speed; // 2 cycles per second
    if (this.animationState.walkCycle > 1.0) {
      this.animationState.walkCycle -= 1.0; // Loop back to 0
    }

    this.applyWalkingAnimation();
  }

  // 🎬 Apply the walking animation
  private applyWalkingAnimation(): void {
    if (!this.bodyParts) return;

    const cycle = this.animationState.walkCycle;
    const intensity = 0.4; // Increased for more visible movement

    // 🦵 REALISTIC LEG ANIMATION - Alternating steps
    // Left leg: forward → back → forward (0 → 0.5 → 1.0)
    // Right leg: back → forward → back (opposite phase)
    this.animateLeg('leftLeg', cycle, intensity, 0);     // Left leg phase = 0
    this.animateLeg('rightLeg', cycle, intensity, 0.5);  // Right leg phase = 0.5 (opposite)

    // 🦾 REALISTIC ARM ANIMATION - Opposite to legs
    // When left leg goes forward → right arm goes forward (natural walking!)
    // When right leg goes forward → left arm goes forward
    this.animateArm('leftArm', cycle, intensity, 0.5);   // Left arm opposite to left leg
    this.animateArm('rightArm', cycle, intensity, 0);    // Right arm opposite to right leg

    // 💪 Body Animation - Natural sway and bob
    this.animateBody(cycle, intensity);

    // 👤 Head Animation - Minimal movement for stability
    this.animateHead(cycle, intensity * 0.2);
  }

  // 🦵 Animate individual leg - REALISTIC STEPPING
  private animateLeg(legName: 'leftLeg' | 'rightLeg', cycle: number, intensity: number, phase: number): void {
    const leg = this.bodyParts![legName];
    const originalPos = this.originalPositions.get(legName)!;
    
    // Calculate leg cycle position (0 = back, 0.5 = forward, 1 = back)
    const legCycle = (cycle + phase) % 1.0;
    
    // Forward/back swing - smooth sinusoidal movement
    const swingAngle = Math.sin(legCycle * Math.PI * 2) * intensity;
    
    // Step height - only lift when leg is moving (sine wave, but only positive)
    // Leg lifts highest when transitioning from back to front or front to back
    const stepHeight = Math.max(0, Math.sin(legCycle * Math.PI * 2) * intensity * 0.3);
    
    // Apply realistic leg movement
    leg.position.y = originalPos.y + swingAngle * 0.6; // Forward/back step (increased range)
    leg.position.z = originalPos.z + stepHeight; // Lift leg when stepping
    
    // Apply rotation for natural leg swing (hip rotation)
    leg.rotation.x = swingAngle * 0.4; // Hip joint rotation
    
    // Debug: console.log(`${legName}: cycle=${legCycle.toFixed(2)}, swing=${swingAngle.toFixed(2)}`);
  }

  // 🦾 Animate individual arm - REALISTIC ARM SWING
  private animateArm(armName: 'leftArm' | 'rightArm', cycle: number, intensity: number, phase: number): void {
    const arm = this.bodyParts![armName];
    const originalRot = this.originalRotations.get(armName)!;
    
    // Calculate arm cycle position (opposite to corresponding leg)
    const armCycle = (cycle + phase) % 1.0;
    
    // Arm swing - natural pendulum motion
    // Arms swing in opposite direction to legs for balance
    const swingAngle = Math.sin(armCycle * Math.PI * 2) * intensity * 0.8;
    
    // Apply natural arm swing (shoulder joint rotation)
    arm.rotation.x = originalRot.x + swingAngle;        // Primary forward/back swing
    arm.rotation.z = originalRot.z + swingAngle * 0.2; // Slight side swing for realism
    
    // Debug: console.log(`${armName}: cycle=${armCycle.toFixed(2)}, swing=${swingAngle.toFixed(2)}`);
  }

  // 💪 Animate body - REALISTIC WEIGHT SHIFTING
  private animateBody(cycle: number, intensity: number): void {
    const body = this.bodyParts!.body;
    const originalPos = this.originalPositions.get('body')!;
    
    // Body bob - up/down movement (twice per step cycle - when feet push off)
    const bobHeight = Math.abs(Math.sin(cycle * Math.PI * 4)) * intensity * 0.08;
    
    // Weight shift - body leans slightly toward supporting leg
    const weightShift = Math.sin(cycle * Math.PI * 2) * intensity * 0.03;
    
    // Forward momentum - subtle forward lean when walking
    const forwardLean = intensity * 0.02;
    
    body.position.x = originalPos.x + weightShift;     // Side-to-side weight shift
    body.position.y = originalPos.y + forwardLean;    // Slight forward lean
    body.position.z = originalPos.z + bobHeight;      // Natural bob from stepping
    
    // Subtle body rotation for realism
    body.rotation.z = weightShift * 0.5; // Lean with weight shift
  }

  // 👤 Animate head - minimal movement for realism
  private animateHead(cycle: number, intensity: number): void {
    const head = this.bodyParts!.head;
    const originalPos = this.originalPositions.get('head')!;
    
    // Very subtle head bob - follows body but reduced
    const headBob = Math.abs(Math.sin(cycle * Math.PI * 4)) * intensity * 0.05;
    
    head.position.z = originalPos.z + headBob;
  }

  // 🔄 Reset to neutral pose
  private resetToNeutralPose(): void {
    if (!this.bodyParts) return;

    Object.entries(this.bodyParts).forEach(([partName, part]) => {
      const originalPos = this.originalPositions.get(partName);
      const originalRot = this.originalRotations.get(partName);
      
      if (originalPos) part.position.copy(originalPos);
      if (originalRot) part.rotation.copy(originalRot);
    });
  }

  // ⚔️ Trigger a quick melee attack animation (right-arm swing + body lean)
  startAttack(durationSeconds: number = 0.4): void {
    // Neutralize any idle offsets before starting
    this.resetToNeutralPose();
    this.animationState.isAttacking = true;
    this.animationState.attackTimer = 0;
    this.animationState.attackDuration = Math.max(0.2, durationSeconds);
    // Stop walking during attack
    this.animationState.isWalking = false;
  }

  // 🎣 Start continuous fishing animation (bend knees, arms down/up)
  startFishing(cycleSeconds: number = 1.2): void {
    this.resetToNeutralPose();
    this.animationState.isFishing = true;
    this.animationState.fishingTimer = 0;
    this.animationState.fishingCycleSeconds = Math.max(0.6, cycleSeconds);
    this.animationState.isWalking = false;
  }

  stopFishing(): void {
    this.animationState.isFishing = false;
    this.animationState.fishingTimer = 0;
    this.resetToNeutralPose();
  }

  // 🎬 Apply attack animation pose at normalized time t ∈ [0,1]
  private applyAttackAnimation(t: number): void {
    if (!this.bodyParts) return;

    // Ease-in-out for swing
    const ease = (x: number) => x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
    const swing = ease(t);

    const rightArm = this.bodyParts.rightArm;
    const leftArm = this.bodyParts.leftArm;
    const body = this.bodyParts.body;
    const head = this.bodyParts.head;

    const rightOrig = this.originalRotations.get('rightArm')!;
    const leftOrig = this.originalRotations.get('leftArm')!;
    const bodyOrigRot = this.originalRotations.get('body')!;
    const bodyOrigPos = this.originalPositions.get('body')!;

    // Right arm swings forward and down
    rightArm.rotation.x = rightOrig.x + swing * 1.6; // big forward swing
    rightArm.rotation.z = rightOrig.z - swing * 0.2; // slight inward

    // Left arm counter-balance
    leftArm.rotation.x = leftOrig.x - swing * 0.4;
    leftArm.rotation.z = leftOrig.z + swing * 0.1;

    // Body lean forward slightly
    body.rotation.x = bodyOrigRot.x + swing * 0.15;
    body.position.y = bodyOrigPos.y + swing * 0.05;

    // Head small nod
    head.rotation.x = swing * 0.05;
  }

  // 🎣 Apply fishing pose at t∈[0,1] cycling; includes knee bend
  private applyFishingAnimation(t: number): void {
    if (!this.bodyParts) return;

    // Ease down then up: use triangle wave shaped by smoothstep
    const smooth = (x: number) => x * x * (3 - 2 * x);
    const tri = t < 0.5 ? (t / 0.5) : (1 - (t - 0.5) / 0.5);
    const k = smooth(tri); // 0..1..0

    const rightArm = this.bodyParts.rightArm;
    const leftArm = this.bodyParts.leftArm;
    const body = this.bodyParts.body;
    const head = this.bodyParts.head;
    const leftLeg = this.bodyParts.leftLeg;
    const rightLeg = this.bodyParts.rightLeg;

    const rightOrig = this.originalRotations.get('rightArm')!;
    const leftOrig = this.originalRotations.get('leftArm')!;
    const bodyOrigRot = this.originalRotations.get('body')!;
    const bodyOrigPos = this.originalPositions.get('body')!;
    const headOrigRot = this.originalRotations.get('head')!;
    const leftLegOrigRot = this.originalRotations.get('leftLeg')!;
    const rightLegOrigRot = this.originalRotations.get('rightLeg')!;

    // Arms: hold rod with a small periodic motion (stabilize compared to attack)
    rightArm.rotation.x = rightOrig.x + 0.8 * k + 0.15 * Math.sin(t * Math.PI * 2);
    leftArm.rotation.x = leftOrig.x + 0.35 * k;

    // Body: slight forward lean and a visible squat (lower center of mass)
    body.rotation.x = bodyOrigRot.x + k * 0.14;
    body.position.y = bodyOrigPos.y + k * 0.02; // subtle forward translate
    body.position.z = bodyOrigPos.z - k * 0.12; // squat downward

    // Head: small nod
    head.rotation.x = headOrigRot.x + k * 0.05;

    // Legs: keep steady (no knee bending now that rod provides motion focus)
    leftLeg.rotation.x = leftLegOrigRot.x;
    rightLeg.rotation.x = rightLegOrigRot.x;
  }

  // 🌬️ Subtle idle breathing/bobbing
  private applyIdleAnimation(): void {
    if (!this.bodyParts) return;

    const t = this.idleTimerSeconds;
    const cycle = CHARACTER_IDLE_SETTINGS.cycleSeconds;
    const phase = (2 * Math.PI * (t % cycle)) / cycle; // 0..2π

    const body = this.bodyParts.body;
    const head = this.bodyParts.head;
    const leftArm = this.bodyParts.leftArm;
    const rightArm = this.bodyParts.rightArm;

    // Use originals as base
    const bodyOrigPos = this.originalPositions.get('body')!;
    const bodyOrigRot = this.originalRotations.get('body')!;
    const headOrigPos = this.originalPositions.get('head')!;
    const leftArmOrigPos = this.originalPositions.get('leftArm')!;
    const rightArmOrigPos = this.originalPositions.get('rightArm')!;
    const leftArmOrigRot = this.originalRotations.get('leftArm')!;
    const rightArmOrigRot = this.originalRotations.get('rightArm')!;

    // Breathing: small torso Z-scale and tiny pitch
    const breathe = Math.sin(phase);
    const scaleZ = 1 + CHARACTER_IDLE_SETTINGS.breathingScaleZAmplitude * breathe;
    const pitch = CHARACTER_IDLE_SETTINGS.torsoPitchAmplitudeRad * Math.sin(phase + Math.PI / 6);

    // Reset body to original then apply subtle changes
    body.position.copy(bodyOrigPos);
    body.rotation.copy(bodyOrigRot);
    body.rotation.x = bodyOrigRot.x + pitch;
    body.scale.set(1, 1, scaleZ);

    // Head bob in Z
    const headBob = CHARACTER_IDLE_SETTINGS.headBobZAmplitude * Math.sin(phase + Math.PI / 3);
    head.position.copy(headOrigPos);
    head.position.z = headOrigPos.z + headBob;

    // Arms/shoulders subtle bob
    const shoulderBob = CHARACTER_IDLE_SETTINGS.shoulderBobZAmplitude * Math.sin(phase);
    leftArm.position.copy(leftArmOrigPos);
    rightArm.position.copy(rightArmOrigPos);
    leftArm.rotation.copy(leftArmOrigRot);
    rightArm.rotation.copy(rightArmOrigRot);
    leftArm.position.z = leftArmOrigPos.z + shoulderBob;
    rightArm.position.z = rightArmOrigPos.z + shoulderBob;
  }

  // 🎛️ Adjust animation parameters
  setSpeed(speed: number): void {
    this.animationState.speed = speed;
  }

  setDirection(direction: number): void {
    this.animationState.direction = direction;
  }

  // 📊 Get current animation state
  getState(): AnimationState {
    return { ...this.animationState };
  }

  // 🧹 Cleanup
  destroy(): void {
    this.stopWalking();
    this.bodyParts = null;
    this.originalPositions.clear();
    this.originalRotations.clear();
  }
}
