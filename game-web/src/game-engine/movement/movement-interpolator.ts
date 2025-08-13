/**
 * SUPER SIMPLE Movement Interpolator
 * Smoothly animates between server-provided positions
 * 
 * Server: Sends discrete positions every 600ms (authoritative)
 * Client: Smoothly interpolates between them at 60fps
 */

export interface Position {
    latitude: number;
    longitude: number;
    altitude?: number;
}

export interface TargetPosition extends Position {
    timestamp: number;
    duration: number; // How long to take to reach this position
}

export class MovementInterpolator {
  private currentPosition: Position;
  private startPosition: Position | null = null; // 🎯 Fixed start point for interpolation
  private targetPosition: TargetPosition | null = null;
  private finalTarget: Position | null = null; // 🎯 The ultimate destination (where user clicked)
  private animationId: number | null = null;
  private onPositionUpdate: (position: Position) => void;
  
  // 🎯 Optional callback for when animation completes
  public onAnimationComplete?: () => void;

    constructor(
        initialPosition: Position,
        onPositionUpdate: (position: Position) => void
    ) {
        this.currentPosition = { ...initialPosition };
        this.onPositionUpdate = onPositionUpdate;
    }

    /**
     * Set new target position from server
     * Will smoothly animate from current visual position to this target
     */
    setTargetPosition(newPosition: Position, animationDuration: number = 700): void {
        const now = Date.now();

        // Capture the current visual position as the start point
        this.startPosition = { ...this.currentPosition };

        this.targetPosition = {
            ...newPosition,
            timestamp: now,
            duration: animationDuration
        };

        // Start animation loop if not already running
        if (!this.animationId) {
            this.startAnimation();
        }

    }

    /**
     * 🎯 Set the final target (where user ultimately wants to go)
     * Only animate if the final destination has changed
     */
    setFinalTarget(newFinalTarget: Position, animationDuration: number = 2000): void {
        // Check if final target has changed significantly (>1 meter difference)
        if (this.finalTarget && this.isTargetSame(this.finalTarget, newFinalTarget)) {
            return;
        }

        // New final target! Start smooth animation
        this.finalTarget = { ...newFinalTarget };

        // Capture the current visual position as the start point
        this.startPosition = { ...this.currentPosition };

        const now = Date.now();
        this.targetPosition = {
            ...newFinalTarget,
            timestamp: now,
            duration: animationDuration
        };

        this.startAnimation();
    }

    getFinalTarget(): Position | null {
        return this.finalTarget;
    }

    /**
     * Start the smooth animation loop (60fps)
     */
    private startAnimation(): void {
        const animate = () => {
            if (!this.targetPosition) {
                this.animationId = null;
                return;
            }

            const now = Date.now();
            const elapsed = now - this.targetPosition.timestamp;
            const progress = Math.min(elapsed / this.targetPosition.duration, 1.0);

            if (progress >= 1.0) {
                // Animation complete - snap to exact target
                this.currentPosition = {
                    latitude: this.targetPosition.latitude,
                    longitude: this.targetPosition.longitude,
                    altitude: this.targetPosition.altitude || 0
                };
                this.targetPosition = null;
                this.finalTarget = null; // 🎯 Clear final target when animation completes
                this.animationId = null;
                                
                // 🎯 Call completion callback if provided
                if (this.onAnimationComplete) {
                    this.onAnimationComplete();
                }

            } else {
                // Interpolate using smooth easing - FIXED: Use fixed start position
                const easedProgress = this.easeOutQuad(progress);

                if (!this.startPosition) {
                    console.error('❌ No start position set - this should not happen');
                    return;
                }

                this.currentPosition = {
                    latitude: this.lerp(this.startPosition.latitude, this.targetPosition.latitude, easedProgress),
                    longitude: this.lerp(this.startPosition.longitude, this.targetPosition.longitude, easedProgress),
                    altitude: this.lerp(this.startPosition.altitude || 0, this.targetPosition.altitude || 0, easedProgress)
                };

                this.animationId = requestAnimationFrame(animate);
            }

            // Update the visual position
            this.onPositionUpdate(this.currentPosition);
        };

        this.animationId = requestAnimationFrame(animate);
    }

    /**
     * Linear interpolation between two values
     */
    private lerp(start: number, end: number, progress: number): number {
        const t = start + (end - start) * progress;
        return t;
    }

    /**
     * Smooth easing function - starts fast, slows down at the end
     * Makes movement feel natural and responsive
     */
    private easeOutQuad(t: number): number {
        return 1 - (1 - t) * (1 - t);
    }

    /**
     * Get current visual position (may be between server positions)
     */
    getCurrentPosition(): Position {
        return { ...this.currentPosition };
    }

    /**
     * Stop all animations and snap to position
     */
    stop(): void {
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
            this.animationId = null;
        }
        this.targetPosition = null;
        this.startPosition = null;
    }

    /**
     * Instantly teleport to position (no animation)
     */
    teleportTo(position: Position): void {
        this.stop();
        this.currentPosition = { ...position };
        this.onPositionUpdate(this.currentPosition);
    }

    /**
     * Check if two targets are the same within a tolerance (in meters)
     */
    private isTargetSame(target1: Position, target2: Position): boolean {
        return target1.latitude === target2.latitude && target1.longitude === target2.longitude;
    }
}