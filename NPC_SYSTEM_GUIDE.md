# 🎮 NPC System Guide - Expert Level Documentation

**Your complete guide to mastering the clean, scalable NPC architecture!**

## 🎯 Overview

Our NPC system follows the same excellent patterns as the Character system, providing clean separation of concerns and easy extensibility. Perfect for building voxel-style creatures like goblins, skeletons, orcs, and more!

## 📁 Architecture

```
game-web/src/game-engine/graphics/npc/
├── npc-types.ts          # Core interfaces, enums, configs
├── npc-builder.ts        # Voxel construction system  
├── npc-animator.ts       # Death & attack animations
├── npc-manager.ts        # Main orchestrator 
├── types/
│   ├── goblin.ts         # Goblin-specific logic
│   ├── skeleton.ts       # Future: skeleton NPCs
│   └── index.ts          # Type exports
└── index.ts              # Clean exports
```

## 🔧 How It Works

### 1. **Delegation Chain**
```typescript
MapboxManager → EntityRenderer → NpcManager → NpcBuilder
```

**EntityRenderer** is now clean - just delegates to **NpcManager**:
```typescript
public createNpc(id: string, type: string, latitude: number, longitude: number): void {
  this.npcManager.createNpc(id, type, latitude, longitude);
}
```

### 2. **NpcManager** - The Orchestrator
- Creates NPCs using **NpcBuilder**
- Manages NPC lifecycle (create, update, destroy)
- Handles animations via **NpcAnimator**
- Integrates with Threebox for 3D world placement

### 3. **NpcBuilder** - The Construction System
- Builds voxel NPCs from **Three.js primitives**
- Uses type-specific configurations from `types/` folder
- Handles proportions, positioning, and assembly

## 🎨 Creating New NPC Types

### Step 1: Define Proportions & Positions

Create `types/your-npc.ts`:

```typescript
// NPC body proportions (in voxel units, relative to baseSize)
export const YOUR_NPC_PROPORTIONS = {
  head: { width: 1.8, depth: 1.8, height: 1.8 },
  body: { width: 2.0, depth: 1.4, height: 2.8 },
  // ... more parts
};

// NPC positioning (in voxel units, NO multiplication needed)
export const YOUR_NPC_POSITIONS = {
  head: { x: 0, y: 0, z: 4.6 }, // Body height + neck + head center
  body: { x: 0, y: 0, z: 1.4 }, // Half body height up from ground
  // ... more positions
};
```

### Step 2: Add to NpcBuilder

In `npc-builder.ts`, add your NPC type:

```typescript
switch (config.type) {
  case NpcType.GOBLIN:
    bodyParts = this.buildGoblin(config);
    break;
  case NpcType.YOUR_NPC: // Add this
    bodyParts = this.buildYourNpc(config);
    break;
}
```

### Step 3: Add Type Definition

In `npc-types.ts`:

```typescript
export enum NpcType {
  GOBLIN = 'Goblin',
  YOUR_NPC = 'YourNpc' // Add this
}
```

## 🔧 Coordinate System - CRITICAL UNDERSTANDING

### **The Key Rule: No Double Scaling!**

```typescript
// ❌ WRONG: Double scaling
parts.head.position.set(0, 0, size * positions.head.z * someOtherMultiplier);

// ✅ CORRECT: Single scaling
parts.head.position.set(
  size * positions.head.x,
  size * positions.head.y, 
  size * positions.head.z
);
```

### **Understanding the Scaling**

1. **Proportions** = Voxel dimensions (width, depth, height)
2. **Positions** = Voxel coordinates (x, y, z)
3. **baseSize** = Meter scale (default: 0.5m per voxel)

**Formula**: `realWorldPosition = voxelPosition * baseSize`

### **Coordinate System**

- **X-axis**: Left/Right (negative = left, positive = right)
- **Y-axis**: Forward/Back (negative = back, positive = forward)  
- **Z-axis**: Up/Down (negative = down, positive = up)

## 🏗️ Body Part Assembly Logic

### **Internal Positioning Pattern**

Each body part (arm, leg) has internal sub-parts that need proper positioning:

```typescript
// ✅ CORRECT: Relative positioning within body part
upperArmMesh.position.set(0, 0, size * (upperProps.height / 2)); // Half up
lowerArmMesh.position.set(0, 0, -size * (lowerProps.height / 2)); // Half down
handMesh.position.set(0, 0, -size * (lowerProps.height + handProps.height / 2)); // Connected
```

### **Global Positioning Pattern**

Body parts are positioned relative to the NPC center:

```typescript
// ✅ CORRECT: Global positioning
parts.head.position.set(
  size * positions.head.x,    // 0 (centered)
  size * positions.head.y,    // 0 (centered)
  size * positions.head.z     // 4.6 (on top)
);
```

## 🎯 Goblin Example - Perfect Reference

### **Proportions** (Relative Sizes)
```typescript
export const GOBLIN_PROPORTIONS = {
  head: { width: 1.8, depth: 1.8, height: 1.8 },     // Compact head
  body: { width: 2.0, depth: 1.4, height: 2.8 },     // Stocky body
  upperArm: { width: 0.7, depth: 0.7, height: 1.4 }, // Proportional limbs
  // ...
};
```

### **Positions** (World Coordinates)
```typescript
export const GOBLIN_POSITIONS = {
  head: { x: 0, y: 0, z: 4.6 },     // Top of character
  body: { x: 0, y: 0, z: 1.4 },     // Center mass
  leftArm: { x: -1.4, y: 0, z: 2.1 }, // Shoulder level
  rightArm: { x: 1.4, y: 0, z: 2.1 },
  leftLeg: { x: -0.5, y: 0, z: -0.8 }, // Hip level, below ground
  rightLeg: { x: 0.5, y: 0, z: -0.8 },
};
```

### **Height Calculation Logic**
```typescript
// Head position = Body height + Neck height + Head center
z: 4.6 = (2.8/2) + 0.6 + (1.8/2) = 1.4 + 0.6 + 0.9

// Leg position = Below ground to account for upper leg extending up
z: -0.8 = Allows upper leg to extend up to body level
```

## 🎨 Face Features & Equipment

### **Relative Positioning**
Always position features relative to the parent part:

```typescript
// ✅ CORRECT: Eyes relative to head
leftEye.position.set(
  -size * 0.3,                              // Left side
  size * (headProps.depth / 2 + 0.05),      // Front of head
  size * 0.2                                // Upper part
);
```

### **Equipment Attachment**
```typescript
// ✅ CORRECT: Weapon in hand
parts.weapon.position.set(
  0, // Centered in hand
  0, 
  -size * (lowerArmProps.height + handProps.height / 2) // At hand position
);
parts.rightArm.add(parts.weapon); // Attach to arm, not world
```

## 🔍 Debugging Tips

### **Bounding Box Analysis**
```typescript
const bbox = new THREE.Box3().setFromObject(npcGroup);
console.log(`📊 NPC bounding box: 
  min(${bbox.min.x.toFixed(2)}, ${bbox.min.y.toFixed(2)}, ${bbox.min.z.toFixed(2)}) 
  max(${bbox.max.x.toFixed(2)}, ${bbox.max.y.toFixed(2)}, ${bbox.max.z.toFixed(2)})`);
```

### **Expected Goblin Dimensions**
- **Width**: ~2.0 meters (arms span)
- **Depth**: ~1.8 meters (front to back)
- **Height**: ~3.0 meters (ground to head top)

### **Common Issues & Fixes**

❌ **Floating Parts**: Check internal positioning math
❌ **Giant NPCs**: Remove double scaling (`size * size * value`)
❌ **Underground NPCs**: Verify ground alignment logic
❌ **Disconnected Joints**: Use half-height positioning for connections

## 🎮 Animation System

### **NpcAnimator** handles:
- Death animations (fall forward + shrink)
- Attack animations (weapon swing)
- Future: walking, idle variations

### **Adding New Animations**
```typescript
// In npc-animator.ts
export enum NpcAnimation {
  IDLE = 'idle',
  WALKING = 'walking',
  YOUR_ANIMATION = 'your_animation' // Add this
}

// Add duration
export const NPC_ANIMATION_DURATIONS = {
  [NpcAnimation.YOUR_ANIMATION]: 1.2, // 1.2 seconds
};
```

## 🚀 Performance Notes

- **Geometry Reuse**: Consider caching common geometries
- **Material Reuse**: Share materials between similar NPCs
- **LOD System**: Future enhancement for distant NPCs
- **Disposal**: Always dispose geometries/materials on removal

## 🎯 Best Practices

1. **Start with proportions** - Get the sizes right first
2. **Use relative positioning** - Everything relative to parent part
3. **Test incrementally** - Build one body part at a time
4. **Add debug logging** - Understand what you're building
5. **Follow goblin example** - It's the perfect reference
6. **Keep it simple** - Avoid over-engineering

## 📚 Quick Reference

### **File Purposes**
- `npc-types.ts` - Interfaces, enums, default configs
- `npc-builder.ts` - Construction logic, geometry creation
- `npc-animator.ts` - Animation state machine
- `npc-manager.ts` - High-level orchestration
- `types/goblin.ts` - Goblin-specific proportions & positions

### **Key Functions**
- `NpcManager.createNpc()` - Main entry point
- `NpcBuilder.buildNpc()` - Constructs the 3D model
- `NpcBuilder.assembleNpc()` - Positions body parts
- `NpcAnimator.startDeathAnimation()` - Triggers animations

### **Critical Constants**
- `DEFAULT_NPC_VOXEL_SETTINGS.baseSize = 0.5` (meters per voxel)
- Ground level = Z coordinate 0
- Character center = X:0, Y:0

---

## 🎉 You're Now an NPC System Expert!

With this guide, you can:
- ✅ Create new NPC types with proper proportions
- ✅ Understand the coordinate system completely  
- ✅ Debug positioning issues like a pro
- ✅ Add new animations and features
- ✅ Maintain the clean architecture

**The system is designed for AI excellence - clean, predictable, and scalable!** 🚀

*Built with ❤️ for rapid development and AI collaboration*
