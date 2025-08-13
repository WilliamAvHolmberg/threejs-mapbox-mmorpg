using MediatR;
using Source.Features.Game.Fishing.Services;
using Source.Features.Game.Services;
using Source.Shared.CQRS;
using Source.Shared.Results;

namespace Source.Features.Game.Fishing.Commands;

public record StartFishingCommand(string UserId, Guid SpotId) : ICommand<Result<FishResultResponse>>;

public record FishResultResponse(bool Success, string? Error, string? Item, int Qty, int CooldownMs);

public class StartFishingCommandHandler : ICommandHandler<StartFishingCommand, Result<FishResultResponse>>
{
    private readonly ActivePlayerManager _activePlayerManager;
    private readonly FishingManager _fishingManager;

    public StartFishingCommandHandler(ActivePlayerManager activePlayerManager, FishingManager fishingManager)
    {
        _activePlayerManager = activePlayerManager;
        _fishingManager = fishingManager;
    }

    public async Task<Result<FishResultResponse>> Handle(StartFishingCommand request, CancellationToken cancellationToken)
    {
        var player = _activePlayerManager.GetPlayer(request.UserId);
        if (player == null) return Result.Failure<FishResultResponse>("Player not online");

        if (!_fishingManager.TryGetSpot(request.SpotId, out var spot) || spot == null)
            return Result.Failure<FishResultResponse>("Spot not found");

        if (!_fishingManager.IsInRange(spot, player.Latitude, player.Longitude))
            return Result.Success(new FishResultResponse(false, "Too far from spot", null, 0, 0));

        // Start persistent fishing session; tick loop will produce results
        var started = _fishingManager.StartSession(request.UserId, spot.Id);
        if (!started)
            return Result.Failure<FishResultResponse>("Failed to start fishing session");

        player.LastActive = DateTime.UtcNow;
        return Result.Success(new FishResultResponse(true, null, null, 0, 0));
    }
}


