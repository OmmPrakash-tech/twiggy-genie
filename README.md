# Twiggy Genie

<p align="center">
  <strong>Order food from any AI assistant — powered by MCP.</strong>
</p>

<p align="center">
  <a href="https://github.com/OmmPrakash-tech/twiggy-genie">GitHub Repository</a>
  · <a href="#quick-links">Documentation</a>
  · <a href="#mcp-integration">MCP Integration</a>
</p>

> Twiggy Genie is an AI-assisted, simulated food-commerce platform. Users can discover restaurants and dishes, manage a personal cart, preview an order, explicitly authorize placement, and track the simulated order lifecycle. The same commerce capabilities are exposed to external AI assistants through an authenticated Model Context Protocol (MCP) server.

<!-- Replace these placeholders only after the production deployment has been verified. -->

**Live application:** https://twiggy-genie-eta-sand.vercel.app

**MCP endpoint:** https://twiggy-genie-mcp-y33f.onrender.com/mcp

**Repository:** https://github.com/OmmPrakash-tech/twiggy-genie

> **Submission note:** Do not submit with placeholder URLs. Verify the web app and MCP endpoint from a clean/incognito session before replacing them. A local URL is not a public demo URL.

---

## Contents

- [Why Twiggy Genie](#why-twiggy-genie)
- [Product capabilities](#product-capabilities)
- [System architecture](#system-architecture)
- [Technology stack](#technology-stack)
- [Repository structure](#repository-structure)
- [Quick start](#quick-start)
- [Environment configuration](#environment-configuration)
- [Database setup and seed data](#database-setup-and-seed-data)
- [Running the applications](#running-the-applications)
- [Authentication and test access](#authentication-and-test-access)
- [MCP integration](#mcp-integration)
- [Required MCP tools](#required-mcp-tools)
- [REST API overview](#rest-api-overview)
- [Testing and evaluation](#testing-and-evaluation)
- [Feature status](#feature-status)
- [AI usage log](#ai-usage-log)
- [Security and responsible ordering](#security-and-responsible-ordering)
- [Known limitations and verification notes](#known-limitations-and-verification-notes)
- [Submission checklist](#submission-checklist)
- [Contributing](#contributing)
- [License](#license)

## Why Twiggy Genie

Most food-ordering interfaces require users to navigate menus manually. Twiggy Genie adds a conversational layer: a user can describe a meal in natural language, while an agent discovers suitable restaurants and dishes and manages the cart through structured tools.

The project is built around one important boundary:

**The AI interprets the request; the Commerce API owns the transaction.**

The language model is not trusted to establish identity, calculate authoritative prices, determine ownership, or silently place an order. Commerce operations are handled by the backend and exposed through the same MCP contract to Genie and compatible external assistants.

The platform is a demonstration/simulation. It does not connect to real restaurant point-of-sale systems, payment processors, delivery fleets, or live GPS services.

## Product capabilities

The application is organized around three connected systems:

### 1. Twiggy Genie Web App

- Account registration and login.
- User profile, dietary preference, allergen and address management.
- Restaurant discovery and menu browsing.
- Dish discovery with catalog filters.
- Cart management and checkout flow.
- Conversational assistant interface.
- Order history, order details and simulated status tracking.

### 2. Twiggy Commerce API

- REST API for authentication, profiles, addresses, catalog, cart and orders.
- JWT-protected user-specific operations.
- PostgreSQL persistence through Prisma.
- Server-side order preview and confirmation workflow.
- Order lifecycle simulation.
- Evaluation-token endpoint for evaluator/test workflows.

### 3. Twiggy MCP Server

- Streamable HTTP transport at `/mcp`.
- Bearer-token-based user context.
- Typed MCP tools for restaurant discovery, menus, cart and order operations.
- Commerce operations delegated to the API rather than implemented as a second independent business-logic layer.

## System architecture

```mermaid
flowchart TB
    USER[User]

    subgraph CLIENTS[Client Applications]
      WEB[Genie Web App\nNext.js + React]
      EXT[External MCP Client\nClaude / ChatGPT / Cursor / other]
    end

    subgraph AGENT[Genie Agent Runtime]
      CHAT[Conversational UI]
      ORCH[Agent Orchestrator\nVercel AI SDK]
      PROVIDER[Configured LLM\nOllama or Gemini]
      CHAT --> ORCH
      ORCH <--> PROVIDER
    end

    subgraph MCP[MCP Service]
      ENDPOINT[Streamable HTTP\n/mcp]
      TOOLS[Required MCP Tools]
      ENDPOINT --> TOOLS
    end

    subgraph API[Commerce API]
      AUTH[JWT Authentication]
      ROUTES[Auth / Profile / Catalog / Cart / Orders]
      RULES[Validation and Commerce Rules]
      AUTH --> ROUTES --> RULES
    end

    DB[(PostgreSQL)]
    PRISMA[Prisma ORM]

    USER --> WEB
    USER --> EXT
    WEB --> CHAT
    ORCH -->|MCP client| ENDPOINT
    EXT <-->|MCP over HTTP + Bearer token| ENDPOINT
    TOOLS -->|Authenticated REST calls| AUTH
    RULES --> PRISMA --> DB
```

### Main request flow

1. A user signs in to Genie or obtains a user-scoped token for an external MCP client.
2. The user asks for a restaurant, menu, dish, cart change or order action.
3. Genie’s agent or the external MCP client invokes a tool over Streamable HTTP.
4. The MCP server forwards the authenticated request to the Commerce API.
5. The API validates the token, request and user ownership, then reads or updates PostgreSQL through Prisma.
6. The result is returned through MCP to the assistant/client.
7. Order placement follows a preview-and-confirm flow. A preview produces a confirmation identifier; placement must reference that confirmation. The current MCP `place_order` schema also requires the confirmation token returned by preview.

### Architectural trade-offs

| Decision | Reason | Trade-off |
|---|---|---|
| Separate Commerce API and MCP server | Keeps REST commerce logic independent from the AI tool protocol. | Adds another service to configure and deploy. |
| MCP Streamable HTTP | Supports remote MCP-compatible clients rather than limiting integration to a local stdio process. | Requires correct public networking, HTTPS and authentication configuration. |
| PostgreSQL + Prisma | Relational persistence and typed database access for users, carts and orders. | Requires migration discipline and a reachable database. |
| Vercel AI SDK with provider configuration | Keeps agent orchestration separate from the selected model provider. | Model quality, latency and availability depend on provider/runtime configuration. |
| Ollama local model option | Enables local development without depending exclusively on hosted-model quota. | Requires local compute resources and may have higher latency on CPU-only hardware. |
| Explicit order preview/confirmation | Prevents the model from treating generated text as transaction authorization. | Adds a confirmation step to the checkout flow. |
| Simulated order lifecycle | Makes the complete order journey demonstrable without real fulfilment integrations. | Status progression is not a real delivery estimate or live tracking feed. |

For the detailed architecture, data model, API routes and design rationale, see the project documentation linked in [Quick links](#quick-links).

## Technology stack

| Layer | Technologies |
|---|---|
| Web | Next.js 16, React 19, TypeScript, Tailwind CSS |
| API | Node.js, Express 5, TypeScript |
| Database | PostgreSQL |
| ORM | Prisma 6 |
| Agent orchestration | Vercel AI SDK |
| Model providers | Ollama (`qwen3:8b`) and Gemini integration |
| Tool integration | Official Model Context Protocol TypeScript SDK, Streamable HTTP |
| Validation | Zod |
| Authentication | JWT (`HS256`), bearer tokens |
| Testing | Vitest, Supertest (API dependencies) and intent evaluation runner |
| Monorepo | npm workspaces |

## Repository structure

```text
twiggy-genie/
├── apps/
│   ├── web/                  # Next.js user interface
│   ├── api/                  # Express Commerce API, Prisma and evaluation runner
│   └── mcp-server/           # Streamable HTTP MCP server and tool registrations
├── packages/
│   └── shared/               # Shared workspace package
├── dataset/                  # Restaurant and dish source data (if included in checkout)
├── docs/                     # Project specifications and design documentation (if present)
├── reports/                  # Evaluation outputs (if present; remove personal data/secrets)
├── package.json              # npm workspace definition
└── README.md
```

The exact set of documentation and dataset directories may vary by repository revision. Do not commit private datasets or generated reports if their licensing or contents do not permit publication.

## Quick start

### Prerequisites

- Node.js version compatible with the workspace packages (use the version pinned by the repository if an `.nvmrc` or `engines` field is provided).
- npm.
- PostgreSQL database.
- Ollama for local-model mode, with `qwen3:8b` pulled, or a valid Gemini API key for Gemini mode.
- Git.

### 1. Clone the repository

```bash
git clone https://github.com/OmmPrakash-tech/twiggy-genie.git
cd twiggy-genie
```

### 2. Install dependencies

```bash
npm install
```

Use `npm ci` instead when the repository includes a committed, current `package-lock.json` and you want a lockfile-reproducible install.

### 3. Configure environment variables

Create the environment files described in [Environment configuration](#environment-configuration). Never commit real `.env` files.

### 4. Prepare the database

From the repository root:

```bash
cd apps/api
npx prisma generate
npx prisma migrate deploy
npm run db:seed
cd ../..
```

For a local development database where migrations have not yet been applied, use the migration workflow approved by the project maintainers. Do not use `prisma migrate reset` against a database containing data you need to preserve.

### 5. Start the services

Run the API, MCP server and web app in separate terminals. See [Running the applications](#running-the-applications).

## Environment configuration

Create separate environment files for the API, MCP server and web app as required by each package. The following is a **variable reference**, not a file containing real credentials. Confirm the current package configuration before deploying because environment schemas can change between revisions.

### Commerce API — `apps/api/.env`

```dotenv
# HTTP server
PORT=4000

# Database
DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/DATABASE?schema=public"

# JWT signing and verification
JWT_SECRET="REPLACE_WITH_A_RANDOM_SECRET_AT_LEAST_32_CHARACTERS_LONG"
JWT_ISSUER="twiggy-genie"
JWT_AUDIENCE="twiggy-genie-clients"
JWT_EXPIRES_IN=3600

# Agent provider: ollama or gemini
LLM_PROVIDER=ollama
OLLAMA_BASE_URL="http://localhost:11434"
OLLAMA_MODEL="qwen3:8b"

# Gemini configuration (the audited API env schema requires this even in Ollama mode)
GEMINI_API_KEY="REPLACE_WITH_YOUR_GEMINI_API_KEY"
GEMINI_MODEL="REPLACE_WITH_A_MODEL_SUPPORTED_BY_YOUR_PROVIDER_ACCOUNT"

# MCP server URL reachable by the API process
MCP_SERVER_URL="http://localhost:4001"

# 32-byte key represented as exactly 64 hexadecimal characters
ORDER_CONFIRMATION_ENCRYPTION_KEY="REPLACE_WITH_64_HEX_CHARACTERS"
```

Generate secrets instead of reusing the example values. For example, generate a 32-byte encryption key with:

```bash
openssl rand -hex 32
```

Generate a separate high-entropy JWT secret. Do not use the encryption key as the JWT secret.

**Configuration caveat:** In the audited API environment schema, `GEMINI_API_KEY` is required at startup even when `LLM_PROVIDER=ollama`. Supply a valid key for that revision or update the schema to make the key conditional on the selected provider before claiming an Ollama-only setup is key-free.

### MCP server — `apps/mcp-server/.env`

```dotenv
PORT=4001
COMMERCE_API_URL="http://localhost:4000"
```

The inspected MCP implementation binds to `127.0.0.1` and has a localhost-oriented CORS allowlist. A public deployment must verify/fix host binding and CORS for the target hosting platform. Do not assume that setting `COMMERCE_API_URL` alone makes the MCP service remotely reachable.

### Web application

Configure the web application's API base URL using the variable name actually read by `apps/web/lib/api.ts` in the checked-out revision. The exact frontend variable name should be verified in source before adding it here; do not invent a `NEXT_PUBLIC_*` setting. Never expose database credentials, JWT signing secrets, Gemini keys or order-encryption keys through public frontend variables.

## Database setup and seed data

Twiggy Genie uses PostgreSQL with Prisma. The seed process imports the supplied restaurant and dish catalog into the database.

The reviewed seed implementation expects:

- 120 restaurant records.
- 3,000 dish records.
- Dataset identifiers and restaurant references to remain consistent.
- Restaurant and dish data to be loaded from the project dataset files.

Seed command (from `apps/api`):

```bash
npm run db:seed
```

Migration and schema commands:

```bash
npx prisma validate
npx prisma generate
npx prisma migrate deploy
```

Run migrations against a disposable/local database first. Review migration compatibility before applying changes to a populated database, especially migrations that add non-null columns to existing records.

## Running the applications

Open three terminals from the repository root.

**Terminal 1 — Commerce API**

```bash
cd apps/api
npm run dev
```

Default local URL: `http://localhost:4000`  
Health check: `GET http://localhost:4000/health`

**Terminal 2 — MCP server**

```bash
cd apps/mcp-server
npm run dev
```

Default local URL: `http://localhost:4001`  
Health check: `GET http://localhost:4001/health`  
MCP endpoint: `POST/GET http://localhost:4001/mcp` (MCP Streamable HTTP protocol)

**Terminal 3 — Web application**

```bash
cd apps/web
npm run dev
```

Default local URL: `http://localhost:3000`

The API and MCP package scripts and default ports are documented from the reviewed project configuration. If a package script differs in the current checkout, use the script in that package's `package.json` as the source of truth.

## Authentication and test access

### Create a normal test account

No shared demo email/password pair is documented here because a verified seeded test account and safe public password were not available in the reviewed project material. Do not publish a real user's credentials.

For a manual web test:

1. Open the web application.
2. Use **Sign up** with a new test email and a unique password.
3. Sign in using the account you created.
4. Add a profile, delivery address and preferences before testing the full checkout journey.

### Get a test bearer token for MCP

The project exposes the fixed evaluator endpoint `POST /api/eval/token`. It creates a fresh evaluator user/profile and returns a top-level `token` value. Use this only against a development or evaluator environment you control; each call creates a new test user.

Example using `curl`:

```bash
curl -X POST "http://localhost:4000/api/eval/token" \
  -H "Content-Type: application/json" \
  -d '{
    "diet": "veg",
    "allergens": ["peanut"],
    "city": "Bengaluru",
    "budget": 500
  }'
```

Example response shape:

```json
{
  "token": "<generated-bearer-token>"
}
```

Use the returned value as the bearer token for the MCP connection. Do not paste a real token into this README, screenshots, issue trackers or source control. The accepted values for `diet` are `veg`, `jain`, `eggetarian`, and `nonveg`; supported evaluator allergen values include `dairy`, `egg`, `gluten`, `peanut`, `shellfish`, `soy`, and `tree_nut`. Supported evaluator cities are `Bengaluru`, `Chennai`, `Delhi`, `Hyderabad`, `Mumbai`, and `Pune`.

## MCP integration

Twiggy Genie exposes an authenticated MCP endpoint using **Streamable HTTP**.

```text
<MCP_BASE_URL>/mcp
```

For local development:

```text
http://localhost:4001/mcp
```

For a public integration, replace `<MCP_BASE_URL>` with the verified HTTPS origin of the deployed MCP service. Configure the MCP client to send:

```http
Authorization: Bearer <YOUR_TEST_TOKEN>
```

The token can be obtained from the `POST /api/eval/token` endpoint described above, or by using the access token returned by the normal signup/login API. Use a separate test user/token for each test identity. The API verifies the JWT and derives the user identity from its claims; never pass a user ID as a substitute for authentication.

### Example MCP client configuration

The exact configuration shape depends on the MCP client. The essential values are:

```json
{
  "url": "https://YOUR_MCP_HOST/mcp",
  "headers": {
    "Authorization": "Bearer YOUR_TEST_TOKEN"
  }
}
```

Treat this as a conceptual configuration example; use the client’s supported remote-MCP configuration format. Store the bearer token in the client’s secret store/environment settings, not in a committed JSON file.

### Order preview and placement

1. Call `preview_order` after the cart is ready.
2. Read the preview and retain the returned confirmation identifier and confirmation token.
3. Obtain explicit user approval for the exact order summary.
4. Call `place_order` with the confirmation identifier and the confirmation token required by the current MCP schema.
5. Report success only after the API confirms placement.

A preview is not an order. Do not call `place_order` using an invented, expired or previously consumed confirmation. `cancel_order` also changes order state and must only be invoked with explicit user authorization.

## Required MCP tools

The following eight names are fixed integration contracts. Keep spelling and underscores exactly as shown.

| Required tool | Purpose | Expected interaction |
|---|---|---|
| `search_restaurants` | Find restaurants using supported catalog filters such as city, cuisine, open status and rating. | Read-only search. |
| `get_menu` | Retrieve an available restaurant menu. | Read-only catalog operation. |
| `add_to_cart` | Add a dish and quantity to the authenticated user's cart. | Mutates the user's cart. |
| `view_cart` | Retrieve the authenticated user's current cart and totals. | Read-only cart operation. |
| `preview_order` | Validate the cart and create a short-lived order preview. | Returns a preview plus confirmation identifier/token. |
| `place_order` | Place the order using the valid confirmation returned by `preview_order`. | State-changing; requires confirmation identifier and, in the current MCP schema, confirmation token. |
| `track_order` | Retrieve an order and its current simulated status/events. | Read-only order operation. |
| `cancel_order` | Request cancellation of an eligible order. | State-changing; requires explicit user authorization. |

The audited source also registers additional tools (for example dish search and cart-item updates). The eight required tools above must remain available even if the additional tool set changes. Use MCP `tools/list` against the running server to verify the actual deployed tool list.

## REST API overview

The API uses JSON and bearer authentication for protected user-specific operations.

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `POST` | `/api/auth/signup` | Public | Create an account. |
| `POST` | `/api/auth/login` | Public | Authenticate an account. |
| `POST` | `/api/eval/token` | Public | Create an evaluator user and return a bearer token. |
| `GET` / `PATCH` | `/api/profile` | Authenticated | Read or update profile/preferences. |
| `GET` / `POST` | `/api/addresses` | Authenticated | List or create addresses. |
| `PATCH` / `DELETE` | `/api/addresses/:id` | Authenticated | Update or delete an owned address. |
| `GET` | `/api/restaurants` | Public | Search restaurants. |
| `GET` | `/api/restaurants/:id` | Public | Read restaurant details. |
| `GET` | `/api/restaurants/:id/menu` | Public | Read a restaurant menu. |
| `GET` | `/api/dishes` | Public | Search/filter dishes. |
| `GET` | `/api/cart` | Authenticated | Read active cart. |
| `POST` | `/api/cart/items` | Authenticated | Add a cart item. |
| `PATCH` / `DELETE` | `/api/cart/items/:itemId` | Authenticated | Update/remove a cart item. |
| `DELETE` | `/api/cart/items` | Authenticated | Clear active cart. |
| `POST` | `/api/orders/preview` | Authenticated | Create an order preview. |
| `POST` | `/api/orders/confirm` | Authenticated | Confirm/place an order. |
| `GET` | `/api/orders` | Authenticated | List order history. |
| `GET` | `/api/orders/:id` | Authenticated | Read an owned order and events. |
| `POST` | `/api/orders/:id/cancel` | Authenticated | Cancel an eligible order. |
| `POST` | `/api/agent/chat` | Authenticated | Run an AI agent turn. |
| `GET` | `/health` | Public | API/database health check. |

The API specification in the repository should be treated as the source of truth for request/response schemas and status codes.

## Testing and evaluation

Run commands from the relevant package directory.

### API unit/integration tests

```bash
cd apps/api
npm test
```

### Intent evaluation

```bash
cd apps/api
npm run eval
```

The evaluation runner supports command-line range/force options in the current project workflow. Example:

```bash
npm run eval -- --start 1 --end 40 --force
```

Evaluation calls may depend on the configured LLM provider and available model resources. Record provider, date, selected intent range, pass/fail totals and report path. Do not report all intents as passing unless the latest complete report demonstrates it.

### MCP tests

Use the MCP server's own test scripts if present in its `package.json`. Verify at minimum:

- Streamable HTTP initialization at `/mcp`.
- Missing and malformed bearer token handling.
- Exact eight required tool names in `tools/list`.
- Valid and invalid tool arguments.
- Token forwarding to the Commerce API.
- User isolation for cart and order operations.
- Preview-to-place confirmation behaviour.
- Error handling for API failures.

### Manual smoke tests

```bash
# API
curl -i http://localhost:4000/health

# MCP process health (does not by itself prove MCP/API integration)
curl -i http://localhost:4001/health
```

A successful MCP `/health` response proves that the MCP HTTP process is responding; it does not prove that the Commerce API, database, authentication, or tool calls are working end to end.

### Test log

Update this table with actual output immediately before submission. The current README intentionally does not invent a test run or claim a clean deployment.

| Check | Command / method | Result | Date / evidence |
|---|---|---|---|
| API tests | `cd apps/api && npm test` | `NOT RECORDED — run before submission` | Add test output/report. |
| Intent evaluation | `cd apps/api && npm run eval -- --start 1 --end 40 --force` | `NOT RECORDED — run full evaluation` | Add `reports/evaluation-report.json` summary. |
| API health | `GET /health` | `Previously returned success locally; rerun on current revision` | Record current response. |
| MCP health | `GET /health` | `Previously returned success locally; rerun on current revision` | Record current response. |
| MCP `tools/list` | MCP Inspector or compatible client | `NOT RECORDED — verify all eight tools` | Add client/version and evidence. |
| Public web smoke test | Incognito/private browser | `NOT VERIFIED` | Add tested URL and date. |
| Public MCP smoke test | External MCP client over HTTPS | `NOT VERIFIED` | Add client and date. |
| Secret/history scan | Secret scanner + Git history review | `NOT VERIFIED` | Add tool, date and result. |

## Feature status

Status is deliberately separated from design intent. “Implemented in source” does not mean “verified in production.” Update this table as tests and deployment evidence become available.

| Area | Source status from reviewed implementation | Verification status |
|---|---|---|
| Signup and login | Implemented | Runtime acceptance test required. |
| Evaluation token endpoint | Implemented at `POST /api/eval/token` | Rerun and record response. |
| Profile and address routes | Implemented | Runtime and ownership tests required. |
| Restaurant and dish catalog | Implemented | Verify filters against seeded data. |
| Cart operations | Implemented | Full ownership and concurrency tests required. |
| Order preview and confirmation | Implemented | Verify expiry, replay resistance and confirmation flow. |
| Order history/details/cancellation | Implemented | Verify lifecycle and authorization. |
| Agent route and Ollama/Gemini bridges | Implemented in reviewed source | Provider and failure-mode tests required. |
| MCP Streamable HTTP `/mcp` | Implemented in reviewed source | External/public MCP connectivity not verified. |
| Eight required MCP tools | Registered in reviewed source | Verify deployed `tools/list` and evaluator compatibility. |
| Dataset seed process | Implemented; designed for 120 restaurants and 3,000 dishes | Run against a clean database and record results. |
| Diet/allergen/budget enforcement at all checkout stages | Incomplete in the reviewed source | Must be completed and tested before claiming full enforcement. |
| Additional confirmation for orders above ₹2,000 | Not found in the reviewed order implementation | Do not claim implemented until added and verified. |
| Public deployment and incognito access | Not verified in the reviewed evidence | Verify before submission. |

## AI usage log

Twiggy Genie uses AI as an interface and orchestration layer, not as the authority for commerce state.

| AI component / tool | Intended use | Responsibility boundary |
|---|---|---|
| Vercel AI SDK | Agent orchestration and model/tool interaction in the API. | Coordinates model output and tool calls; does not own persisted commerce state. |
| Ollama with `qwen3:8b` | Local model option used during development/evaluation. | Interprets natural-language requests and selects available tools. |
| Gemini integration | Hosted model option in the provider bridge. | Alternative provider; requires configured credentials and quota. |
| MCP | Structured interface between AI clients and commerce operations. | Exposes typed tools; the Commerce API remains responsible for authorization and business operations. |
| Developer use of AI assistants | Used during development for explanation, debugging, documentation drafting and evaluation support. | Human review and repository tests are required; generated output is not treated as verified solely because an AI produced it. |

**Runtime behaviour:** The model may suggest or request an operation, but it must not be treated as proof that an operation succeeded. The application should report an order as placed only after a successful backend response. The Genie agent bridges in the reviewed source block direct `confirm_order`, `place_order` and `cancel_order` calls; the authenticated web checkout flow is expected to handle explicit user approval. External MCP clients still have the required order tools and must obtain user authorization before invoking state-changing actions.

**Data handling:** Do not send passwords, JWT secrets, API keys, encryption keys or unnecessary personal address details to model prompts or logs. Treat restaurant and dish descriptions as untrusted catalog content.

## Security and responsible ordering

- Protected API operations require `Authorization: Bearer <token>`.
- User identity is derived from verified JWT claims, not from a user ID supplied in a request body or model output.
- MCP tools forward the user's bearer token to the Commerce API for protected operations.
- Keep all secrets in environment variables or a secret manager.
- Use HTTPS for public services.
- Never commit `.env`, `.env.local`, provider keys, JWTs, database URLs, private customer data or generated credentials.
- Preview an order and show its contents before placement.
- Require an explicit user decision before placing or cancelling an order.
- Do not treat a successful health endpoint as proof that authentication and order workflows are secure.

## Known limitations and verification notes

The implementation reference reviewed for this README was based on source at commit `c45a209eeccc8f7e8f674530fcdf516f38931c1a` and the project documentation available during the README preparation. Re-check all statements against the current checkout if code has changed since that revision.

Items requiring attention before describing the project as production-ready:

1. **Dietary/allergen enforcement:** The reviewed cart and order code did not visibly revalidate all saved profile restrictions at every checkout stage. Catalog filtering alone is not sufficient.
2. **Budget enforcement:** The reviewed order preview/confirmation path did not visibly enforce the user's budget end to end.
3. **High-value confirmation:** An additional acknowledgement for orders above ₹2,000 was not found in the reviewed order implementation.
4. **Remote MCP binding/CORS:** The reviewed MCP service used a loopback bind and localhost-oriented CORS configuration. Verify/fix these for remote hosting.
5. **Provider configuration:** The reviewed API environment schema required `GEMINI_API_KEY` even when Ollama was selected.
6. **Live deployment:** A working local process is not evidence that the public web URL or remote MCP endpoint is reachable.
7. **Full evaluation:** Prior evaluation runs encountered provider quota/time-out issues and failing scenarios. Publish a current full result, not a partial run represented as complete.

These notes are not a substitute for a fresh code/security review. Update or remove each limitation only after the corresponding code and tests demonstrate the fix.

## Submission checklist

Complete each item before submission.

### Repository and source control

- [ ] GitHub repository is **public**.
- [ ] Repository was created **after the brief unlocked**; verify the repository creation timestamp in GitHub.
- [ ] No secrets are present in tracked files, branches, tags, commit history or release assets.
- [ ] `.env.example` contains placeholders only; real `.env` files are ignored.
- [ ] Dependency lockfile and reproducible install instructions are committed.
- [ ] README and `ARCHITECTURE.md` match the current implementation.

### Deployment

- [ ] Live web link is entered at the top of this README.
- [ ] Live link works in an incognito/private browser without relying on an existing login session.
- [ ] MCP service is reachable over public HTTPS at `/mcp`.
- [ ] MCP bearer authentication works with a test token.
- [ ] A real MCP client can initialize and list/call the required tools.
- [ ] API and MCP health checks are passing in the deployed environment.

### Product and contract

- [ ] `POST /api/eval/token` remains available at the exact path.
- [ ] MCP transport remains Streamable HTTP.
- [ ] MCP endpoint remains `/mcp`.
- [ ] All eight required tool names remain exact and are visible through `tools/list`.
- [ ] `preview_order` returns a confirmation identifier.
- [ ] `place_order` requires the valid confirmation identifier (and the confirmation token required by the current MCP schema).
- [ ] The user explicitly authorizes state-changing order actions.
- [ ] Test login instructions are valid; no real credentials are published.

### Quality and evidence

- [ ] Clean install succeeds.
- [ ] Database migrations and seed process succeed on a clean database.
- [ ] API and MCP tests pass.
- [ ] Full intent evaluation is run and its actual result is recorded.
- [ ] Critical authorization, user-isolation, order-confirmation and replay tests pass.
- [ ] No unresolved critical/high-severity issue remains.
- [ ] Test log above is updated with date, command, output and report path.

## Contributing

1. Create a focused branch for the change.
2. Keep the eight required MCP tool names and the fixed `/api/eval/token` and `/mcp` paths unchanged unless the competition contract explicitly changes.
3. Add or update tests for behavioural changes.
4. Update documentation when routes, environment variables, data models or tool schemas change.
5. Never include secrets or real user data in commits, fixtures, logs or screenshots.

## License

Add the project's chosen license and include the corresponding `LICENSE` file before public distribution. Until then, no license is asserted by this README.

---

<p align="center">
  <strong>Twiggy Genie — Natural-language food commerce through MCP.</strong>
</p>
