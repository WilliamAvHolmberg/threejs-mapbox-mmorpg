using MediatR;
using Source.Features.Game.Fishing.Services;
using Source.Shared.CQRS;
using Source.Shared.Results;

namespace Source.Features.Game.Fishing.Queries;

public record GetFishingSpotsQuery : IQuery<Result<GetFishingSpotsResponse>>;

public record FishingSpotDto(Guid Id, double Latitude, double Longitude, double RadiusMeters, int CooldownSeconds);

public record GetFishingSpotsResponse(List<FishingSpotDto> Spots);

public class GetFishingSpotsQueryHandler : IQueryHandler<GetFishingSpotsQuery, Result<GetFishingSpotsResponse>>
{
    private readonly FishingManager _fishingManager;

    public GetFishingSpotsQueryHandler(FishingManager fishingManager)
    {
        _fishingManager = fishingManager;
    }

    public Task<Result<GetFishingSpotsResponse>> Handle(GetFishingSpotsQuery request, CancellationToken cancellationToken)
    {
        var spots = _fishingManager.GetSpots()
            .Select(s => new FishingSpotDto(s.Id, s.Latitude, s.Longitude, s.RadiusMeters, s.CooldownSeconds))
            .ToList();
        return Task.FromResult(Result.Success(new GetFishingSpotsResponse(spots)));
    }
}


