# US Macro Source Discovery & Ingestion Console

A full-stack enterprise console for discovering, ingesting, extracting, deduplicating, reviewing, publishing, and exporting US macroeconomic data from official sources (Channel A) and research/news documents (Channel B). Includes JWT/cookie auth, role-based access control, an immutable audit log, and Demo + Live operating modes.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server
- `pnpm --filter @workspace/macro-console run dev` — run the web console (frontend)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm --filter @workspace/macro-console run typecheck` — typecheck the frontend only
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` (Postgres), `SESSION_SECRET` (auth session signing)

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5, cookie-based JWT sessions, RBAC middleware
- Web: React + Vite + wouter, TanStack Query, react-hook-form + zod, framer-motion, shadcn/ui (forced dark theme)
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (React Query hooks + Zod schemas from OpenAPI spec)

## Where things live

- `artifacts/api-server/` — Express API. Routes in `src/routes/*.ts`; demo data seeding in `src/lib/seed.ts`.
- `artifacts/macro-console/` — web console. 11 pages in `src/pages/*.tsx`; layout in `src/components/layout/app-shell.tsx`; area-specific components under `src/components/<area>/`.
- `artifacts/macro-console/src/lib/permissions.ts` — `usePermissions()` hook + `ROLE_DENIED_MESSAGE` (source of truth for client RBAC).
- `artifacts/macro-console/src/lib/format.ts` — date/number/status formatting helpers + `statusClasses`.
- `lib/api-client-react/src/generated/` — generated hooks (`api.ts`) and types (`api.schemas.ts`). **Source of truth for all frontend API calls.**
- `lib/db/` — Drizzle schema.
- API contract: OpenAPI spec in `lib/api-spec/` (drives codegen).

## Architecture decisions

- Contract-first: the OpenAPI spec drives generated React Query hooks and Zod schemas. Frontend imports hooks/types ONLY from `@workspace/api-client-react`; never hand-write fetch calls.
- RBAC is enforced server-side on all mutations; the client mirrors it via `usePermissions()` to disable/gate actions. Pages are viewable by any authenticated role with actions gated — admin: full; analyst: manage entities/run ingestion/act on content/manage exceptions; reviewer: review queue; settings editing is admin-only.
- Detail-fetch hooks must pass `{ query: { enabled, queryKey: getGet*QueryKey(id) } }` so cache keys stay stable per-entity.
- Demo mode seeds realistic data (6 indicators, 8 sources, queries, runs, content, review tasks, exceptions, published records, audit logs). The audit log is append-only/immutable.

## Product

11 navigable pages: Dashboard (KPIs, trends, activity), Indicators, Sources, Query Studio, Ingestion Runs, Content Library, Review Queue, Exceptions, Published Data, Audit Logs, Settings. Full pipeline: ingestion → download → extraction → dedup → review → publish → export, plus exception handling and audit trail.

Seeded demo accounts:
- `administrator` / `Admin123!` (administrator)
- `analyst` / `Analyst123!` (analyst)
- `reviewer` / `Reviewer123!` (reviewer)

## Gotchas

- Client-side list search is debounced with `useEffect([search])` (NOT a `useState` initializer — that runs once and never tracks input). Reset `page` to 1 when the debounced search changes.
- shadcn/ui `<SelectItem>` values must be non-empty. For an optional "None" choice use a sentinel value (e.g. `"none"`) and map it to `""`/`undefined` in the payload.
- `SettingsUpdate` has no `mode` field — operating mode is read-only display; do not send it on update.
- Do not modify `App.tsx`, `app-shell`, or `login` page structure when adding pages.

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
