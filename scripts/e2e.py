#!/usr/bin/env python3
"""End-to-end verification of the NextFace main scenarios.

Run it with the face-service virtual environment, which already provides
OpenCV and NumPy:

    cd face-service
    .venv/bin/python ../scripts/e2e.py

Prerequisites: PostgreSQL, the face service on FACE_SERVICE_URL and the backend
on BACKEND_URL must be running. The script creates a throwaway user, an
application and temporary images, and removes the created records at the end.
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid
from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
BACKEND = os.getenv("BACKEND_URL", "http://localhost:8080").rstrip("/")
FACE = os.getenv("FACE_SERVICE_HTTP_URL", "http://127.0.0.1:8010").rstrip("/")
JWT_SECRET = os.getenv("JWT_SECRET", "nextface-development-only-secret-key-change-me")
FIXTURES = ROOT / "face-service" / "tests" / "fixtures"

PASSED = 0
FAILED = 0


def check(name: str, condition: bool, detail: str = "") -> None:
    global PASSED, FAILED
    if condition:
        PASSED += 1
        print(f"PASS  {name}")
    else:
        FAILED += 1
        print(f"FAIL  {name}" + (f" — {detail}" if detail else ""))


def _parse(raw: bytes):
    if not raw:
        return None
    try:
        return json.loads(raw)
    except ValueError:
        return raw.decode("utf-8", "replace")


def _multipart(fields: dict[str, str], files: list[tuple[str, str, bytes, str]]):
    boundary = f"----nextface-{uuid.uuid4().hex}"
    chunks: list[bytes] = []
    for name, value in fields.items():
        chunks.append(
            f'--{boundary}\r\nContent-Disposition: form-data; name="{name}"\r\n\r\n'.encode()
            + str(value).encode()
            + b"\r\n"
        )
    for name, filename, data, content_type in files:
        chunks.append(
            f'--{boundary}\r\nContent-Disposition: form-data; name="{name}"; '
            f'filename="{filename}"\r\nContent-Type: {content_type}\r\n\r\n'.encode()
            + data
            + b"\r\n"
        )
    chunks.append(f"--{boundary}--\r\n".encode())
    return b"".join(chunks), f"multipart/form-data; boundary={boundary}"


def call(
    method: str,
    url: str,
    *,
    payload=None,
    token: str | None = None,
    fields: dict[str, str] | None = None,
    files: list[tuple[str, str, bytes, str]] | None = None,
    timeout: int = 60,
):
    headers: dict[str, str] = {}
    body: bytes | None = None
    if fields is not None or files is not None:
        body, content_type = _multipart(fields or {}, files or [])
        headers["Content-Type"] = content_type
    elif payload is not None:
        body = json.dumps(payload).encode()
        headers["Content-Type"] = "application/json"
    if token:
        headers["Authorization"] = f"Bearer {token}"

    request = urllib.request.Request(url, data=body, headers=headers, method=method)
    try:
        with urllib.request.urlopen(request, timeout=timeout) as response:
            return response.status, _parse(response.read())
    except urllib.error.HTTPError as error:
        return error.code, _parse(error.read())
    except urllib.error.URLError as error:
        return 0, {"error": "NETWORK_ERROR", "message": str(error.reason)}


def image_file(path: Path) -> tuple[str, str, bytes, str]:
    return ("image", path.name, path.read_bytes(), "image/jpeg")


def _b64(data: bytes) -> bytes:
    return base64.urlsafe_b64encode(data).rstrip(b"=")


def make_expired_token(user_id: str, email: str) -> str:
    now = int(time.time())
    header = _b64(json.dumps({"alg": "HS256", "typ": "JWT"}, separators=(",", ":")).encode())
    payload = _b64(
        json.dumps(
            {"sub": user_id, "email": email, "iat": now - 7200, "exp": now - 3600},
            separators=(",", ":"),
        ).encode()
    )
    signing_input = header + b"." + payload
    signature = _b64(hmac.new(JWT_SECRET.encode(), signing_input, hashlib.sha256).digest())
    return (signing_input + b"." + signature).decode()


def wait_for(url: str, attempts: int = 40) -> bool:
    for _ in range(attempts):
        status, _ = call("GET", url, timeout=5)
        if status == 200:
            return True
        time.sleep(0.5)
    return False


def main() -> int:
    if not wait_for(f"{BACKEND}/api/health", 1):
        print(f"Backend is not reachable at {BACKEND}")
        return 2
    if not wait_for(f"{FACE}/health", 1):
        print(f"Face service is not reachable at {FACE}")
        return 2

    email = f"e2e-{int(time.time())}-{uuid.uuid4().hex[:6]}@example.com"
    password = "Password123!"
    face = FIXTURES / "face.jpg"
    other_face = FIXTURES / "face2.jpg"

    # --- Registration, password login, JWT ---
    status, body = call(
        "POST", f"{BACKEND}/api/auth/register", payload={"email": email, "password": password}
    )
    check("registration returns 201", status == 201, str(body))
    token = (body or {}).get("accessToken")
    user_id = str(((body or {}).get("user") or {}).get("id"))
    check("registration returns a token", bool(token))
    check("registration returns the email", ((body or {}).get("user") or {}).get("email") == email)

    status, body = call(
        "POST", f"{BACKEND}/api/auth/login", payload={"email": email, "password": password}
    )
    check("password login succeeds", status == 200 and bool(body.get("accessToken")), str(body))

    status, body = call(
        "POST", f"{BACKEND}/api/auth/login", payload={"email": email, "password": "WrongPass123!"}
    )
    check("incorrect password returns 401", status == 401 and body.get("error") == "INVALID_CREDENTIALS", str(body))

    status, body = call("GET", f"{BACKEND}/api/auth/me", token=token)
    check("JWT is accepted", status == 200 and body.get("email") == email, str(body))

    status, _ = call("GET", f"{BACKEND}/api/auth/me")
    check("missing JWT returns 401", status == 401)

    status, _ = call("GET", f"{BACKEND}/api/auth/me", token=token + "tampered")
    check("tampered JWT returns 401", status == 401)

    expired = make_expired_token(user_id, email)
    status, _ = call("GET", f"{BACKEND}/api/auth/me", token=expired)
    check("expired JWT returns 401", status == 401)

    # --- API protection ---
    for path in ("/api/face/profile", "/api/applications"):
        status, _ = call("GET", f"{BACKEND}{path}")
        check(f"{path} requires a token", status == 401)

    # --- Face enrollment ---
    status, body = call(
        "POST",
        f"{BACKEND}/api/face/enroll",
        token=token,
        files=[image_file(face)],
    )
    check("face enrollment succeeds", status == 200 and bool(body.get("id")), str(body))

    status, body = call("GET", f"{BACKEND}/api/face/profile", token=token)
    check("profile is enrolled", status == 200 and body.get("enrolled") is True, str(body))

    status, body = call(
        "POST", f"{BACKEND}/api/face/enroll", token=token, files=[image_file(face)]
    )
    check("duplicate enrollment returns 409", status == 409 and body.get("error") == "FACE_PROFILE_EXISTS", str(body))

    # --- Face login ---
    status, body = call(
        "POST", f"{BACKEND}/api/face/login", fields={"email": email}, files=[image_file(face)]
    )
    check("face login succeeds", status == 200 and bool(body.get("accessToken")), str(body))

    status, body = call(
        "POST", f"{BACKEND}/api/face/login", fields={"email": email}, files=[image_file(other_face)]
    )
    check("different face returns 401", status == 401 and body.get("error") == "FACE_AUTH_FAILED", str(body))

    status, body = call(
        "POST",
        f"{BACKEND}/api/face/login",
        fields={"email": "unknown@example.com"},
        files=[image_file(face)],
    )
    check("unknown email returns 401", status == 401, str(body))

    # --- Poor input images (overwrite avoids the duplicate check) ---
    with tempfile.TemporaryDirectory() as directory:
        tmp = Path(directory)
        base = cv2.imread(str(face))
        blank = np.zeros((480, 640, 3), dtype=np.uint8)
        cv2.imwrite(str(tmp / "blank.jpg"), blank)
        doubled = np.hstack([base, base])
        cv2.imwrite(str(tmp / "two-faces.jpg"), doubled)
        blurred = cv2.GaussianBlur(base, (51, 51), 0)
        blurred = cv2.resize(blurred, (base.shape[1] // 3, base.shape[0] // 3))
        blurred = cv2.resize(blurred, (base.shape[1], base.shape[0]))
        cv2.imwrite(str(tmp / "blurred.jpg"), blurred)

        status, body = call(
            "POST", f"{BACKEND}/api/face/enroll?overwrite=true", token=token,
            files=[image_file(tmp / "blank.jpg")],
        )
        check("enrollment without a face is rejected", status == 422, str(body))

        status, body = call(
            "POST", f"{BACKEND}/api/face/enroll?overwrite=true", token=token,
            files=[image_file(tmp / "two-faces.jpg")],
        )
        check("enrollment with two faces is rejected", status == 422, str(body))

        status, body = call(
            "POST", f"{BACKEND}/api/face/enroll?overwrite=true", token=token,
            files=[image_file(tmp / "blurred.jpg")],
        )
        check("enrollment with a blurry image is rejected", status == 422, str(body))

        # --- Liveness ---
        frames = []
        for index, shear in enumerate((0.0, 0.3, 0.45)):
            matrix = np.float32([[1, shear, 0], [0, 1, 0]])
            warped = cv2.warpAffine(
                base, matrix, (base.shape[1], base.shape[0]), borderMode=cv2.BORDER_REPLICATE
            )
            path = tmp / f"frame-{index}.jpg"
            cv2.imwrite(str(path), warped)
            frames.append(("images", path.name, path.read_bytes(), "image/jpeg"))

        status, body = call(
            "POST", f"{FACE}/face/liveness?challenge=turn_right", files=frames
        )
        check("liveness head turn passes", status == 200 and body.get("passed") is True, str(body))

        status, body = call(
            "POST", f"{FACE}/face/liveness?challenge=turn_left", files=frames
        )
        check("liveness rejects the opposite direction", status == 200 and body.get("passed") is False, str(body))

    # --- Third-party integration ---
    redirect_uri = "http://localhost:3101/callback"
    status, body = call(
        "POST",
        f"{BACKEND}/api/applications",
        token=token,
        payload={"name": "E2E demo", "redirectUrl": redirect_uri},
    )
    check("application creation succeeds", status == 201 and bool(body.get("clientSecret")), str(body))
    client_id = (body or {}).get("clientId")
    client_secret = (body or {}).get("clientSecret")
    application_id = (body or {}).get("id")

    status, body = call(
        "POST",
        f"{BACKEND}/api/applications",
        token=token,
        payload={"name": "Bad redirect", "redirectUrl": "http://example.com/callback"},
    )
    check("non-local http redirect is rejected", status == 400 and body.get("error") == "INVALID_REDIRECT_URI", str(body))

    status, body = call(
        "GET",
        f"{BACKEND}/api/integration/authorize?client_id={client_id}"
        f"&redirect_uri=http://localhost:3101/other&state=abc",
        token=token,
    )
    check("mismatched redirect URI is rejected", status == 400, str(body))

    status, body = call(
        "GET",
        f"{BACKEND}/api/integration/authorize?client_id={client_id}"
        f"&redirect_uri={urllib.parse.quote(redirect_uri, safe='')}&state=abc",
        token=token,
    )
    redirect_url = (body or {}).get("redirectUrl", "")
    check(
        "authorize returns a redirect with code and state",
        status == 200 and "code=" in redirect_url and "state=abc" in redirect_url,
        str(body),
    )
    code = ""
    if "code=" in redirect_url:
        parsed = urllib.parse.parse_qs(urllib.parse.urlsplit(redirect_url).query)
        code = parsed.get("code", [""])[0]

    status, body = call(
        "POST",
        f"{BACKEND}/api/integration/token",
        payload={"clientId": client_id, "clientSecret": "wrong", "code": code},
    )
    check("wrong client secret returns 401", status == 401 and body.get("error") == "INVALID_CLIENT", str(body))

    status, body = call(
        "POST",
        f"{BACKEND}/api/integration/token",
        payload={"clientId": client_id, "clientSecret": client_secret, "code": "invalid-code"},
    )
    check("unknown authorization code returns 400", status == 400 and body.get("error") == "INVALID_GRANT", str(body))

    # --- Demo client (server-side exchange) ---
    demo_env = {
        **os.environ,
        "PORT": "3101",
        "NEXTFACE_URL": "http://localhost:3000",
        "BACKEND_URL": BACKEND,
        "CLIENT_ID": client_id,
        "CLIENT_SECRET": client_secret,
        "REDIRECT_URI": redirect_uri,
    }
    demo = subprocess.Popen(
        ["node", "server.js"],
        cwd=ROOT / "demo-client",
        env=demo_env,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    try:
        ready = wait_for("http://127.0.0.1:3101/", 40)
        check("demo client starts", ready)
        if ready:
            status, _ = call("GET", "http://127.0.0.1:3101/callback")
            check("demo callback page is served", status == 200)
            status, _ = call("GET", "http://127.0.0.1:3101/sdk/nextface.js")
            check("demo client serves the SDK", status == 200)

            status, body = call(
                "POST", "http://127.0.0.1:3101/session", payload={"code": code}
            )
            demo_token = (body or {}).get("accessToken")
            check(
                "demo client exchanges the code",
                status == 200 and bool(demo_token)
                and ((body or {}).get("user") or {}).get("email") == email,
                str(body),
            )

            status, body = call("GET", f"{BACKEND}/api/integration/userinfo", token=demo_token)
            check("userinfo returns permitted data", status == 200 and body.get("email") == email, str(body))

            status, body = call("POST", "http://127.0.0.1:3101/session", payload={"code": code})
            check("authorization code cannot be reused", status == 400, str(body))
    finally:
        demo.terminate()
        demo.wait(timeout=10)

    status, body = call(
        "POST",
        f"{BACKEND}/api/integration/token",
        payload={"clientId": client_id, "clientSecret": client_secret, "code": code},
    )
    check("consumed authorization code returns 400", status == 400 and body.get("error") == "INVALID_GRANT", str(body))

    # --- Cleanup and final checks ---
    status, _ = call("DELETE", f"{BACKEND}/api/applications/{application_id}", token=token)
    check("application deletion succeeds", status == 204)
    status, body = call("GET", f"{BACKEND}/api/applications/{application_id}", token=token)
    check("deleted application returns 404", status == 404, str(body))

    status, _ = call("DELETE", f"{BACKEND}/api/face/profile", token=token)
    check("face profile deletion succeeds", status == 204)
    status, body = call("GET", f"{BACKEND}/api/face/profile", token=token)
    check("profile is removed", status == 200 and body.get("enrolled") is False, str(body))

    print(f"\n{PASSED} passed, {FAILED} failed")
    return 1 if FAILED else 0


if __name__ == "__main__":
    sys.exit(main())
