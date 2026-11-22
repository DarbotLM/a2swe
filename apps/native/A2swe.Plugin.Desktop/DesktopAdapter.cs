using A2swe.Protocol;

namespace A2swe.Plugin.Desktop;

public static class DesktopAdapter
{
    public static PluginRuntime Runtime(string executable) =>
        new(".NET 11", "win-x64", Path.GetFullPath(executable));
}
