using System.ComponentModel.DataAnnotations;

namespace Source.Features.Game.Models;

/// <summary>
/// In-game chat message - separate from main chat system
/// </summary>
public class GameChatMessage
{
    public Guid Id { get; set; } = Guid.NewGuid();
    
    [Required]
    public Guid PlayerId { get; set; }
    
    /// <summary>
    /// Navigation property to Player
    /// </summary>
    public Player Player { get; set; } = null!;
    
    [Required]
    [MaxLength(200)] // Game chat is shorter than regular chat
    public string Message { get; set; } = string.Empty;
    
    /// <summary>
    /// Chat type from original RSPS
    /// </summary>
    [MaxLength(20)]
    public string ChatType { get; set; } = "public"; // "public", "private", "yell"
    
    /// <summary>
    /// Real-world location where message was sent
    /// </summary>
    public double Latitude { get; set; }
    public double Longitude { get; set; }
    public double Altitude { get; set; }
    
    public DateTime Timestamp { get; set; } = DateTime.UtcNow;
}