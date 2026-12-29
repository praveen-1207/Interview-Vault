"""Build a self-contained application archive without local settings or admin code."""

import os
import shutil
import subprocess
import tempfile
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BACKEND = ROOT / "backend"
FRONTEND = ROOT / "frontend"
OUT = ROOT / "release"


def build():
    npm = shutil.which("npm.cmd" if os.name == "nt" else "npm")
    if not npm:
        raise SystemExit("Install Node.js and npm to build HirePilot.")
    with tempfile.TemporaryDirectory(prefix="hirepilot-") as temp:
        # Vite needs the same expanded Windows path that Node uses for realpath.
        stage = Path(temp).resolve()
        for folder in ("src", "public", "tests"):
            shutil.copytree(FRONTEND / folder, stage / folder)
        for pattern in ("package*.json", "tsconfig*.json", "*.config.*", "index.html"):
            for source in FRONTEND.glob(pattern):
                shutil.copy2(source, stage)
        env = {k: v for k, v in os.environ.items() if not k.startswith("VITE_")}
        env.update(VITE_API_URL="/api/v1", VITE_DEV_GUEST="false")
        for command in (
            [npm, "ci", "--include=dev", "--no-fund", "--no-audit", "--prefer-offline"],
            ["node", "--test", "tests/coaching.test.cjs"],
            [npm, "run", "build"],
        ):
            subprocess.run(command, cwd=stage, env=env, check=True)
        archive = stage / "hirepilot.zip"
        with zipfile.ZipFile(archive, "w", zipfile.ZIP_DEFLATED) as bundle:
            for source in sorted((BACKEND / "app").rglob("*.py")):
                bundle.write(source, source.relative_to(BACKEND))
            for name in (
                "requirements.txt",
                "serve.py",
                ".python-version",
                "migrations/003_coaching.sql",
            ):
                bundle.write(BACKEND / name, name)
            for source in sorted((stage / "dist").rglob("*")):
                if source.is_file() and source.suffix in {
                    ".css",
                    ".js",
                    ".svg",
                    ".html",
                    ".woff2",
                    ".png",
                    ".ico",
                }:
                    bundle.write(
                        source, Path("site") / source.relative_to(stage / "dist")
                    )
            bundle.write(ROOT / "docs" / "deployment.md", "DEPLOY.md")
        OUT.mkdir(exist_ok=True)
        target = OUT / archive.name
        shutil.copyfile(archive, target)
        print(f"Created {target}")


if __name__ == "__main__":
    build()
