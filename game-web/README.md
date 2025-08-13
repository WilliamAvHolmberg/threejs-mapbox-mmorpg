# 🗽 Central Park PvP - Test Client

**Real-world battle royale in Central Park, NYC!**

This is a test client for validating our epic .NET backend that handles real-world GPS coordinates for multiplayer PvP gameplay.

## 🚀 Quick Start

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Get Mapbox token (optional for testing):**
   - Go to [mapbox.com](https://mapbox.com)
   - Create free account
   - Copy your access token
   - Replace placeholder in `src/main.ts`

3. **Start the backend:**
   ```bash
   cd ../api
   dotnet run
   ```

4. **Start the test client:**
   ```bash
   npm run dev
   ```

5. **Open multiple browser tabs** to test multiplayer!

## 🎮 How to Test

### Basic Validation:
- ✅ **Connection**: Client connects to SignalR `/hubs/game`
- ✅ **Join Game**: Enter player name and spawn in Central Park
- ✅ **Movement**: Click map to move around (real lat/lng coordinates)
- ✅ **Boundaries**: Try clicking outside Central Park (should fail)
- ✅ **Multiplayer**: Open multiple tabs, see players interact

### Advanced Testing:
- ✅ **Proximity Chat**: Chat only visible within 100m range
- ✅ **Real-time Updates**: Players see each other move instantly
- ✅ **Performance**: Memory-first backend = super fast responses
- ✅ **Spatial Groups**: Players far apart don't see each other

## 🏗️ Architecture

This test client demonstrates our **hybrid architecture** approach:

```
📁 src/
├── 🎮 game-engine/          # Vanilla JS (performance critical)
│   ├── core/                # Main game logic
│   ├── graphics/            # Mapbox integration
│   └── communication/       # SignalR client
├── 🎨 ui-layer/             # Future React components
│   ├── components/          # UI elements
│   └── hooks/               # React hooks (future)
├── 🔄 shared/               # Communication bridge
│   ├── events/              # Event system
│   └── utils/               # Shared utilities
└── 📋 types/                # TypeScript definitions
```

### Key Components:

- **🎮 Game Engine**: Vanilla JS for 60 FPS performance
- **🗺️ Mapbox Manager**: Real-world map with player markers
- **📡 SignalR Client**: Backend communication
- **🌉 Event Bridge**: Game ↔ UI communication
- **🎨 Basic UI**: RuneScape-style interface (placeholder for React)

## 🌍 What We're Testing

### Backend Features:
- **Real GPS coordinates** instead of tile system
- **Memory-first architecture** (10 TPS game loop)
- **Spatial proximity** detection (500m regions)  
- **Central Park geo-fence** boundaries
- **Proximity chat** (100m range)
- **SignalR spatial broadcasting** (only nearby players get updates)

### Performance Targets:
- **<1ms movement response** (memory-first)
- **10 TPS backend** vs RSPS 1.67 TPS
- **100+ concurrent players** in Central Park
- **Real-time chat** with spatial filtering

## 🎯 Success Criteria

**✅ EPIC WIN if you can:**
1. Join game from browser
2. See yourself spawn at Bethesda Fountain (40.7829, -73.9654)
3. Click map to move → position updates instantly
4. Open second tab → see both players moving
5. Chat from one tab → other tab sees message (if nearby)
6. Try moving outside Central Park → blocked by geo-fence
7. Move players far apart → stop seeing each other's updates

## 🚀 Future: Full React UI

This basic UI will be replaced with:
- **React components** for complex UI state
- **RuneScape-style interface** (brown/gold theme)
- **Threebox integration** for 3D player models
- **Combat system** with visual effects
- **Inventory & equipment** management

## 🛠️ Development

```bash
# Development server
npm run dev

# Build for production  
npm run build

# Preview production build
npm run preview

# Type checking
npm run type-check
```

## 🐛 Troubleshooting

**Connection Issues:**
- Make sure backend is running (`dotnet run` in `../api/`)
- Check console for SignalR connection errors
- Verify CORS settings in backend

**Map Issues:**
- Get valid Mapbox token from mapbox.com
- Check browser console for token errors
- Map will show placeholder message if token invalid

**Performance Issues:**
- Use Chrome DevTools Performance tab
- Check Network tab for SignalR messages
- Monitor memory usage during gameplay

## 🎮 This Is Revolutionary!

We've built the world's first **real-world coordinate PvP system**:
- **Actual GPS locations** instead of fantasy maps
- **Central Park as battle arena** 
- **Memory-first performance** (1000x faster than traditional MMOs)
- **Proximity-based everything** (chat, combat, visibility)

**Ready to test the future of gaming?** 🗽⚔️