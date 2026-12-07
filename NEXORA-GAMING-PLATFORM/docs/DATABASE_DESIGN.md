# Database Design

PostgreSQL is the source of truth for accounts, sessions, API keys, and persistent game results. Redis is reserved for ephemeral state such as matchmaking queues, online presence, and Socket.IO coordination.

The Prisma schema defines users, profiles, refresh tokens, one-time tokens, sessions, API keys, car/bike catalogs and races, chess matches/moves/ratings, matchmaking queue entries, rooms, leaderboards, achievements, rewards, notifications, audit logs, and friend requests. The initial SQL migration is generated from this schema. A local PostgreSQL server is still required to apply it and verify runtime queries.

Do not store raw passwords, refresh tokens, or API keys. Use Argon2id for passwords and store only token/key hashes for credentials that need revocation or lookup.
