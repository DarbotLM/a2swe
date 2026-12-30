"""
Video Creator — Generate videos from scratch with narration
============================================================
Creates professional videos from a YAML script with:
- Neural text-to-speech narration (FrameGen, Microsoft Edge TTS or local rockybear)
- Animated text slides with branded backgrounds
- Image/screenshot scenes with Ken Burns effect
- Smooth transitions between scenes
- Background music mixing
- Auto-generated captions

Usage:
    from video_creator import VideoCreator

    creator = VideoCreator("script.yaml")
    creator.generate("output.mp4")

Or via CLI:
    python video_creator.py script.yaml output.mp4
"""

import subprocess
import json
import os
import shutil
import math
import sys
from pathlib import Path
from dataclasses import dataclass, field

SANITIZER_DIR = Path(__file__).resolve().parents[1] / "sanitizer"
if str(SANITIZER_DIR) not in sys.path:
    sys.path.insert(0, str(SANITIZER_DIR))

from media_pipeline import concat_videos, media_summary, run_command, validate_media

try:
    from .narration import generate_narration, narration_extension
except ImportError:
    from narration import generate_narration, narration_extension

try:
    from PIL import Image, ImageDraw, ImageFont
    import numpy as np
    HAS_PIL = True
except ImportError:
    HAS_PIL = False

try:
    import yaml
    HAS_YAML = True
except ImportError:
    HAS_YAML = False

try:
    from music import fetch_music
    HAS_MUSIC = True
except ImportError:
    HAS_MUSIC = False


# ── Data Classes ─────────────────────────────────────────────────────────────

@dataclass
class Scene:
    """A single scene in the video."""
    narration: str = ""              # Text to narrate (TTS)
    visual: str = "slide"            # "slide", "image", "video", "blank"
    title: str = ""                  # Main text on slide
    subtitle: str = ""               # Secondary text
    bullets: list = field(default_factory=list)  # Bullet points
    image_path: str = ""             # Path to image/screenshot
    video_path: str = ""             # Path to video clip
    duration: float = 0              # Override duration (0 = auto from narration)
    transition: str = "fade"         # "fade", "cut", "crossfade"
    transition_duration: float = 0.5
    background_color: str = "#1a1a2e"  # Hex color
    text_color: str = "#ffffff"
    accent_color: str = "#4fc3f7"    # For highlights
    icon: str = ""                   # Emoji or icon character
    animation: str = "fade_in"       # "fade_in", "slide_up", "typewriter", "none"


@dataclass
class VideoScript:
    """Complete video script."""
    title: str = "Untitled"
    resolution: tuple = (1920, 1080)
    fps: int = 30
    voice: str = "en-US-AriaNeural"
    voice_rate: str = "+0%"          # Speed adjustment
    voice_pitch: str = "+0Hz"
    background_music: str = ""       # Path to background music
    music_volume: float = 0.15       # Background music volume (0-1)
    music_mood: str = ""             # Auto-fetch mood (tech, corporate, ambient, etc.)
    scenes: list = field(default_factory=list)
    font: str = "Segoe UI"
    font_bold: str = "Segoe UI Bold"


# ── Script Parser ────────────────────────────────────────────────────────────

def parse_script(yaml_path: str) -> VideoScript:
    """Parse a YAML video script."""
    if not HAS_YAML:
        raise ImportError("PyYAML required: pip install pyyaml")

    with open(yaml_path, "r", encoding="utf-8") as f:
        data = yaml.safe_load(f)

    script = VideoScript()
    script.title = data.get("title", "Untitled")

    res = data.get("resolution", "1920x1080")
    if isinstance(res, str):
        w, h = res.split("x")
        script.resolution = (int(w), int(h))

    script.fps = data.get("fps", 30)
    script.voice = data.get("voice", "en-US-AriaNeural")
    script.voice_rate = data.get("voice_rate", "+0%")
    script.voice_pitch = data.get("voice_pitch", "+0Hz")
    script.background_music = data.get("background_music", "")
    script.music_volume = data.get("music_volume", 0.15)
    script.music_mood = data.get("music_mood", "")
    script.font = data.get("font", "Segoe UI")
    script.font_bold = data.get("font_bold", "Segoe UI Bold")

    for scene_data in data.get("scenes", []):
        scene = Scene()
        scene.narration = scene_data.get("narration", scene_data.get("narrate", ""))
        scene.visual = scene_data.get("visual", "slide")
        scene.title = scene_data.get("title", "")
        scene.subtitle = scene_data.get("subtitle", "")
        scene.bullets = scene_data.get("bullets", [])
        scene.image_path = scene_data.get("image", "")
        scene.video_path = scene_data.get("video", "")
        scene.duration = scene_data.get("duration", 0)
        scene.transition = scene_data.get("transition", "fade")
        scene.transition_duration = scene_data.get("transition_duration", 0.5)
        scene.background_color = scene_data.get("background", scene_data.get("background_color", "#1a1a2e"))
        scene.text_color = scene_data.get("text_color", "#ffffff")
        scene.accent_color = scene_data.get("accent_color", "#4fc3f7")
        scene.icon = scene_data.get("icon", "")
        scene.animation = scene_data.get("animation", "fade_in")
        script.scenes.append(scene)

    return script


# ── Visual Generators ────────────────────────────────────────────────────────

def _hex_to_rgb(hex_color: str) -> tuple:
    """Convert hex color to RGB tuple."""
    hex_color = hex_color.lstrip('#')
    return tuple(int(hex_color[i:i+2], 16) for i in (0, 2, 4))


def _find_font(name: str, size: int):
    """Find a font, falling back to defaults."""
    # Windows font paths
    font_paths = [
        f"C:/Windows/Fonts/{name.lower().replace(' ', '')}.ttf",
        f"C:/Windows/Fonts/{name.lower().replace(' ', '')}b.ttf",
        f"C:/Windows/Fonts/segoeui.ttf",
        f"C:/Windows/Fonts/arial.ttf",
    ]

    for path in font_paths:
        if os.path.exists(path):
            try:
                return ImageFont.truetype(path, size)
            except (OSError, IOError):
                continue

    return ImageFont.load_default()


def _get_font(name: str, size: int, bold: bool = False):
    """Get a font by name and size."""
    if bold:
        name = name + " Bold" if "Bold" not in name else name

    # Try system font lookup
    font_map = {
        "Segoe UI": "segoeui.ttf",
        "Segoe UI Bold": "segoeuib.ttf",
        "Segoe UI Light": "segoeuil.ttf",
        "Arial": "arial.ttf",
        "Arial Bold": "arialbd.ttf",
        "Calibri": "calibri.ttf",
        "Calibri Bold": "calibrib.ttf",
    }

    filename = font_map.get(name, name.lower().replace(" ", "") + ".ttf")
    path = f"C:/Windows/Fonts/{filename}"

    if os.path.exists(path):
        try:
            return ImageFont.truetype(path, size)
        except (OSError, IOError):
            pass

    # Fallback
    for fallback in ["segoeui.ttf", "arial.ttf"]:
        path = f"C:/Windows/Fonts/{fallback}"
        if os.path.exists(path):
            try:
                return ImageFont.truetype(path, size)
            except (OSError, IOError):
                continue

    return ImageFont.load_default()


def generate_slide(scene: Scene, resolution: tuple, output_path: str,
                   font_name: str = "Segoe UI", font_bold: str = "Segoe UI Bold"):
    """Generate a professional slide image from a scene."""
    if not HAS_PIL:
        raise ImportError("Pillow required: pip install Pillow")

    w, h = resolution
    bg = _hex_to_rgb(scene.background_color)
    text_color = _hex_to_rgb(scene.text_color)
    accent = _hex_to_rgb(scene.accent_color)

    img = Image.new("RGB", (w, h), bg)
    draw = ImageDraw.Draw(img)

    # Professional gradient background (radial-ish from center-bottom)
    for y in range(h):
        t = y / h
        # Darker at top, slightly lighter toward bottom-center
        r = int(bg[0] * (0.7 + 0.3 * t))
        g = int(bg[1] * (0.7 + 0.3 * t))
        b = int(min(bg[2] * (0.8 + 0.4 * t), 255))
        draw.line([(0, y), (w, y)], fill=(r, g, b))

    # Subtle grid/dot pattern (adds depth)
    for gx in range(0, w, 80):
        for gy in range(0, h, 80):
            dot_alpha = 15 + int(10 * (gy / h))
            draw.ellipse([(gx-1, gy-1), (gx+1, gy+1)],
                        fill=(bg[0]+dot_alpha, bg[1]+dot_alpha, min(bg[2]+dot_alpha, 255)))

    # Accent gradient bar at top (fades from full to transparent)
    for x in range(w):
        fade = 1.0 - abs(x - w/2) / (w/2) * 0.3  # stronger in center
        bar_color = (int(accent[0]*fade), int(accent[1]*fade), int(accent[2]*fade))
        draw.line([(x, 0), (x, 4)], fill=bar_color)

    # Glowing accent circle (top-right corner, subtle)
    glow_x, glow_y = int(w * 0.85), int(h * 0.15)
    for radius in range(120, 0, -2):
        alpha = max(0, int(8 * (1 - radius/120)))
        glow_color = (min(bg[0]+alpha, 255), min(bg[1]+alpha, 255), min(bg[2]+int(alpha*2), 255))
        draw.ellipse([(glow_x-radius, glow_y-radius), (glow_x+radius, glow_y+radius)],
                    outline=glow_color)

    # Measure the complete block before drawing so wrapped titles and body text
    # share the same safe area at every export resolution.
    scale = min(w / 1920, h / 1080)
    for _ in range(9):
        title_font = _get_font(font_bold, max(1, round((86 if scene.bullets else 112) * scale)), bold=True)
        sub_font = _get_font(font_name, max(1, round(46 * scale)))
        body_font = _get_font(font_name, max(1, round(42 * scale)))
        rows = []
        if scene.icon:
            rows.append((scene.icon, _get_font(font_name, max(1, round(90 * scale))), accent, 120, None))
        for line in _wrap_text(scene.title or "", title_font, w * 0.84, draw):
            rows.append((line, title_font, text_color, 110 if scene.bullets else 147, None))
        for line in _wrap_text(scene.subtitle or "", sub_font, w * 0.84, draw):
            rows.append((line, sub_font, accent, 70, None))
        heading_rows = len(rows)
        for bullet in scene.bullets:
            lines = _wrap_text(bullet, body_font, w * 0.77, draw)
            for i, line in enumerate(lines):
                rows.append((line, body_font, text_color, 78 if i == len(lines) - 1 else 56, i == 0))
        gap = 48 * scale if 0 < heading_rows < len(rows) else 0
        height = sum(row[3] for row in rows) * scale + gap
        if height <= h * 0.84 and all(draw.textlength(line, font=font) <= w * 0.84
                                      for line, font, *_ in rows):
            break
        scale *= 0.9
    else:
        raise ValueError("Slide text does not fit. Split the content into shorter scenes.")

    body_width = max((draw.textlength(row[0], font=body_font) for row in rows[heading_rows:]), default=0)
    body_x = (w - body_width + 36 * scale) / 2
    y = (h - height) / 2
    for index, (line, font, color, spacing, marker) in enumerate(rows):
        if index == heading_rows:
            y += gap
        mid = y + spacing * scale / 2
        if marker is None:
            draw.text((w / 2, mid), line, fill=color, font=font, anchor="mm")
        else:
            if marker:
                x = body_x - 30 * scale
                radius = 6 * scale
                draw.ellipse((x - radius, mid - radius, x + radius, mid + radius), fill=accent)
            draw.text((body_x, mid), line, fill=color, font=font, anchor="lm")
        y += spacing * scale

    # Bottom accent line
    draw.rectangle([(0, h-3), (w, h)], fill=(accent[0]//3, accent[1]//3, accent[2]//3))

    img.save(output_path, quality=95)
    return output_path


def _wrap_text(text: str, font, max_width: int, draw) -> list[str]:
    """Wrap text to fit within max_width."""
    words = text.split()
    lines = []
    current_line = ""

    for word in words:
        test_line = f"{current_line} {word}".strip()
        bbox = draw.textbbox((0, 0), test_line, font=font)
        if bbox[2] - bbox[0] <= max_width:
            current_line = test_line
        else:
            if current_line:
                lines.append(current_line)
            current_line = word

    if current_line:
        lines.append(current_line)
    return lines


# ── Video Assembly ───────────────────────────────────────────────────────────

class VideoCreator:
    """Generates complete videos from YAML scripts."""

    def __init__(self, script_path: str = None, script: VideoScript = None):
        if script:
            self.script = script
        elif script_path:
            self.script = parse_script(script_path)
        else:
            raise ValueError("Provide either script_path or script")

        self.temp_dir = None
        self.scene_files = []  # [(video_path, duration), ...]

    def generate(self, output_path: str, verbose: bool = True):
        """Generate the complete video."""
        if not self.script.scenes:
            raise ValueError("A video needs at least one scene.")
        if not isinstance(self.script.fps, int) or not 1 <= self.script.fps <= 120:
            raise ValueError("Use an integer frame rate between 1 and 120.")
        out_dir = Path(output_path).parent
        out_dir.mkdir(parents=True, exist_ok=True)

        import uuid
        self.temp_dir = out_dir / f".framegen-{uuid.uuid4().hex}"
        self.temp_dir.mkdir(parents=True, exist_ok=True)

        try:
            if verbose:
                print("=" * 60)
                print(f"GENERATING VIDEO: {self.script.title}")
                print("=" * 60)
                print(f"  Resolution: {self.script.resolution[0]}x{self.script.resolution[1]}")
                print(f"  Voice: {self.script.voice}")
                print(f"  Scenes: {len(self.script.scenes)}")

            # Step 1: Generate narration for all scenes
            if verbose:
                print("\n── Generating narration ──")
            narration_files = self._generate_all_narration(verbose)

            # Step 2: Generate visuals for all scenes
            if verbose:
                print("\n── Generating visuals ──")
            self._generate_all_scenes(narration_files, verbose)

            # Step 3: Concatenate all scenes
            if verbose:
                print("\n── Assembling video ──")

            # Auto-fetch background music if mood is set and no explicit path
            if not self.script.background_music and self.script.music_mood and HAS_MUSIC:
                total_dur = sum(d for _, d in self.scene_files)
                if verbose:
                    print(f"  ♪ Auto-fetching {self.script.music_mood} background music...")
                track = fetch_music(
                    mood=self.script.music_mood,
                    duration_range=(max(30, total_dur - 30), total_dur + 60),
                    verbose=verbose,
                )
                if track:
                    self.script.background_music = track

            assembled = self.temp_dir / ("assembled" + Path(output_path).suffix)
            self._assemble(str(assembled), verbose)
            summary = validate_media(assembled)
            os.replace(assembled, output_path)
            if verbose:
                size = os.path.getsize(output_path) / 1024 / 1024
                duration = summary["duration"]
                print(f"\n  ✅ DONE: {output_path}")
                print(f"     Duration: {duration:.1f}s | Size: {size:.1f} MB")

            return output_path

        finally:
            # Cleanup
            if self.temp_dir and self.temp_dir.exists():
                shutil.rmtree(str(self.temp_dir), ignore_errors=True)

    def _generate_all_narration(self, verbose: bool) -> list[str]:
        """Generate TTS audio for all scenes. Returns list of audio file paths."""
        narration_files = []

        for i, scene in enumerate(self.script.scenes):
            if scene.narration:
                extension = narration_extension(self.script.voice)
                audio_path = str(self.temp_dir / f"narr_{i:02d}{extension}")
                dur = generate_narration(
                    scene.narration, audio_path,
                    voice=self.script.voice,
                    rate=self.script.voice_rate,
                    pitch=self.script.voice_pitch,
                )
                narration_files.append(audio_path)
                if verbose:
                    print(f"  Scene {i+1}: {dur:.1f}s — \"{scene.narration[:50]}...\"")
            else:
                narration_files.append(None)
                if verbose:
                    print(f"  Scene {i+1}: (no narration)")

        return narration_files

    def _generate_all_scenes(self, narration_files: list, verbose: bool):
        """Generate video for each scene (visual + audio)."""
        self.scene_files = []

        for i, scene in enumerate(self.script.scenes):
            scene_path = str(self.temp_dir / f"scene_{i:02d}.mp4")
            narr_path = narration_files[i]

            # Determine duration
            if scene.duration > 0:
                duration = scene.duration
            elif scene.visual == "video" and scene.video_path:
                duration = self._get_duration(scene.video_path)
            elif narr_path:
                duration = self._get_duration(narr_path) + 0.5  # padding
            else:
                duration = 3.0  # default

            # Generate visual
            if scene.visual == "slide":
                self._render_slide_scene(scene, narr_path, duration, scene_path)
            elif scene.visual == "image" and scene.image_path:
                self._render_image_scene(scene, narr_path, duration, scene_path)
            elif scene.visual == "video" and scene.video_path:
                self._render_video_scene(scene, narr_path, duration, scene_path)
            else:
                self._render_slide_scene(scene, narr_path, duration, scene_path)

            self.scene_files.append((scene_path, duration))

            if verbose:
                size = os.path.getsize(scene_path) / 1024 / 1024 if os.path.exists(scene_path) else 0
                print(f"  Scene {i+1}: {duration:.1f}s ({size:.1f} MB) — {scene.visual}: \"{scene.title[:40]}\"")

    def _render_slide_scene(self, scene: Scene, narr_path: str, duration: float, output_path: str):
        """Render a text slide scene with optional narration."""
        w, h = self.script.resolution

        # Generate the slide image
        slide_path = str(self.temp_dir / f"_slide_{Path(output_path).stem}.png")
        generate_slide(scene, self.script.resolution, slide_path,
                      self.script.font, self.script.font_bold)

        # Build FFmpeg command: image → video with animation
        vf = self._build_animation_filter(scene, duration, w, h)

        cmd = ["ffmpeg", "-y", "-loop", "1", "-framerate", str(self.script.fps), "-i", slide_path]

        if narr_path:
            cmd += ["-i", narr_path, "-af", "apad"]
        else:
            cmd += ["-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo"]

        cmd += ["-vf", vf]
        cmd += ["-t", str(duration)]
        cmd += ["-c:v", "libx264", "-crf", "20", "-preset", "fast",
                "-pix_fmt", "yuv420p"]

        cmd += ["-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2", output_path]
        run_command(cmd, f"render slide scene {output_path}")
        validate_media(output_path)

    def _render_image_scene(self, scene: Scene, narr_path: str, duration: float, output_path: str):
        """Render a scene with an image/screenshot background + Ken Burns."""
        w, h = self.script.resolution
        img_path = scene.image_path

        if not os.path.exists(img_path):
            # Fall back to slide
            self._render_slide_scene(scene, narr_path, duration, output_path)
            return

        # Ken Burns: slight zoom in over duration. Keep it clean; scene cuts are
        # handled by assembly, not per-scene fade filters.
        frames = max(1, math.ceil(duration * self.script.fps))
        vf = (f"zoompan=z='1+0.05*on/{frames}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'"
              f":d={frames}:s={w}x{h}:fps={self.script.fps},format=yuv420p")

        cmd = ["ffmpeg", "-y", "-i", img_path]
        if narr_path:
            cmd += ["-i", narr_path, "-af", "apad"]
        else:
            cmd += ["-f", "lavfi", "-i", "anullsrc=r=44100:cl=stereo"]

        cmd += ["-vf", vf, "-t", str(duration),
                "-c:v", "libx264", "-crf", "20", "-preset", "fast",
                "-pix_fmt", "yuv420p",
                "-c:a", "aac", "-b:a", "128k", "-shortest",
                output_path]

        run_command(cmd, f"render image scene {output_path}")
        validate_media(output_path)

    def _render_video_scene(self, scene: Scene, narr_path: str, duration: float, output_path: str):
        """Render a scene using a video clip with optional narration overlay."""
        clip_path = scene.video_path

        if not os.path.exists(clip_path):
            self._render_slide_scene(scene, narr_path, duration, output_path)
            return

        w, h = self.script.resolution
        video_filter = f"scale={w}:{h}:force_original_aspect_ratio=decrease,pad={w}:{h}:(ow-iw)/2:(oh-ih)/2,setsar=1,fps={self.script.fps},setpts=PTS-STARTPTS"
        has_clip_audio = media_summary(clip_path)["audio_streams"] > 0
        cmd = ["ffmpeg", "-y", "-i", clip_path]
        if narr_path:
            cmd += ["-i", narr_path]
            if has_clip_audio:
                cmd += ["-filter_complex",
                        f"[0:v]{video_filter}[vout];[0:a]volume=0.3,asetpts=PTS-STARTPTS[bg];[1:a]volume=1.0,asetpts=PTS-STARTPTS[narr];[bg][narr]amix=inputs=2:duration=first[aout]",
                        "-map", "[vout]", "-map", "[aout]"]
            else:
                cmd += ["-filter_complex",
                        f"[0:v]{video_filter}[vout];[1:a]volume=1.0,asetpts=PTS-STARTPTS[aout]",
                        "-map", "[vout]", "-map", "[aout]"]
        else:
            if has_clip_audio:
                cmd += ["-vf", video_filter, "-af", "asetpts=PTS-STARTPTS"]
            else:
                cmd += ["-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo",
                        "-filter_complex", f"[0:v]{video_filter}[vout]",
                        "-map", "[vout]", "-map", "1:a"]

        cmd += ["-t", str(duration),
                "-c:v", "libx264", "-crf", "20", "-preset", "fast",
                "-pix_fmt", "yuv420p",
                "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2",
                output_path]

        run_command(cmd, f"render video scene {output_path}")
        validate_media(output_path)

    def _build_animation_filter(self, scene: Scene, duration: float, w: int, h: int) -> str:
        """Build FFmpeg video filter for scene animation."""
        # Professional demos should feel like intentional slide cuts, not flashy
        # per-scene fades. Keep legacy animation names accepted in YAML, but do
        # not translate them into fade/overlay filters by default.
        return "null"

    def _assemble(self, output_path: str, verbose: bool):
        """Concatenate all scenes into final video."""
        if not self.scene_files:
            print("  No scenes to assemble!")
            return

        scene_paths = [scene_path for scene_path, _ in self.scene_files]
        concat_videos(scene_paths, output_path, crf=20, preset="fast",
                      normalize_narration=any(scene.narration for scene in self.script.scenes))

        # Mix background music if specified
        if self.script.background_music and os.path.exists(self.script.background_music):
            self._add_background_music(output_path, verbose)

    def _add_background_music(self, video_path: str, verbose: bool):
        """Mix background music into the video."""
        music_path = self.script.background_music
        vol = self.script.music_volume

        temp_out = str(self.temp_dir / "with_music.mp4")
        vid_dur = self._get_duration(video_path)
        fade_out_start = max(0, vid_dur - 3)
        cmd = [
            "ffmpeg", "-y", "-i", video_path, "-i", music_path,
            "-filter_complex",
            f"[1:a]volume={vol},afade=in:st=0:d=2,afade=out:st={fade_out_start}:d=3[music];"
            f"[0:a][music]amix=inputs=2:duration=first[aout]",
            "-map", "0:v", "-map", "[aout]",
            "-c:v", "copy", "-c:a", "aac", "-b:a", "192k",
            temp_out
        ]
        run_command(cmd, f"mix background music into {video_path}")
        validate_media(temp_out)
        shutil.move(temp_out, video_path)
        if verbose:
            print(f"  + Background music mixed")

    @staticmethod
    def _get_duration(path: str) -> float:
        """Get duration of audio/video file."""
        r = subprocess.run(
            ["ffprobe", "-v", "quiet", "-show_entries", "format=duration",
             "-of", "csv=p=0", path],
            capture_output=True, text=True
        )
        try:
            return float(r.stdout.strip())
        except (ValueError, TypeError):
            return 0


# ── CLI ──────────────────────────────────────────────────────────────────────

if __name__ == "__main__":
    import sys

    if len(sys.argv) < 2:
        print("Usage: python video_creator.py <script.yaml> [output.mp4]")
        print("\nGenerates a video from a YAML script with TTS narration.")
        sys.exit(1)

    script_path = sys.argv[1]
    output_path = sys.argv[2] if len(sys.argv) > 2 else "output.mp4"

    creator = VideoCreator(script_path)
    creator.generate(output_path)
