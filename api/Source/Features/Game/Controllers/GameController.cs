using System.Security.Claims;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Source.Features.Game.Queries;
// Realtime-first: Fishing & Inventory handled via SignalR in GameHub

namespace Source.Features.Game.Controllers;

/// <summary>
/// API Controller for game functionality
/// Part of the Game feature vertical slice
/// </summary>
[ApiController]
[Route("api/[controller]")]
[Authorize] // Requires JWT auth
public class GameController : ControllerBase
{
    private readonly IMediator _mediator;
    private readonly ILogger<GameController> _logger;

    public GameController(IMediator mediator, ILogger<GameController> logger)
    {
        _mediator = mediator;
        _logger = logger;
    }

    /// <summary>
    /// Get current player data with skill stats
    /// </summary>
    [HttpGet("player")]
    public async Task<ActionResult<PlayerResponse>> GetPlayer()
    {
        var userId = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        if (userId == null)
            return Unauthorized();

        var query = new GetPlayerQuery(userId);
        var result = await _mediator.Send(query);

        if (!result.IsSuccess)
            return NotFound(new { error = result.Error });

        return Ok(result.Value);
    }

    /// <summary>
    /// Get all online players
    /// </summary>
    [HttpGet("players/online")]
    public async Task<ActionResult<List<OnlinePlayerResponse>>> GetOnlinePlayers()
    {
        var query = new GetOnlinePlayersQuery();
        var result = await _mediator.Send(query);

        return Ok(result.Value);
    }

    /// <summary>
    /// Get recent game chat messages
    /// </summary>
    [HttpGet("chat")]
    public async Task<ActionResult<List<GameChatResponse>>> GetGameChat([FromQuery] int take = 20)
    {
        var query = new GetGameChatQuery(take);
        var result = await _mediator.Send(query);

        return Ok(result.Value);
    }

    /// <summary>
    /// Get latest 20 game chat messages (alias for /chat?take=20)
    /// </summary>
    [HttpGet("chat/latest")]
    public async Task<ActionResult<List<GameChatResponse>>> GetLatestGameChat()
    {
        var query = new GetGameChatQuery(20);
        var result = await _mediator.Send(query);
        return Ok(result.Value);
    }

    /// <summary>
    /// Get paginated game hiscores. Public endpoint.
    /// </summary>
    [HttpGet("hiscores")]
    [AllowAnonymous]
    public async Task<ActionResult<HiscoresPageResponse>> GetHiscores(
        [FromQuery] string? sort = "total-level",
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 50,
        [FromQuery] string? search = null)
    {
        var query = new GetHiscoresQuery(sort, page, pageSize, search);
        var result = await _mediator.Send(query);

        if (!result.IsSuccess)
            return BadRequest(new { error = result.Error });

        return Ok(result.Value);
    }
}