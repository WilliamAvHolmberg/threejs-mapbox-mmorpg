using Source.Features.Game.Services;

namespace Source.Features.Game.Extensions;

/// <summary>
/// Feature-specific dependency injection extensions for Game
/// Makes the entire Game feature self-contained and portable
/// </summary>
public static class GameExtensions
{
    /// <summary>
    /// Add Game feature services to the DI container
    /// Call this from Program.cs: builder.Services.AddGameFeature();
    /// </summary>
    /// <param name="services">Service collection</param>
    /// <returns>Service collection for chaining</returns>
    public static IServiceCollection AddGameFeature(this IServiceCollection services)
    {
        // Core game services - memory-first architecture
        services.AddSingleton<ActivePlayerManager>();
        services.AddSingleton<NpcManager>();
        services.AddScoped<SpatialBroadcastService>();
            // Fishing + Inventory services
            services.AddSingleton<Fishing.Services.FishingManager>();
            services.AddScoped<Inventory.Services.InventoryService>();

        // Seed NPCs on service resolution (idempotent)
        services.PostConfigure<NpcManager>(_ => { });
        
        // Background services
        services.AddHostedService<GameLoopService>();

        // Future game services can be added here:
        // services.AddScoped<ICombatService, CombatService>();
        // services.AddScoped<INPCService, NPCService>();
        // services.AddScoped<IWorldObjectService, WorldObjectService>();

        return services;
    }
}