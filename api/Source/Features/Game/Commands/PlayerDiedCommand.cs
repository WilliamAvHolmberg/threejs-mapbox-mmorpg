using MediatR;
using Source.Shared.CQRS;
using Source.Shared.Results;
using Source.Features.Game.Services;

namespace Source.Features.Game.Commands;

public record PlayerDiedCommand(string UserId, string Reason) : ICommand<Result<bool>>;

public class PlayerDiedCommandHandler : ICommandHandler<PlayerDiedCommand, Result<bool>>
{
    private readonly ActivePlayerManager _activePlayers;
    private readonly NpcManager _npcManager;
    private readonly SpatialBroadcastService _broadcast;

    public PlayerDiedCommandHandler(ActivePlayerManager activePlayers, NpcManager npcManager, SpatialBroadcastService broadcast)
    {
        _activePlayers = activePlayers;
        _npcManager = npcManager;
        _broadcast = broadcast;
    }

    public async Task<Result<bool>> Handle(PlayerDiedCommand request, CancellationToken cancellationToken)
    {
        var player = _activePlayers.GetPlayer(request.UserId);
        if (player == null) return Result.Failure<bool>("Player not online");

        // Clear engagements if any
        if (player.CurrentNpcLock != null)
        {
            _npcManager.ReleaseEngagement(player.CurrentNpcLock.NpcId, player.UserId);
            player.CurrentNpcLock = null;
        }

        // Increment stats and restore HP
        player.Deaths += 1;
        player.HitPoints = player.MaxHitPoints;

        // Teleport to spawn
        var spawnLat = 40.7829; var spawnLng = -73.9654;
        var oldLat = player.Latitude; var oldLng = player.Longitude;
        player.MovementQueue.Clear();
        player.IsMoving = false;
        player.MoveTo(spawnLat, spawnLng, 0);
        await _broadcast.UpdatePlayerRegion(player.ConnectionId, oldLat, oldLng, spawnLat, spawnLng);

        // Broadcast lifecycle events
        await _broadcast.BroadcastPlayerDied(player.UserId, player.Deaths, request.Reason);
        await _broadcast.BroadcastPlayerTeleported(player.UserId, player.PlayerName, spawnLat, spawnLng, 0, "respawn");
        // Send stats only to the specific player (not everyone!)
        await _broadcast.SendPlayerStatsToPlayer(player.UserId, player.HitPoints, player.MaxHitPoints);

        return Result.Success(true);
    }
}


