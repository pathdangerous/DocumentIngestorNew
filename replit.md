# Economic Document Finder

A small, focused tool for discovering and securely downloading US macroeconomic data and documents from official sources. One screen, three sections: Search configuration, Results, and Download & search history. No auth, no roles, no dashboards — just search and download.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server
- `pnpm --filter @workspace/macro-console run dev` — run the web app (frontend)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm --filter @workspace/macro-console run typecheck` — typecheck the frontend only
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` (Postgres)
- Optional env: `SERPAPI_KEY` — enables the two SerpAPI search methods. Without it, only Google News RSS works.

## Geography

Searches are localized by a Geography field (dropdown directly below the Indicator). The prototype ships only "United States" but is built to add countries later: each geography is a reusable `GeographyDef` in `lib/finder-core/src/geography.ts` (displayName, countryCode, gl, Google News `hl`/`gl`/`ceid`, SerpAPI `hl`/`gl`, defaultLanguage, `queryTerm`, trustedSources). To add a country, append a `GeographyDef` to `GEOGRAPHIES` — no query/search logic changes. Do not add other countries to the dropdown unless asked.

- The selected geography drives per-method locale params (RSS `hl=en-US,gl=US,ceid=US:en`; SerpAPI files & news `gl=us,hl=en`).
- Query generation injects the quoted geography term (e.g. `"United States"`) ONLY when no specific source domain is selected ("Any trusted source"); a chosen institutional domain already implies geography, so the term is omitted. Preview == execution still holds.
- The geography CODE (e.g. `"us"`) is stored in `search_history`; the UI resolves it to the display name via `geographyLabel()`. The server rejects unknown geography codes (400).

## Search methods

Three explicit methods, no automatic fallback between them. The live query preview shown in the UI matches exactly what the server executes.

- **Google News RSS** — free, no key required. Queries Google News' RSS feed.
- **Google File Search (SerpAPI)** — default. Finds documents (PDF/XLSX/CSV/DOCX) via SerpAPI's Google engine. Requires `SERPAPI_KEY`.
- **SerpAPI News Search** — news results via SerpAPI's Google News engine. Requires `SERPAPI_KEY`.

When `SERPAPI_KEY` is absent the two SerpAPI methods are disabled in the UI and rejected (400) by the server. No fake/placeholder results are ever returned.

## Secure downloader

`POST /api/download` fetches a document server-side with SSRF protection: blocks non-public hosts (localhost, private/link-local IPs) via DNS resolution checks, enforces a 25MB cap, and restricts to document content types. Files are stored on disk under `artifacts/api-server/data/downloads/` (gitignored) and streamed back via `GET /api/download/{id}/file`. Clearing history (`DELETE /api/history`) also deletes the stored files.

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5 (no auth)
- Web: React + Vite, TanStack Query, shadcn/ui (forced dark theme), framer-motion
- DB: PostgreSQL + Drizzle ORM (two tables: `search_history`, `download_history`)
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (React Query hooks + Zod schemas from OpenAPI spec)
- Search: `fetch` + `fast-xml-parser` (RSS); SerpAPI via REST

## Where things live

- `artifacts/api-server/` — Express API. Routes in `src/routes/*.ts` (health, config, search, download, history). `src/lib/search.ts` (the 3 search methods), `src/lib/download.ts` (SSRF-safe downloader), `src/lib/paths.ts` (download storage paths).
- `artifacts/macro-console/` — web app. Single page `src/pages/finder.tsx`; `src/components/finder/{result-card,method-guide}.tsx`; entry `src/App.tsx` (no router).
- `lib/finder-core/` — shared, framework-agnostic logic: indicators, sources (domain map), trusted domains, query builders (preview == execution), shared types.
- `lib/api-client-react/src/generated/` — generated hooks (`api.ts`) and types (`api.schemas.ts`). **Source of truth for all frontend API calls.**
- `lib/db/` — Drizzle schema.
- API contract: OpenAPI spec in `lib/api-spec/` (drives codegen). The OpenAPI `info.title` stays `"Api"` — it controls generated filenames.

## Architecture decisions

- Contract-first: the OpenAPI spec drives generated React Query hooks and Zod schemas. The frontend imports hooks/types ONLY from `@workspace/api-client-react`; never hand-write fetch calls.
- Query building lives in `@workspace/finder-core` and is shared by the UI (live preview) and the server (execution) so the preview is always exactly what runs.
- The binary file-stream route (`/api/download/{id}/file`) is implemented in Express only (not in the OpenAPI spec, since it returns a binary stream). The file download is a plain anchor to that URL, not a generated hook.
- Zod response schemas use `.object()` which strips unknown keys, so internal fields like `storedPath` never leak in API responses.

## Gotchas

- `finder-core`'s tsconfig needs `"lib": ["ES2022", "DOM"]` for `URL`/`URLSearchParams`.
- Deleting a lib's `dist`/`.tsbuildinfo` causes TS6305 in leaf typechecks. Fix: `find lib -name "*.tsbuildinfo" -delete; rm -rf lib/*/dist; npx tsc --build --force`.
- shadcn/ui `<SelectItem>` values must be non-empty. For optional "Any/None" choices use a sentinel value (e.g. `"any"`) and map it to `null`/`undefined` in the payload.
- The "Max results" `<Select>` changes grid position when the method toggles document mode; give its `<SelectValue>` explicit children so it doesn't render blank after the remount.
- After a large frontend rewrite, the dev preview can keep an orphaned React instance alive via HMR (stale state). A hard refresh, or the production build, clears it.

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.
