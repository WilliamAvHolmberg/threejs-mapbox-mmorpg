# 🧭 Coordinate Systems & Entity Handling Guide

> **Critical Knowledge**: Understanding coordinate systems prevents hours of debugging rotation hacks!

## 🎯 The Golden Rule

**Always build entities in the target coordinate system from the start.**

Never build in one system and try to rotate/transform to another. This leads to:
- ❌ Complex rotation calculations
- ❌ Positioning bugs (underground entities)
- ❌ Hard-to-maintain code
- ❌ Broken animations and interactions

## 📐 Coordinate System Comparison

### Three.js Default (Y-Up)
```
    Y ↑ (up/down)
    |
    |
    └─→ X (left/right)
   /
  Z (forward/back)
```

### Map Coordinates (Z-Up) - Threebox/Mapbox
```
    Z ↑ (altitude/up)
    |
    |
    └─→ X (west/east)
   /
  Y (south/north)
```

## 🏗️ Building Entities for Map Coordinates

### Geometry Creation Pattern

**❌ Wrong (Three.js default):**
```typescript
// Building for Y-up system
const bodyGeometry = new THREE.BoxGeometry(
  width,  // X: left/right
  HEIGHT, // Y: up/down ❌
  depth   // Z: forward/back
);
```

**✅ Correct (Map coordinates):**
```typescript
// Building for Z-up system  
const bodyGeometry = new THREE.BoxGeometry(
  width,  // X: west/east
  depth,  // Y: south/north
  HEIGHT  // Z: altitude/up ✅
);
```

### Positioning Pattern

**❌ Wrong (Three.js default):**
```typescript
// Positioning in Y-up
headMesh.position.set(
  0,        // X: left/right
  height,   // Y: up/down ❌  
  0         // Z: forward/back
);
```

**✅ Correct (Map coordinates):**
```typescript
// Positioning in Z-up
headMesh.position.set(
  0,        // X: west/east
  0,        // Y: south/north
  height    // Z: altitude/up ✅
);
```

## 🎮 Our Character Builder Implementation

### Assembly Strategy
```typescript
// Character parts positioned in Z-axis (altitude)
parts.head.position.set(0, 0, size * 8);    // Top
parts.body.position.set(0, 0, size * 2);    // Middle  
parts.leftLeg.position.set(-size, 0, -size * 2);  // Bottom
```

### Geometry Mapping
```typescript
// Body dimensions mapped to map coordinates
const bodyGeometry = this.createVoxelGeometry(
  size * 4,  // Width: X-axis (left/right)
  size * 2,  // Depth: Y-axis (forward/back)  
  size * 6   // Height: Z-axis (up/down)
);
```

## 🔧 Entity Creation Workflow

### 1. Identify Target Coordinate System
```typescript
// For Threebox/Mapbox: Z-up system
// For regular Three.js: Y-up system
```

### 2. Build Geometry Correctly
```typescript
// Map coordinates: (width, depth, height)
createVoxelGeometry(sizeX, sizeY, sizeZ);
```

### 3. Position in Target System
```typescript
// Map coordinates: Z is altitude
mesh.position.set(x, y, altitude);
```

### 4. No Rotation Hacks Needed!
```typescript
// Clean integration with map library
const threeboxObject = threebox.Object3D({
  obj: entityModel,
  units: 'meters'
});
// No setRotation() calls needed! ✅
```

## 🚨 Common Pitfalls & Solutions

### Problem: Entity Laying Flat
**Symptom**: Character appears horizontal on the ground
**Cause**: Built in Y-up, displayed in Z-up system
**Solution**: Rebuild geometry in Z-up coordinates

### Problem: Entity Underground  
**Symptom**: Character buried below map surface
**Cause**: Wrong axis used for ground positioning
**Solution**: Position using Z-axis: `entity.position.z = 0`

### Problem: Rotation Fighting
**Symptom**: Applying rotations that get reset by map library
**Cause**: Map library manages its own coordinate transformations
**Solution**: Build in native coordinates, avoid manual rotations

### Problem: Complex Math
**Symptom**: Complex trigonometry for basic positioning
**Cause**: Fighting the coordinate system instead of embracing it
**Solution**: Work WITH the system, not against it

## 📚 Best Practices

### ✅ Do This
- Build entities in the target coordinate system
- Use semantic naming: `altitude`, `longitude`, `latitude`
- Let the map library handle its transformations
- Test with simple shapes first
- Document coordinate assumptions

### ❌ Avoid This
- Building in one system, rotating to another
- Complex rotation matrices for basic orientation
- Fighting map library coordinate management
- Mixing coordinate systems in same entity
- Assuming Three.js defaults work everywhere

## 🔍 Debugging Coordinate Issues

### Debug Tools
```typescript
// Log bounding boxes to understand orientation
const bbox = new THREE.Box3().setFromObject(entity);
console.log('Entity bounds:', bbox);

// Check which axis has the height
const size = bbox.getSize(new THREE.Vector3());
console.log('Dimensions X:', size.x, 'Y:', size.y, 'Z:', size.z);
```

### Visual Debugging
```typescript
// Add axis helpers to visualize coordinate system
const axesHelper = new THREE.AxesHelper(5);
entity.add(axesHelper);
// Red=X, Green=Y, Blue=Z
```

## 🎓 Key Learnings from Character Implementation

1. **Scale Matters**: 24-meter characters get auto-scaled to specks
2. **Threebox Resets Rotations**: Use library methods, not direct Three.js
3. **Build Native**: Much cleaner than post-build transformations  
4. **Test Early**: Simple cubes reveal coordinate issues quickly
5. **Document Assumptions**: Save future developers hours of debugging

## 📋 Entity Creation Checklist

- [ ] Identified target coordinate system (Y-up vs Z-up)
- [ ] Geometry built with correct dimension mapping
- [ ] Positioning uses correct axes (Y vs Z for height)
- [ ] No manual rotations needed for basic orientation
- [ ] Tested with simple geometry first
- [ ] Bounding box matches expected dimensions
- [ ] Integration works cleanly with map library

## 🔮 Future Considerations

- **Animations**: Ensure animation systems respect coordinate choice
- **Physics**: Physics engines may assume Y-up coordinates
- **Importing Models**: External models may need coordinate conversion
- **Camera Systems**: Camera controls may assume specific orientation
- **Lighting**: Shadow calculations depend on "up" direction

---

> **Remember**: An hour spent understanding coordinate systems saves days of debugging mysterious rotation bugs! 🎯
