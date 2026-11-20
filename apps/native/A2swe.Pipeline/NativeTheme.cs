using System.Drawing;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
namespace A2swe.Pipeline;

public sealed record NativeTheme(string Background, string Foreground, string Accent, bool Internal, string Basis = "canonical-render-theme")
{
    public static NativeTheme Read(JsonNode? node, bool internalContent)
    {
        if (node is null) return new("#F6F9FC", "#0F1F34", "#007984", internalContent, "legacy-native-default");
        string ColorValue(string key)
        {
            var value = node?[key]?.GetValue<string>() ?? throw new Exception("Native theme missing " + key);
            if (!Regex.IsMatch(value, "^#[0-9A-Fa-f]{6}$")) throw new Exception("Invalid native theme color: " + key);
            return value.ToUpperInvariant();
        }
        return new(ColorValue("background"), ColorValue("foreground"), ColorValue("accent"), internalContent);
    }
    public Color BackgroundColor => ColorTranslator.FromHtml(Background);
    public Color ForegroundColor => ColorTranslator.FromHtml(Foreground);
    public Color AccentColor => ColorTranslator.FromHtml(Accent);
    public Color Blend(double foregroundFraction) => Color.FromArgb(
        (int)(BackgroundColor.R*(1-foregroundFraction)+ForegroundColor.R*foregroundFraction),
        (int)(BackgroundColor.G*(1-foregroundFraction)+ForegroundColor.G*foregroundFraction),
        (int)(BackgroundColor.B*(1-foregroundFraction)+ForegroundColor.B*foregroundFraction));
    public string Style => "body{background:"+Background+";color:"+Foreground+"}a{color:"+Accent+"}article{padding:1.5rem;border:1px solid "+Accent+";border-radius:20px}h2{color:"+Accent+"}";
}
