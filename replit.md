# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)
- **AI**: OpenAI via Replit AI Integrations (gpt-5.2, no API key required)
- **Frontend**: React + Vite + Tailwind CSS + shadcn/ui + framer-motion

## Applications

### Social Hub Vienna Sales Agent (main app at `/`)
A fully-featured AI-powered student accommodation sales website for Social Hub Vienna:
- **Landing page**: Hero, room listings, amenities, CTA
- **AI chat widget**: Floating bottom-right chat, streams SSE responses from GPT-5.2
- **Rooms section**: Fetches 7 seeded rooms from the database (studio, single, shared, deluxe)
- **WhatsApp webhook**: `/api/whatsapp/webhook` handles inbound WhatsApp messages via Twilio

### API Server
- `GET /api/rooms` — Returns all student accommodation rooms
- `POST /api/chat` — SSE-streaming AI sales agent (Social Hub Vienna expert)
- `GET /api/whatsapp/webhook` — Twilio/Meta webhook verification (WHATSAPP_VERIFY_TOKEN env var)
- `POST /api/whatsapp/webhook` — Receives WhatsApp messages and replies via TwiML
- `GET /api/knowledge` — List all knowledge base entries
- `POST /api/knowledge` — Create a knowledge entry (triggers background processing)
- `DELETE /api/knowledge/:id` — Delete a knowledge entry and its stored file
- `POST /api/storage/uploads/request-url` — Request presigned GCS upload URL
- `GET /api/storage/objects/:objectPath` — Serve uploaded files from object storage

## WhatsApp Setup

The WhatsApp integration works in **webhook reply mode** — Twilio sends inbound messages to the
server, and the server replies inline with TwiML. No outbound message initiation is implemented.

Required env vars:
- `TWILIO_AUTH_TOKEN` — used to verify Twilio webhook signatures (fails closed in production if absent)
- `WHATSAPP_VERIFY_TOKEN` — token for the Meta/Twilio webhook verification handshake (default: `social_hub_vienna_verify`)

To activate:
1. Create a Twilio account and enable WhatsApp Sandbox or WhatsApp Business
2. Set `TWILIO_AUTH_TOKEN` and optionally `WHATSAPP_VERIFY_TOKEN` in env vars
3. Point the Twilio WhatsApp webhook to: `https://your-domain.com/api/whatsapp/webhook`

Note: `TWILIO_ACCOUNT_SID` and `TWILIO_WHATSAPP_NUMBER` are not required for webhook reply mode.

## Structure

```text
artifacts-monorepo/
├── artifacts/
│   ├── api-server/         # Express API server (chat, rooms, whatsapp routes)
│   └── social-hub-vienna/  # React + Vite frontend (landing page + chat widget)
├── lib/                    # Shared libraries
│   ├── api-spec/           # OpenAPI spec + Orval codegen config
│   ├── api-client-react/   # Generated React Query hooks
│   ├── api-zod/            # Generated Zod schemas from OpenAPI
│   ├── db/                 # Drizzle ORM schema + DB connection
│   ├── integrations-openai-ai-server/ # OpenAI client (Replit AI integration)
│   └── integrations-openai-ai-react/  # React hooks for voice/audio (not used currently)
├── scripts/                # Utility scripts
├── pnpm-workspace.yaml
├── tsconfig.base.json
├── tsconfig.json
└── package.json
```

## Database Schema

- `rooms` — Room listings: id, name, type, description, price_per_month, available, amenities (jsonb), size, floor, image_url
- `conversations` — AI conversation tracking (from OpenAI integration template)
- `messages` — AI message history (from OpenAI integration template)
- `knowledge_documents` — Knowledge base: id, title, source_type (url/pdf/image), source_url (GCS path or URL), extracted_text, status (pending/processing/ready/error), created_at

## TypeScript & Composite Projects

Every package extends `tsconfig.base.json` which sets `composite: true`. The root `tsconfig.json` lists all packages as project references.

- **Always typecheck from the root** — run `pnpm run typecheck`
- **`emitDeclarationOnly`** — we only emit `.d.ts` files during typecheck

## Root Scripts

- `pnpm run build` — runs `typecheck` first, then recursively runs `build` in all packages
- `pnpm run typecheck` — runs `tsc --build --emitDeclarationOnly` using project references

## Packages

### `artifacts/api-server` (`@workspace/api-server`)

Express 5 API server. Routes live in `src/routes/`:
- `health.ts` — `GET /healthz`
- `chat.ts` — `POST /chat` (AI sales agent with SSE streaming)
- `rooms.ts` — `GET /rooms` (room listings from DB)
- `whatsapp.ts` — `GET|POST /whatsapp/webhook` (Twilio WhatsApp integration)
- `storage.ts` — Object storage routes (presigned URL requests, file serving)
- `knowledge.ts` — `GET|POST|DELETE /knowledge` (knowledge base CRUD)

Services in `src/services/`:
- `salesAgent.ts` — AI chat pipeline; now includes knowledge context from DB
- `knowledgeProcessor.ts` — Background processor for URL fetch, PDF parse, image vision

### `artifacts/social-hub-vienna` (`@workspace/social-hub-vienna`)

React + Vite frontend served at `/`. Main features:
- `src/pages/home.tsx` — Full landing page with AI chat
- `src/pages/admin.tsx` — Knowledge base admin panel at `/admin` (unlisted, no auth required)
- `src/components/ChatWidget.tsx` — Floating AI chat widget
- `src/components/RoomCard.tsx` — Room listing cards
- `src/hooks/use-chat.ts` — SSE streaming chat hook
- `src/hooks/use-rooms.ts` — React Query hook for rooms

### `lib/db` (`@workspace/db`)

Database layer with schema:
- `pnpm --filter @workspace/db run push` — push schema changes
- `pnpm --filter @workspace/db run push-force` — force push (use with care)

### `lib/api-spec` (`@workspace/api-spec`)

OpenAPI spec + codegen. Run `pnpm --filter @workspace/api-spec run codegen` after spec changes.
