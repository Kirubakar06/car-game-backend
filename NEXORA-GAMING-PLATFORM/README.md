# NEXORA Gaming Platform

Nexora Gaming Platform workspace. The root `frontend/` directory remains removed as requested. Browser games live in the separate `game-client/` app.

## Current status

- Backend TypeScript/Express APIs for login sessions, profiles, races, chess, API keys, administration, social features, and progression
- Separate browser game client with local car racing, bike racing, and chess
- Versioned and process health endpoints
- OpenAPI/Swagger UI for login and API-key administration
- Environment validation, secure headers, CORS allowlist, rate limiting, structured logging
- PostgreSQL/Prisma models and generated initial migration for identity, racing, chess, rewards, notifications, and rankings
- Administrator login/bootstrap and API-key lifecycle endpoints
- Unit tests for key hashing and role boundaries

From this repository root, run `npm run dev` for the backend and `npm run dev:client` for the game client. Build both with `npm run build`. Install backend dependencies with `npm --prefix backend install` and client dependencies with `npm --prefix game-client install`.

See [`backend/README.md`](./backend/README.md) for Windows setup and API validation commands. The browser games are currently local single-player/two-player demos; online multiplayer is not enabled.
