namespace Source.Features.Game.Fishing.Models;

public sealed class FishingSpot
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public double Latitude { get; init; }
    public double Longitude { get; init; }
    public double RadiusMeters { get; init; } = 8; // interaction radius
    public int CooldownSeconds { get; init; } = 10; // per-player cooldown
}


