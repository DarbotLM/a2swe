using System.Globalization;
namespace A2swe.Pipeline;

/// <summary>
/// Greedy line wrapping against a caller-supplied width measure. Words wrap at spaces. A single token wider than the line
/// (a long URL, path or identifier) is broken across lines rather than rejected: at URL punctuation (after / - . ? &amp; = _ # ~ + %,
/// never between the two slashes of "//") when such a break fits, otherwise at the last whole text element (grapheme) that
/// fits. Every character is kept, in order; only line breaks are added.
/// </summary>
public static class TextWrap
{
    const string BreakAfter = "/-.?&=_#~+%";

    public static List<string> Wrap(string text, float width, Func<string, float> measure)
    {
        var lines = new List<string>();
        foreach (var paragraph in text.Replace("\r", "").Split('\n'))
        {
            var line = "";
            foreach (var word in paragraph.Split(' ', StringSplitOptions.RemoveEmptyEntries))
            {
                var candidate = line.Length == 0 ? word : line + " " + word;
                if (measure(candidate) <= width) { line = candidate; continue; }
                if (measure(word) <= width) { lines.Add(line); line = word; continue; }
                var rest = word;
                while (rest.Length > 0)
                {
                    var lead = line.Length == 0 ? "" : line + " ";
                    if (measure(lead + rest) <= width) { line = lead + rest; break; }
                    var cut = BreakIndex(lead, rest, width, measure);
                    if (cut == 0)
                    {
                        if (line.Length == 0) throw new InvalidDataException("Native safe width cannot hold one character of: " + rest);
                        lines.Add(line); line = ""; continue;
                    }
                    lines.Add(lead + rest[..cut]); line = ""; rest = rest[cut..];
                }
            }
            lines.Add(line);
        }
        return lines;
    }

    /// <summary>Length of the longest prefix of <paramref name="word"/> that fits after <paramref name="lead"/>. With text
    /// already on the line, only a punctuation break is used (otherwise the token starts a fresh line).</summary>
    static int BreakIndex(string lead, string word, float width, Func<string, float> measure)
    {
        int best = 0, punctuation = 0;
        var starts = StringInfo.ParseCombiningCharacters(word);
        for (var i = 0; i < starts.Length; i++)
        {
            var end = i + 1 < starts.Length ? starts[i + 1] : word.Length;
            if (end == word.Length || measure(lead + word[..end]) > width) break;
            best = end;
            var c = word[end - 1];
            if (BreakAfter.IndexOf(c) >= 0 && !(c == '/' && word[end] == '/')) punctuation = end;
        }
        return lead.Length > 0 ? punctuation : punctuation > 0 ? punctuation : best;
    }
}
