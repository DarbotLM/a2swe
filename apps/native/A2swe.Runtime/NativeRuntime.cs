using System.Diagnostics;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;

namespace A2swe.Runtime;

public static class NativeRuntime
{
    public static string Hash(string path)
    {
        using var file = File.OpenRead(path);
        return Convert.ToHexStringLower(SHA256.HashData(file));
    }

    public static string HashBytes(byte[] bytes) => Convert.ToHexStringLower(SHA256.HashData(bytes));

    public static JsonNode Read(string path) =>
        JsonNode.Parse(File.ReadAllText(path, Encoding.UTF8)) ?? throw new InvalidDataException("Empty JSON: " + path);

    public static string Scoped(string root, string relative, bool mustExist = true)
    {
        if (string.IsNullOrWhiteSpace(relative) || Path.IsPathRooted(relative) || relative.Contains('\\') ||
            relative.Contains(':') || relative.Any(char.IsControl) ||
            relative.Split('/').Any(segment => segment.Length == 0 || segment is "." or ".." ||
                segment.EndsWith(' ') || segment.EndsWith('.')))
            throw new InvalidDataException("Invalid scoped path");

        root = Path.GetFullPath(root);
        var target = Path.GetFullPath(Path.Combine(root, relative));
        if (!target.StartsWith(root.TrimEnd(Path.DirectorySeparatorChar) + Path.DirectorySeparatorChar,
                StringComparison.OrdinalIgnoreCase))
            throw new InvalidDataException("Path escape");

        var cursor = new DirectoryInfo(root);
        foreach (var segment in relative.Split('/'))
        {
            var path = Path.Combine(cursor.FullName, segment);
            try
            {
                if ((File.GetAttributes(path) & FileAttributes.ReparsePoint) != 0)
                    throw new InvalidDataException("Reparse alias refused: " + path);
            }
            catch (FileNotFoundException) { }
            catch (DirectoryNotFoundException) { }
            cursor = new DirectoryInfo(path);
        }

        if (mustExist && !File.Exists(target) && !Directory.Exists(target))
            throw new FileNotFoundException("Missing scoped file: " + relative);
        return target;
    }

    public static async Task<string> Run(string executable, IEnumerable<string> arguments, int seconds = 180)
    {
        var start = new ProcessStartInfo(executable)
        {
            UseShellExecute = false,
            RedirectStandardOutput = true,
            RedirectStandardError = true,
            CreateNoWindow = true
        };
        foreach (var argument in arguments) start.ArgumentList.Add(argument);
        start.Environment["PYTHONUTF8"] = "1";
        start.Environment["HF_HUB_OFFLINE"] = "1";
        using var process = Process.Start(start) ?? throw new IOException("Cannot launch " + executable);
        var stdout = process.StandardOutput.ReadToEndAsync();
        var stderr = process.StandardError.ReadToEndAsync();
        using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(seconds));
        try { await process.WaitForExitAsync(timeout.Token); }
        catch { process.Kill(true); throw new TimeoutException("Bounded worker timeout: " + Path.GetFileName(executable)); }
        var output = await stdout;
        var error = await stderr;
        if (process.ExitCode != 0)
            throw new IOException(Path.GetFileName(executable) + " failed: " + error + output);
        return output + "\n" + error;
    }

    public static void WriteJson(string path, object value, JsonSerializerOptions options) =>
        File.WriteAllText(path, JsonSerializer.Serialize(value, options), new UTF8Encoding(false));
}
