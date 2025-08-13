using MediatR;
using Microsoft.EntityFrameworkCore;
using Source.Features.Game.Models;
using Source.Features.Game.Services;
using Source.Infrastructure;
using Source.Shared.CQRS;
using Source.Shared.Results;

namespace Source.Features.Game.Commands;

/// <summary>
/// Command to join the game world - like connecting to RSPS
/// </summary>
public record JoinGameCommand(
    string UserId,
    string PlayerName,
    string ConnectionId
) : ICommand<Result<Player>>;

/// <summary>
/// Handler for joining the game world
/// </summary>
public class JoinGameCommandHandler : ICommandHandler<JoinGameCommand, Result<Player>>
{
    private readonly ApplicationDbContext _context;
    private readonly ActivePlayerManager _activePlayerManager;
    private readonly SpatialBroadcastService _spatialBroadcast;
    private readonly ILogger<JoinGameCommandHandler> _logger;

    public JoinGameCommandHandler(
        ApplicationDbContext context,
        ActivePlayerManager activePlayerManager,
        SpatialBroadcastService spatialBroadcast,
        ILogger<JoinGameCommandHandler> logger)
    {
        _context = context;
        _activePlayerManager = activePlayerManager;
        _spatialBroadcast = spatialBroadcast;
        _logger = logger;
    }

    public async Task<Result<Player>> Handle(JoinGameCommand request, CancellationToken cancellationToken)
    {
        try
        {
            _logger.LogInformation("🎯 JoinGameCommand received - UserId: {UserId}, PlayerName: {PlayerName}, ConnectionId: {ConnectionId}", 
                request.UserId, request.PlayerName, request.ConnectionId);

            // Validate input
            if (string.IsNullOrWhiteSpace(request.UserId))
                return Result.Failure<Player>("User ID is required");

            if (string.IsNullOrWhiteSpace(request.PlayerName) || request.PlayerName.Length > 20)
                return Result.Failure<Player>("Invalid player name");

            // Check if player already exists
            var existingPlayer = await _context.Players
                .FirstOrDefaultAsync(p => p.UserId == request.UserId, cancellationToken);

            if (existingPlayer != null)
            {
                // Update existing player
                existingPlayer.PlayerName = request.PlayerName.Trim();
                existingPlayer.IsOnline = true;
                existingPlayer.ConnectionId = request.ConnectionId;
                existingPlayer.LastActive = DateTime.UtcNow;

                await _context.SaveChangesAsync(cancellationToken);

                _logger.LogInformation("🔄 Existing player reconnected: {PlayerName} ({UserId})", 
                    existingPlayer.PlayerName, request.UserId);

                // 🚀 Add back to active memory
                _activePlayerManager.AddPlayer(request.UserId, request.ConnectionId, existingPlayer);

                // Add to spatial SignalR groups
                await _spatialBroadcast.AddPlayerToRegion(request.ConnectionId, existingPlayer.Latitude, existingPlayer.Longitude);

                // Broadcast reconnection to nearby players
                await _spatialBroadcast.BroadcastPlayerJoined(request.UserId);

                return Result.Success(existingPlayer);
            }

            // Create new player with Central Park spawn and default character config
            var newPlayer = new Player
            {
                Id = Guid.NewGuid(),
                UserId = request.UserId,
                PlayerName = request.PlayerName.Trim(),
                Latitude = 40.7829, // Central Park Bethesda Fountain
                Longitude = -73.9654,
                Altitude = 0,
                HitPoints = 10,
                MaxHitPoints = 10,
                CharacterConfigJson = CharacterConfig.Default.ToJson(), // Default appearance
                IsOnline = true,
                ConnectionId = request.ConnectionId,
                LastActive = DateTime.UtcNow,
                CreatedAt = DateTime.UtcNow,
                LastSaved = DateTime.UtcNow
            };

            _context.Players.Add(newPlayer);
            await _context.SaveChangesAsync(cancellationToken);

            _logger.LogInformation("✨ New player created: {PlayerName} ({UserId}) at ({Lat:F6}, {Lng:F6})", 
                newPlayer.PlayerName, request.UserId, newPlayer.Latitude, newPlayer.Longitude);

            // 🚀 Add to active memory for real-time gameplay
            _activePlayerManager.AddPlayer(request.UserId, request.ConnectionId, newPlayer);

            // Add to spatial SignalR groups
            await _spatialBroadcast.AddPlayerToRegion(request.ConnectionId, newPlayer.Latitude, newPlayer.Longitude);

            // Broadcast to nearby players
            await _spatialBroadcast.BroadcastPlayerJoined(request.UserId);

            return Result.Success(newPlayer);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "❌ Failed to join game for user {UserId}", request.UserId);
            return Result.Failure<Player>("Failed to join game");
        }
    }
}