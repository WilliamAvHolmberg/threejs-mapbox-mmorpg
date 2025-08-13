using MediatR;
using Microsoft.EntityFrameworkCore;
using Source.Features.Game.Models;
using Source.Infrastructure;
using Source.Shared.CQRS;
using Source.Shared.Results;

namespace Source.Features.Game.Commands;

/// <summary>
/// Command to send a game chat message - replaces Chat.java packet handler
/// </summary>
public record SendGameChatCommand(
    string UserId,
    string Message
) : ICommand<Result<GameChatMessage>>;

/// <summary>
/// Handler for sending game chat messages
/// </summary>
public class SendGameChatCommandHandler : ICommandHandler<SendGameChatCommand, Result<GameChatMessage>>
{
    private readonly ApplicationDbContext _context;
    private readonly ILogger<SendGameChatCommandHandler> _logger;

    public SendGameChatCommandHandler(
        ApplicationDbContext context,
        ILogger<SendGameChatCommandHandler> logger)
    {
        _context = context;
        _logger = logger;
    }

    public async Task<Result<GameChatMessage>> Handle(SendGameChatCommand request, CancellationToken cancellationToken)
    {
        try
        {
            // Validate input
            if (string.IsNullOrWhiteSpace(request.Message))
                return Result.Failure<GameChatMessage>("Message cannot be empty");

            if (request.Message.Length > 200)
                return Result.Failure<GameChatMessage>("Message too long (max 200 characters)");

            // Find the player
            var player = await _context.Players
                .FirstOrDefaultAsync(p => p.UserId == request.UserId && p.IsOnline, cancellationToken);

            if (player == null)
                return Result.Failure<GameChatMessage>("Player not found or not online");

            // Create chat message with player's current location
            var chatMessage = new GameChatMessage
            {
                Id = Guid.NewGuid(),
                // Use Player entity PK (Guid), not UserId (string)
                PlayerId = player.Id,
                Message = request.Message.Trim(),
                ChatType = "public", // Like RSPS public chat
                Latitude = player.Latitude,
                Longitude = player.Longitude,
                Altitude = player.Altitude,
                Timestamp = DateTime.UtcNow
            };

            _context.GameChatMessages.Add(chatMessage);
            await _context.SaveChangesAsync(cancellationToken);

            // Load the player reference for the response
            await _context.Entry(chatMessage)
                .Reference(c => c.Player)
                .LoadAsync(cancellationToken);

            _logger.LogInformation("💬 Game chat from {PlayerName}: {Message}",
                player.PlayerName, request.Message);

            return Result.Success(chatMessage);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "❌ Failed to send game chat for user {UserId}", request.UserId);
            return Result.Failure<GameChatMessage>("Failed to send message");
        }
    }
}