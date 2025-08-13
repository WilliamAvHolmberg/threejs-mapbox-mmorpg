using Microsoft.AspNetCore.SignalR;
using Source.Features.Game.Hubs;
using Source.Infrastructure;
using Microsoft.EntityFrameworkCore;
using MediatR;
using Source.Features.Game.Commands;
using Source.Features.Game.Fishing.Services;

namespace Source.Features.Game.Services;

/// <summary>
/// Background service that runs the main game loop
/// Replaces the Java Server.java main loop with modern async patterns
/// </summary>
public class GameLoopService : BackgroundService
{
    private readonly ILogger<GameLoopService> _logger;
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly IHubContext<GameHub> _hubContext;
    private readonly ActivePlayerManager _activePlayerManager;
    private readonly NpcManager _npcManager;
    private readonly TimeSpan _tickRate = TimeSpan.FromMilliseconds(600); // Classic RSPS rate - 1.67 TPS!
    private readonly FishingManager _fishingManager;

    public GameLoopService(
        ILogger<GameLoopService> logger, 
        IServiceScopeFactory scopeFactory,
        IHubContext<GameHub> hubContext,
        ActivePlayerManager activePlayerManager,
        NpcManager npcManager,
        FishingManager fishingManager)
    {
        _logger = logger;
        _scopeFactory = scopeFactory;
        _hubContext = hubContext;
        _activePlayerManager = activePlayerManager;
        _npcManager = npcManager;
        _fishingManager = fishingManager;
        
        // 🔍 Debug log to confirm service construction
        _logger.LogInformation("🔧 GameLoopService constructor completed successfully");
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        _logger.LogInformation("🎮 Game loop started with {TickRate}ms tick rate", _tickRate.TotalMilliseconds);

        var tickCount = 0;
        var lastSaveTime = DateTime.UtcNow;

        try
        {
            _logger.LogInformation("🔄 Starting game loop while condition...");
            while (!stoppingToken.IsCancellationRequested)
            {
                try
                {
                    // 🚀 MEMORY-FIRST game processing - like RSPS but faster!
                    ProcessActivePlayers();
                    ProcessFishingLocks();
                    ProcessCombat();
                    await ProcessFishingAsync();
                    EnforceEngagementSpacingAndFacing();
                    ProcessNpcAttacksAndDeaths();
                    ProcessGameWorld();
                    
                    tickCount++;

                    // Batch save to DB every 30 seconds (not every tick!)
                    if (tickCount % 300 == 0) // 300 ticks ≈ 30 seconds at 100ms
                    {
                        using var batchScope = _scopeFactory.CreateScope();
                        var batchContext = batchScope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
                        await BatchSaveActivePlayers(batchContext);
                    }

                    // Auto-save every 5 minutes like the Java version  
                    if (DateTime.UtcNow - lastSaveTime > TimeSpan.FromMinutes(5))
                    {
                        using var saveScope = _scopeFactory.CreateScope();
                        var saveContext = saveScope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
                        await FullSaveAllPlayers(saveContext);
                        lastSaveTime = DateTime.UtcNow;
                    }

                    // Debug info every 10 seconds
                    if (tickCount % 100 == 0) // 100 ticks ≈ 10 seconds at 100ms
                    {
                        var activePlayerCount = _activePlayerManager.GetAllPlayers().Count();
                        _logger.LogInformation("🎯 Game tick {TickCount}: {PlayerCount} active players, {TickRate}ms", 
                            tickCount, activePlayerCount, _tickRate.TotalMilliseconds);
                    }
                }
                catch (Exception ex)
                {
                    _logger.LogError(ex, "❌ Error in game loop tick {TickCount}", tickCount);
                }
                
                // Wait for next tick
                await Task.Delay(_tickRate, stoppingToken);
            }
        }
        catch (OperationCanceledException)
        {
            _logger.LogInformation("🛑 Game loop stopping...");
        }
        finally
        {
            _logger.LogInformation("✅ Game loop stopped");
        }
    }

    /// <summary>
    /// Handle approach locks for fishing spots – enqueue movement until in range, then start fishing
    /// </summary>
    private void ProcessFishingLocks()
    {
        var players = _activePlayerManager.GetAllPlayers().ToList();
        foreach (var player in players)
        {
            var fishLock = player.CurrentFishingLock;
            if (fishLock == null) continue;

            var distanceToSpot = CalculateDistance(player.Latitude, player.Longitude, fishLock.TargetLatitude, fishLock.TargetLongitude);
            if (distanceToSpot > fishLock.RangeMeters)
            {
                // Enqueue movement if idle and not attack-locked
                if (!player.IsMoving && (!player.AttackLockUntilUtc.HasValue || DateTime.UtcNow >= player.AttackLockUntilUtc.Value))
                {
                    var waypoints = CalculateWaypoints(player.Latitude, player.Longitude, fishLock.TargetLatitude, fishLock.TargetLongitude);
                    if (waypoints.Count > 0)
                    {
                        player.MovementQueue.Clear();
                        foreach (var wp in waypoints) player.MovementQueue.Enqueue(wp);
                        player.IsMoving = true;
                        player.FinalTarget = new Position(fishLock.TargetLatitude, fishLock.TargetLongitude, 0);
                        player.TotalMovementSteps = waypoints.Count;
                    }
                }
            }
            else
            {
                // In range: clear lock and start fishing session
                player.CurrentFishingLock = null;
                using var scope = _scopeFactory.CreateScope();
                var mediator = scope.ServiceProvider.GetRequiredService<IMediator>();
                _ = mediator.Send(new Source.Features.Game.Fishing.Commands.StartFishingCommand(player.UserId, fishLock.SpotId));
                _ = _hubContext.Clients.Group("GameWorld").SendAsync("PlayerStartedFishing", new { PlayerId = player.UserId, SpotId = fishLock.SpotId });
            }
        }
    }

    private async Task ProcessFishingAsync()
    {
        // Iterate active sessions; perform periodic rolls
        foreach (var session in _fishingManager.GetActiveSessions().ToList())
        {
            Console.WriteLine($"Processing fishing session for {session.UserId}");
            var player = _activePlayerManager.GetPlayer(session.UserId);
            if (player == null)
            {
                _fishingManager.StopSession(session.UserId);
                continue;
            }

            // Validate spot
            if (!_fishingManager.TryGetSpot(session.SpotId, out var spot) || spot == null)
            {
                _fishingManager.StopSession(session.UserId);
                continue;
            }

            // If out of range or currently moving, stop fishing
            if (!_fishingManager.IsInRange(spot, player.Latitude, player.Longitude) || player.IsMoving)
            {
                _fishingManager.StopSession(session.UserId);
                await _hubContext.Clients.User(session.UserId).SendAsync("FishingResult", new { Success = false, Error = "Stopped fishing", Item = (string?)null, Qty = 0, CooldownMs = 0 });
                continue;
            }

            // Roll cadence: once per ~1.8s (similar to attack cadence)
            var now = DateTime.UtcNow;
            if (now - session.LastRollUtc < TimeSpan.FromMilliseconds(1800))
            {
                continue;
            }
            session.LastRollUtc = now;

            // Chance scales with fishing level: base 5% + 1% per level, capped at 60%
            var chance = Math.Clamp(0.05 + player.FishingLevel * 0.01, 0.05, 0.60);
            var caught = Random.Shared.NextDouble() < chance;
            if (caught)
            {
                // Award item (per-instance)
                player.Inventory.Add("raw_fish");
                player.HasUnsavedChanges = true;

                // Award XP and handle level-up (MVP: 15 XP per catch; next level threshold = level * 100)
                var xpGained = 15;
                player.FishingXP += xpGained;
                while (player.FishingXP >= player.FishingLevel * 100)
                {
                    player.FishingXP -= player.FishingLevel * 100;
                    player.FishingLevel += 1;
                    await _hubContext.Clients.User(player.UserId).SendAsync("LevelUp", new { PlayerId = player.UserId, Skill = "Fishing", Level = player.FishingLevel, Timestamp = DateTime.UtcNow });
                }

                // Emit inventory + result + XP events
                // Send per-instance array: [{ item: 'raw_fish', quantity: 1 }, ...]
                var items = player.Inventory.Select(k => new { item = k, quantity = 1 }).ToList();
                await _hubContext.Clients.User(player.UserId).SendAsync("InventoryUpdated", items);
                await _hubContext.Clients.User(player.UserId).SendAsync("FishingResult", new { Success = true, Error = (string?)null, Item = "raw_fish", Qty = 1, CooldownMs = 0 });
                await _hubContext.Clients.User(player.UserId).SendAsync("XpGained", new { PlayerId = player.UserId, Skill = "Fishing", Amount = xpGained, Timestamp = DateTime.UtcNow });

                // Keep fishing; next roll after cadence
            }
            else
            {
                // No catch: keep session silently; optional: emit heartbeat sparingly
            }
        }
    }

    /// <summary>
    /// Process active players in memory - like RSPS playerHandler.process()
    /// </summary>
    private void ProcessActivePlayers()
    {
        var activePlayers = _activePlayerManager.GetAllPlayers().ToList();
        
        foreach (var player in activePlayers)
        {
            // 🎯 Process movement queue every 600ms tick!
            ProcessPlayerMovement(player);
            
            // Check for idle timeout (5 minutes like Java version)
            if (DateTime.UtcNow - player.LastActive > TimeSpan.FromMinutes(5))
            {
                Console.WriteLine($"💤 PLAYER TIMEOUT: {player.PlayerName} (Last Active: {player.LastActive})");
                _logger.LogInformation("💤 Player {PlayerName} timed out", player.PlayerName);
                
                // 🎯 TODO: Save player data before timeout removal (like disconnect)
                // For now, timeout removal doesn't save - but disconnect does!
                Console.WriteLine($"⚠️ WARNING: Timeout removal - player data may not be saved for {player.PlayerName}");
                
                // Remove from active memory
                _activePlayerManager.RemovePlayer(player.UserId);
                
                // Notify nearby players (not everyone)
                // This is handled by removal from spatial groups
                Console.WriteLine($"📢 Player {player.PlayerName} removed due to timeout");
            }
            
            // Update player's activity state
            player.LastActive = DateTime.UtcNow;
        }
    }

    /// <summary>
    /// Process single player's movement queue - RuneScape style!
    /// </summary>
    private async void ProcessPlayerMovement(ActivePlayerManager.ActivePlayer player)
    {
        if (!player.IsMoving || !player.MovementQueue.Any())
        {
            player.IsMoving = false;
            return;
        }

        // 🎯 600ms movement step - just like RuneScape!
        if (DateTime.UtcNow - player.LastMovementStep < _tickRate)
            return;

        // Get next position from queue
        var nextPosition = player.MovementQueue.Dequeue();
        var oldLat = player.Latitude;
        var oldLng = player.Longitude;
        var oldRegion = player.CurrentGeoRegion;
        
        // 🚀 Move player to next waypoint
        player.MoveTo(nextPosition.Latitude, nextPosition.Longitude, nextPosition.Altitude);
        player.LastMovementStep = DateTime.UtcNow;
        
        // Update spatial regions if changed
        _activePlayerManager.UpdatePlayerRegion(player, oldRegion);
        
        // Broadcast to everyone for now (small area)
        await _hubContext.Clients.Group("GameWorld")
            .SendAsync("PlayerMoved", new
            {
                PlayerId = player.UserId,
                PlayerName = player.PlayerName,
                Latitude = player.Latitude,
                Longitude = player.Longitude,
                Altitude = player.Altitude,
                FinalTargetLatitude = player.FinalTarget?.Latitude,
                FinalTargetLongitude = player.FinalTarget?.Longitude,
                TotalMovementSteps = player.TotalMovementSteps, // 🎯 Total steps for precise animation duration
                IsMoving = player.IsMoving
            });
        
        // Check if movement complete
        if (!player.MovementQueue.Any())
        {
            player.IsMoving = false;
            player.CurrentTarget = null;
            player.FinalTarget = null; // 🎯 Clear final target when movement completes
            player.TotalMovementSteps = 0; // 🎯 Clear total steps when movement completes
            _logger.LogDebug("✅ Player {PlayerName} finished movement at ({Lat:F6}, {Lng:F6})", 
                player.PlayerName, player.Latitude, player.Longitude);
        }
        
        _logger.LogDebug("🚶 Player {PlayerName} stepped to ({Lat:F6}, {Lng:F6}) - {Remaining} steps remaining", 
            player.PlayerName, player.Latitude, player.Longitude, player.MovementQueue.Count);
    }

    /// <summary>
    /// Process combat actions in memory - pure real-time
    /// </summary>
    private void ProcessCombat()
    {
        // Process ongoing combat locks and simple cooldown resets
        var activePlayers = _activePlayerManager.GetAllPlayers().ToList();
        
        foreach (var player in activePlayers)
        {
            // Handle lock-on behavior: approach target and attack when in range
            var lockState = player.CurrentNpcLock;
            if (lockState != null)
            {
                var npc = _npcManager.Get(lockState.NpcId);
                if (npc == null || !npc.IsAlive)
                {
                    player.CurrentNpcLock = null;
                    if (npc != null)
                    {
                        _npcManager.ReleaseEngagement(npc.Id, player.UserId);
                    }
                }
                else
                {
                    var distance = CalculateDistance(player.Latitude, player.Longitude, npc.Latitude, npc.Longitude);
                    if (distance > lockState.RangeMeters)
                    {
                        // Need to approach target: enqueue movement if not currently moving and not attack-locked
                        if (!player.IsMoving && (!player.AttackLockUntilUtc.HasValue || DateTime.UtcNow >= player.AttackLockUntilUtc.Value))
                        {
                            var waypoints = CalculateWaypoints(player.Latitude, player.Longitude, npc.Latitude, npc.Longitude);
                            if (waypoints.Count > 0)
                            {
                                player.MovementQueue.Clear();
                                foreach (var wp in waypoints)
                                {
                                    player.MovementQueue.Enqueue(wp);
                                }
                                player.IsMoving = true;
                                player.FinalTarget = new Position(npc.Latitude, npc.Longitude, 0);
                                player.TotalMovementSteps = waypoints.Count;
                            }
                        }
                    }
                    else
                    {
                        // In range: first attempt to reserve engagement if not already engaged by someone else
                        var engagedBy = _npcManager.GetEngagedUser(npc.Id);
                        if (engagedBy == null)
                        {
                            // Try to engage now that we are in range
                            var engaged = _npcManager.TryEngage(npc.Id, player.UserId);
                            if (!engaged)
                            {
                                // Someone else grabbed it at the same tick - cancel our lock
                                player.CurrentNpcLock = null;
                                continue;
                            }
                        }
                        else if (engagedBy != player.UserId)
                        {
                            // Another player is already engaged; cancel our lock and stop spacing/attacks
                            player.CurrentNpcLock = null;
                            continue;
                        }

                        // We are the engager (or engagement was already ours): perform attack if not moving and not on cooldown
                        if (!player.IsMoving && (!player.LastAttackUtc.HasValue || DateTime.UtcNow - player.LastAttackUtc.Value >= TimeSpan.FromMilliseconds(1800)))
                        {
                            using var scope = _scopeFactory.CreateScope();
                            var mediator = scope.ServiceProvider.GetRequiredService<IMediator>();
                            _ = mediator.Send(new AttackNpcCommand(player.UserId, lockState.NpcId));
                        }
                    }
                }
            }

            // Reset combat state if no recent activity
            if (player.InCombat && DateTime.UtcNow - player.LastMove > TimeSpan.FromSeconds(10))
            {
                player.InCombat = false;
                player.HasUnsavedChanges = true;
            }
        }
    }

    /// <summary>
    /// Server-side enforcement that NPC and engaged player face each other and maintain separation ring.
    /// </summary>
    private void EnforceEngagementSpacingAndFacing()
    {
        // Maintain naming for clarity of rules
        const double minDistance = 5.0; // meters
        const double maxDistance = 10.0; // meters
        _ = minDistance; // silence analyzer (future rule refinements may use)
        _ = maxDistance;

        var players = _activePlayerManager.GetAllPlayers().ToList();
        foreach (var player in players)
        {
            var lockState = player.CurrentNpcLock;
            if (lockState == null) continue;
            var npc = _npcManager.Get(lockState.NpcId);
            if (npc == null || !npc.IsAlive) continue;

            var engagedBy = _npcManager.GetEngagedUser(npc.Id);
            var isEngagedByThisPlayer = engagedBy == player.UserId;
            var isEngagedByOther = engagedBy != null && engagedBy != player.UserId;
            if (isEngagedByOther) continue; // do not move NPC relative to non-engager

            var distance = CalculateDistance(player.Latitude, player.Longitude, npc.Latitude, npc.Longitude);

            // Compute bearing helper
            double Bearing(double lat1, double lng1, double lat2, double lng2)
            {
                var dLng = ToRadians(lng2 - lng1);
                var y = Math.Sin(dLng) * Math.Cos(ToRadians(lat2));
                var x = Math.Cos(ToRadians(lat1)) * Math.Sin(ToRadians(lat2)) -
                        Math.Sin(ToRadians(lat1)) * Math.Cos(ToRadians(lat2)) * Math.Cos(dLng);
                var brng = Math.Atan2(y, x) * 180.0 / Math.PI; // degrees
                return (brng + 360.0) % 360.0;
            }

            // Only broadcast facing when actually engaged by this player
            if (isEngagedByThisPlayer)
            {
                var npcFacing = Bearing(npc.Latitude, npc.Longitude, player.Latitude, player.Longitude);
                var playerFacing = Bearing(player.Latitude, player.Longitude, npc.Latitude, npc.Longitude);

                _ = _hubContext.Clients.Group("GameWorld").SendAsync("EntityRotated", new
                {
                    EntityType = "npc",
                    Id = npc.Id,
                    FacingDegrees = npcFacing
                });

                _ = _hubContext.Clients.Group("GameWorld").SendAsync("EntityRotated", new
                {
                    EntityType = "player",
                    Id = player.UserId,
                    FacingDegrees = playerFacing
                });
            }
        }
    }

    /// <summary>
    /// NPC attacks against engaged player and simple player death/respawn flow.
    /// </summary>
    private void ProcessNpcAttacksAndDeaths()
    {
        const double meleeMax = 3.0;
        var players = _activePlayerManager.GetAllPlayers().ToList();
        foreach (var player in players)
        {
            var lockState = player.CurrentNpcLock;
            if (lockState == null) continue;
            var npc = _npcManager.Get(lockState.NpcId);
            if (npc == null || !npc.IsAlive) continue;

            // Only if this player is the engager
            var engagedBy = _npcManager.GetEngagedUser(npc.Id);
            if (engagedBy != player.UserId) continue;

            var distance = CalculateDistance(player.Latitude, player.Longitude, npc.Latitude, npc.Longitude);
            if (distance <= meleeMax)
            {
                var cdOk = !npc.LastAttackUtc.HasValue || DateTime.UtcNow - npc.LastAttackUtc.Value >= TimeSpan.FromMilliseconds(npc.AttackCooldownMs);
                if (cdOk)
                {
                    // Use same RNG pattern as player attacks: hitChance, damage 0..max
                    var attackerLevel = 1; // MVP constant; later per-NPC
                    var defenderDef = 1;   // MVP constant; later per-player stat
                    var hitChance = Math.Clamp(0.5 + (attackerLevel - defenderDef) * 0.02, 0.2, 0.85);
                    var hit = Random.Shared.NextDouble() < hitChance;
                    var maxHit = Math.Max(0, npc.MaxDamage);
                    var damage = hit ? Random.Shared.Next(0, maxHit + 1) : 0;
                    player.HitPoints = Math.Max(0, player.HitPoints - damage);
                    npc.LastAttackUtc = DateTime.UtcNow;

                    // Broadcast combat action and updated player stats
                    _ = _hubContext.Clients.Group("GameWorld").SendAsync("CombatAction", new
                    {
                        AttackerId = npc.Id,
                        TargetId = player.UserId,
                        Damage = damage,
                        TargetPosition = new { Latitude = player.Latitude, Longitude = player.Longitude }
                    });

                    // Send stats only to the specific player who got damaged
                    using var scope = _scopeFactory.CreateScope();
                    var spatialBroadcast = scope.ServiceProvider.GetRequiredService<SpatialBroadcastService>();
                    _ = spatialBroadcast.SendPlayerStatsToPlayer(player.UserId, player.HitPoints, player.MaxHitPoints);

                    // Handle death -> quick respawn
                    if (player.HitPoints <= 0)
                    {
                        var mediator = scope.ServiceProvider.GetRequiredService<IMediator>();
                        _ = mediator.Send(new PlayerDiedCommand(player.UserId, "npc"));
                    }
                }
            }
        }
    }

    // Reuse movement waypoint logic (5m steps) similar to MovePlayerCommand
    private static List<Position> CalculateWaypoints(double fromLat, double fromLng, double toLat, double toLng, double stepMeters = 5.0)
    {
        var waypoints = new List<Position>();
        var totalDistance = CalculateDistance(fromLat, fromLng, toLat, toLng);
        var metersPerStep = Math.Max(0.1, stepMeters);
        var steps = Math.Max(1, (int)Math.Ceiling(totalDistance / metersPerStep));
        for (int i = 1; i <= steps; i++)
        {
            var progress = (double)i / steps;
            var lat = fromLat + (toLat - fromLat) * progress;
            var lng = fromLng + (toLng - fromLng) * progress;
            waypoints.Add(new Position(lat, lng, 0));
        }
        return waypoints;
    }

    private static (double lat, double lng) GenerateRandomNearbyTarget(double fromLat, double fromLng, double radiusMeters)
    {
        // Random bearing and distance within radius
        var bearing = Random.Shared.NextDouble() * 2 * Math.PI;
        var distance = Random.Shared.NextDouble() * radiusMeters;

        // Convert meters to degrees (approx)
        const double metersPerDegLat = 110540.0;
        const double metersPerDegLng = 111320.0;

        var dLat = distance * Math.Cos(bearing) / metersPerDegLat;
        var dLng = distance * Math.Sin(bearing) / metersPerDegLng;

        return (fromLat + dLat, fromLng + dLng);
    }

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

    /// <summary>
    /// Process world objects, NPCs, etc. - in memory
    /// </summary>
    private void ProcessGameWorld()
    {
        var respawned = _npcManager.ProcessRespawns();
        foreach (var npc in respawned)
        {
            _ = _hubContext.Clients.Group("GameWorld").SendAsync("NpcSpawned", new
            {
                Id = npc.Id,
                Type = npc.Type.ToString(),
                Latitude = npc.Latitude,
                Longitude = npc.Longitude,
                Altitude = 0,
                HitPoints = npc.HitPoints,
                MaxHitPoints = npc.MaxHitPoints
            });
        }

        // Simple natural NPC wandering
        foreach (var npc in _npcManager.GetAll())
        {
            if (!npc.IsAlive) continue;
            if (!npc.ShouldMove) continue;
            if (npc.IsInCombat(TimeSpan.FromSeconds(10)))
            {
                // Immediately stop any ongoing wandering movement while in combat
                if (npc.IsMoving || npc.MovementQueue.Any())
                {
                    npc.MovementQueue.Clear();
                    npc.IsMoving = false;
                    npc.FinalTarget = null;
                    npc.TotalMovementSteps = 0;
                }
                continue;
            }

            // Occasionally pick a new random target when idle
            if (!npc.IsMoving && !npc.MovementQueue.Any())
            {
                if (Random.Shared.NextDouble() < 0.10) // ~10% chance per tick
                {
                    var (targetLat, targetLng) = GenerateRandomNearbyTarget(npc.Latitude, npc.Longitude, 30);
                    var waypoints = CalculateWaypoints(npc.Latitude, npc.Longitude, targetLat, targetLng, 1.0);
                    if (waypoints.Count > 0)
                    {
                        npc.MovementQueue.Clear();
                        foreach (var wp in waypoints)
                        {
                            npc.MovementQueue.Enqueue(wp);
                        }
                        npc.IsMoving = true;
                        npc.FinalTarget = new Position(targetLat, targetLng, 0);
                        npc.TotalMovementSteps = waypoints.Count;
                    }
                }
            }

            // Step NPC movement on tick
            if (npc.IsMoving && npc.MovementQueue.Any())
            {
                if (DateTime.UtcNow - npc.LastMovementStep >= _tickRate * 2)
                {
                    var next = npc.MovementQueue.Dequeue();
                    npc.MoveTo(next.Latitude, next.Longitude, next.Altitude);
                    npc.LastMovementStep = DateTime.UtcNow;

                    // Determine if this was the final step
                    var finished = !npc.MovementQueue.Any();
                    if (finished)
                    {
                        npc.IsMoving = false;
                        npc.FinalTarget = null;
                        npc.TotalMovementSteps = 0;
                    }

                    // Broadcast to all clients (include accurate IsMoving state)
                    _ = _hubContext.Clients.Group("GameWorld").SendAsync("NpcMoved", new
                    {
                        Id = npc.Id,
                        Type = npc.Type.ToString(),
                        Latitude = npc.Latitude,
                        Longitude = npc.Longitude,
                        Altitude = 0,
                        IsMoving = npc.IsMoving,
                        TotalMovementSteps = npc.TotalMovementSteps
                    });
                }
            }
        }
    }

    /// <summary>
    /// Batch save only changed players to DB - performance optimization
    /// </summary>
    private async Task BatchSaveActivePlayers(ApplicationDbContext context)
    {
        var playersToSave = _activePlayerManager.GetPlayersWithChanges().ToList();
        
        if (!playersToSave.Any()) return;

        foreach (var activePlayer in playersToSave)
        {
            var dbPlayer = await context.Players.FirstOrDefaultAsync(p => p.UserId == activePlayer.UserId);
            if (dbPlayer != null)
            {
                // Sync memory → database
                dbPlayer.Latitude = activePlayer.Latitude;
                dbPlayer.Longitude = activePlayer.Longitude;
                dbPlayer.Altitude = activePlayer.Altitude;
                dbPlayer.HitPoints = activePlayer.HitPoints;
                dbPlayer.AttackLevel = activePlayer.AttackLevel;
                dbPlayer.AttackXP = activePlayer.AttackXP;
                dbPlayer.StrengthLevel = activePlayer.StrengthLevel;
                dbPlayer.StrengthXP = activePlayer.StrengthXP;
                dbPlayer.DefenceLevel = activePlayer.DefenceLevel;
                dbPlayer.DefenceXP = activePlayer.DefenceXP;
                dbPlayer.LastActive = activePlayer.LastActive;
                dbPlayer.CharacterConfigJson = activePlayer.CharacterConfig.ToJson();
                dbPlayer.FishingLevel = activePlayer.FishingLevel;
                dbPlayer.FishingXP = activePlayer.FishingXP;
                dbPlayer.InventoryJson = System.Text.Json.JsonSerializer.Serialize(activePlayer.Inventory);
                
                // Mark as saved
                _activePlayerManager.MarkPlayerSaved(activePlayer.UserId);
            }
        }
        
        await context.SaveChangesAsync();
        _logger.LogInformation("💾 Batch saved {Count} changed players", playersToSave.Count);
    }

    /// <summary>
    /// Full save all active players - like the Java mass save
    /// </summary>
    private async Task FullSaveAllPlayers(ApplicationDbContext context)
    {
        var activePlayers = _activePlayerManager.GetAllPlayers().ToList();
        
        foreach (var activePlayer in activePlayers)
        {
            var dbPlayer = await context.Players.FirstOrDefaultAsync(p => p.UserId == activePlayer.UserId);
            if (dbPlayer != null)
            {
                // Full sync
                dbPlayer.Latitude = activePlayer.Latitude;
                dbPlayer.Longitude = activePlayer.Longitude;
                dbPlayer.Altitude = activePlayer.Altitude;
                dbPlayer.HitPoints = activePlayer.HitPoints;
                dbPlayer.MaxHitPoints = activePlayer.MaxHitPoints;
                dbPlayer.LastActive = activePlayer.LastActive;
                dbPlayer.LastSaved = DateTime.UtcNow;
                dbPlayer.CharacterConfigJson = activePlayer.CharacterConfig.ToJson();
                dbPlayer.AttackLevel = activePlayer.AttackLevel;
                dbPlayer.AttackXP = activePlayer.AttackXP;
                dbPlayer.StrengthLevel = activePlayer.StrengthLevel;
                dbPlayer.StrengthXP = activePlayer.StrengthXP;
                dbPlayer.DefenceLevel = activePlayer.DefenceLevel;
                dbPlayer.DefenceXP = activePlayer.DefenceXP;
                dbPlayer.FishingLevel = activePlayer.FishingLevel;
                dbPlayer.FishingXP = activePlayer.FishingXP;
                dbPlayer.InventoryJson = System.Text.Json.JsonSerializer.Serialize(activePlayer.Inventory);
                
                // Mark as saved
                _activePlayerManager.MarkPlayerSaved(activePlayer.UserId);
            }
        }

        if (activePlayers.Any())
        {
            await context.SaveChangesAsync();
            _logger.LogInformation("💾 Full auto-saved {Count} active players", activePlayers.Count);
        }
    }
}