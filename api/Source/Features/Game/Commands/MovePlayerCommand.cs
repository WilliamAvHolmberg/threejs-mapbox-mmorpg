using MediatR;
using Microsoft.EntityFrameworkCore;
using Source.Features.Game.Models;
using Source.Features.Game.Services;
using Source.Infrastructure;
using Source.Shared.CQRS;
using Source.Shared.Results;

namespace Source.Features.Game.Commands;

/// <summary>
/// Command to move a player - replaces Walking.java packet handler
/// </summary>
public record MovePlayerCommand(
    string UserId,
    double Latitude,
    double Longitude,
    double Altitude = 0
) : ICommand<Result<Player>>;

/// <summary>
/// Handler for moving players in the game world
/// </summary>
public class MovePlayerCommandHandler : ICommandHandler<MovePlayerCommand, Result<Player>>
{
    private readonly ActivePlayerManager _activePlayerManager;
    private readonly SpatialBroadcastService _spatialBroadcast;
    private readonly ILogger<MovePlayerCommandHandler> _logger;

    public MovePlayerCommandHandler(
        ActivePlayerManager activePlayerManager,
        SpatialBroadcastService spatialBroadcast,
        ILogger<MovePlayerCommandHandler> logger)
    {
        _activePlayerManager = activePlayerManager;
        _spatialBroadcast = spatialBroadcast;
        _logger = logger;
    }

    public Task<Result<Player>> Handle(MovePlayerCommand request, CancellationToken cancellationToken)
    {
        try
        {
            // 🚀 MEMORY-FIRST: Get player from active memory (not DB!)
            var activePlayer = _activePlayerManager.GetPlayer(request.UserId);
            if (activePlayer == null)
                return Task.FromResult(Result.Failure<Player>("Player not online in game world"));

            // Validate Central Park boundaries (simple geo-fence)
            const double centralParkMinLat = 40.7644; // South boundary
            const double centralParkMaxLat = 40.8003; // North boundary  
            const double centralParkMinLng = -73.9817; // West boundary
            const double centralParkMaxLng = -73.9484; // East boundary

            if (request.Latitude < centralParkMinLat || request.Latitude > centralParkMaxLat ||
                request.Longitude < centralParkMinLng || request.Longitude > centralParkMaxLng)
            {
                return Task.FromResult(Result.Failure<Player>("Movement outside Central Park battle zone"));
            }

            // Calculate real-world distance to prevent teleporting
            var distance = CalculateDistance(
                activePlayer.Latitude, activePlayer.Longitude, 
                request.Latitude, request.Longitude);
            
            if (distance > 500) // Max 500 meter movement per command
            {
                _logger.LogWarning("🚫 Player {PlayerName} tried to move too far: {Distance:F1}m", 
                    activePlayer.PlayerName, distance);
                return Task.FromResult(Result.Failure<Player>("Movement too far (max 50m per move)"));
            }

            // Prevent movement if attack lock is active (short stun after attack)
            if (activePlayer.AttackLockUntilUtc.HasValue && DateTime.UtcNow < activePlayer.AttackLockUntilUtc.Value)
            {
                return Task.FromResult(Result.Failure<Player>("Cannot move while attacking"));
            }

            // 🎯 RuneScape-style: Queue movement instead of instant teleport!
            var targetPosition = new Position(request.Latitude, request.Longitude, request.Altitude);
            
            // Calculate simple waypoints (5 meter steps)
            var waypoints = CalculateWaypoints(
                activePlayer.Latitude, activePlayer.Longitude,
                request.Latitude, request.Longitude);
            
            // Clear existing queue and add new path
            activePlayer.MovementQueue.Clear();
            foreach (var waypoint in waypoints)
            {
                activePlayer.MovementQueue.Enqueue(waypoint);
            }
            
            activePlayer.IsMoving = true;
            activePlayer.CurrentTarget = targetPosition;
            activePlayer.FinalTarget = targetPosition; // 🎯 Store where user ultimately wants to go
            activePlayer.TotalMovementSteps = waypoints.Count; // 🎯 Store total steps for animation duration calculation
            // Manual move cancels any current lock
            activePlayer.CurrentNpcLock = null;
            
            _logger.LogInformation("🎯 Queued movement for {PlayerName}: {Steps} steps to ({Lat:F6}, {Lng:F6}) - {Distance:F1}m", 
                activePlayer.PlayerName, waypoints.Count, request.Latitude, request.Longitude, distance);

            // Return Player DTO (no DB hit needed!)
            return Task.FromResult(Result.Success(activePlayer.ToDbPlayer()));
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "❌ Failed to move player {UserId}", request.UserId);
            return Task.FromResult(Result.Failure<Player>("Failed to move player"));
        }
    }

    /// <summary>
    /// Calculate simple waypoints for movement (5m steps)
    /// </summary>
    private static List<Position> CalculateWaypoints(double fromLat, double fromLng, double toLat, double toLng)
    {
        var waypoints = new List<Position>();
        
        // Simple line pathfinding - 5 meter steps
        var totalDistance = CalculateDistance(fromLat, fromLng, toLat, toLng);
        var steps = Math.Max(1, (int)Math.Ceiling(totalDistance / 5.0)); // 5m per step
        
        for (int i = 1; i <= steps; i++)
        {
            var progress = (double)i / steps;
            var lat = fromLat + (toLat - fromLat) * progress;
            var lng = fromLng + (toLng - fromLng) * progress;
            waypoints.Add(new Position(lat, lng, 0));
        }
        
        return waypoints;
    }

    /// <summary>
    /// Calculate distance between two lat/lng points in meters
    /// </summary>
    private static double CalculateDistance(double lat1, double lng1, double lat2, double lng2)
    {
        const double EarthRadiusMeters = 6371000;
        
        var dLat = ToRadians(lat2 - lat1);
        var dLng = ToRadians(lng2 - lng1);
        
        var a = Math.Sin(dLat / 2) * Math.Sin(dLat / 2) +
                Math.Cos(ToRadians(lat1)) * Math.Cos(ToRadians(lat2)) *
                Math.Sin(dLng / 2) * Math.Sin(dLng / 2);
        
        return EarthRadiusMeters * 2 * Math.Atan2(Math.Sqrt(a), Math.Sqrt(1 - a));
    }
    
    private static double ToRadians(double degrees) => degrees * Math.PI / 180;
}