using Source.Features.Game.Inventory.Models;
using Source.Features.Game.Services;

namespace Source.Features.Game.Inventory.Services;

public class InventoryService
{
    private readonly ILogger<InventoryService> _logger;
    private readonly ActivePlayerManager _activePlayerManager;

    public InventoryService(ILogger<InventoryService> logger, ActivePlayerManager activePlayerManager)
    {
        _logger = logger;
        _activePlayerManager = activePlayerManager;
    }

    public Task<Dictionary<string, int>> GetInventory(string userId, CancellationToken ct)
    {
        var player = _activePlayerManager.GetPlayer(userId);
        return Task.FromResult(player?.Inventory ?? new Dictionary<string, int>());
    }

    public Task<bool> AddItem(string userId, string key, int qty, CancellationToken ct)
    {
        if (qty <= 0) return Task.FromResult(false);
        var player = _activePlayerManager.GetPlayer(userId);
        if (player == null) return Task.FromResult(false);
        player.Inventory.TryGetValue(key, out var current);
        player.Inventory[key] = current + qty;
        player.HasUnsavedChanges = true;
        return Task.FromResult(true);
    }

    public Task<(bool ok, int healed)> UseItem(string userId, string key, CancellationToken ct)
    {
        var player = _activePlayerManager.GetPlayer(userId);
        if (player == null) return Task.FromResult((false, 0));
        if (!player.Inventory.TryGetValue(key, out var current) || current <= 0) return Task.FromResult((false, 0));

        // MVP: only raw_fish edible
        ItemDefinition def = key == ItemDefinition.RawFish.Key ? ItemDefinition.RawFish : new ItemDefinition { Key = key };
        var canEat = !player.LastItemUseUtc.HasValue || DateTime.UtcNow - player.LastItemUseUtc.Value >= TimeSpan.FromSeconds(2);
        if (def.HealAmount > 0 && player.HitPoints < player.MaxHitPoints && canEat)
        {
            var healed = Math.Min(def.HealAmount, player.MaxHitPoints - player.HitPoints);
            player.HitPoints += healed;
            player.Inventory[key] = current - 1;
            if (player.Inventory[key] <= 0) player.Inventory.Remove(key);
            player.LastItemUseUtc = DateTime.UtcNow;
            player.HasUnsavedChanges = true;
            return Task.FromResult((true, healed));
        }
        return Task.FromResult((false, 0));
    }
}


