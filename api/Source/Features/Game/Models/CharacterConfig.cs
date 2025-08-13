using System.Text.Json;

namespace Source.Features.Game.Models;

/// <summary>
/// Character appearance configuration - mirrors the TypeScript CharacterConfig
/// Stored as JSON in Player.CharacterConfigJson
/// </summary>
public class CharacterConfig
{
    public required string SkinTone { get; set; }
    public required string HairStyle { get; set; }
    public required string HairColor { get; set; }
    public required string ShirtColor { get; set; }
    public required string PantsColor { get; set; }
    
    /// <summary>
    /// Default character configuration - matches frontend DEFAULT_CHARACTER_CONFIG
    /// </summary>
    public static CharacterConfig Default => new()
    {
        SkinTone = "#eaac8b",    // SkinTone.MEDIUM
        HairStyle = "short",     // HairStyle.SHORT
        HairColor = "#8B4513",   // Brown
        ShirtColor = "#4169E1",  // Royal blue
        PantsColor = "#654321"   // Dark brown
    };
    
    /// <summary>
    /// Serialize to JSON string for database storage
    /// </summary>
    public string ToJson()
    {
        return JsonSerializer.Serialize(this, new JsonSerializerOptions
        {
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase
        });
    }
    
    /// <summary>
    /// Deserialize from JSON string from database
    /// </summary>
    public static CharacterConfig FromJson(string? json)
    {
        if (string.IsNullOrEmpty(json))
            return Default;
            
        try
        {
            var config = JsonSerializer.Deserialize<CharacterConfig>(json, new JsonSerializerOptions
            {
                PropertyNamingPolicy = JsonNamingPolicy.CamelCase
            });
            return config ?? Default;
        }
        catch
        {
            return Default;
        }
    }
}

/// <summary>
/// DTO for character config updates via SignalR
/// </summary>
public class UpdateCharacterConfigRequest
{
    public required string SkinTone { get; set; }
    public required string HairStyle { get; set; }
    public required string HairColor { get; set; }
    public required string ShirtColor { get; set; }
    public required string PantsColor { get; set; }
}
