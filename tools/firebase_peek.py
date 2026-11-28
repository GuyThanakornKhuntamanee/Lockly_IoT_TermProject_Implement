"""Read-only peek at the Firebase tree, used to verify the Pi writes too."""

import requests
from google.auth.transport.requests import Request
from google.oauth2 import service_account

SCOPES = [
    "https://www.googleapis.com/auth/firebase.database",
    "https://www.googleapis.com/auth/cloud-platform",
    "https://www.googleapis.com/auth/userinfo.email",
]


def main() -> None:
    env = {}
    for line in open(".env", encoding="utf-8"):
        if "=" in line and not line.lstrip().startswith("#"):
            key, value = line.split("=", 1)
            env[key.strip()] = value.strip()
    creds = service_account.Credentials.from_service_account_file(
        "secrets/firebase-service-account.json", scopes=SCOPES
    )
    creds.refresh(Request())
    base = env["FIREBASE_DB_URL"].rstrip("/")
    headers = {"Authorization": "Bearer " + creds.token}
    for path in ("lockers/01.json", "transactions.json?shallow=true", "inspections.json?shallow=true"):
        response = requests.get(f"{base}/{path}", headers=headers, timeout=20)
        print(path, "->", response.status_code, response.text[:200].replace("\n", " "))


if __name__ == "__main__":
    main()
