using MediatR;
using Microsoft.EntityFrameworkCore;
using Source.Infrastructure;
using Source.Shared.CQRS;
using Source.Shared.Results;

namespace Source.Features.Game.Queries;

/// <summary>
/// Query to get a player by user ID
/// </summary>
public record GetPlayerQuery(string UserId) : IQuery<Result<PlayerResponse>>;

/// <summary>
/// Response DTO for player data - real-world coordinates + skill stats!
/// </summary>
public record PlayerResponse(
    Guid Id,
    string PlayerName,
    double Latitude,
    double Longitude,
    double Altitude,
    int HitPoints,
    int MaxHitPoints,
    bool IsOnline,
    DateTime LastActive,
    // Combat Skills
    int AttackLevel,
    int AttackXP,
    int StrengthLevel,
    int StrengthXP,
    int DefenceLevel,
    int DefenceXP,
    int FishingLevel,
    int FishingXP
);

/// <summary>
/// Handler for getting player data
/// </summary>
public class GetPlayerQueryHandler : IQueryHandler<GetPlayerQuery, Result<PlayerResponse>>
{
    private readonly ApplicationDbContext _context;

    public GetPlayerQueryHandler(ApplicationDbContext context)
    {
        _context = context;
    }

    public async Task<Result<PlayerResponse>> Handle(GetPlayerQuery request, CancellationToken cancellationToken)
    {
        var player = await _context.Players
            .FirstOrDefaultAsync(p => p.UserId == request.UserId, cancellationToken);

        if (player == null)
            return Result.Failure<PlayerResponse>("Player not found");

        var response = new PlayerResponse(
            player.Id,
            player.PlayerName,
            player.Latitude,
            player.Longitude,
            player.Altitude,
            player.HitPoints,
            player.MaxHitPoints,
            player.IsOnline,
            player.LastActive,
            // Combat Skills
            player.AttackLevel,
            player.AttackXP,
            player.StrengthLevel,
            player.StrengthXP,
            player.DefenceLevel,
            player.DefenceXP,
            player.FishingLevel,
            player.FishingXP
        );

        return Result.Success(response);
    }
}