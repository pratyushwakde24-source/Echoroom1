# EchoRoom — Phase 13 Multi-User Database Architecture

**Current demo store:** Single-learner atomic local JSON file (`data/echoroom.db.json` via `src/server/store.ts`). Intentionally preserved so the zero-key hackathon demo stays 100% operational without provisioning an external database.

## Recommended Production Architecture: PostgreSQL + Prisma
1. **Entities & Ownership:**
   - `User` (`id`, `email`, `name`, `role: LEARNER | TEACHER | ADMIN`, `currentLevel`, `targetLevel`, `streakDays`, `totalSpeakingMinutes`, `xp`)
   - `AuthSession` / JWT (`id`, `userId`, `expiresAt`, `createdAt`) — server-side verified cookies (`HttpOnly`, `Secure`, `SameSite=Lax`)
   - `PracticeSession` (`id`, `userId` FK, `scenarioId`, `mode`, `durationSec`, `wpmAvg`, `fillerCount`, `pauseCount`, `fluencyScore`, `cefrEstimate`, `summary`, `bestMoment`, `keyFixJson`, `startedAt`, `endedAt`)
   - `Utterance` (`id`, `sessionId` FK, `speaker`, `text`, `startMs`, `endMs`, `wpm`, `fillersJson`, `sentiment`)
   - `PronunciationAttempt` (`id`, `userId` FK, `targetId`, `recognizedText`, `scoringMethod`, `overallScore`, `phonemeScoresJson`, `createdAt`)
   - `ClubRoom` (`id`, `topic`, `levelRange`, `hostTeacherId` FK, `status`, `breakoutActive`, `activePowerCardJson`)
   - `ClubMembership` (`id`, `roomId` FK, `userId` FK, `role: STUDENT | TEACHER | OBSERVER`, `joinedAt`, `leftAt`)
   - `HomeworkDrill` (`id`, `userId` FK, `sessionId` FK, `type`, `title`, `description`, `contentJson`, `completed`, `completedAt`)
2. **Isolation & Authorization Rules:**
   - Every `/api/session*`, `/api/progress`, and `/api/homework*` query scopes by authenticated `req.user.id`.
   - `/api/clubs/:roomId/action` checks `TEACHER` role for `breakout`, `reunite`, and `nudge` actions.
3. **Migration Steps:**
   - Provision PostgreSQL (Supabase / Neon / Render Postgres).
   - Add `prisma/schema.prisma`, run `prisma migrate dev`, write `prisma/seed.ts` reusing `createSeedData()`.
   - Swap `EchoRoomStore` implementation behind the same method signatures while keeping `JsonStore` fallback when `DATABASE_URL` is unset.
   - Schedule daily automated PostgreSQL backups + retention policy.
