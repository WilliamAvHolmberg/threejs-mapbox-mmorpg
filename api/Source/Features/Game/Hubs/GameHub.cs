using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using MediatR;
using Source.Features.Game.Commands;
using Source.Features.Game.Models;
using Source.Features.Game.Services;
using Source.Infrastructure;
using Source.Features.Game.Fishing.Services;
using Source.Features.Game.Fishing.Models;
using Source.Features.Game.Inventory.Services;
using Microsoft.EntityFrameworkCore;

namespace Source.Features.Game.Hubs;

/// <summary>
/// SignalR Hub for real-time game functionality
/// Replaces the entire Java packet system with modern WebSocket communication
/// </summary>
[Authorize] // Requires JWT auth - uses our existing auth system!
public class GameHub : Hub
{
    private readonly ILogger<GameHub> _logger;
    private readonly IMediator _mediator;
    private readonly ApplicationDbContext _context;
    private readonly ActivePlayerManager _activePlayerManager;
    private readonly SpatialBroadcastService _spatialBroadcastService;
    private readonly NpcManager _npcManager;
    private readonly FishingManager _fishingManager;
    private readonly InventoryService _inventoryService;

    public GameHub(ILogger<GameHub> logger, IMediator mediator, ApplicationDbContext context, ActivePlayerManager activePlayerManager, SpatialBroadcastService spatialBroadcastService, NpcManager npcManager, FishingManager fishingManager, InventoryService inventoryService)
    {
        _logger = logger;
        _mediator = mediator;
        _context = context;
        _activePlayerManager = activePlayerManager;
        _spatialBroadcastService = spatialBroadcastService;
        _npcManager = npcManager;
        _fishingManager = fishingManager;
        _inventoryService = inventoryService;
    }

    public override async Task OnConnectedAsync()
    {
        // Debug-only diagnostics; avoid logging PII/claims in production
        _logger.LogDebug("SignalR connection - ConnectionId: {ConnectionId}, IsAuthenticated: {IsAuth}", Context.ConnectionId, Context.User?.Identity?.IsAuthenticated ?? false);

        var userId = Context.User?.FindFirst("sub")?.Value; // JWT user ID

        // Try alternative claim types (we know NameIdentifier works)
        if (userId == null)
        {
            userId = Context.User?.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value;
            _logger.LogInformation("🔍 Using ClaimTypes.NameIdentifier: {UserId}", userId ?? "NULL");
        }

        if (userId == null)
        {
            _logger.LogWarning("🚫 Unauthorized connection attempt: {ConnectionId} - No valid user ID found in any claim", Context.ConnectionId);
            Context.Abort();
            return;
        }

        _logger.LogInformation("🎮 Player connected: {UserId} (Connection: {ConnectionId})", userId, Context.ConnectionId);

        // Add to game group for broadcasts
        await Groups.AddToGroupAsync(Context.ConnectionId, "GameWorld");

        await base.OnConnectedAsync();
    }

    public override async Task OnDisconnectedAsync(Exception? exception)
    {
        // 🔍 Console logging for disconnect debugging
        Console.WriteLine($"🚪 SignalR DISCONNECT - ConnectionId: {Context.ConnectionId}");
        if (exception != null)
        {
            Console.WriteLine($"❌ Disconnect Exception: {exception.Message}");
        }

        var userId = Context.User?.FindFirst("sub")?.Value;

        // Try NameIdentifier if sub doesn't exist (like other methods)
        if (userId == null)
        {
            userId = Context.User?.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value;
            Console.WriteLine($"🔍 OnDisconnectedAsync - Using NameIdentifier claim: {userId ?? "NULL"}");
        }

        if (userId != null)
        {
            Console.WriteLine($"🚪 Player disconnecting - UserId: {userId}");
            _logger.LogInformation("🚪 Player disconnected: {UserId}", userId);

            // 🎯 CRITICAL: Get active player data BEFORE removing from memory
            var activePlayer = _activePlayerManager.GetPlayer(userId);

            if (activePlayer != null)
            {
                Console.WriteLine($"💾 Saving active player data before disconnect: {activePlayer.PlayerName}");
                _logger.LogInformation("💾 Saving active player {PlayerName} before disconnect", activePlayer.PlayerName);

                // Get database player and sync from active memory
                var player = await _context.Players.FirstOrDefaultAsync(p => p.UserId == userId);
                if (player != null)
                {
                    // 🚀 Sync active memory → database (critical for save on disconnect!)
                    player.Latitude = activePlayer.Latitude;
                    player.Longitude = activePlayer.Longitude;
                    player.Altitude = activePlayer.Altitude;
                    player.HitPoints = activePlayer.HitPoints;
                    player.MaxHitPoints = activePlayer.MaxHitPoints;
                    player.IsOnline = false;
                    player.ConnectionId = null;
                    player.LastActive = DateTime.UtcNow;
                    player.LastSaved = DateTime.UtcNow;
                    player.CharacterConfigJson = activePlayer.CharacterConfig.ToJson();
                    player.FishingLevel = activePlayer.FishingLevel;
                    player.FishingXP = activePlayer.FishingXP;
                    player.InventoryJson = System.Text.Json.JsonSerializer.Serialize(activePlayer.Inventory);

                    await _context.SaveChangesAsync();
                    Console.WriteLine($"✅ Player data saved to database: {player.PlayerName}");
                    _logger.LogInformation("✅ Player data saved: {PlayerName} at ({Lat:F6}, {Lng:F6})",
                        player.PlayerName, player.Latitude, player.Longitude);

                    // Notify other players about disconnection
                    await Clients.Group("GameWorld").SendAsync("PlayerLeft", new
                    {
                        PlayerId = userId,
                        PlayerName = player.PlayerName
                    });

                    Console.WriteLine($"📢 Broadcasted PlayerLeft for: {player.PlayerName}");
                }

                // 🚪 NOW remove from active memory after saving
                _activePlayerManager.RemovePlayer(userId);
                Console.WriteLine($"🗑️ Removed from active memory: {activePlayer.PlayerName}");
            }
            else
            {
                Console.WriteLine($"⚠️ No active player found for userId: {userId}");

                // Fallback: Just mark database player as offline
                var player = await _context.Players.FirstOrDefaultAsync(p => p.UserId == userId);
                if (player != null)
                {
                    player.IsOnline = false;
                    player.ConnectionId = null;
                    player.LastActive = DateTime.UtcNow;
                    await _context.SaveChangesAsync();

                    Console.WriteLine($"✅ Fallback: Marked database player offline: {player.PlayerName}");
                }
            }
        }
        else
        {
            Console.WriteLine("❌ OnDisconnectedAsync - No userId found in claims");
        }

        await base.OnDisconnectedAsync(exception);
        Console.WriteLine("🔌 SignalR disconnect completed");
    }

    /// <summary>
    /// Join the game world - like logging into the RSPS
    /// </summary>
    public async Task JoinGame(string playerName)
    {
        _logger.LogInformation("🎯 JoinGame called with playerName: {PlayerName}", playerName);

        var userId = Context.User?.FindFirst("sub")?.Value;

        // Try NameIdentifier if sub doesn't exist (like in SendProximityChat)
        if (userId == null)
        {
            userId = Context.User?.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value;
            _logger.LogInformation("🔍 JoinGame - Using NameIdentifier claim: {UserId}", userId ?? "NULL");
        }

        if (userId == null)
        {
            _logger.LogWarning("❌ JoinGame - No userId found in claims");
            return;
        }

        if (string.IsNullOrWhiteSpace(playerName) || playerName.Length > 20)
        {
            _logger.LogWarning("❌ JoinGame - Invalid player name: '{PlayerName}' (Length: {Length})", playerName, playerName?.Length ?? 0);
            await Clients.Caller.SendAsync("Error", "Invalid player name");
            return;
        }

        _logger.LogInformation("✅ JoinGame - Valid player name: '{PlayerName}' (Length: {Length})", playerName, playerName.Length);

        // Use CQRS command to join game
        var command = new JoinGameCommand(userId, playerName, Context.ConnectionId);
        var result = await _mediator.Send(command);

        if (result.IsFailure)
        {
            await Clients.Caller.SendAsync("Error", result.Error);
            return;
        }

        var player = result.Value;

        _logger.LogInformation("✅ Player joined game: {PlayerName} at ({Lat:F6}, {Lng:F6})",
            player.PlayerName, player.Latitude, player.Longitude);

        // Get or create character config
        var characterConfig = CharacterConfig.FromJson(player.CharacterConfigJson);

        // Send welcome data to player including character config
        await Clients.Caller.SendAsync("GameJoined", new
        {
            PlayerId = player.UserId,
            PlayerName = player.PlayerName,
            Latitude = player.Latitude,
            Longitude = player.Longitude,
            Altitude = player.Altitude,
            HitPoints = player.HitPoints,
            MaxHitPoints = player.MaxHitPoints,
            // Send per-instance array for non-stacked rendering
            Inventory = (_activePlayerManager.GetPlayer(userId)?.Inventory ?? new List<string>())
                .Select(k => new { Item = k, Quantity = 1 }).ToList(),
            CharacterConfig = new
            {
                SkinTone = characterConfig.SkinTone,
                HairStyle = characterConfig.HairStyle,
                HairColor = characterConfig.HairColor,
                ShirtColor = characterConfig.ShirtColor,
                PantsColor = characterConfig.PantsColor
            }
        });

        // Auto-send fishing spots after join so client can render immediately
        var spotsResult = await _mediator.Send(new Source.Features.Game.Fishing.Queries.GetFishingSpotsQuery());
        if (spotsResult.IsSuccess)
        {
            await Clients.Caller.SendAsync("FishingSpots", spotsResult.Value.Spots);
        }

        // 🎯 CRITICAL: Send all nearby active players to new joiner for immediate world state
        await _spatialBroadcastService.SendNearbyPlayersToNewJoiner(player.UserId);

        // Ensure NPCs seeded, then send nearby NPCs to the new joiner immediately
        _npcManager.SeedIfEmpty();
        var nearbyNpcs = _npcManager.GetInRange(player.Latitude, player.Longitude, 1000)
            .Where(n => n.IsAlive);
        foreach (var npc in nearbyNpcs)
        {
            await Clients.Caller.SendAsync("NpcSpawned", new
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

        // Player join broadcast is handled in the command handler via SpatialBroadcastService
        // Only nearby players get notified, not everyone!
    }

    // === Real-time Fishing & Inventory ===
    public async Task GetFishingSpots()
    {
        var result = await _mediator.Send(new Source.Features.Game.Fishing.Queries.GetFishingSpotsQuery());
        if (result.IsFailure)
        {
            await Clients.Caller.SendAsync("Error", result.Error);
            return;
        }
        await Clients.Caller.SendAsync("FishingSpots", result.Value.Spots);
    }

    public async Task StartFishing(string spotId)
    {
        var userId = Context.User?.FindFirst("sub")?.Value
            ?? Context.User?.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value;
        if (userId == null) { await Clients.Caller.SendAsync("Error", "Unauthorized"); return; }
        if (!Guid.TryParse(spotId, out var spotGuid)) { await Clients.Caller.SendAsync("Error", "Invalid spot id"); return; }

        // If too far, set a fishing lock to approach the spot first
        var player = _activePlayerManager.GetPlayer(userId);
        if (player == null)
        {
            await Clients.Caller.SendAsync("Error", "Player not online");
            return;
        }
        if (!_fishingManager.TryGetSpot(spotGuid, out var spot) || spot == null)
        {
            await Clients.Caller.SendAsync("Error", "Spot not found");
            return;
        }
        // If out of range, create approach lock and return (tick loop will handle movement)
        if (!_fishingManager.IsInRange(spot, player.Latitude, player.Longitude))
        {
            player.CurrentFishingLock = new ActivePlayerManager.ActivePlayer.FishingLock
            {
                SpotId = spotGuid,
                TargetLatitude = spot.Latitude,
                TargetLongitude = spot.Longitude,
                RangeMeters = Math.Max(3, spot.RadiusMeters - 1)
            };
            return;
        }

        // Already in range – start session immediately
        var result = await _mediator.Send(new Source.Features.Game.Fishing.Commands.StartFishingCommand(userId, spotGuid));
        if (result.IsFailure)
        {
            await Clients.Caller.SendAsync("Error", result.Error);
            return;
        }
        // Broadcast confirmation to all players (tick loop will emit results later)
        await Clients.Group("GameWorld").SendAsync("PlayerStartedFishing", new { PlayerId = userId, SpotId = spotGuid, SpotLatitude = spot.Latitude, SpotLongitude = spot.Longitude });
    }

    public async Task StopFishing()
    {
        var userId = Context.User?.FindFirst("sub")?.Value
            ?? Context.User?.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value;
        if (userId == null) return;
        _fishingManager.StopSession(userId);
        await Clients.Group("GameWorld").SendAsync("PlayerStoppedFishing", new { PlayerId = userId, Reason = "manual" });
    }

    public async Task UseItem(string itemKey)
    {
        var userId = Context.User?.FindFirst("sub")?.Value
            ?? Context.User?.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value;
        if (userId == null) { await Clients.Caller.SendAsync("Error", "Unauthorized"); return; }
        var result = await _mediator.Send(new Source.Features.Game.Inventory.Commands.UseItemCommand(userId, itemKey));
        if (result.IsFailure || !result.Value.Success)
        {
            await Clients.Caller.SendAsync("Error", result.IsFailure ? result.Error : (result.Value.Error ?? "Cannot use item"));
            return;
        }

        var inv = await _inventoryService.GetInventory(userId, CancellationToken.None);
        var items = inv.Select(k => new { item = k, quantity = 1 }).ToList();
        await Clients.Caller.SendAsync("InventoryUpdated", items);
        await Clients.Caller.SendAsync("PlayerStatsChanged", new { PlayerId = userId, HitPoints = _activePlayerManager.GetPlayer(userId)?.HitPoints, MaxHitPoints = _activePlayerManager.GetPlayer(userId)?.MaxHitPoints });
        await Clients.Caller.SendAsync("ItemUsed", new { Item = itemKey, Healed = result.Value.Healed });
    }

    /// <summary>
    /// Attack an NPC by id (player-initiated)
    /// </summary>
    public async Task AttackNpc(string npcId)
    {
        var userId = Context.User?.FindFirst("sub")?.Value
            ?? Context.User?.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value;
        if (userId == null)
        {
            await Clients.Caller.SendAsync("Error", "Unauthorized");
            return;
        }
        if (!Guid.TryParse(npcId, out var npcGuid))
        {
            await Clients.Caller.SendAsync("Error", "Invalid NPC id");
            return;
        }
        var cmd = new AttackNpcCommand(userId, npcGuid);
        var result = await _mediator.Send(cmd);
        if (result.IsFailure)
        {
            await Clients.Caller.SendAsync("Error", result.Error);
        }
    }

    /// <summary>
    /// Lock onto an NPC: server will auto-approach until in range, then attack
    /// </summary>
    public async Task LockNpc(string npcId, double desiredRangeMeters = 3)
    {
        var userId = Context.User?.FindFirst("sub")?.Value
            ?? Context.User?.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value;
        if (userId == null)
        {
            await Clients.Caller.SendAsync("Error", "Unauthorized");
            return;
        }
        if (!Guid.TryParse(npcId, out var npcGuid))
        {
            await Clients.Caller.SendAsync("Error", "Invalid NPC id");
            return;
        }
        var player = _activePlayerManager.GetPlayer(userId);
        if (player == null)
        {
            await Clients.Caller.SendAsync("Error", "Player not online");
            return;
        }
        // If NPC doesn't exist or already dead, instruct client to remove it immediately
        var npc = _npcManager.Get(npcGuid);
        if (npc == null || !npc.IsAlive)
        {
            await Clients.Caller.SendAsync("NpcDied", new
            {
                Id = npcGuid,
                Type = npc?.Type.ToString() ?? "Unknown"
            });
            return;
        }
        // If already engaged by another player, don't even start approaching
        if (_npcManager.IsEngaged(npcGuid) && _npcManager.GetEngagedUser(npcGuid) != userId)
        {
            await Clients.Caller.SendAsync("Error", "NPC is already in combat");
            return;
        }

        // Do NOT reserve engagement here. Only set an approach lock.
        // Engagement will be attempted server-side once the player is within range.
        player.CurrentNpcLock = new ActivePlayerManager.ActivePlayer.NpcLock
        {
            NpcId = npcGuid,
            RangeMeters = Math.Clamp(desiredRangeMeters, 2, 10),
            StartedAtUtc = DateTime.UtcNow
        };
    }

    /// <summary>
    /// Cancel current lock (optional)
    /// </summary>
    public async Task CancelLock()
    {
        var userId = Context.User?.FindFirst("sub")?.Value
            ?? Context.User?.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value;
        if (userId == null) return;
        var player = _activePlayerManager.GetPlayer(userId);
        if (player == null) return;
        if (player.CurrentNpcLock != null)
        {
            _npcManager.ReleaseEngagement(player.CurrentNpcLock.NpcId, userId);
            player.CurrentNpcLock = null;
        }
    }

    /// <summary>
    /// Move player - replaces Walking.java packet handler
    /// Now uses real-world coordinates!
    /// </summary>
    public async Task MoveTo(double latitude, double longitude, double altitude = 0)
    {
        _logger.LogInformation("🎯 MoveTo called - Lat: {Lat:F6}, Lng: {Lng:F6}, Alt: {Alt}", latitude, longitude, altitude);

        var userId = Context.User?.FindFirst("sub")?.Value;

        // Try NameIdentifier if sub doesn't exist (like other methods)
        if (userId == null)
        {
            userId = Context.User?.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value;
            _logger.LogInformation("🔍 MoveTo - Using NameIdentifier claim: {UserId}", userId ?? "NULL");
        }

        if (userId == null)
        {
            _logger.LogWarning("❌ MoveTo - No userId found in claims");
            return;
        }

        _logger.LogInformation("📤 Sending move command - UserId: {UserId}, Lat: {Lat:F6}, Lng: {Lng:F6}", userId, latitude, longitude);

        // Stop fishing when player moves (clicks away)
        _fishingManager.StopSession(userId);
        await Clients.Group("GameWorld").SendAsync("PlayerStoppedFishing", new { PlayerId = userId, Reason = "moved" });

        // Use CQRS command to move player with real coordinates
        var command = new MovePlayerCommand(userId, latitude, longitude, altitude);
        var result = await _mediator.Send(command);

        _logger.LogInformation("📬 Move command result - Success: {IsSuccess}, Error: {Error}",
            result.IsSuccess, result.IsFailure ? result.Error : "None");

        if (result.IsFailure)
        {
            _logger.LogError("❌ Move command failed: {Error}", result.Error);
            await Clients.Caller.SendAsync("Error", result.Error);
            return;
        }

        _logger.LogInformation("✅ Player movement processed successfully");

        // Movement broadcast is handled in the command handler via SpatialBroadcastService
        // No need to broadcast here - only nearby players get the update!
    }

    /// <summary>
    /// Send ephemeral chat message - no DB storage, proximity-based!
    /// </summary>
    public async Task SendProximityChat(string message)
    {
        _logger.LogInformation("🎯 SendProximityChat called with message: {Message}", message);

        var userId = Context.User?.FindFirst("sub")?.Value;

        // Avoid logging claims/PII
        _logger.LogDebug("SendProximityChat invoked");

        // Try alternative claim types
        if (userId == null)
        {
            userId = Context.User?.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value;
            _logger.LogDebug("SendProximityChat - Using NameIdentifier fallback");
        }

        if (userId == null)
        {
            userId = Context.User?.FindFirst("id")?.Value;
            _logger.LogDebug("SendProximityChat - Using 'id' claim fallback");
        }

        if (userId == null)
        {
            _logger.LogWarning("❌ SendProximityChat - No userId found in claims");
            return;
        }

        if (string.IsNullOrWhiteSpace(message) || message.Length > 200)
        {
            _logger.LogWarning("❌ SendProximityChat - Invalid message: {MessageLength} chars", message?.Length ?? 0);
            await Clients.Caller.SendAsync("Error", "Invalid message");
            return;
        }

        _logger.LogInformation("📤 Sending chat command - UserId: {UserId}, Message: {Message}", userId, message);

        // Use ephemeral chat command - no database storage!
        var command = new SendEphemeralChatCommand(userId, message);
        var result = await _mediator.Send(command);

        _logger.LogInformation("📬 Chat command result - Success: {IsSuccess}, Error: {Error}",
            result.IsSuccess, result.IsFailure ? result.Error : "None");

        if (result.IsFailure)
        {
            _logger.LogError("❌ Chat command failed: {Error}", result.Error);
            await Clients.Caller.SendAsync("Error", result.Error);
            return;
        }

        _logger.LogInformation("✅ Chat message processed successfully");
        // Chat broadcast is handled in the command handler via SpatialBroadcastService
        // Only players within 100m hear the message!
    }

    /// <summary>
    /// Send GLOBAL chat message - persisted to DB, broadcast to all players
    /// </summary>
    public async Task SendGameChat(string message)
    {
        _logger.LogInformation("🎯 SendGameChat called with message: {Message}", message);

        var userId = Context.User?.FindFirst("sub")?.Value
            ?? Context.User?.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value;

        if (userId == null)
        {
            _logger.LogWarning("❌ SendGameChat - No userId found in claims");
            await Clients.Caller.SendAsync("Error", "Unauthorized");
            return;
        }

        // Persist and validate via CQRS command
        var result = await _mediator.Send(new SendGameChatCommand(userId, message));
        if (result.IsFailure)
        {
            _logger.LogError("❌ SendGameChat failed: {Error}", result.Error);
            await Clients.Caller.SendAsync("Error", result.Error);
            return;
        }

        var chat = result.Value;

        // Ensure Player navigation is present (handler loads it)
        var payload = new
        {
            Id = chat.Id,
            PlayerName = chat.Player.PlayerName,
            Message = chat.Message,
            Latitude = chat.Latitude,
            Longitude = chat.Longitude,
            Timestamp = chat.Timestamp
        };

        // Broadcast to everyone in the game world
        await Clients.Group("GameWorld").SendAsync("ChatMessage", payload);

        _logger.LogInformation("✅ Global chat broadcast from {Player}: {Message}", payload.PlayerName, payload.Message);
    }

    /// <summary>
    /// Update player's character appearance configuration
    /// Broadcasts to all players so they see the visual change
    /// </summary>
    public async Task UpdateCharacterConfig(UpdateCharacterConfigRequest request)
    {
        _logger.LogInformation("🎨 UpdateCharacterConfig called");

        var userId = Context.User?.FindFirst("sub")?.Value;

        // Try NameIdentifier if sub doesn't exist (consistent with other methods)
        if (userId == null)
        {
            userId = Context.User?.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value;
            _logger.LogInformation("🔍 UpdateCharacterConfig - Using NameIdentifier claim: {UserId}", userId ?? "NULL");
        }

        if (userId == null)
        {
            _logger.LogWarning("❌ UpdateCharacterConfig - No userId found in claims");
            return;
        }

        _logger.LogInformation("📤 Sending character config update - UserId: {UserId}", userId);

        // Use CQRS command to update character config
        var command = new UpdateCharacterConfigCommand(
            userId,
            request.SkinTone,
            request.HairStyle,
            request.HairColor,
            request.ShirtColor,
            request.PantsColor
        );
        var result = await _mediator.Send(command);

        _logger.LogInformation("📬 Character config command result - Success: {IsSuccess}, Error: {Error}",
            result.IsSuccess, result.IsFailure ? result.Error : "None");

        if (result.IsFailure)
        {
            _logger.LogError("❌ Character config update failed: {Error}", result.Error);
            await Clients.Caller.SendAsync("Error", result.Error);
            return;
        }

        _logger.LogInformation("✅ Character config updated successfully");



        // Use SpatialBroadcastService to handle the broadcast (consistent with other game events)
        await _spatialBroadcastService.BroadcastCharacterConfigUpdate(userId, result.Value.PlayerName, new
        {
            SkinTone = result.Value.CharacterConfig.SkinTone,
            HairStyle = result.Value.CharacterConfig.HairStyle,
            HairColor = result.Value.CharacterConfig.HairColor,
            ShirtColor = result.Value.CharacterConfig.ShirtColor,
            PantsColor = result.Value.CharacterConfig.PantsColor
        });

        _logger.LogInformation("📢 Broadcasted character config update for: {PlayerName}", result.Value.PlayerName);
    }
}