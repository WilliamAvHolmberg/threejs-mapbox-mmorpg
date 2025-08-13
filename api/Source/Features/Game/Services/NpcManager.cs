using System.Collections.Concurrent;
using Source.Features.Game.Models;

namespace Source.Features.Game.Services;

/// <summary>
/// In-memory manager for NPCs: spawn, track HP, handle respawn.
/// </summary>
public class NpcManager
{
    private readonly ConcurrentDictionary<Guid, NpcInstance> _npcs = new();
    // Tracks 1v1 engagements: npcId -> userId
    private readonly ConcurrentDictionary<Guid, string> _npcEngagedByUserId = new();
    private readonly ILogger<NpcManager> _logger;
    private bool _seeded = false;

    public NpcManager(ILogger<NpcManager> logger)
    {
        _logger = logger;
    }

    public IEnumerable<NpcInstance> GetAll() => _npcs.Values;

    public NpcInstance? Get(Guid id) => _npcs.GetValueOrDefault(id);

    public IEnumerable<NpcInstance> GetInRange(double lat, double lng, double rangeMeters)
    {
        return _npcs.Values.Where(n => DistanceMeters(lat, lng, n.Latitude, n.Longitude) <= rangeMeters);
    }

    /// <summary>
    /// Attempt to engage an NPC for 1v1 combat. Returns true if engagement established.
    /// </summary>
    public bool TryEngage(Guid npcId, string userId)
    {
        // If already engaged by the same user, it's fine
        if (_npcEngagedByUserId.TryGetValue(npcId, out var existing))
        {
            return existing == userId;
        }
        return _npcEngagedByUserId.TryAdd(npcId, userId);
    }

    /// <summary>
    /// Release engagement if held by the given user (or unconditionally if userId null)
    /// </summary>
    public void ReleaseEngagement(Guid npcId, string? userId = null)
    {
        if (!_npcEngagedByUserId.TryGetValue(npcId, out var existing)) return;
        if (userId == null || existing == userId)
        {
            _npcEngagedByUserId.TryRemove(npcId, out _);
        }
    }

    /// <summary>
    /// Check if NPC is currently engaged by any player
    /// </summary>
    public bool IsEngaged(Guid npcId) => _npcEngagedByUserId.ContainsKey(npcId);

    /// <summary>
    /// Get userId that currently engages the NPC, or null
    /// </summary>
    public string? GetEngagedUser(Guid npcId)
    {
        return _npcEngagedByUserId.TryGetValue(npcId, out var userId) ? userId : null;
    }

    /// <summary>
    /// Seed a few NPCs near default spawn if none exist yet (idempotent).
    /// </summary>
    public void SeedIfEmpty()
    {
        if (_seeded || !_npcs.IsEmpty) return;
        var baseLat = 40.7829;
        var baseLng = -73.9654;
        var spawns = new (double lat, double lng)[]
        {
            (baseLat + 0.00030, baseLng + 0.00020),
            (baseLat - 0.00028, baseLng + 0.00015),
            (baseLat + 0.00010, baseLng - 0.00025),
            (baseLat - 0.00015, baseLng + 0.00010),
            (baseLat + 0.00025, baseLng - 0.00015),
        };
        foreach (var s in spawns)
        {
            Spawn(NpcType.Goblin, s.lat, s.lng);
        }
        // 🐉 Spawn one dragon close to the main area
        var dragon = Spawn(NpcType.Dragon, baseLat + 0.00005, baseLng - 0.00010);
        // Make dragon stronger (server-side damage range)
        dragon.MinDamage = 4;
        dragon.MaxDamage = 12;
        _seeded = true;
        _logger.LogInformation("🌱 Seeded initial NPCs: {Count}", spawns.Length);
    }

    public NpcInstance Spawn(NpcType type, double lat, double lng, double alt = 0)
    {
        var npc = new NpcInstance(type, lat, lng, alt);
        _npcs[npc.Id] = npc;
        _logger.LogInformation("🧟 Spawned {Type} at ({Lat:F6}, {Lng:F6}) - Id: {Id}", type, lat, lng, npc.Id);
        return npc;
    }

    public bool ApplyDamage(Guid npcId, int damage, out NpcInstance? updated)
    {
        updated = null;
        if (!_npcs.TryGetValue(npcId, out var npc)) return false;
        var before = npc.HitPoints;
        npc.ApplyDamage(damage);
        updated = npc;
        _logger.LogDebug("🩸 NPC {Id} took {Damage} (HP {Before}->{After})", npcId, damage, before, npc.HitPoints);
        return true;
    }

    public IEnumerable<NpcInstance> ProcessRespawns()
    {
        var respawned = new List<NpcInstance>();
        foreach (var npc in _npcs.Values)
        {
            if (npc.TryRespawn())
            {
                _logger.LogInformation("✨ NPC respawned: {Id} ({Type}) at ({Lat:F6}, {Lng:F6})", npc.Id, npc.Type, npc.Latitude, npc.Longitude);
                // Clear stale engagement on respawn
                ReleaseEngagement(npc.Id);
                respawned.Add(npc);
            }
        }
        return respawned;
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


