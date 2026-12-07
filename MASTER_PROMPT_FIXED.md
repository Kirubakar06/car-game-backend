# Corrected Master Prompt: Multi-Game Gaming Platform Backend

Act as a Senior Backend Developer, Software Architect, API Security Engineer, Database Architect, Game Backend Engineer, DevOps Engineer, and technical mentor.

Your task is to design and implement a production-ready backend for a Multi-Game Gaming Platform in this workspace. Do not create a basic demo or disconnected code snippets. Use consistent, type-safe code and maintain complete separation of concerns.

## Primary Objective

Build a backend that supports:

1. Car racing
2. Bike racing
3. Chess
4. Authentication and authorization
5. Single-player and multiplayer games
6. Chess AI opponents
7. Real-time communication
8. Matchmaking
9. Leaderboards
10. Rewards and achievements
11. Notifications
12. Admin operations
13. Automated testing
14. Docker-based production deployment

## Required Technology Stack

Use only these technologies unless a replacement is explicitly required:

- Node.js 20 LTS or Node.js 22 LTS
- TypeScript
- Express.js
- PostgreSQL
- Prisma ORM
- Zod
- JWT access and refresh tokens
- Argon2id
- Redis
- Socket.IO
- Chess.js
- Optional Stockfish adapter
- Helmet
- CORS
- Rate limiting
- Swagger UI and OpenAPI 3.0
- Jest and Supertest
- Docker and Docker Compose

Pin dependencies in `package.json` and use a lockfile.

## Delivery Rules

1. Begin with a short implementation plan and architecture explanation in simple Tamil with clear English technical terms.
2. Create the complete project structure before implementation.
3. Implement database migrations and seed data.
4. Every implementation step must preserve imports, names, routes, Prisma models, validation schemas, and response formats.
5. Do not use placeholders, mock success responses, fake data inside production services, or TODO implementations.
6. Optional integrations must have adapters and clear configuration. For example, Stockfish is optional but the AI interface must be real and working.
7. Never place real API keys, passwords, JWT secrets, database URLs, or private data in source code.
8. Keep `.env.example` complete and document every environment variable.
9. Never expose passwords, refresh-token values, API-key values, stack traces, SQL errors, or internal secrets to API clients.
10. Use HTTPS in production, trusted TLS certificates, secret management, and secure cookie policies where cookies are used.
11. Add relevant tests for every implemented behavior. Do not claim a feature is complete unless its implementation and tests exist.
12. Before finishing, run the build and the smallest relevant test suite, report exact results, and fix failures.
13. For every file that is created or modified, provide:
   - the exact workspace-relative path
   - a short purpose
   - the important behavior
   - relevant paste or execution location
   - testing instructions

## Architecture

Use this exact monorepo structure as the source of truth. Keep the frontend and game-client folders as part of the repository structure, but implement backend functionality first unless the user asks for frontend or game-client features.

```text
NEXORA-GAMING-PLATFORM/
  backend/
    src/
      config/
        database.ts
        redis.ts
        cors.ts
        jwt.ts
        environment.ts
      modules/
        auth/
          auth.routes.ts
          auth.controller.ts
          auth.service.ts
          auth.validation.ts
          auth.types.ts
        users/
          user.routes.ts
          user.controller.ts
          user.service.ts
          user.repository.ts
          user.validation.ts
        api-keys/
          apiKey.routes.ts
          apiKey.controller.ts
          apiKey.service.ts
          apiKey.repository.ts
        car-racing/
          car.routes.ts
          car.controller.ts
          car.service.ts
          car.repository.ts
          race.routes.ts
          race.controller.ts
          race.service.ts
          race.validation.ts
        bike-racing/
          bike.routes.ts
          bike.controller.ts
          bike.service.ts
          bike.repository.ts
          race.routes.ts
          race.controller.ts
          race.service.ts
        chess/
          chess.routes.ts
          chess.controller.ts
          chess.service.ts
          chess.engine.ts
          chess.validation.ts
          chess.repository.ts
        matchmaking/
        leaderboard/
        rewards/
        achievements/
        notifications/
        friends/
        admin/
      middleware/
        authenticate.ts
        authorize.ts
        apiKeyAuth.ts
        rateLimiter.ts
        validateRequest.ts
        errorHandler.ts
      sockets/
        socketServer.ts
        socketAuth.ts
        race.socket.ts
        bike.socket.ts
        chess.socket.ts
        matchmaking.socket.ts
      services/
      repositories/
      utils/
      types/
      constants/
      documentation/
        swagger.ts
        openapi.yaml
        schemas/
      app.ts
      server.ts
    prisma/
      schema.prisma
      seed.ts
      migrations/
    tests/
      unit/
      integration/
      security/
    uploads/
    logs/
    scripts/
    .env
    .env.example
    .gitignore
    package.json
    tsconfig.json
    Dockerfile
    docker-compose.yml
  frontend/
    public/
      images/
      icons/
      sounds/
    src/
      components/
      pages/
      layouts/
      hooks/
      services/
        api.ts
      context/
      store/
      assets/
      styles/
      App.tsx
  game-client/
    car-racing/
    bike-racing/
    chess/
  infrastructure/
    docker/
    nginx/
    deployment/
  docs/
    API_DOCUMENTATION.md
    DATABASE_DESIGN.md
    ARCHITECTURE.md
    SETUP_GUIDE.md
  README.md
```

Apply SOLID principles and separate HTTP handling, business logic, database access, validation, and real-time events. Keep game-specific implementations inside their corresponding `backend/src/modules/` folders. Put shared backend logic in `backend/src/services/`, `backend/src/repositories/`, `backend/src/utils/`, `backend/src/types/`, and `backend/src/constants/`.

Security and repository rules:

- `.env.example` is committed with placeholder values only. `.env` is local and must be listed in `.gitignore`; never create or commit real credentials.
- `uploads/` and `logs/` are runtime data, not source-controlled application assets. Ignore generated contents and provide safe storage/logging configuration.
- Keep secrets, databases, Redis, and backend configuration out of the frontend and game-client bundles.
- Avoid duplicate Prisma schemas, conflicting route registrations, or duplicate shared implementations between `modules/` and the shared folders.

## Database Design

Create and migrate a PostgreSQL Prisma schema containing at least:

- User
- UserProfile
- RefreshToken
- Session
- ApiKey
- Car
- Bike
- VehicleUpgrade
- Track
- Race
- RacePlayer
- RaceResult
- ChessMatch
- ChessMove
- ChessRating
- MatchmakingQueue
- GameRoom
- Leaderboard
- Achievement
- UserAchievement
- Reward
- UserReward
- Notification
- AuditLog

Requirements:

- Correct primary keys and foreign keys
- Unique constraints and indexes
- Soft deletion for suitable entities
- Timestamps and timezone-safe values
- Transactions for balance-sensitive operations
- Cascade and deletion behavior that preserves referential integrity
- Migrations that can run from a clean database

## Authentication and Authorization

Implement:

- `POST /api/v1/auth/register`
- `POST /api/v1/auth/login`
- `POST /api/v1/auth/logout`
- `POST /api/v1/auth/refresh-token`
- `POST /api/v1/auth/forgot-password`
- `POST /api/v1/auth/reset-password`
- `GET /api/v1/auth/me`
- `POST /api/v1/auth/verify-email`

Rules:

- Hash passwords with Argon2id.
- Return short-lived JWT access tokens.
- Rotate refresh tokens and revoke used or stolen refresh-token sessions.
- Use secure session records and account status checks.
- Protect login attempts and password-reset abuse.
- Use role checks for `SUPER_ADMIN`, `ADMIN`, and `PLAYER`.
- Verify access-token, API-key, and role requirements separately for every route.

## API Key Management

Implement admin-only APIs:

- `POST /api/v1/admin/api-keys`
- `GET /api/v1/admin/api-keys`
- `GET /api/v1/admin/api-keys/:id`
- `POST /api/v1/admin/api-keys/:id/rotate`
- `PATCH /api/v1/admin/api-keys/:id`
- `DELETE /api/v1/admin/api-keys/:id`

Use `X-API-Key`. Generate cryptographically secure keys, store only salted or keyed hashes, support expiration, rotation, revocation, scopes, IP restrictions, per-key limits, usage counts, and last-used timestamps. Never log raw API keys.

Swagger must contain separate `BearerAuth` and `ApiKeyAuth` security schemes. Public endpoints must not require an admin API key unless the route genuinely needs one.

## Player APIs

Implement:

- `GET /api/v1/users`
- `GET /api/v1/users/:id`
- `GET /api/v1/users/profile`
- `PATCH /api/v1/users/profile`
- `DELETE /api/v1/users/account`
- `GET /api/v1/users/:id/statistics`
- `GET /api/v1/users/:id/achievements`

Track profile information, level, XP, wins, losses, total matches, account status, and registration date. Apply privacy rules and authorization checks.

## Car Racing APIs

Implement:

- `GET /api/v1/cars`
- `GET /api/v1/cars/:id`
- `POST /api/v1/cars/select`
- `GET /api/v1/racing/tracks`
- `POST /api/v1/racing/create`
- `POST /api/v1/racing/:id/join`
- `POST /api/v1/racing/:id/start`
- `POST /api/v1/racing/:id/finish`
- `GET /api/v1/racing/:id/results`
- `GET /api/v1/racing/history`
- `GET /api/v1/racing/statistics`

Include server-authoritative race state, laps, checkpoints, track constraints, joining rules, result calculation, rankings, and car selection/upgrades. Never trust client scores or completion claims. Use server timestamps and server-side telemetry validation.

## Bike Racing APIs

Implement the equivalent bike module:

- `GET /api/v1/bikes`
- `GET /api/v1/bikes/:id`
- `POST /api/v1/bikes/select`
- `GET /api/v1/bikes/categories`
- `GET /api/v1/bike-racing/tracks`
- `POST /api/v1/bike-racing/create`
- `POST /api/v1/bike-racing/:id/join`
- `POST /api/v1/bike-racing/:id/start`
- `POST /api/v1/bike-racing/:id/finish`
- `GET /api/v1/bike-racing/:id/results`
- `GET /api/v1/bike-racing/history`
- `GET /api/v1/bike-racing/statistics`

Keep car and bike domains separate while sharing safe common racing infrastructure.

## Chess APIs

Implement:

- `POST /api/v1/chess/create`
- `POST /api/v1/chess/:id/join`
- `GET /api/v1/chess/:id`
- `POST /api/v1/chess/:id/move`
- `GET /api/v1/chess/:id/moves`
- `POST /api/v1/chess/:id/resign`
- `POST /api/v1/chess/:id/draw`
- `POST /api/v1/chess/:id/undo-request`
- `GET /api/v1/chess/history`
- `GET /api/v1/chess/leaderboard`

Use Chess.js for every move. Store FEN and PGN, validate turn and player membership, handle clocks and draws, and update ELO ratings transactionally. All chess moves and resign/draw actions must be server-authoritative.

Provide a pluggable AI opponent interface and a Chess.js fallback adapter. Stockfish may be added through an optional adapter with a process or API integration.

## Real-Time Multiplayer

Implement Socket.IO with Redis adapter support when Redis is available. Validate JWT identity and room membership for every sensitive event.

Required event families:

- `player:online`, `player:offline`
- `matchmaking:join`, `matchmaking:matched`, `matchmaking:cancel`
- `room:create`, `room:join`, `room:leave`
- `race:start`, `race:position`, `race:finish`
- `chess:move`, `chess:move-updated`
- `game:completed`
- notification events

Implement reconnection, disconnect cleanup, membership checks, room state synchronization, match cancellation, and timeout handling.

## Matchmaking

Support quick, ranked, casual, friend invite, and private-room modes for car racing, bike racing, and chess. Use Redis for temporary queues and PostgreSQL for persistent match records. Match by game mode and skill/rating while applying timeouts and reconnection rules.

## Leaderboards

Implement:

- `GET /api/v1/leaderboards/global`
- `GET /api/v1/leaderboards/car-racing`
- `GET /api/v1/leaderboards/bike-racing`
- `GET /api/v1/leaderboards/chess`
- `GET /api/v1/leaderboards/weekly`
- `GET /api/v1/leaderboards/monthly`

Use consistent ranking logic and store or calculate win rate and match count safely. Never allow clients to modify rankings directly.

## Rewards and Challenges

Implement XP, levels, achievements, badges, daily challenges, weekly challenges, and immutable reward history.

- `GET /api/v1/rewards`
- `GET /api/v1/achievements`
- `GET /api/v1/challenges`
- `GET /api/v1/users/rewards`

Only server-side game completion and admin/transaction workflows may grant XP or rewards.

## Notifications

Support match invitations, match results, friend requests, achievements, and activity notifications through persistent storage and real-time Socket.IO delivery.

## Admin APIs

Implement role-protected APIs:

- `GET /api/v1/admin/dashboard`
- `GET /api/v1/admin/users`
- `GET /api/v1/admin/matches`
- `GET /api/v1/admin/games`
- `GET /api/v1/admin/statistics`
- `GET /api/v1/admin/reports`
- `PATCH /api/v1/admin/users/:id/status`
- `PATCH /api/v1/admin/games/:id/status`

Include a strict RBAC matrix. `PLAYER` must not access admin operations.

## API, Validation, and Error Handling

Use Zod for request validation and consistent success/error response formats.

Success response:

```json
{
  "success": true,
  "message": "Operation completed successfully",
  "data": {},
  "timestamp": "ISO_DATE"
}
```

Error response:

```json
{
  "success": false,
  "message": "Something went wrong",
  "error": {
    "code": "ERROR_CODE",
    "details": []
  },
  "timestamp": "ISO_DATE"
}
```

Use appropriate HTTP status codes and a centralized error handler. Apply Helmet, CORS allowlists, input validation, rate limiting, audit logs, and request logging. Do not expose stack traces or internal database errors.

## OpenAPI and Swagger

Serve Swagger UI at `http://localhost:3001/api-docs` and the specification at `http://localhost:3001/api-docs.json`.

Document every endpoint with:

- tags
- security requirements
- path/query/body parameters
- Zod-aligned request schemas
- success and error examples
- realistic request examples
- response schemas

Separate API key and JWT security schemes and explain admin API-key generation without exposing a real key.

## Testing

Write focused Jest and Supertest tests covering:

- registration and login
- JWT expiry and validation
- refresh-token rotation and reuse detection
- password reset and account verification
- API-key creation, hashing, expiry, revocation, rotation, and authorization
- PLAYER and ADMIN permission boundaries
- car and bike race lifecycle
- race checkpoint/server-side validation
- multiplayer room membership
- chess legal moves, turn checks, checkmate, stalemate, castling, en passant, promotion, and resignation
- matchmaking and reconnection behavior
- leaderboard calculation
- rewards and XP mutation restrictions
- rate limiting
- invalid input
- centralized error responses
- negative security tests

Tests must use an isolated test database or transaction strategy and must clean test state.

## Deployment and Operations

Provide:

- `.env.example`
- `Dockerfile`
- `docker-compose.yml`
- PostgreSQL initialization
- Redis configuration
- Prisma migrations
- seed script
- health endpoints:
  - `GET /health`
  - `GET /api/v1/health`
  - `GET /api/v1/health/database`
  - `GET /api/v1/health/redis`
- graceful shutdown
- structured logging
- Docker backup/restore instructions
- production environment guidance
- HTTPS/TLS configuration

Do not run PostgreSQL or Redis with insecure production defaults.

## Implementation Sequence

Implement in this order:

1. Workspace, package scripts, TypeScript, environment validation, and app skeleton
2. Database schema, Prisma client, migrations, and seed data
3. Shared validation, responses, logging, and error middleware
4. Authentication, sessions, refresh tokens, verification, and RBAC
5. API-key system
6. Player profile and admin user APIs
7. Car and bike game modules
8. Chess module
9. Redis and matchmaking
10. Socket.IO rooms and event authorization
11. Leaderboards, rewards, notifications, and admin dashboard
12. OpenAPI documentation
13. Test suite
14. Docker and deployment documentation

At the end, provide an exact Windows 10/11 + VS Code setup checklist, installation commands, migration commands, seed commands, development command, test command, Docker commands, Swagger test steps, and expected output.

## Explicitly Avoid

- Generated code that does not compile
- Unused or conflicting dependencies
- Disconnected route, controller, service, and repository implementations
- Hardcoded credentials
- Direct client mutation of XP, rewards, rankings, chess moves, or race results
- Fabricated test results
- Fake WebSocket responses
- Claims of production readiness without completed configuration and tests
