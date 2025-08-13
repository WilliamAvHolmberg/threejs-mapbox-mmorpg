using MediatR;
using Source.Features.Game.Services;
using Source.Shared.CQRS;
using Source.Shared.Results;

namespace Source.Features.Game.Commands;

/// <summary>
/// Command to send ephemeral chat message - NO database storage!
/// Like proximity chat in modern games
/// </summary>
public record SendEphemeralChatCommand(
    string UserId,
    string Message
) : ICommand<Result<bool>>;

/// <summary>
/// Handler for ephemeral chat messages - pure in-memory/real-time
/// </summary>
public class SendEphemeralChatCommandHandler : ICommandHandler<SendEphemeralChatCommand, Result<bool>>
{
    private readonly ActivePlayerManager _activePlayerManager;
    private readonly SpatialBroadcastService _spatialBroadcast;
    private readonly ILogger<SendEphemeralChatCommandHandler> _logger;

    public SendEphemeralChatCommandHandler(
        ActivePlayerManager activePlayerManager,
        SpatialBroadcastService spatialBroadcast,
        ILogger<SendEphemeralChatCommandHandler> logger)
    {
        _activePlayerManager = activePlayerManager;
        _spatialBroadcast = spatialBroadcast;
        _logger = logger;
    }

    public async Task<Result<bool>> Handle(SendEphemeralChatCommand request, CancellationToken cancellationToken)
    {
        try
        {
            // Validate input
            if (string.IsNullOrWhiteSpace(request.Message))
                return Result.Failure<bool>("Message cannot be empty");

            if (request.Message.Length > 200)
                return Result.Failure<bool>("Message too long (max 200 characters)");

            // 🚀 MEMORY-ONLY: Get player from active memory
            var activePlayer = _activePlayerManager.GetPlayer(request.UserId);
            _logger.LogInformation("🔍 Chat Debug - UserId: {UserId}, ActivePlayer: {IsFound}", 
                request.UserId, activePlayer != null ? "FOUND" : "NOT FOUND");
                
            if (activePlayer == null)
            {
                // Debug: List all active players
                var allPlayers = _activePlayerManager.GetAllPlayers().ToList();
                _logger.LogWarning("🔍 Active players in memory: {PlayerCount}, Players: {Players}", 
                    allPlayers.Count, string.Join(", ", allPlayers.Select(p => $"{p.UserId}:{p.PlayerName}")));
                return Result.Failure<bool>("Player not online in game world");
            }

            // 🎮 NO DATABASE STORAGE - just broadcast to nearby players!
            await _spatialBroadcast.BroadcastChatMessage(request.UserId, request.Message.Trim());

            _logger.LogInformation("💬 Proximity chat from {PlayerName}: {Message}", 
                activePlayer.PlayerName, request.Message);

            return Result.Success(true);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "❌ Failed to send chat for user {UserId}", request.UserId);
            return Result.Failure<bool>("Failed to send message");
        }
    }
}