using MediatR;
using Microsoft.EntityFrameworkCore;
using Source.Infrastructure;
using Source.Shared.CQRS;
using Source.Shared.Results;

namespace Source.Features.Game.Queries;

/// <summary>
/// Query to get all online players
/// </summary>
public record GetOnlinePlayersQuery() : IQuery<Result<List<OnlinePlayerResponse>>>;

/// <summary>
/// Response DTO for online player data
/// </summary>
public record OnlinePlayerResponse(
    Guid Id,
    string PlayerName,
    double Latitude,
    double Longitude,
    double Altitude
);

/// <summary>
/// Handler for getting online players
/// </summary>
public class GetOnlinePlayersQueryHandler : IQueryHandler<GetOnlinePlayersQuery, Result<List<OnlinePlayerResponse>>>
{
    private readonly ApplicationDbContext _context;

    public GetOnlinePlayersQueryHandler(ApplicationDbContext context)
    {
        _context = context;
    }

    public async Task<Result<List<OnlinePlayerResponse>>> Handle(GetOnlinePlayersQuery request, CancellationToken cancellationToken)
    {
        var onlinePlayers = await _context.Players
            .Where(p => p.IsOnline)
            .Select(p => new OnlinePlayerResponse(
                p.Id,
                p.PlayerName,
                p.Latitude,
                p.Longitude,
                p.Altitude
            ))
            .ToListAsync(cancellationToken);

        return Result.Success(onlinePlayers);
    }
}