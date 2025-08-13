using MediatR;
using Source.Shared.CQRS;
using Source.Shared.Results;
using Source.Features.Game.Services;

namespace Source.Features.Game.Commands;

public record TeleportPlayerCommand(string UserId, double Latitude, double Longitude, double Altitude, string Reason) : ICommand<Result<bool>>;

public class TeleportPlayerCommandHandler : ICommandHandler<TeleportPlayerCommand, Result<bool>>
{
    private readonly ActivePlayerManager _activePlayers;
    private readonly SpatialBroadcastService _broadcast;

    public TeleportPlayerCommandHandler(ActivePlayerManager activePlayers, SpatialBroadcastService broadcast)
    {
        _activePlayers = activePlayers;
        _broadcast = broadcast;
    }

    public async Task<Result<bool>> Handle(TeleportPlayerCommand request, CancellationToken cancellationToken)
    {
        var player = _activePlayers.GetPlayer(request.UserId);
        if (player == null) return Result.Failure<bool>("Player not online");

        var oldLat = player.Latitude;
        var oldLng = player.Longitude;

        // Stop any current movement
        player.MovementQueue.Clear();
        player.IsMoving = false;
        player.FinalTarget = null;
        player.TotalMovementSteps = 0;

        // Move instantly
        player.MoveTo(request.Latitude, request.Longitude, request.Altitude);

        // Update region groups if needed
        await _broadcast.UpdatePlayerRegion(player.ConnectionId, oldLat, oldLng, request.Latitude, request.Longitude);

        // Broadcast teleport event (proximity-based)
        await _broadcast.BroadcastPlayerTeleported(player.UserId, player.PlayerName, request.Latitude, request.Longitude, request.Altitude, request.Reason);

        return Result.Success(true);
    }
}


