# Nexora Gaming Platform - Backend

TypeScript + Express API foundation for the Nexora Gaming Platform.

## Requirements

- Node.js 20 LTS or 22 LTS
- npm
- PostgreSQL and Redis can be started using Docker Compose

## Windows / VS Code setup

1. Open the `NEXORA-GAMING-PLATFORM` folder in VS Code.
2. Open **Terminal > New Terminal** and run:

   ```powershell
   Set-Location .\backend
   if (-not (Test-Path .env)) { Copy-Item .env.example .env }
   npm install
   npm run dev
   ```

3. Visit `http://localhost:3001/health` and `http://localhost:3001/api-docs`.
4. OpenAPI JSON is available at `http://localhost:3001/api-docs.json`.

Start the local PostgreSQL and Redis services from this directory:

```powershell
docker compose up -d postgres redis
npm run prisma:generate
npm run prisma:deploy
```

PostgreSQL is published on `localhost:5432`; the Compose Redis container is published on `localhost:6380` to avoid conflicts with Redis installations already using port `6379`. Set `REDIS_URL=redis://localhost:6380` in `.env` to use the Compose Redis container. The health liveness endpoint works without these services. Database/Redis health routes return `503` until the services are running and configured.

To create the first administrator, run `.\scripts\bootstrap-admin.ps1` from PowerShell. It securely prompts for credentials and requires a 16+ character password. The seed refuses to promote an existing non-super-admin. Use the resulting account to log in at `POST /api/v1/auth/login`; administrator API keys are managed at `/api/v1/admin/api-keys`. API-key secrets are shown only at creation/rotation, stored as SHA-256 hashes, and the auth middleware supports scopes, IP allowlists, expiry, revocation, and Redis-backed per-key limits.

## Validation commands

```powershell
npm run typecheck
npm test
npm run build
```

Never commit `.env`; keep real secrets in a local or managed secret store. Use only placeholder development values in `.env.example`.
