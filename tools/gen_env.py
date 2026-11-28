"""Create .env from .env.example, generating every __GENERATE__ secret once.

Idempotent: an existing .env is never modified, so re-running cannot clobber
credentials. Run on Windows and on the Pi (same file, same names).
"""

from pathlib import Path
import secrets
import string
import sys

ROOT = Path(__file__).resolve().parent.parent

# No shell-unsafe characters: these values end up inside mosquitto_passwd too.
ALPHABET = string.ascii_letters + string.digits


def token(length: int) -> str:
    return "".join(secrets.choice(ALPHABET) for _ in range(length))


def main() -> int:
    example = ROOT / ".env.example"
    target = ROOT / ".env"
    if target.exists():
        print(".env already exists - left untouched")
        return 0
    lines = []
    for line in example.read_text(encoding="utf-8").splitlines():
        if "__GENERATE__" in line:
            key = line.split("=", 1)[0]
            length = 40 if key.endswith("_SECRET") else 32
            line = f"{key}={token(length)}"
        lines.append(line)
    target.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"wrote {target} with {len(lines)} keys")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
