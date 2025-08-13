using MediatR;
using Source.Infrastructure;
using Source.Features.Game.Services;
using Source.Features.Game.Models;
using Source.Shared.Results;
using Source.Shared.CQRS;

namespace Source.Features.Game.Commands;

public record AttackNpcCommand(string UserId, Guid NpcId) : ICommand<Result<bool>>;

public class AttackNpcCommandHandler : ICommandHandler<AttackNpcCommand, Result<bool>>
{
    private readonly ApplicationDbContext _context;
    private readonly ActivePlayerManager _activePlayers;
    private readonly NpcManager _npcs;
    private readonly SpatialBroadcastService _broadcast;
    private readonly ILogger<AttackNpcCommandHandler> _logger;

    public AttackNpcCommandHandler(
        ApplicationDbContext context,
        ActivePlayerManager activePlayers,
        NpcManager npcs,
        SpatialBroadcastService broadcast,
        ILogger<AttackNpcCommandHandler> logger)
    {
        _context = context;
        _activePlayers = activePlayers;
        _npcs = npcs;
        _broadcast = broadcast;
        _logger = logger;
    }

    public async Task<Result<bool>> Handle(AttackNpcCommand request, CancellationToken cancellationToken)
    {
        var player = _activePlayers.GetPlayer(request.UserId);
        if (player == null) return Result.Failure<bool>("Player not online");

        var npc = _npcs.Get(request.NpcId);
        if (npc == null) return Result.Failure<bool>("NPC not found");
        if (!npc.IsAlive) return Result.Failure<bool>("NPC is dead");

        // Range check (5m)
        var distance = CalculateDistance(player.Latitude, player.Longitude, npc.Latitude, npc.Longitude);
        if (distance > 5) return Result.Failure<bool>("Too far from target");

        // Movement lock: cannot attack while moving
        // if (player.IsMoving)
        // {
        //     return Result.Failure<bool>("Cannot attack while moving");
        // }

        // Cooldown (1.8s)
        if (player.LastAttackUtc.HasValue && DateTime.UtcNow - player.LastAttackUtc.Value < TimeSpan.FromMilliseconds(1800))
        {
            return Result.Failure<bool>("On cooldown");
        }
        player.LastAttackUtc = DateTime.UtcNow;
        player.AttackLockUntilUtc = DateTime.UtcNow.AddMilliseconds(600); // lock movement briefly

        // OSRS-like simple RNG: accuracy and max hit scale lightly with level (MVP uses constants)
        var attackerLevel = player.StrengthLevel; // TODO: replace with persisted Attack/Strength/Defence
        var defenderDef = 1;   // Simple for goblin MVP

        var hitChance = Math.Clamp(0.5 + (attackerLevel - defenderDef) * 0.02, 0.2, 0.85);
        var rng = Random.Shared.NextDouble();
        var hit = rng < hitChance;
        var maxHit = 4; // MVP constant
        var damage = hit ? Random.Shared.Next(0, maxHit + 1) : 0;

        _npcs.ApplyDamage(request.NpcId, damage, out var updatedNpc);

        // Broadcast NPC HP update and combat action
        if (updatedNpc != null)
        {
            await _broadcast.BroadcastNpcUpdated(updatedNpc.Id);
            if (updatedNpc.IsDead)
            {
                await _broadcast.BroadcastNpcDied(updatedNpc.Id);
            }
        }

        // Reuse CombatAction pipeline (target is NPC). Client can render identically.
        await _broadcast.BroadcastToPlayersInRange(player.Latitude, player.Longitude, 200, "CombatAction", new
        {
            AttackerId = player.UserId,
            AttackerName = player.PlayerName,
            TargetId = request.NpcId.ToString(),
            TargetName = npc.Type.ToString(),
            Damage = damage,
            ActionType = "Melee",
            AttackerPosition = new { player.Latitude, player.Longitude, player.Altitude },
            TargetPosition = new { npc.Latitude, npc.Longitude, Altitude = 0 },
            Timestamp = DateTime.UtcNow
        });

        // Award XP and emit per-hit XP event + optional level-up
        if (damage > 0)
        {
            // MVP: flat XP per damage point
            var xpGained = damage * 4; // tweakable constant
            player.StrengthXP += xpGained;

            // Simple level-up check (every 100 xp per level for MVP)
            var nextLevelThreshold = player.StrengthLevel * 100;
            while (player.StrengthXP >= nextLevelThreshold)
            {
                player.StrengthXP -= nextLevelThreshold;
                player.StrengthLevel += 1;
                // Level up toast to attacker only
                await _broadcast.SendToPlayer(player.UserId, "LevelUp", new
                {
                    PlayerId = player.UserId,
                    Skill = "Strength",
                    Level = player.StrengthLevel,
                    Timestamp = DateTime.UtcNow
                });
                nextLevelThreshold = player.StrengthLevel * 100;
            }

            // Emit XP gained to attacker only
            await _broadcast.SendToPlayer(player.UserId, "XpGained", new
            {
                PlayerId = player.UserId,
                Skill = "Strength",
                Amount = xpGained,
                Timestamp = DateTime.UtcNow
            });

            player.HasUnsavedChanges = true;
        }

        return Result.Success(true);
    }

    private static double CalculateDistance(double lat1, double lng1, double lat2, double lng2)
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


