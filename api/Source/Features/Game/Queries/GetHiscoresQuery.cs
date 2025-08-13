using MediatR;
using Microsoft.EntityFrameworkCore;
using Source.Infrastructure;
using Source.Shared.CQRS;
using Source.Shared.Results;

namespace Source.Features.Game.Queries;

/// <summary>
/// Query to get paginated game hiscores
/// </summary>
public record GetHiscoresQuery(
    string? Sort = "total-level",
    int Page = 1,
    int PageSize = 50,
    string? Search = null
) : IQuery<Result<HiscoresPageResponse>>;

/// <summary>
/// One row in the hiscores list
/// </summary>
public record HiscoreEntryResponse(
    Guid PlayerId,
    string PlayerName,
    int AttackLevel,
    int StrengthLevel,
    int DefenceLevel,
    int TotalLevel,
    int Rank
);

/// <summary>
/// Paged response for hiscores
/// </summary>
public record HiscoresPageResponse(
    List<HiscoreEntryResponse> Items,
    int Page,
    int PageSize,
    int Total
);

/// <summary>
/// Handler for getting game hiscores
/// </summary>
public class GetHiscoresQueryHandler : IQueryHandler<GetHiscoresQuery, Result<HiscoresPageResponse>>
{
    private readonly ApplicationDbContext _context;

    public GetHiscoresQueryHandler(ApplicationDbContext context)
    {
        _context = context;
    }

    public async Task<Result<HiscoresPageResponse>> Handle(GetHiscoresQuery request, CancellationToken cancellationToken)
    {
        var page = Math.Max(1, request.Page);
        var pageSize = Math.Clamp(request.PageSize, 1, 100);

        var playersQuery = _context.Players
            .AsNoTracking()
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(request.Search))
        {
            var search = request.Search.Trim().ToLower();
            playersQuery = playersQuery.Where(p => p.PlayerName.ToLower().Contains(search));
        }

        // Sorting
        var sort = (request.Sort ?? "total-level").ToLower();

        // Base projection with computed TotalLevel for sorting
        var projected = playersQuery.Select(p => new GetHiscoresQueryHandler.ProjectedPlayer
        {
            Id = p.Id,
            PlayerName = p.PlayerName,
            AttackLevel = p.AttackLevel,
            StrengthLevel = p.StrengthLevel,
            DefenceLevel = p.DefenceLevel,
            TotalLevel = p.AttackLevel + p.StrengthLevel + p.DefenceLevel
        });

        IOrderedQueryable<GetHiscoresQueryHandler.ProjectedPlayer> ordered;
        switch (sort)
        {
            case "attack":
                ordered = projected.OrderByDescending(p => p.AttackLevel)
                    .ThenByDescending(p => p.StrengthLevel)
                    .ThenByDescending(p => p.DefenceLevel)
                    .ThenBy(p => p.PlayerName);
                break;
            case "strength":
                ordered = projected.OrderByDescending(p => p.StrengthLevel)
                    .ThenByDescending(p => p.AttackLevel)
                    .ThenByDescending(p => p.DefenceLevel)
                    .ThenBy(p => p.PlayerName);
                break;
            case "defence":
                ordered = projected.OrderByDescending(p => p.DefenceLevel)
                    .ThenByDescending(p => p.AttackLevel)
                    .ThenByDescending(p => p.StrengthLevel)
                    .ThenBy(p => p.PlayerName);
                break;
            case "total-level":
            default:
                ordered = projected.OrderByDescending(p => p.TotalLevel)
                    .ThenByDescending(p => p.AttackLevel)
                    .ThenByDescending(p => p.StrengthLevel)
                    .ThenByDescending(p => p.DefenceLevel)
                    .ThenBy(p => p.PlayerName);
                break;
        }

        var total = await ordered.CountAsync(cancellationToken);

        var skip = (page - 1) * pageSize;
        var pagePlayers = await ordered
            .Skip(skip)
            .Take(pageSize)
            .ToListAsync(cancellationToken);

        var items = new List<HiscoreEntryResponse>(pagePlayers.Count);
        for (var i = 0; i < pagePlayers.Count; i++)
        {
            var p = pagePlayers[i];
            items.Add(new HiscoreEntryResponse(
                p.Id,
                p.PlayerName,
                p.AttackLevel,
                p.StrengthLevel,
                p.DefenceLevel,
                p.TotalLevel,
                Rank: skip + i + 1
            ));
        }

        var response = new HiscoresPageResponse(items, page, pageSize, total);
        return Result.Success(response);
    }

    internal sealed class ProjectedPlayer
    {
        public Guid Id { get; set; }
        public string PlayerName { get; set; } = string.Empty;
        public int AttackLevel { get; set; }
        public int StrengthLevel { get; set; }
        public int DefenceLevel { get; set; }
        public int TotalLevel { get; set; }
    }
}


