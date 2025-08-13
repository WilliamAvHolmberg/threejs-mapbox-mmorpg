using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
using Source.Features.Users.Models;
using Source.Features.Files.Models;
using Source.Features.Game.Models;

namespace Source.Infrastructure;

public class ApplicationDbContext : IdentityDbContext<User>
{
    public DbSet<UploadedImage> UploadedImages { get; set; }
    
    // Game entities
    public DbSet<Player> Players { get; set; }
    public DbSet<GameChatMessage> GameChatMessages { get; set; }

    public ApplicationDbContext(DbContextOptions<ApplicationDbContext> options) : base(options)
    {
    }

    protected override void OnModelCreating(ModelBuilder builder)
    {
        base.OnModelCreating(builder);

        // EF Core handles User entity configuration automatically

        // Configure UploadedImage entity
        builder.Entity<UploadedImage>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.HasIndex(e => e.UploadedAt).HasDatabaseName("IX_UploadedImages_UploadedAt");
            entity.HasIndex(e => e.UploadedByUserId).HasDatabaseName("IX_UploadedImages_UploadedByUserId");
            entity.HasIndex(e => new { e.IsPublic, e.UploadedAt }).HasDatabaseName("IX_UploadedImages_IsPublic_UploadedAt");
            
            entity.Property(e => e.UploadedAt)
                .HasColumnType("timestamp with time zone")
                .HasDefaultValueSql("CURRENT_TIMESTAMP AT TIME ZONE 'UTC'");
        });
    }
} 