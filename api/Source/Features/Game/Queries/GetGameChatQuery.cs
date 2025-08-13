using MediatR;
using Microsoft.EntityFrameworkCore;
using Source.Infrastructure;
using Source.Shared.CQRS;
using Source.Shared.Results;

namespace Source.Features.Game.Queries;

/// <summary>
/// Query to get recent game chat messages
/// </summary>
public record GetGameChatQuery(int Take = 50) : IQuery<Result<List<GameChatResponse>>>;

/// <summary>
/// Response DTO for game chat messages - real-world coordinates!
/// </summary>
public record GameChatResponse(
    Guid Id,
    string PlayerName,
    string Message,
    double Latitude,
    double Longitude,
    DateTime Timestamp
);

/// <summary>
/// Handler for getting game chat messages
/// </summary>
public class GetGameChatQueryHandler : IQueryHandler<GetGameChatQuery, Result<List<GameChatResponse>>>
{
    private readonly ApplicationDbContext _context;

    public GetGameChatQueryHandler(ApplicationDbContext context)
    {
        _context = context;
    }

    public async Task<Result<List<GameChatResponse>>> Handle(GetGameChatQuery request, CancellationToken cancellationToken)
    {
        // Limit take to reasonable bounds
        var take = Math.Min(Math.Max(request.Take, 1), 100);

        var chatMessages = await _context.GameChatMessages
            .Include(c => c.Player)
            .OrderByDescending(c => c.Timestamp)
            .Take(take)
            .Select(c => new GameChatResponse(
                c.Id,
                c.Player.PlayerName,
                c.Message,
                c.Latitude,
                c.Longitude,
                c.Timestamp
            ))
            .ToListAsync(cancellationToken);

        // Return in chronological order (oldest first)
        chatMessages.Reverse();

        return Result.Success(chatMessages);
    }
}