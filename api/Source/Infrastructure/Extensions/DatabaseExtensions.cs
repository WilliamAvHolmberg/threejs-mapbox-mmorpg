using Microsoft.EntityFrameworkCore;
using Source.Infrastructure;

namespace Source.Infrastructure.Extensions;

public static class DatabaseExtensions
{
    public static IServiceCollection AddDatabaseServices(this IServiceCollection services, IConfiguration configuration)
    {
        var connectionString = configuration.GetConnectionString("DefaultConnection");

        // Enable sensitive data logging only in Development
        services.AddDbContext<ApplicationDbContext>((serviceProvider, options) =>
        {
            var env = serviceProvider.GetRequiredService<IWebHostEnvironment>();
            options.UseNpgsql(connectionString);

            if (env.IsDevelopment())
            {
                options.EnableSensitiveDataLogging();
            }
        });

        return services;
    }
    
    public static async Task<WebApplication> MigrateDatabase(this WebApplication app)
    {
        using var scope = app.Services.CreateScope();
        var context = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
        await context.Database.MigrateAsync();
        return app;
    }
} 