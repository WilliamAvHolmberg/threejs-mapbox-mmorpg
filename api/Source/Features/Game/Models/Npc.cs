using Source.Features.Game.Services;

namespace Source.Features.Game.Models;

/// <summary>
/// Runtime-only NPC types and instances. Not persisted. Managed by NpcManager.
/// </summary>
public enum NpcType
{
    Goblin,
    Dragon
}

/// <summary>
/// Static definition for an NPC type.
/// </summary>
public sealed class NpcDefinition
{
    public NpcType Type { get; init; }
    public int MaxHitPoints { get; init; }
    public int RespawnSeconds { get; init; }

    public static NpcDefinition For(NpcType type) => type switch
    {
        NpcType.Goblin => new NpcDefinition { Type = NpcType.Goblin, MaxHitPoints = 10, RespawnSeconds = 10 },
        NpcType.Dragon => new NpcDefinition { Type = NpcType.Dragon, MaxHitPoints = 120, RespawnSeconds = 45 },
        _ => new NpcDefinition { Type = type, MaxHitPoints = 10, RespawnSeconds = 10 }
    };
}

/// <summary>
/// Live NPC instance in the game world.
/// </summary>
public sealed class NpcInstance
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public NpcType Type { get; init; }

    // Position
    public double Latitude { get; private set; }
    public double Longitude { get; private set; }
    public double Altitude { get; private set; }

    // Stats
    public int HitPoints { get; private set; }
    public int MaxHitPoints { get; private set; }
    public int MinDamage { get; set; } = 1; // Per-NPC damage range (can be customized by type later)
    public int MaxDamage { get; set; } = 1;
    public int AttackCooldownMs { get; set; } = 1800;

    // Lifecycle
    public bool IsDead { get; private set; }
    public DateTime? DeadUntilUtc { get; private set; }
    public int RespawnSeconds { get; private set; }

    // Behavior
    public bool ShouldMove { get; set; } = true;
    public DateTime? LastAttackedUtc { get; private set; }
    public DateTime? LastAttackUtc { get; set; }

    // Simple NPC movement state (reuse Position record for pathing)
    public Queue<Position> MovementQueue { get; } = new();
    public bool IsMoving { get; set; }
    public Position? FinalTarget { get; set; }
    public int TotalMovementSteps { get; set; }
    public DateTime LastMovementStep { get; set; } = DateTime.UtcNow;

    public NpcInstance(NpcType type, double lat, double lng, double alt = 0)
    {
        Type = type;
        Latitude = lat;
        Longitude = lng;
        Altitude = alt;

        var def = NpcDefinition.For(type);
        MaxHitPoints = def.MaxHitPoints;
        HitPoints = def.MaxHitPoints;
        RespawnSeconds = def.RespawnSeconds;
    }

    public bool IsAlive => !IsDead && HitPoints > 0;

    public void ApplyDamage(int damage)
    {
        if (!IsAlive) return;
        HitPoints = Math.Max(0, HitPoints - Math.Max(0, damage));
        LastAttackedUtc = DateTime.UtcNow;
        if (HitPoints == 0)
        {
            IsDead = true;
            DeadUntilUtc = DateTime.UtcNow.AddSeconds(RespawnSeconds);
        }
    }

    public bool TryRespawn()
    {
        if (!IsDead) return false;
        if (DeadUntilUtc.HasValue && DateTime.UtcNow >= DeadUntilUtc.Value)
        {
            HitPoints = MaxHitPoints;
            IsDead = false;
            DeadUntilUtc = null;
            // Reset minimal combat/movement state
            MovementQueue.Clear();
            IsMoving = false;
            FinalTarget = null;
            TotalMovementSteps = 0;
            LastAttackedUtc = null;
            return true;
        }
        return false;
    }

    public void MoveTo(double newLat, double newLng, double newAlt = 0)
    {
        Latitude = newLat;
        Longitude = newLng;
        Altitude = newAlt;
    }

    public bool IsInCombat(TimeSpan? timeout = null)
    {
        var t = timeout ?? TimeSpan.FromSeconds(10);
        return LastAttackedUtc.HasValue && DateTime.UtcNow - LastAttackedUtc.Value <= t;
    }
}


