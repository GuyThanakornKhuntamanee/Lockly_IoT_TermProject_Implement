"""Minimal SSH helper for the Pi while password auth is still in use.

Password comes from PI_PASSWORD so it never lands in a file or shell history.
Once the public key is installed, plain `ssh hextech@pi-...` works.
"""

import os
import sys

import paramiko

HOST = os.environ.get("PI_HOST", "pi-6733203421.local")
USER = os.environ.get("PI_USER", "hextech")


def connect() -> paramiko.SSHClient:
    client = paramiko.SSHClient()
    client.load_system_host_keys()
    client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    client.connect(
        HOST,
        username=USER,
        password=os.environ["PI_PASSWORD"],
        timeout=15,
        auth_timeout=20,
        banner_timeout=20,
    )
    return client


def main() -> int:
    if len(sys.argv) < 2:
        print("usage: pi.py <remote command>", file=sys.stderr)
        return 2
    client = connect()
    try:
        if sys.argv[1] == "--install-key":
            key = os.path.expanduser("~/.ssh/id_ed25519.pub")
            with open(key, encoding="ascii") as handle:
                pub = handle.read().strip()
            cmd = (
                "mkdir -p ~/.ssh && chmod 700 ~/.ssh && touch ~/.ssh/authorized_keys && "
                f"grep -qxF '{pub}' ~/.ssh/authorized_keys || echo '{pub}' >> ~/.ssh/authorized_keys; "
                "chmod 600 ~/.ssh/authorized_keys; echo KEY_INSTALLED"
            )
        else:
            cmd = sys.argv[1]
        _stdin, stdout, stderr = client.exec_command(cmd, timeout=120)
        out = stdout.read().decode(errors="replace")
        err = stderr.read().decode(errors="replace")
        code = stdout.channel.recv_exit_status()
        sys.stdout.write(out)
        if err:
            sys.stderr.write(err)
        return code
    finally:
        client.close()


if __name__ == "__main__":
    raise SystemExit(main())
