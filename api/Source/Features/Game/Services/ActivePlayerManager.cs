using System.Collections.Concurrent;
using System.Text.Json;
using Source.Features.Game.Models;

namespace Source.Features.Game.Services;

/// <summary>
/// Simple position record for movement waypoints
/// </summary>
public record Position(double Latitude, double Longitude, double Altitude = 0);

/// <summary>
/// In-memory manager for active players in the game world
/// Replaces the RSPS Player[] array with modern real-world coordinates
/// </summary>
public class ActivePlayerManager
{
    private readonly ConcurrentDictionary<string, ActivePlayer> _playersByUserId = new();
    private readonly ConcurrentDictionary<string, string> _connectionToUserId = new();
    private readonly ConcurrentDictionary<string, HashSet<string>> _geoRegions = new();
    private readonly ILogger<ActivePlayerManager> _logger;

    public ActivePlayerManager(ILogger<ActivePlayerManager> logger)
    {
        _logger = logger;
    }

    /// <summary>
    /// Active player state - hot data kept in memory for real-time processing
    /// </summary>
    public class ActivePlayer
    {
        public string PlayerId { get; set; } = string.Empty;
        public string UserId { get; set; } = string.Empty;
        public string ConnectionId { get; set; } = string.Empty;
        public string PlayerName { get; set; } = string.Empty;

        // Real-world position
        public double Latitude { get; set; }
        public double Longitude { get; set; }
        public double Altitude { get; set; }

        // Game state (changes every tick)
        public int HitPoints { get; set; }
        public int MaxHitPoints { get; set; }
        public int Deaths { get; set; } = 0;
        public bool InCombat { get; set; }
        public DateTime LastMove { get; set; }
        public DateTime LastActive { get; set; }
        public DateTime? LastAttackUtc { get; set; }
        public DateTime? AttackLockUntilUtc { get; set; }

        // Combat skills - persisted via Player
        public int AttackLevel { get; set; } = 1;
        public int AttackXP { get; set; } = 0;
        public int StrengthLevel { get; set; } = 1;
        public int StrengthXP { get; set; } = 0;
        public int DefenceLevel { get; set; } = 1;
        public int DefenceXP { get; set; } = 0;

        // Non-combat skills
        public int FishingLevel { get; set; } = 1;
        public int FishingXP { get; set; } = 0;

        // Simple inventory (per-instance items). Each entry is a single item key.
        public List<string> Inventory { get; set; } = new();

        // Item usage cooldowns
        public DateTime? LastItemUseUtc { get; set; }

        // Simple lock to approach and attack an NPC
        public class NpcLock
        {
            public Guid NpcId { get; set; }
            public double RangeMeters { get; set; } = 3;
            public DateTime StartedAtUtc { get; set; } = DateTime.UtcNow;
        }

        public NpcLock? CurrentNpcLock { get; set; }

        // Simple lock to approach a fishing spot and start fishing when in range
        public class FishingLock
        {
            public Guid SpotId { get; set; }
            public double TargetLatitude { get; set; }
            public double TargetLongitude { get; set; }
            public double RangeMeters { get; set; } = 5;
            public DateTime StartedAtUtc { get; set; } = DateTime.UtcNow;
        }

        public FishingLock? CurrentFishingLock { get; set; }

        // Character config
        public CharacterConfig CharacterConfig { get; set; } = CharacterConfig.Default;

        // Spatial tracking
        public HashSet<string> VisiblePlayerIds { get; set; } = new();

        // Track changes for batch DB saves
        public bool HasUnsavedChanges { get; set; }

        // 🎯 Movement Queue System - RuneScape style!
        public Queue<Position> MovementQueue { get; set; } = new();
        public bool IsMoving { get; set; } = false;
        public Position? CurrentTarget { get; set; }
        public Position? FinalTarget { get; set; } // 🎯 Where the user ultimately wants to go (for smooth client animation)
        public int TotalMovementSteps { get; set; } = 0; // 🎯 Total steps planned for current movement (for animation duration)
        public DateTime LastMovementStep { get; set; } = DateTime.UtcNow;

        /// <summary>
        /// Get current geo region (500m x 500m areas like RSPS 32x32 tiles)
        /// </summary>
        public string CurrentGeoRegion => GetGeoRegion(Latitude, Longitude);

        /// <summary>
        /// Convert lat/lng to geo region identifier
        /// Each region is approximately 500m x 500m
        /// </summary>
        private static string GetGeoRegion(double lat, double lng)
        {
            // Each degree of latitude ≈ 110,540 meters
            // Each degree of longitude ≈ 111,320 meters (varies by latitude)
            var regionSize = 500.0; // 500 meter regions

            var latRegion = (int)(lat * 110540 / regionSize);
            var lngRegion = (int)(lng * 111320 / regionSize);

            return $"{latRegion}_{lngRegion}";
        }

        /// <summary>
        /// Calculate real-world distance to another player in meters
        /// </summary>
        public double DistanceTo(ActivePlayer other)
        {
            return CalculateDistance(Latitude, Longitude, other.Latitude, other.Longitude);
        }

        /// <summary>
        /// Check if player is within combat range (like RSPS withinDistance)
        /// </summary>
        public bool WithinCombatRange(ActivePlayer other, double rangeMeters = 50)
        {
            return DistanceTo(other) <= rangeMeters;
        }

        /// <summary>
        /// Check if player is within visibility range (like RSPS 32x32 tiles ≈ 500m)
        /// </summary>
        public bool WithinVisibilityRange(ActivePlayer other, double rangeMeters = 500)
        {
            return DistanceTo(other) <= rangeMeters;
        }

        /// <summary>
        /// Move to new real-world position
        /// </summary>
        public void MoveTo(double newLat, double newLng, double newAlt = 0)
        {
            var oldRegion = CurrentGeoRegion;

            Latitude = newLat;
            Longitude = newLng;
            Altitude = newAlt;
            LastMove = DateTime.UtcNow;
            LastActive = DateTime.UtcNow;
            HasUnsavedChanges = true;

            // Region changed - will need to update SignalR groups
            if (oldRegion != CurrentGeoRegion)
            {
                // This will be handled by the caller
            }
        }

        /// <summary>
        /// Convert to database Player model for persistence
        /// </summary>
        public Player ToDbPlayer()
        {
            return new Player
            {
                UserId = UserId,
                PlayerName = PlayerName,
                Latitude = Latitude,
                Longitude = Longitude,
                Altitude = Altitude,
                HitPoints = HitPoints,
                MaxHitPoints = MaxHitPoints,
                Deaths = Deaths,
                AttackLevel = AttackLevel,
                AttackXP = AttackXP,
                StrengthLevel = StrengthLevel,
                StrengthXP = StrengthXP,
                DefenceLevel = DefenceLevel,
                DefenceXP = DefenceXP,
                FishingLevel = FishingLevel,
                FishingXP = FishingXP,
                InventoryJson = JsonSerializer.Serialize(Inventory),
                IsOnline = true,
                ConnectionId = ConnectionId,
                LastActive = LastActive,
                CharacterConfigJson = CharacterConfig.ToJson()
            };
        }
    }

    /// <summary>
    /// Add player to active game world (like RSPS newPlayerClient)
    /// </summary>
    public void AddPlayer(string userId, string connectionId, Player dbPlayer)
    {
        var activePlayer = new ActivePlayer
        {
            PlayerId = dbPlayer.Id.ToString(),
            UserId = userId,
            ConnectionId = connectionId,
            PlayerName = dbPlayer.PlayerName,
            Latitude = dbPlayer.Latitude,
            Longitude = dbPlayer.Longitude,
            Altitude = dbPlayer.Altitude,
            HitPoints = dbPlayer.HitPoints,
            MaxHitPoints = dbPlayer.MaxHitPoints,
            AttackLevel = dbPlayer.AttackLevel,
            AttackXP = dbPlayer.AttackXP,
            StrengthLevel = dbPlayer.StrengthLevel,
            StrengthXP = dbPlayer.StrengthXP,
            DefenceLevel = dbPlayer.DefenceLevel,
            DefenceXP = dbPlayer.DefenceXP,
            FishingLevel = dbPlayer.FishingLevel <= 0 ? 1 : dbPlayer.FishingLevel,
            FishingXP = dbPlayer.FishingXP,
            LastActive = DateTime.UtcNow,
            CharacterConfig = CharacterConfig.FromJson(dbPlayer.CharacterConfigJson)
        };

        // Load inventory JSON (supports both legacy map and new per-instance list)
        try
        {
            if (!string.IsNullOrWhiteSpace(dbPlayer.InventoryJson))
            {
                // Try new format: List<string>
                var list = JsonSerializer.Deserialize<List<string>>(dbPlayer.InventoryJson);
                if (list != null)
                {
                    activePlayer.Inventory = list;
                }
                else
                {
                    // Fallback legacy format: Dictionary<string,int>
                    var map = JsonSerializer.Deserialize<Dictionary<string, int>>(dbPlayer.InventoryJson);
                    if (map != null)
                    {
                        var expanded = new List<string>();
                        foreach (var kv in map)
                        {
                            if (kv.Value <= 0) continue;
                            for (int i = 0; i < kv.Value; i++) expanded.Add(kv.Key);
                        }
                        activePlayer.Inventory = expanded;
                    }
                }
            }
        }
        catch
        {
            // Ignore malformed inventory
            activePlayer.Inventory = new();
        }

        _playersByUserId[userId] = activePlayer;
        _connectionToUserId[connectionId] = userId;

        // Add to spatial index
        AddToGeoRegion(activePlayer);

        _logger.LogInformation("🎮 Added active player: {PlayerName} at ({Lat:F6}, {Lng:F6})",
            activePlayer.PlayerName, activePlayer.Latitude, activePlayer.Longitude);
    }

    /// <summary>
    /// Remove player from active game world
    /// </summary>
    public void RemovePlayer(string userId)
    {
        if (_playersByUserId.TryRemove(userId, out var player))
        {
            _connectionToUserId.TryRemove(player.ConnectionId, out _);
            RemoveFromGeoRegion(player);

            _logger.LogInformation("🚪 Removed active player: {PlayerName} (Position: {Lat:F6}, {Lng:F6})",
                player.PlayerName, player.Latitude, player.Longitude);
        }
        else
        {
            _logger.LogWarning("⚠️ Attempted to remove player {UserId} but not found in active memory", userId);
        }
    }

    /// <summary>
    /// Get player by user ID
    /// </summary>
    public ActivePlayer? GetPlayer(string userId)
    {
        return _playersByUserId.GetValueOrDefault(userId);
    }

    /// <summary>
    /// Get player by connection ID (for SignalR)
    /// </summary>
    public ActivePlayer? GetPlayerByConnection(string connectionId)
    {
        if (_connectionToUserId.TryGetValue(connectionId, out var userId))
            return _playersByUserId.GetValueOrDefault(userId);
        return null;
    }

    /// <summary>
    /// Get all active players
    /// </summary>
    public IEnumerable<ActivePlayer> GetAllPlayers()
    {
        return _playersByUserId.Values;
    }

    /// <summary>
    /// Get players within range of a position (like RSPS proximity checks)
    /// </summary>
    public IEnumerable<ActivePlayer> GetPlayersInRange(double lat, double lng, double rangeMeters = 500)
    {
        return _playersByUserId.Values.Where(p =>
            CalculateDistance(lat, lng, p.Latitude, p.Longitude) <= rangeMeters);
    }

    /// <summary>
    /// Get players in same geo region (fast spatial lookup)
    /// </summary>
    public IEnumerable<ActivePlayer> GetPlayersInRegion(string geoRegion)
    {
        if (_geoRegions.TryGetValue(geoRegion, out var playerIds))
        {
            return playerIds
                .Select(userId => _playersByUserId.GetValueOrDefault(userId))
                .Where(p => p != null)
                .Cast<ActivePlayer>();
        }
        return Enumerable.Empty<ActivePlayer>();
    }

    /// <summary>
    /// Get players that have unsaved changes (for batch DB updates)
    /// </summary>
    public IEnumerable<ActivePlayer> GetPlayersWithChanges()
    {
        return _playersByUserId.Values.Where(p => p.HasUnsavedChanges);
    }

    /// <summary>
    /// Mark player changes as saved
    /// </summary>
    public void MarkPlayerSaved(string userId)
    {
        if (_playersByUserId.TryGetValue(userId, out var player))
        {
            player.HasUnsavedChanges = false;
        }
    }

    /// <summary>
    /// Add player to spatial index
    /// </summary>
    private void AddToGeoRegion(ActivePlayer player)
    {
        var region = player.CurrentGeoRegion;
        _geoRegions.AddOrUpdate(region,
            new HashSet<string> { player.UserId },
            (key, existing) => { existing.Add(player.UserId); return existing; });
    }

    /// <summary>
    /// Remove player from spatial index
    /// </summary>
    private void RemoveFromGeoRegion(ActivePlayer player)
    {
        var region = player.CurrentGeoRegion;
        if (_geoRegions.TryGetValue(region, out var playerIds))
        {
            playerIds.Remove(player.UserId);
            if (!playerIds.Any())
                _geoRegions.TryRemove(region, out _);
        }
    }

    /// <summary>
    /// Update player's spatial index when they move between regions
    /// </summary>
    public void UpdatePlayerRegion(ActivePlayer player, string oldRegion)
    {
        if (oldRegion != player.CurrentGeoRegion)
        {
            // Remove from old region
            if (_geoRegions.TryGetValue(oldRegion, out var oldPlayerIds))
            {
                oldPlayerIds.Remove(player.UserId);
                if (!oldPlayerIds.Any())
                    _geoRegions.TryRemove(oldRegion, out _);
            }

            // Add to new region
            AddToGeoRegion(player);
        }
    }

    /// <summary>
    /// Haversine formula for calculating real-world distance between two points
    /// Returns distance in meters
    /// </summary>
    private static double CalculateDistance(double lat1, double lng1, double lat2, double lng2)
    {
        const double EarthRadiusMeters = 6371000;

        var dLat = ToRadians(lat2 - lat1);
        var dLng = ToRadians(lng2 - lng1);

        var a = Math.Sin(dLat / 2) * Math.Sin(dLat / 2) +
                Math.Cos(ToRadians(lat1)) * Math.Cos(ToRadians(lat2)) *
                Math.Sin(dLng / 2) * Math.Sin(dLng / 2);

        var c = 2 * Math.Atan2(Math.Sqrt(a), Math.Sqrt(1 - a));

        return EarthRadiusMeters * c;
    }

    private static double ToRadians(double degrees) => degrees * Math.PI / 180;
}