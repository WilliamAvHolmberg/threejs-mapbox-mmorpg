namespace Source.Features.Game.Inventory.Models;

public sealed class ItemDefinition
{
    public string Key { get; init; } = string.Empty; // e.g., "raw_fish"
    public bool Stackable { get; init; } = true;
    public int HealAmount { get; init; } = 0; // if edible

    public static ItemDefinition RawFish => new ItemDefinition
    {
        Key = "raw_fish",
        Stackable = true,
        HealAmount = 3
    };
}


