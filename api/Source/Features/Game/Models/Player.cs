using System.ComponentModel.DataAnnotations;
using Source.Features.Users.Models;

namespace Source.Features.Game.Models;

/// <summary>
/// Game player entity - extends User with game-specific data
/// Follows the same simple pattern as the Java RSPS
/// </summary>
public class Player
{
    public Guid Id { get; set; } = Guid.NewGuid();
    
    /// <summary>
    /// Links to the app's User system (JWT auth)
    /// </summary>
    [Required]
    public string UserId { get; set; } = string.Empty;
    
    /// <summary>
    /// Navigation property to User
    /// </summary>
    public User User { get; set; } = null!;
    
    /// <summary>
    /// Display name in game
    /// </summary>
    [MaxLength(20)]
    public string PlayerName { get; set; } = string.Empty;
    
    /// <summary>
    /// Real-world position - Central Park, NYC default spawn
    /// </summary>
    public double Latitude { get; set; } = 40.7829; // Central Park Bethesda Fountain
    public double Longitude { get; set; } = -73.9654;
    public double Altitude { get; set; } = 0; // Meters above sea level
    
    /// <summary>
    /// Game stats - simple approach like the original
    /// </summary>
    public int HitPoints { get; set; } = 10;
    public int MaxHitPoints { get; set; } = 10;
    public int Deaths { get; set; } = 0;

        // Combat skills (OSRS-inspired)
        public int AttackLevel { get; set; } = 1;
        public int AttackXP { get; set; } = 0;
        public int StrengthLevel { get; set; } = 1;
        public int StrengthXP { get; set; } = 0;
        public int DefenceLevel { get; set; } = 1;
        public int DefenceXP { get; set; } = 0;
    
    /// <summary>
    /// Character appearance configuration - stored as JSON
    /// Contains appearance settings like hair, skin, clothing colors
    /// </summary>
    public string? CharacterConfigJson { get; set; }
    
    /// <summary>
    /// Connection state
    /// </summary>
    public bool IsOnline { get; set; } = false;
    public string? ConnectionId { get; set; }
    public DateTime LastActive { get; set; } = DateTime.UtcNow;
    
    /// <summary>
    /// Save state
    /// </summary>
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime LastSaved { get; set; } = DateTime.UtcNow;

        // Non-combat skills (MVP – JSON inventory based fishing)
        public int FishingLevel { get; set; } = 1;
        public int FishingXP { get; set; } = 0;

        /// <summary>
        /// Simple JSON inventory keyed by item key -> quantity
        /// Stored as compact JSON string for MVP
        /// </summary>
        public string? InventoryJson { get; set; }
}