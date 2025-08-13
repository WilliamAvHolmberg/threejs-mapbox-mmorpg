# 🚀 Central Park PvP Test Instructions

## Step 1: Start Backend
```bash
cd ../api
dotnet run
```

## Step 2: Start Frontend
```bash
cd game-web
npm run dev
```

## Step 3: Test Email OTP Authentication

1. **Open browser**: Go to `http://localhost:5174`
2. **Enter email**: Use any email address (real or fake)
3. **Get OTP code**: Check the backend console logs for the 6-digit code
4. **Enter code**: Type the code to authenticate
5. **Join game**: Click "Join Battle!" after authentication
6. **Test movement**: Click on the map to move around Central Park
7. **Test chat**: Type messages to test proximity chat

## Expected Flow:

```
📧 Enter email → Send OTP
🔐 Backend logs OTP code
🎯 Enter 6-digit code → Authenticate  
⚔️ Join Battle → Connect to SignalR
🗺️ Click map → Move player
💬 Type message → Proximity chat
```

## Troubleshooting:

- **CORS Error**: Make sure backend is running on port 5001
- **OTP Code**: Check backend console for the actual code
- **Connection Failed**: Restart both backend and frontend
- **Map Issues**: Mapbox token might be invalid (map will show placeholder)

## Testing with Multiple Players:

1. **Open multiple browser tabs**
2. **Use different emails** for each tab
3. **Authenticate each player**
4. **Move players around** and watch them interact
5. **Test proximity chat** (only visible within 100m)

Ready to test our epic real-world PvP system! 🗽⚔️