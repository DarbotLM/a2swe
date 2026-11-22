using System.Reflection;

namespace A2swe.Plugin.GenAudio;

public static class GenAudioRuntime
{
    public static string ReadSpeechProducer()
    {
        var assembly = Assembly.GetExecutingAssembly();
        using var stream = assembly.GetManifestResourceStream("A2swe.Plugin.GenAudio.genaudio-speech.py")
            ?? throw new FileNotFoundException("Embedded gen-audio speech producer missing.");
        using var reader = new StreamReader(stream);
        return reader.ReadToEnd();
    }
}
