# Setup Guide

1. Install Node.js 20 LTS or 22 LTS and VS Code.
2. Open the repository folder in VS Code.
3. In the terminal, run `Set-Location .\backend`.
4. Copy local configuration with `Copy-Item .env.example .env`.
5. Install dependencies with `npm install`.
6. Run the initial API with `npm run dev`.
7. Check `http://localhost:3001/health` and `http://localhost:3001/api-docs`.
8. Run `npm run typecheck`, `npm test`, and `npm run build`.

PostgreSQL and Redis integration is not yet required for the initial liveness endpoint. Do not expose `.env` or its secrets in source control.
