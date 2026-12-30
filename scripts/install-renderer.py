"""Install the Windows renderer lock into the interpreter running this script."""
import hashlib
from importlib.metadata import distributions
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import sysconfig
from urllib.error import HTTPError
from urllib.parse import unquote, urlsplit
from urllib.request import urlopen


def sha256(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def retain_wheel(url, folder):
    parts = urlsplit(url)
    match = re.fullmatch(r"/([^/]+/[^/]+)/releases/download/([^/]+)/([^/]+\.whl)", parts.path)
    digest = re.fullmatch(r"sha256=([a-f0-9]{64})", parts.fragment)
    if parts.scheme != "https" or parts.netloc != "github.com" or not match or not digest:
        raise ValueError(f"Expected a SHA-256-pinned GitHub release wheel: {url}")
    repository, tag, encoded_name = match.groups()
    name = unquote(encoded_name)
    if Path(name).name != name:
        raise ValueError(f"Invalid wheel filename: {name}")
    wheel = folder / name
    expected = digest.group(1)
    if wheel.is_file() and sha256(wheel) == expected:
        return wheel, expected
    partial = wheel.with_suffix(".whl.part")
    try:
        try:
            with urlopen(url.split("#", 1)[0], timeout=120) as response, partial.open("wb") as output:
                shutil.copyfileobj(response, output)
        except HTTPError as exc:
            if exc.code not in (401, 403, 404) or not shutil.which("gh"):
                raise
            with partial.open("wb") as output:
                subprocess.run(["gh", "release", "download", tag, "--repo", repository,
                                "--pattern", name, "--output", "-"], stdout=output, check=True)
        if sha256(partial) != expected:
            raise ValueError(f"Release wheel SHA-256 mismatch: {name}")
        partial.replace(wheel)
    finally:
        partial.unlink(missing_ok=True)
    return wheel, expected


def main():
    template = Path(__file__).resolve().parents[1] / "template"
    prefix = Path(sys.prefix)
    optional_package = template.parent / ".a2swe" / "genaid-audio"
    bridge = Path(sysconfig.get_path("purelib")) / "a2swe_genaid_audio.pth"
    if bridge.is_file() and not optional_package.exists():
        entries = bridge.read_text(encoding="utf-8-sig").splitlines()
        if str(optional_package) in entries:
            bridge.write_text("\n".join(line for line in entries if line != str(optional_package)) + "\n",
                              encoding="utf-8")
    retained = prefix / "verified-wheels"
    retained.mkdir(exist_ok=True)
    sources = json.loads((template / "speech-sources.json").read_text(encoding="utf-8"))
    effective = []
    receipt = {}
    for line in (template / "requirements.lock.txt").read_text(encoding="utf-8").splitlines():
        name, separator, url = line.partition(" @ ")
        if separator:
            wheel, digest = retain_wheel(url, retained)
            if name in sources:
                if digest != sources[name]["sha256"]:
                    raise ValueError(f"{name} wheel disagrees with speech-sources.json")
                receipt[name] = {**sources[name], "version": wheel.name.split("-")[1]}
            line = f"{name} @ {wheel.as_uri()}#sha256={digest}"
        effective.append(line)
    if receipt.keys() != sources.keys():
        raise ValueError("Renderer lock omits a pinned speech fork")
    uv = sys.argv[1]
    subprocess.run([uv, "pip", "install", "--python", sys.executable, "--find-links", str(retained),
                    "--require-hashes", "-r", "-"],
                   input="\n".join(effective) + "\n", text=True, check=True)
    framegen = template.parent / "library" / "integrations" / "framegen"
    locked = {re.split(r"[ =]", line, maxsplit=1)[0].lower().replace("_", "-")
              for line in effective if line and not line.startswith("#")}
    constraints = []
    for package in distributions():
        name = package.metadata["Name"]
        # PEP 440 permits local build labels (+darbot, +py315) only with equality.
        operator = "==" if "+" in package.version or name.lower().replace("_", "-") in locked else ">="
        constraints.append(f"{name}{operator}{package.version}")
    subprocess.run([uv, "pip", "install", "--python", sys.executable, "-r", "requirements.txt",
                    "--constraints", "-"], cwd=framegen,
                   input="\n".join(constraints) + "\n", text=True, check=True)
    subprocess.run([uv, "pip", "check", "--python", sys.executable], check=True)
    target = prefix / "a2swe-speech-wheels.json"
    partial = target.with_suffix(".json.part")
    partial.write_text(json.dumps(receipt, indent=2) + "\n", encoding="utf-8")
    os.replace(partial, target)


if __name__ == "__main__":
    main()
