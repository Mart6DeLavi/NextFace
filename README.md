# NextFace

NextFace is an educational prototype of a centralized biometric authentication system based on
face recognition. Third-party websites can integrate it through a small JavaScript SDK: the user
authenticates on the NextFace website and returns to the integrating site with a one-time
authorization code.

The full technical specification and roadmap live in [PLAN.md](PLAN.md).

## Repository structure

```text
backend/       Spring Boot REST API (Java 21)
frontend/      Next.js web application (TypeScript, Tailwind CSS)
face-service/  Python FastAPI face analysis service
sdk/           JavaScript SDK (browser authorization helper)
demo-client/   Demo third-party website with server-side code exchange
```

## Tech stack

- Backend: Java 21, Spring Boot 3.5, Spring Web, Spring Data JPA, Spring Validation, PostgreSQL
- Frontend: Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4 (shadcn/ui planned)
- Face service: Python 3, FastAPI, Uvicorn, OpenCV, MediaPipe, ONNX Runtime

## Requirements

- JDK 21+
- Gradle wrapper is included (Gradle 8.13), no separate installation required
- Node.js 20.9+ with npm
- Python 3.11+
- Docker (optional, for PostgreSQL) or a local PostgreSQL 17 instance

## Configuration

Copy `.env.example` to `.env` and adjust the values. The backend reads the following variables:

| Variable | Default | Description |
|---|---|---|
| `DB_URL` | `jdbc:postgresql://localhost:5432/nextface` | JDBC URL |
| `DB_USERNAME` | `nextface` | Database user |
| `DB_PASSWORD` | `nextface` | Database password |
| `SERVER_PORT` | `8080` | Backend HTTP port |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:3000` | Comma-separated allowed origins |
| `JWT_SECRET` | development-only default | JWT signing key, at least 32 bytes |
| `JWT_EXPIRATION` | `PT1H` | Access token lifetime (ISO-8601 duration) |
| `FACE_SERVICE_URL` | `http://localhost:8000` | Internal face service base URL |
| `FACE_SERVICE_CONNECT_TIMEOUT` | `PT3S` | Face service connect timeout |
| `FACE_SERVICE_READ_TIMEOUT` | `PT10S` | Face service read timeout |
| `FACE_MATCH_THRESHOLD` | `0.363` | Cosine similarity threshold for a face login match |
| `FACE_LOGIN_MAX_ATTEMPTS` | `5` | Failed face login attempts allowed per email and window |
| `FACE_LOGIN_ATTEMPT_WINDOW` | `PT15M` | Failed attempt window (ISO-8601 duration) |
| `AUTH_CODE_TTL` | `PT2M` | One-time authorization code lifetime |
| `TOKEN_RATE_LIMIT` | `30` | Token endpoint requests allowed per client and address |
| `TOKEN_RATE_WINDOW` | `PT1M` | Rate limit window |

The frontend reads `NEXT_PUBLIC_API_URL` (default `http://localhost:8080`). Copy
`frontend/.env.example` to `frontend/.env.local` to override it.

The face service reads these optional variables:

| Variable | Default | Description |
|---|---|---|
| `FACE_DETECTOR_MODEL` | `models/blaze_face_short_range.tflite` | MediaPipe face detector model |
| `FACE_RECOGNITION_MODEL` | `models/face_recognition_sface_2021dec.onnx` | SFace embedding model |
| `FACE_LANDMARKER_MODEL` | `models/face_landmarker.task` | MediaPipe Face Landmarker model |
| `FACE_MATCH_THRESHOLD` | `0.363` | Cosine similarity threshold for a match |
| `FACE_MIN_DETECTION_CONFIDENCE` | `0.5` | Minimum detection confidence |
| `FACE_MIN_SIZE_PX` | `80` | Minimum face box size in pixels |
| `FACE_BLUR_THRESHOLD` | `60` | Minimum Laplacian variance before an image is "blurry" |
| `FACE_BRIGHTNESS_MIN` / `FACE_BRIGHTNESS_MAX` | `40` / `220` | Accepted mean brightness range |
| `FACE_MAX_IMAGE_BYTES` | `5242880` | Maximum upload size |
| `FACE_LIVENESS_TURN_THRESHOLD` | `0.08` | Minimum normalized head turn |
| `FACE_LIVENESS_BLINK_THRESHOLD` | `0.19` | Maximum eye aspect ratio that counts as a blink |
| `FACE_LIVENESS_MIN_FRAMES` / `FACE_LIVENESS_MAX_FRAMES` | `3` / `20` | Accepted frame count for a liveness check |

## Running the backend

Start PostgreSQL:

```bash
docker compose up -d postgres
```

Or create the database in a local PostgreSQL instance:

```bash
createuser --createdb nextface
createdb -O nextface nextface
```

Then run the backend:

```bash
cd backend
./gradlew bootRun
```

Verify it is up:

```bash
curl http://localhost:8080/api/health
# {"status":"UP","service":"nextface-backend"}
```

Run the tests:

```bash
cd backend
./gradlew test
```

## Authentication API

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Register with email and password, returns a JWT |
| POST | `/api/auth/login` | Log in with password, returns a JWT |
| GET | `/api/auth/me` | Current user (requires `Authorization: Bearer <token>`) |

Example:

```bash
curl -X POST http://localhost:8080/api/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"email":"user@example.com","password":"password123"}'

curl http://localhost:8080/api/auth/me \
  -H "Authorization: Bearer $TOKEN"
```

Passwords are stored as BCrypt hashes. Tokens are signed with `JWT_SECRET` and expire after
`JWT_EXPIRATION`.

## Face enrollment

Enrollment requires a JWT. The backend forwards the image to the face service, receives a
128-dimensional SFace embedding and stores it in PostgreSQL, one profile per user.

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/face/enroll` | Enroll the face (`multipart/form-data`, field `image`) |
| POST | `/api/face/enroll?overwrite=true` | Replace an existing profile (explicit confirmation) |
| GET | `/api/face/profile` | Enrollment status (`enrolled`, `updatedAt`) |
| DELETE | `/api/face/profile` | Delete the face profile |

```bash
curl -X POST http://localhost:8080/api/face/enroll \
  -H "Authorization: Bearer $TOKEN" \
  -F "image=@photo.jpg;type=image/jpeg"

curl http://localhost:8080/api/face/profile -H "Authorization: Bearer $TOKEN"
# {"enrolled":true,"updatedAt":"2026-11-18T10:00:00Z"}

curl -X DELETE http://localhost:8080/api/face/profile -H "Authorization: Bearer $TOKEN"
```

Errors: `FACE_IMAGE_REQUIRED` (400), `FACE_PROFILE_EXISTS` (409), `FACE_PROFILE_NOT_FOUND` (404),
`FACE_QUALITY_REJECTED` / `FACE_IMAGE_REJECTED` (422), `FACE_SERVICE_UNAVAILABLE` (503),
`IMAGE_TOO_LARGE` (413).

## Face login

Face login is 1:1 verification: the client sends the account email and a captured image, the
backend generates an SFace embedding and compares it with the stored profile using cosine
similarity. A JWT is issued only when the similarity reaches `FACE_MATCH_THRESHOLD`.

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/face/login` | `multipart/form-data` with fields `email` and `image` |

```bash
curl -X POST http://localhost:8080/api/face/login \
  -F "email=user@example.com" \
  -F "image=@photo.jpg;type=image/jpeg"
```

The response has the same shape as password login (`accessToken`, `tokenType`, `expiresIn`, `user`).

Errors: `FACE_AUTH_FAILED` (401, unknown email, disabled account or no match),
`FACE_PROFILE_NOT_FOUND` (404, the account has no enrolled face), `FACE_QUALITY_REJECTED` /
`FACE_IMAGE_REJECTED` (422), `TOO_MANY_ATTEMPTS` (429), `FACE_SERVICE_UNAVAILABLE` (503).

Failed attempts are counted per email in memory: after `FACE_LOGIN_MAX_ATTEMPTS` failures within
`FACE_LOGIN_ATTEMPT_WINDOW` the endpoint returns `429`; a successful login clears the counter.
Every attempt is recorded in `audit_logs` (`FACE_LOGIN`, success flag, user id when known).

## Running the frontend

```bash
cd frontend
npm install
npm run dev
```

The application is available at http://localhost:3000. The home page shows the backend connection
status by calling `GET /api/health`, so the backend should be running as well.

Pages:

| Route | Description |
|---|---|
| `/` | Landing page with links to registration and login |
| `/login` | Sign-in with a password or with a captured face photo |
| `/register` | Account registration |
| `/dashboard` | Authenticated area showing the account and face profile status |
| `/settings` | Face profile management: enroll, replace or delete the biometric profile |
| `/authorize` | Consent screen used by the SDK flow; redirects back to the third-party site |
| `/developer` | Developer Portal: create applications, view Client ID, rotate secrets, delete apps |
| `/docs` | Integration documentation with guides, API reference and SDK examples |

The face flows use the browser camera through `getUserMedia`. The browser only allows camera access
on `localhost` or over HTTPS; permission is requested when the user presses **Start camera**. A
single JPEG frame is captured, sent to the backend and never stored — only the derived embedding is
kept in the database.

The JWT is kept in `localStorage` for this prototype; production deployments should use
httpOnly cookies. If `node_modules` looks much smaller than expected (iCloud Drive can offload
files), restore it with `npm ci`.

Production build:

```bash
cd frontend
npm run build
npm run start
```

Lint:

```bash
cd frontend
npm run lint
```

## Running the face service

The face service is internal: only the Spring Boot backend calls it, browsers never access it
directly.

```bash
cd face-service
python3 -m venv .venv
.venv/bin/pip install -r requirements-dev.txt
.venv/bin/python -m uvicorn main:app --host 127.0.0.1 --port 8000
```

Verify it is up:

```bash
curl http://localhost:8000/health
# {"status":"UP","service":"face-service"}
```

Run the tests:

```bash
cd face-service
.venv/bin/python -m pytest
```

If port 8000 is already taken on your machine, pass another port to `--port` and set
`FACE_SERVICE_URL` for the backend accordingly.

iCloud Drive may offload the virtual environment or the model files (they then show as dataless and
imports hang). In that case recreate the environment with `python3 -m venv .venv`,
`.venv/bin/pip install -r requirements-dev.txt`, and re-download the models using the URLs in
`models/README.md`.

### Face analysis API

| Method | Endpoint | Description |
|---|---|---|
| POST | `/face/detect` | Detect faces, check image quality (`multipart/form-data`, field `image`) |
| POST | `/face/embedding` | Generate a 128-d embedding for the single face (`multipart/form-data`, field `image`) |
| POST | `/face/compare` | Compare two embeddings with cosine similarity (JSON) |
| POST | `/face/liveness` | Basic challenge-response liveness check (`turn_left`, `turn_right`, `blink`) from a frame sequence |

```bash
curl -F "image=@photo.jpg;type=image/jpeg" http://localhost:8000/face/detect
curl -F "image=@photo.jpg;type=image/jpeg" http://localhost:8000/face/embedding
curl -X POST http://localhost:8000/face/compare \
  -H "Content-Type: application/json" \
  -d '{"embedding1": [...], "embedding2": [...]}'
curl -X POST "http://localhost:8000/face/liveness?challenge=turn_right" \
  -F "images=@frame1.jpg;type=image/jpeg" \
  -F "images=@frame2.jpg;type=image/jpeg" \
  -F "images=@frame3.jpg;type=image/jpeg"
```

Detection responses contain every detected face (box and confidence) and a quality report: blur
score, brightness, face count and a list of issues (`BLURRY`, `TOO_DARK`, `TOO_BRIGHT`,
`MULTIPLE_FACES`, `FACE_TOO_SMALL`).

Embeddings are L2-normalized. `/face/embedding` requires exactly one face (`MULTIPLE_FACES`
otherwise). `/face/compare` returns `similarity`, `match` and the configured `threshold`
(`FACE_MATCH_THRESHOLD`, default `0.363`).

Errors use stable codes: `INVALID_IMAGE` (400), `IMAGE_TOO_LARGE` (413), `NO_FACE_DETECTED`
(422), `MULTIPLE_FACES` (422), `INVALID_EMBEDDING` (400), `EMBEDDING_DIMENSION_MISMATCH` (400),
`INVALID_FRAME_COUNT` (400).

Recognition uses SFace (`models/face_recognition_sface_2021dec.onnx`, Apache 2.0) via ONNX
Runtime, with alignment based on the MediaPipe keypoints.

Liveness is a demo challenge-response check based on MediaPipe Face Landmarker
(`models/face_landmarker.task`): the service compares the nose offset relative to the eyes across
3–20 frames (`turn_left` / `turn_right`, threshold `FACE_LIVENESS_TURN_THRESHOLD`, default `0.08`)
or the eye aspect ratio (`blink`, threshold `FACE_LIVENESS_BLINK_THRESHOLD`, default `0.19`). This is
not protection against professional photo, video or deepfake attacks.

## Third-party integration

A third-party website delegates authentication to NextFace and receives only an email and an
access token after a server-side code exchange.

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/integration/authorize` | Creates a one-time code and returns the redirect URL (requires a NextFace JWT) |
| POST | `/api/integration/token` | Exchanges `clientId`, `clientSecret` and `code` for a token |
| GET | `/api/integration/userinfo` | Returns `id` and `email` for the issued token |

Applications are managed through the Developer Portal at `/developer` (or directly through
`/api/applications`). The Client Secret is returned once, stored as a BCrypt hash, and must stay on the third-party
server. Redirect URLs must be absolute `http(s)` URLs without userinfo or fragments; plain `http`
is accepted only for `localhost` and `127.0.0.1`.

SDK usage (`sdk/javascript`):

```js
import { NextFace } from "@nextface/sdk";

const nextface = new NextFace({
  clientId: "nf_your_client_id",
  nextfaceUrl: "http://localhost:3000",
});

nextface.login();
```

On the callback page, `nextface.handleCallback()` returns `code` and `state`, and
`nextface.verifyState(state)` checks the stored state. The code is one-time, stored as a hash and
expires after `AUTH_CODE_TTL` (two minutes by default).

Integration documentation is available in the app at `/docs` (tree on the left, table of contents on
the right, copyable curl/Node/Python samples). The backend publishes OpenAPI at `/v3/api-docs` and
Swagger UI at `/swagger-ui/index.html`.

The token endpoint is rate limited to 30 requests per minute per `clientId` and caller address
(`TOKEN_RATE_LIMIT`, `TOKEN_RATE_WINDOW`). Application create/rotate/delete, issued authorization
codes and token exchanges are written to `audit_logs`.

`demo-client/` contains a dependency-free Node.js demo: it serves the SDK, redirects to NextFace,
and exchanges the code on its own server. See `demo-client/README.md` for setup. The authorization
page `/authorize` is part of the frontend so that the NextFace session (JWT in localStorage) can be
used before redirecting back.

## End-to-end verification

`scripts/e2e.py` verifies the main scenarios against running services: registration, password and
face login, JWT protection and expiry, enrollment error handling, liveness, authorization codes,
redirect URL validation and the demo client. It creates a throwaway user and application and
removes them at the end.

Start PostgreSQL, the face service and the backend, then run:

```bash
cd face-service
.venv/bin/uvicorn main:app --host 127.0.0.1 --port 8010

cd backend
FACE_SERVICE_URL=http://127.0.0.1:8010 ./gradlew bootRun

cd face-service
.venv/bin/python ../scripts/e2e.py
```

The script starts the demo client on port 3101 by itself and stops it afterwards. It uses the
default development JWT secret; set `JWT_SECRET` if the backend uses a different one. The backend
and face-service URLs can be overridden with `BACKEND_URL` and `FACE_SERVICE_HTTP_URL`.

## Status

The project is at Phase 6 (Frontend): registration, password and face login, JWT session handling,
the dashboard, camera capture and face profile management in `/settings` are implemented; the
developer portal and connected applications are pending.
See the roadmap in [PLAN.md](PLAN.md) for the current checklist and next tasks.
