// 💀 NPC Animator - Animation system for NPCs
// Handles death animations and future NPC movement animations

import * as THREE from 'three';
import { 
  NpcAnimationState, 
  NpcAnimation, 
  NpcBodyParts, 
  NPC_ANIMATION_DURATIONS,
  NPC_IDLE_SETTINGS
} from './npc-types';

export class NpcAnimator {
  private animationState: NpcAnimationState;
  private bodyParts: NpcBodyParts | null = null;
  private originalTransforms: Map<string, { position: THREE.Vector3; rotation: THREE.Euler }> = new Map();
  private idleTimerSeconds: number = 0;

  constructor() {
    this.animationState = {
      current: NpcAnimation.IDLE,
      isAnimating: false,
      timer: 0,
      duration: 0,
      loop: false
    };
  }

  // 🎯 Initialize with NPC body parts
  initialize(bodyParts: NpcBodyParts): void {
    this.bodyParts = bodyParts;
    this.storeOriginalTransforms();
    console.log('💀 NPC animator initialized');
  }

  // 💾 Store original positions and rotations for reset
  private storeOriginalTransforms(): void {
    if (!this.bodyParts) return;

    Object.entries(this.bodyParts).forEach(([partName, part]) => {
      if (part) {
        this.originalTransforms.set(partName, {
          position: part.position.clone(),
          rotation: part.rotation.clone()
        });
      }
    });
  }

  // 🔄 Update animations (call from game loop)
  update(deltaTime: number): void {
    if (!this.bodyParts) return;

    // Always advance idle timer
    this.idleTimerSeconds += deltaTime;

    // If we are playing a finite animation, update it
    if (this.animationState.isAnimating) {
      this.animationState.timer += deltaTime;
      const progress = Math.min(1, this.animationState.timer / this.animationState.duration);

      switch (this.animationState.current) {
        case NpcAnimation.DYING:
          this.applyDeathAnimation(progress);
          break;
        case NpcAnimation.ATTACKING:
          this.applyAttackAnimation(progress);
          break;
        default:
          break;
      }

      if (progress >= 1) {
        this.onAnimationComplete();
      }
    }

    // Apply looped state animations
    if (
      this.animationState.current !== NpcAnimation.DYING &&
      this.animationState.current !== NpcAnimation.ATTACKING &&
      this.animationState.current !== NpcAnimation.DEAD
    ) {
      if (this.animationState.current === NpcAnimation.WALKING) {
        this.applyWalkingAnimation(deltaTime);
      } else {
        this.applyIdleAnimation();
      }
    }
  }

  // 💀 Start death animation
  startDeathAnimation(durationSeconds?: number): void {
    if (!this.bodyParts) {
      console.warn('⚠️ Cannot start death animation - no body parts initialized');
      return;
    }

    const duration = durationSeconds || NPC_ANIMATION_DURATIONS[NpcAnimation.DYING];
    
    // Neutralize any idle offsets before starting
    this.resetToNeutralPose();

    this.animationState = {
      current: NpcAnimation.DYING,
      isAnimating: true,
      timer: 0,
      duration: Math.max(0.3, duration),
      loop: false
    };

    console.log(`💀 Started death animation (${duration}s)`);
  }

  // ⚔️ Start attack animation
  startAttackAnimation(durationSeconds?: number): void {
    if (!this.bodyParts) {
      console.warn('⚠️ Cannot start attack animation - no body parts initialized');
      return;
    }

    const duration = durationSeconds || NPC_ANIMATION_DURATIONS[NpcAnimation.ATTACKING];
    
    // Neutralize any idle offsets before starting
    this.resetToNeutralPose();

    this.animationState = {
      current: NpcAnimation.ATTACKING,
      isAnimating: true,
      timer: 0,
      duration: Math.max(0.2, duration),
      loop: false
    };

    console.log(`⚔️ Started attack animation (${duration}s)`);
  }

  // 🎬 Apply death animation - fall forward and shrink
  private applyDeathAnimation(progress: number): void {
    if (!this.bodyParts) return;

    // Ease-in-out for smooth animation
    const easeProgress = progress < 0.5 
      ? 2 * progress * progress 
      : 1 - Math.pow(-2 * progress + 2, 2) / 2;

    // Get the main body group (should be the parent of all parts)
    const mainGroup = this.bodyParts.body.parent as THREE.Group;
    if (!mainGroup) return;

    try {
      // Fall forward rotation (classic death animation)
      mainGroup.rotation.x = -Math.PI * 0.5 * easeProgress; // Rotate up to -90 degrees

      // Shrink slightly for dramatic effect
      const scale = 1 - 0.3 * easeProgress;
      mainGroup.scale.set(scale, scale, scale);

      // Slight sink into ground
      const originalY = mainGroup.position.y;
      mainGroup.position.y = originalY - 0.2 * easeProgress;

    } catch (error) {
      console.warn('⚠️ Error applying death animation:', error);
    }
  }

  // ⚔️ Apply attack animation - weapon swing
  private applyAttackAnimation(progress: number): void {
    if (!this.bodyParts || !this.bodyParts.rightArm) return;

    // Ease-in-out for weapon swing
    const swingProgress = progress < 0.5 
      ? 2 * progress * progress 
      : 1 - Math.pow(-2 * progress + 2, 2) / 2;

    const rightArm = this.bodyParts.rightArm;
    const originalTransform = this.originalTransforms.get('rightArm');
    
    if (!originalTransform) return;

    try {
      // Weapon swing - forward and down motion
      const swingAngle = swingProgress * 1.6; // Large swing motion
      rightArm.rotation.x = originalTransform.rotation.x + swingAngle;
      rightArm.rotation.z = originalTransform.rotation.z - swingProgress * 0.3; // Slight inward motion

      // Body lean into attack
      if (this.bodyParts.body) {
        const bodyOriginal = this.originalTransforms.get('body');
        if (bodyOriginal) {
          this.bodyParts.body.rotation.x = bodyOriginal.rotation.x + swingProgress * 0.2;
          this.bodyParts.body.position.y = bodyOriginal.position.y + swingProgress * 0.1;
        }
      }

    } catch (error) {
      console.warn('⚠️ Error applying attack animation:', error);
    }
  }

  // 🏁 Handle animation completion
  private onAnimationComplete(): void {
    const completedAnimation = this.animationState.current;

    if (completedAnimation === NpcAnimation.DYING) {
      this.animationState.current = NpcAnimation.DEAD;
      console.log('💀 Death animation completed - NPC is now dead');
    } else {
      // Reset to idle for other animations
      this.stopAnimation();
    }

    this.animationState.isAnimating = false;
  }

  // 🛑 Stop current animation and reset to neutral
  stopAnimation(): void {
    this.animationState.isAnimating = false;
    this.animationState.current = NpcAnimation.IDLE;
    this.resetToNeutralPose();
    console.log('🛑 Animation stopped - reset to neutral pose');
  }

  // 🔒 Force idle state (mirrors character animator stop semantics)
  forceIdle(): void {
    this.animationState.isAnimating = false;
    this.animationState.current = NpcAnimation.IDLE;
    this.idleTimerSeconds = 0; // reset cycle so pose stabilizes immediately
    this.resetToNeutralPose();
  }

  // 🚶 Start continuous walking animation
  startWalking(): void {
    if (!this.bodyParts) return;
    this.animationState = {
      current: NpcAnimation.WALKING,
      isAnimating: false,
      timer: 0,
      duration: 0,
      loop: true
    };
  }

  // 🛑 Stop walking and return to idle
  stopWalking(): void {
    if (this.animationState.current === NpcAnimation.WALKING) {
      this.animationState.current = NpcAnimation.IDLE;
      this.stopAnimation();
    }
  }

  // 🌬️ Subtle idle breathing/bobbing
  private applyIdleAnimation(): void {
    if (!this.bodyParts) return;

    const t = this.idleTimerSeconds;
    const cycle = NPC_IDLE_SETTINGS.cycleSeconds;
    const phase = (2 * Math.PI * (t % cycle)) / cycle; // 0..2π

    const body = this.bodyParts.body;
    const head = this.bodyParts.head;
    const leftArm = this.bodyParts.leftArm;
    const rightArm = this.bodyParts.rightArm;

    // Use original transforms as base
    const bodyOrig = this.originalTransforms.get('body');
    const headOrig = this.originalTransforms.get('head');
    const leftArmOrig = this.originalTransforms.get('leftArm');
    const rightArmOrig = this.originalTransforms.get('rightArm');

    if (!bodyOrig || !headOrig || !leftArmOrig || !rightArmOrig) return;

    // Breathing: small torso Z-scale and tiny pitch
    const breathe = Math.sin(phase);
    const scaleZ = 1 + NPC_IDLE_SETTINGS.breathingScaleZAmplitude * breathe;
    const pitch = NPC_IDLE_SETTINGS.torsoPitchAmplitudeRad * Math.sin(phase + Math.PI / 6);

    // Reset body to original then apply subtle changes
    body.position.copy(bodyOrig.position);
    body.rotation.copy(bodyOrig.rotation);
    body.rotation.x = bodyOrig.rotation.x + pitch;
    body.scale.set(1, 1, scaleZ);

    // Head bob in Z
    const headBob = NPC_IDLE_SETTINGS.headBobZAmplitude * Math.sin(phase + Math.PI / 3);
    head.position.copy(headOrig.position);
    head.rotation.copy(headOrig.rotation);
    head.position.z = headOrig.position.z + headBob;

    // Arms/shoulders subtle bob
    const shoulderBob = NPC_IDLE_SETTINGS.shoulderBobZAmplitude * Math.sin(phase);
    leftArm.position.copy(leftArmOrig.position);
    rightArm.position.copy(rightArmOrig.position);
    leftArm.rotation.copy(leftArmOrig.rotation);
    rightArm.rotation.copy(rightArmOrig.rotation);
    leftArm.position.z = leftArmOrig.position.z + shoulderBob;
    rightArm.position.z = rightArmOrig.position.z + shoulderBob;
  }

  // 🚶 Apply walking cycle animation (legs/arms swing, subtle body bob)
  private applyWalkingAnimation(_deltaTime: number): void {
    if (!this.bodyParts) return;

    const speed = 0.3; // Base walking speed multiplier
    const cycle = 0.6; // Seconds per walk cycle
    const t = (this.idleTimerSeconds * speed) % cycle;
    const phase = (2 * Math.PI * t) / cycle;

    const body = this.bodyParts.body;
    const head = this.bodyParts.head;
    const leftArm = this.bodyParts.leftArm;
    const rightArm = this.bodyParts.rightArm;
    const leftLeg = this.bodyParts.leftLeg;
    const rightLeg = this.bodyParts.rightLeg;

    const bodyOrig = this.originalTransforms.get('body');
    const headOrig = this.originalTransforms.get('head');
    const leftArmOrig = this.originalTransforms.get('leftArm');
    const rightArmOrig = this.originalTransforms.get('rightArm');
    const leftLegOrig = this.originalTransforms.get('leftLeg');
    const rightLegOrig = this.originalTransforms.get('rightLeg');

    if (!bodyOrig || !headOrig || !leftArmOrig || !rightArmOrig || !leftLegOrig || !rightLegOrig) return;

    const swingAmpArms = 0.5; // radians
    const swingAmpLegs = 0.6; // radians
    const bodyBob = 0.06;     // meters

    // Body bob
    body.position.copy(bodyOrig.position);
    body.rotation.copy(bodyOrig.rotation);
    body.position.y = bodyOrig.position.y + bodyBob * Math.abs(Math.sin(phase));

    // Head stabilizes slightly with small counter-bob
    head.position.copy(headOrig.position);
    head.rotation.copy(headOrig.rotation);
    head.position.y = headOrig.position.y + (bodyBob * 0.4) * -Math.abs(Math.sin(phase));

    // Arms swing opposite to legs
    leftArm.position.copy(leftArmOrig.position);
    rightArm.position.copy(rightArmOrig.position);
    leftArm.rotation.copy(leftArmOrig.rotation);
    rightArm.rotation.copy(rightArmOrig.rotation);
    leftArm.rotation.x = leftArmOrig.rotation.x + swingAmpArms * Math.sin(phase + Math.PI);
    rightArm.rotation.x = rightArmOrig.rotation.x + swingAmpArms * Math.sin(phase);

    // Legs swing
    leftLeg.position.copy(leftLegOrig.position);
    rightLeg.position.copy(rightLegOrig.position);
    leftLeg.rotation.copy(leftLegOrig.rotation);
    rightLeg.rotation.copy(rightLegOrig.rotation);
    leftLeg.rotation.x = leftLegOrig.rotation.x + swingAmpLegs * Math.sin(phase);
    rightLeg.rotation.x = rightLegOrig.rotation.x + swingAmpLegs * Math.sin(phase + Math.PI);
  }

  // 🔄 Reset all body parts to original positions
  private resetToNeutralPose(): void {
    if (!this.bodyParts) return;

    Object.entries(this.bodyParts).forEach(([partName, part]) => {
      if (!part) return;
      
      const original = this.originalTransforms.get(partName);
      if (original) {
        part.position.copy(original.position);
        part.rotation.copy(original.rotation);
      }
    });

    // Reset main group transforms if death animation was applied
    const mainGroup = this.bodyParts.body.parent as THREE.Group;
    if (mainGroup) {
      mainGroup.rotation.set(0, 0, 0);
      mainGroup.scale.set(1, 1, 1);
    }
  }

  // 📊 Check if currently animating
  isAnimating(): boolean {
    return this.animationState.isAnimating;
  }

  // 📊 Get current animation state
  getCurrentAnimation(): NpcAnimation {
    return this.animationState.current;
  }

  // 📊 Get animation progress (0-1)
  getAnimationProgress(): number {
    if (!this.animationState.isAnimating || this.animationState.duration === 0) {
      return 0;
    }
    return Math.min(1, this.animationState.timer / this.animationState.duration);
  }

  // 🎛️ Set animation speed (for future use)
  setAnimationSpeed(speed: number): void {
    // Adjust duration based on speed
    if (this.animationState.isAnimating) {
      this.animationState.duration = this.animationState.duration / speed;
    }
  }

  // 🧹 Cleanup
  destroy(): void {
    this.stopAnimation();
    this.bodyParts = null;
    this.originalTransforms.clear();
    console.log('🧹 NPC animator destroyed');
  }
}
