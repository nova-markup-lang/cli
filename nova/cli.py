"""Nova CLI entry point - delegates to the Zig binary."""

import subprocess
import sys
import os
import shutil
import importlib.resources


def _is_zig_binary(path: str) -> bool:
    try:
        with open(path, "rb") as f:
            header = f.read(4)
            return header[:2] == b"\x7f\x45"
    except OSError:
        return False

def _find_binary() -> str:
    paths = [
        os.path.join(os.path.dirname(__file__), "..", "zig-out", "bin", "nova"),
        os.path.join(os.path.dirname(__file__), "..", "target", "nova"),
        os.path.join(os.path.dirname(__file__), "..", "nova"),
    ]
    for p in paths:
        if p and os.path.isfile(p) and os.access(p, os.X_OK) and _is_zig_binary(p):
            return os.path.abspath(p)
    for p in os.environ.get("PATH", "").split(os.pathsep):
        candidate = os.path.join(p, "nova")
        if candidate and os.path.isfile(candidate) and os.access(candidate, os.X_OK) and _is_zig_binary(candidate):
            return os.path.abspath(candidate)
    return ""


def main() -> None:
    binary = _find_binary()
    if not binary:
        msg = (
            "Nova Zig binary not found.\n"
            "  Build with:  zig build\n"
            "  Or install from: https://github.com/nova-lang/nova\n"
        )
        print(msg, file=sys.stderr)
        sys.exit(1)

    result = subprocess.run([binary, *sys.argv[1:]])
    sys.exit(result.returncode)


if __name__ == "__main__":
    main()
