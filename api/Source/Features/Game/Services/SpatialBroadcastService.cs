using Microsoft.AspNetCore.SignalR;
using Source.Features.Game.Hubs;

namespace Source.Features.Game.Services;

/// <summary>
/// Service for managing spatial broadcasting using SignalR groups
/// Replaces RSPS's individual packet sending with modern regional groups
/// </summary>
    public class SpatialBroadcastService
{
    private readonly IHubContext<GameHub> _hubContext;
    private readonly ActivePlayerManager _activePlayerManager;
        private readonly NpcManager _npcManager;
    private readonly ILogger<SpatialBroadcastService> _logger;

    public SpatialBroadcastService(
        IHubContext<GameHub> hubContext,
        ActivePlayerManager activePlayerManager,
        NpcManager npcManager,
        ILogger<SpatialBroadcastService> logger)
    {
        _hubContext = hubContext;
        _activePlayerManager = activePlayerManager;
            _npcManager = npcManager;
        _logger = logger;
    }

    /// <summary>
    /// Send an event to a specific player (by userId)
    /// </summary>
    public async Task SendToPlayer(string userId, string method, object data)
    {
        var player = _activePlayerManager.GetPlayer(userId);
        if (player?.ConnectionId == null) return;
        await _hubContext.Clients.Client(player.ConnectionId).SendAsync(method, data);
    }

    /// <summary>
    /// Add player to their geo region group (like RSPS player lists)
    /// </summary>
    public async Task AddPlayerToRegion(string connectionId, double lat, double lng)
    {
        var regionName = GetRegionGroupName(lat, lng);
        await _hubContext.Groups.AddToGroupAsync(connectionId, regionName);
        
        _logger.LogDebug("🌍 Added player {ConnectionId} to region {Region}", 
            connectionId, regionName);
    }

    /// <summary>
    /// Broadcast a newly spawned NPC to nearby players
    /// </summary>
    public async Task BroadcastNpcSpawned(Guid npcId)
    {
        var npc = _npcManager.Get(npcId);
        if (npc == null) return;
        var data = new
        {
            Id = npc.Id,
            Type = npc.Type.ToString(),
            Latitude = npc.Latitude,
            Longitude = npc.Longitude,
            Altitude = 0,
            HitPoints = npc.HitPoints,
            MaxHitPoints = npc.MaxHitPoints
        };
        await BroadcastToPlayersInRange(npc.Latitude, npc.Longitude, 500, "NpcSpawned", data);
    }

    /// <summary>
    /// Broadcast NPC HP update (on hit) to nearby players
    /// </summary>
    public async Task BroadcastNpcUpdated(Guid npcId)
    {
        var npc = _npcManager.Get(npcId);
        if (npc == null) return;
        var data = new
        {
            Id = npc.Id,
            HitPoints = npc.HitPoints,
            MaxHitPoints = npc.MaxHitPoints
        };
        await BroadcastToPlayersInRange(npc.Latitude, npc.Longitude, 200, "NpcUpdated", data);
    }

    /// <summary>
    /// Broadcast NPC movement to all clients (for MVP simplicity)
    /// </summary>
    public async Task BroadcastNpcMoved(Guid npcId)
    {
        var npc = _npcManager.Get(npcId);
        if (npc == null) return;
        var data = new
        {
            Id = npc.Id,
            Type = npc.Type.ToString(),
            Latitude = npc.Latitude,
            Longitude = npc.Longitude,
            Altitude = 0,
            IsMoving = npc.IsMoving,
            TotalMovementSteps = npc.TotalMovementSteps
        };
        await _hubContext.Clients.Group("GameWorld").SendAsync("NpcMoved", data);
    }

    /// <summary>
    /// Broadcast NPC death to nearby players
    /// </summary>
    public async Task BroadcastNpcDied(Guid npcId)
    {
        var npc = _npcManager.Get(npcId);
        if (npc == null)
        {
            // If NPC is already gone, still broadcast with Id only to nearby players
            var dummy = new { Id = npcId, Type = "Unknown" };
            // No location → broadcast to GameWorld (or skip). We'll broadcast to all for safety.
            await _hubContext.Clients.Group("GameWorld").SendAsync("NpcDied", dummy);
            return;
        }
        var data = new
        {
            Id = npc.Id,
            Type = npc.Type.ToString()
        };
        await BroadcastToPlayersInRange(npc.Latitude, npc.Longitude, 200, "NpcDied", data);
    }

    /// <summary>
    /// Remove player from their geo region group
    /// </summary>
    public async Task RemovePlayerFromRegion(string connectionId, double lat, double lng)
    {
        var regionName = GetRegionGroupName(lat, lng);
        await _hubContext.Groups.RemoveFromGroupAsync(connectionId, regionName);
        
        _logger.LogDebug("🌍 Removed player {ConnectionId} from region {Region}", 
            connectionId, regionName);
    }

    /// <summary>
    /// Update player's region when they move (like RSPS region updates)
    /// </summary>
    public async Task UpdatePlayerRegion(string connectionId, double oldLat, double oldLng, double newLat, double newLng)
    {
        var oldRegion = GetRegionGroupName(oldLat, oldLng);
        var newRegion = GetRegionGroupName(newLat, newLng);

        if (oldRegion != newRegion)
        {
            await _hubContext.Groups.RemoveFromGroupAsync(connectionId, oldRegion);
            await _hubContext.Groups.AddToGroupAsync(connectionId, newRegion);
            
            _logger.LogDebug("🚶 Player {ConnectionId} moved from {OldRegion} to {NewRegion}", 
                connectionId, oldRegion, newRegion);
        }
    }

    /// <summary>
    /// Broadcast to players in range of a position (like RSPS proximity updates)
    /// </summary>
    public async Task BroadcastToPlayersInRange(double lat, double lng, double rangeMeters, string method, object data)
    {
        var nearbyPlayers = _activePlayerManager.GetPlayersInRange(lat, lng, rangeMeters);
        var connectionIds = nearbyPlayers.Select(p => p.ConnectionId).ToList();

        if (connectionIds.Any())
        {
            await _hubContext.Clients.Clients(connectionIds).SendAsync(method, data);
            
            _logger.LogDebug("📡 Broadcast {Method} to {Count} players within {Range}m of ({Lat:F6}, {Lng:F6})", 
                method, connectionIds.Count, rangeMeters, lat, lng);
        }
    }

    /// <summary>
    /// Broadcast to entire geo region (fast group broadcast)
    /// </summary>
    public async Task BroadcastToRegion(double lat, double lng, string method, object data)
    {
        var regionName = GetRegionGroupName(lat, lng);
        await _hubContext.Clients.Group(regionName).SendAsync(method, data);
        
        _logger.LogDebug("📡 Broadcast {Method} to region {Region}", method, regionName);
    }

    /// <summary>
    /// Broadcast player movement to nearby players only (not everyone!)
    /// </summary>
    public async Task BroadcastPlayerMovement(string playerUserId, double lat, double lng, double alt)
    {
        var player = _activePlayerManager.GetPlayer(playerUserId);
        if (player == null) return;

        var moveData = new
        {
            PlayerId = player.UserId,
            PlayerName = player.PlayerName,
            Latitude = lat,
            Longitude = lng,
            Altitude = alt,
            Timestamp = DateTime.UtcNow
        };

        // Broadcast to players within 500m (visibility range)
        await BroadcastToPlayersInRange(lat, lng, 500, "PlayerMoved", moveData);
    }

    public async Task BroadcastPlayerTeleported(string playerUserId, string playerName, double lat, double lng, double alt, string reason)
    {
        var data = new
        {
            PlayerId = playerUserId,
            PlayerName = playerName,
            Latitude = lat,
            Longitude = lng,
            Altitude = alt,
            Reason = reason,
            Timestamp = DateTime.UtcNow
        };
        await BroadcastToPlayersInRange(lat, lng, 500, "PlayerTeleported", data);
    }

    public async Task BroadcastPlayerDied(string playerUserId, int deaths, string reason)
    {
        var data = new { PlayerId = playerUserId, Deaths = deaths, Reason = reason, Timestamp = DateTime.UtcNow };
        await _hubContext.Clients.Group("GameWorld").SendAsync("PlayerDied", data);
    }

    /// <summary>
    /// Send player stats to the specific player only (personal stats update)
    /// This should be used for personal HP changes, level ups, etc.
    /// </summary>
    public async Task SendPlayerStatsToPlayer(string playerUserId, int hp, int maxHp)
    {
        var player = _activePlayerManager.GetPlayer(playerUserId);
        if (player?.ConnectionId == null) return;

        var data = new { PlayerId = playerUserId, HitPoints = hp, MaxHitPoints = maxHp };
        await _hubContext.Clients.Client(player.ConnectionId).SendAsync("PlayerStatsChanged", data);
        
        _logger.LogDebug("📊 Sent player stats to {PlayerName}: {HP}/{MaxHP}", 
            player.PlayerName, hp, maxHp);
    }

    /// <summary>
    /// DEPRECATED: Broadcast player stats to everyone (avoid using this)
    /// Only kept for edge cases where everyone needs to see someone's stats
    /// </summary>
    [Obsolete("Use SendPlayerStatsToPlayer() instead for personal stat updates")]
    public async Task BroadcastPlayerStats(string playerUserId, int hp, int maxHp)
    {
        var data = new { PlayerId = playerUserId, HitPoints = hp, MaxHitPoints = maxHp };
        await _hubContext.Clients.Group("GameWorld").SendAsync("PlayerStatsChanged", data);
        
        _logger.LogWarning("⚠️ Broadcasting player stats globally - consider using SendPlayerStatsToPlayer() instead");
    }

    /// <summary>
    /// Broadcast combat action to nearby players
    /// </summary>
    public async Task BroadcastCombatAction(string attackerUserId, string targetUserId, int damage, string actionType)
    {
        var attacker = _activePlayerManager.GetPlayer(attackerUserId);
        var target = _activePlayerManager.GetPlayer(targetUserId);
        
        if (attacker == null || target == null) return;

        var combatData = new
        {
            AttackerId = attackerUserId,
            AttackerName = attacker.PlayerName,
            TargetId = targetUserId,
            TargetName = target.PlayerName,
            Damage = damage,
            ActionType = actionType,
            AttackerPosition = new { attacker.Latitude, attacker.Longitude, attacker.Altitude },
            TargetPosition = new { target.Latitude, target.Longitude, target.Altitude },
            Timestamp = DateTime.UtcNow
        };

        // Broadcast to players within 200m (combat viewing range)
        var midLat = (attacker.Latitude + target.Latitude) / 2;
        var midLng = (attacker.Longitude + target.Longitude) / 2;
        
        await BroadcastToPlayersInRange(midLat, midLng, 200, "CombatAction", combatData);
    }

    /// <summary>
    /// Broadcast player join to nearby players
    /// </summary>
    public async Task BroadcastPlayerJoined(string playerUserId)
    {
        var player = _activePlayerManager.GetPlayer(playerUserId);
        if (player == null) return;

        var joinData = new
        {
            PlayerId = player.UserId,
            PlayerName = player.PlayerName,
            Latitude = player.Latitude,
            Longitude = player.Longitude,
            Altitude = player.Altitude,
            HitPoints = player.HitPoints,
            MaxHitPoints = player.MaxHitPoints,
            CharacterConfig = new
            {
                SkinTone = player.CharacterConfig.SkinTone,
                HairStyle = player.CharacterConfig.HairStyle,
                HairColor = player.CharacterConfig.HairColor,
                ShirtColor = player.CharacterConfig.ShirtColor,
                PantsColor = player.CharacterConfig.PantsColor
            }
        };

        await BroadcastToPlayersInRange(player.Latitude, player.Longitude, 500, "PlayerJoined", joinData);
    }

    /// <summary>
    /// Send all nearby active players to a newly joined player
    /// This gives new players immediate world state instead of joining into empty world
    /// </summary>
    public async Task SendNearbyPlayersToNewJoiner(string newPlayerUserId)
    {
        var newPlayer = _activePlayerManager.GetPlayer(newPlayerUserId);
        if (newPlayer == null) return;

        var nearbyPlayers = _activePlayerManager.GetPlayersInRange(
            newPlayer.Latitude, 
            newPlayer.Longitude, 
            500 // 500m visibility range
        ).Where(p => p.UserId != newPlayerUserId); // Exclude the new player themselves

        foreach (var nearbyPlayer in nearbyPlayers)
        {
            var playerData = new
            {
                PlayerId = nearbyPlayer.UserId,
                PlayerName = nearbyPlayer.PlayerName,
                Latitude = nearbyPlayer.Latitude,
                Longitude = nearbyPlayer.Longitude,
                Altitude = nearbyPlayer.Altitude,
                HitPoints = nearbyPlayer.HitPoints,
                MaxHitPoints = nearbyPlayer.MaxHitPoints,
                CharacterConfig = new
                {
                    SkinTone = nearbyPlayer.CharacterConfig.SkinTone,
                    HairStyle = nearbyPlayer.CharacterConfig.HairStyle,
                    HairColor = nearbyPlayer.CharacterConfig.HairColor,
                    ShirtColor = nearbyPlayer.CharacterConfig.ShirtColor,
                    PantsColor = nearbyPlayer.CharacterConfig.PantsColor
                }
            };

            // Send each nearby player to the new joiner
            await _hubContext.Clients.Client(newPlayer.ConnectionId)
                .SendAsync("PlayerJoined", playerData);
        }

        _logger.LogInformation("📍 Sent {Count} nearby players to new joiner: {PlayerName}", 
            nearbyPlayers.Count(), newPlayer.PlayerName);
    }

    /// <summary>
    /// Broadcast character config update to all players
    /// Everyone needs to see the visual change, not just nearby players
    /// </summary>
    public async Task BroadcastCharacterConfigUpdate(string playerUserId, string playerName, object characterConfig)
    {
        var configUpdateData = new
        {
            PlayerId = playerUserId,
            PlayerName = playerName,
            Config = characterConfig,
            Timestamp = DateTime.UtcNow
        };

        // Character appearance changes should be visible to ALL players (not just nearby)
        // This is different from movement/chat which are proximity-based
        await _hubContext.Clients.Group("GameWorld").SendAsync("CharacterConfigUpdated", configUpdateData);
        
        _logger.LogDebug("🎨 Broadcast character config update for player: {PlayerName} ({PlayerId})", 
            playerName, playerUserId);
    }

    /// <summary>
    /// Broadcast player disconnect to nearby players
    /// </summary>
    public async Task BroadcastPlayerLeft(string playerUserId, double lat, double lng)
    {
        var leftData = new
        {
            PlayerId = playerUserId,
            Timestamp = DateTime.UtcNow
        };

        await BroadcastToPlayersInRange(lat, lng, 500, "PlayerLeft", leftData);
    }

    /// <summary>
    /// Ephemeral chat broadcast to nearby players (no DB storage!)
    /// </summary>
    public async Task BroadcastChatMessage(string playerUserId, string message)
    {
        var player = _activePlayerManager.GetPlayer(playerUserId);
        if (player == null) return;

        var chatData = new
        {
            PlayerId = player.UserId,
            PlayerName = player.PlayerName,
            Message = message,
            Latitude = player.Latitude,
            Longitude = player.Longitude,
            Altitude = player.Altitude,
            Timestamp = DateTime.UtcNow
        };

        // Chat visible to players within 100m (like proximity chat)
        await BroadcastToPlayersInRange(player.Latitude, player.Longitude, 100, "ChatMessage", chatData);
    }

    /// <summary>
    /// Get SignalR group name for a geo region
    /// Same logic as ActivePlayer.CurrentGeoRegion
    /// </summary>
    private static string GetRegionGroupName(double lat, double lng)
    {
        var regionSize = 500.0; // 500 meter regions
        var latRegion = (int)(lat * 110540 / regionSize);
        var lngRegion = (int)(lng * 111320 / regionSize);
        //return $"geo_{latRegion}_{lngRegion}";
        return $"geo";
    }
}