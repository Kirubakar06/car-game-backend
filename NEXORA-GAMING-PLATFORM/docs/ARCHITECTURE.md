# Nexora Architecture

The repository is a monorepo. `backend/` owns authentication, game rules, database access, matchmaking, and Socket.IO events. The `frontend/` directory is intentionally absent for now and can be added after API contracts are ready. `game-client/` contains the future Unity/Unreal integration boundary. `infrastructure/` holds deployment configuration and `docs/` holds project documentation.

Backend requests flow through Express routes, validation middleware, controllers, services, and repositories. Services enforce game and authorization rules; repositories isolate Prisma queries. Socket.IO handlers call the same services as HTTP routes rather than duplicating game rules.

The current backend includes health endpoints, shared error/response handling, environment validation, OpenAPI delivery, a Prisma schema/migration, administrator login, and API-key lifecycle endpoints. The game-domain schema is present, but game APIs and full player authentication are still future work.
