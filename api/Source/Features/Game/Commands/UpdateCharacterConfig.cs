using MediatR;
using Source.Features.Game.Models;
using Source.Features.Game.Services;
using Source.Shared.CQRS;
using Source.Shared.Results;

namespace Source.Features.Game.Commands;

/// <summary>
/// Command to update a player's character appearance configuration
/// Follows the same memory-first pattern as MovePlayerCommand
/// </summary>
public record UpdateCharacterConfigCommand(
    string UserId,
    string SkinTone,
    string HairStyle,
    string HairColor,
    string ShirtColor,
    string PantsColor
) : ICommand<Result<ActivePlayerManager.ActivePlayer>>;

/// <summary>
/// Handler for character config updates - MEMORY FIRST!
/// </summary>
public class UpdateCharacterConfigHandler : ICommandHandler<UpdateCharacterConfigCommand, Result<ActivePlayerManager.ActivePlayer>>
{
    private readonly ActivePlayerManager _activePlayerManager;
    private readonly ILogger<UpdateCharacterConfigHandler> _logger;

    public UpdateCharacterConfigHandler(ActivePlayerManager activePlayerManager, ILogger<UpdateCharacterConfigHandler> logger)
    {
        _activePlayerManager = activePlayerManager;
        _logger = logger;
    }

    public Task<Result<ActivePlayerManager.ActivePlayer>> Handle(UpdateCharacterConfigCommand request, CancellationToken cancellationToken)
    {
        try
        {
            _logger.LogInformation("🎨 Updating character config for user: {UserId}", request.UserId);

            // 🚀 MEMORY-FIRST: Get player from active memory (not DB!)
            var activePlayer = _activePlayerManager.GetPlayer(request.UserId);
            if (activePlayer == null)
            {
                _logger.LogWarning("❌ Player not online for character config update: {UserId}", request.UserId);
                return Task.FromResult(Result.Failure<ActivePlayerManager.ActivePlayer>("Player not online in game world"));
            }

            // Create new character config
            var newConfig = new CharacterConfig
            {
                SkinTone = request.SkinTone,
                HairStyle = request.HairStyle,
                HairColor = request.HairColor,
                ShirtColor = request.ShirtColor,
                PantsColor = request.PantsColor
            };

            // Validate the config (basic validation)
            if (string.IsNullOrWhiteSpace(newConfig.SkinTone) ||
                string.IsNullOrWhiteSpace(newConfig.HairStyle) ||
                string.IsNullOrWhiteSpace(newConfig.HairColor) ||
                string.IsNullOrWhiteSpace(newConfig.ShirtColor) ||
                string.IsNullOrWhiteSpace(newConfig.PantsColor))
            {
                _logger.LogWarning("❌ Invalid character config provided for user: {UserId}", request.UserId);
                return Task.FromResult(Result.Failure<ActivePlayerManager.ActivePlayer>("Invalid character configuration"));
            }

            // 🎯 Update character config in active memory immediately
            activePlayer.CharacterConfig = newConfig;
            activePlayer.LastActive = DateTime.UtcNow;

            // 🔄 Mark player as needing save (ActivePlayerManager will handle periodic DB sync)
            activePlayer.HasUnsavedChanges = true;

            _logger.LogInformation("✅ Character config updated in memory for player: {PlayerName} ({UserId})", 
                activePlayer.PlayerName, request.UserId);

            // Return the config immediately (no DB wait!)
            return Task.FromResult(Result.Success(activePlayer));
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "❌ Failed to update character config for user: {UserId}", request.UserId);
            return Task.FromResult(Result.Failure<ActivePlayerManager.ActivePlayer>("Failed to update character configuration"));
        }
    }
}
