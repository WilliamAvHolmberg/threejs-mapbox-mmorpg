using System.Collections.Concurrent;
using Source.Features.Game.Fishing.Models;

namespace Source.Features.Game.Fishing.Services;

public class FishingManager
{
    private readonly ILogger<FishingManager> _logger;

    private readonly List<FishingSpot> _spots = new();
    // per-player cooldowns per spot
    private readonly ConcurrentDictionary<(string userId, Guid spotId), DateTime> _cooldowns = new();

    // Persistent fishing sessions: one active session per user
    private readonly ConcurrentDictionary<string, FishingSession> _activeSessions = new();

    public sealed class FishingSession
    {
        public string UserId { get; init; } = string.Empty;
        public Guid SpotId { get; init; }
        public DateTime LastRollUtc { get; set; } = DateTime.MinValue;
    }

    public FishingManager(ILogger<FishingManager> logger)
    {
        _logger = logger;
        SeedSpotsIfEmpty();
    }

    public IReadOnlyList<FishingSpot> GetSpots() => _spots;

    public bool TryGetSpot(Guid spotId, out FishingSpot? spot)
    {
        spot = _spots.FirstOrDefault(s => s.Id == spotId);
        return spot != null;
    }

    public bool IsInRange(FishingSpot spot, double lat, double lng)
    {
        return DistanceMeters(lat, lng, spot.Latitude, spot.Longitude) <= spot.RadiusMeters;
    }

    public bool StartSession(string userId, Guid spotId)
    {
        if (!_spots.Any(s => s.Id == spotId)) return false;
        _activeSessions[userId] = new FishingSession
        {
            UserId = userId,
            SpotId = spotId,
            LastRollUtc = DateTime.MinValue
        };
        _logger.LogInformation("🎣 Fishing session started for {UserId} at spot {SpotId}", userId, spotId);
        return true;
    }

    public void StopSession(string userId)
    {
        if (_activeSessions.TryRemove(userId, out _))
        {
            _logger.LogInformation("🛑 Fishing session stopped for {UserId}", userId);
        }
    }

    public bool TryGetSession(string userId, out FishingSession? session)
    {
        var ok = _activeSessions.TryGetValue(userId, out var s);
        session = s;
        return ok;
    }

    public IEnumerable<FishingSession> GetActiveSessions()
    {
        return _activeSessions.Values;
    }

    public TimeSpan GetRemainingCooldown(string userId, Guid spotId)
    {
        if (_cooldowns.TryGetValue((userId, spotId), out var until))
        {
            var remain = until - DateTime.UtcNow;
            return remain > TimeSpan.Zero ? remain : TimeSpan.Zero;
        }
        return TimeSpan.Zero;
    }

    public void SetCooldown(string userId, Guid spotId, int seconds)
    {
        _cooldowns[(userId, spotId)] = DateTime.UtcNow.AddSeconds(Math.Max(0, seconds));
    }

    private void SeedSpotsIfEmpty()
    {
        if (_spots.Count > 0) return;
        var baseLat = 40.7829; // near default spawn
        var baseLng = -73.9654;
        _spots.Add(new FishingSpot { Latitude = baseLat + 0.00018, Longitude = baseLng - 0.00012, RadiusMeters = 2, CooldownSeconds = 8 });
        _spots.Add(new FishingSpot { Latitude = baseLat + 0.00008, Longitude = baseLng + 0.00020, RadiusMeters = 2, CooldownSeconds = 8 });
        _spots.Add(new FishingSpot { Latitude = baseLat - 0.00022, Longitude = baseLng + 0.00005, RadiusMeters = 2, CooldownSeconds = 8 });
        _logger.LogInformation("🎣 Seeded {Count} fishing spots", _spots.Count);
    }

    private static double DistanceMeters(double lat1, double lng1, double lat2, double lng2)
    {
        const double R = 6371000; // meters
        double ToRad(double deg) => deg * Math.PI / 180;
        var dLat = ToRad(lat2 - lat1);
        var dLng = ToRad(lng2 - lng1);
        var a = Math.Sin(dLat / 2) * Math.Sin(dLat / 2) +
                Math.Cos(ToRad(lat1)) * Math.Cos(ToRad(lat2)) *
                Math.Sin(dLng / 2) * Math.Sin(dLng / 2);
        var c = 2 * Math.Atan2(Math.Sqrt(a), Math.Sqrt(1 - a));
        return R * c;
    }
}


