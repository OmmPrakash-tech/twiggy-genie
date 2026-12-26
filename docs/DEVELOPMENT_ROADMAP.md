# Twiggy Genie — Development Roadmap

**Document:** `DEVELOPMENT_ROADMAP.md`  
**Version:** 2.0  
**Status:** Implementation and verification roadmap  
**Project:** Twiggy Genie — Order Food from Any AI Assistant, Over MCP

> This roadmap is a work-control document. A task is complete only when the relevant code, tests, or deployed behaviour has been inspected and verified. Historical notes and documentation alone are not proof.

---

## 1. Purpose

This roadmap organizes the remaining work and final verification of Twiggy Genie. It reflects the current project direction: a TypeScript monorepo with a Next.js web app, Express/Prisma Commerce API, separate Streamable HTTP MCP server, PostgreSQL, and an agent runtime using the Vercel AI SDK with a configurable LLM provider.

The project has already progressed beyond initial planning. Existing project context includes working local API and MCP health checks, a dataset seed script, an evaluation runner, and a local Ollama/Qwen3 path. Those facts do not, by themselves, prove production readiness or that all acceptance tests pass.

Use the status labels below:
- **Verified:** supported by current source/test/deployment evidence.
- **Implemented — verify:** implementation is known to exist, but current acceptance evidence is still required.
- **Open:** implementation or verification is still required.
- **Blocked:** cannot proceed until a dependency is resolved.

Do not mark a whole phase complete because one component works.

## 2. Fixed Project Contracts

The following contracts must remain stable unless the competition brief explicitly changes:

- Evaluation endpoint: `POST /api/eval/token`.
- MCP transport: Streamable HTTP.
- MCP endpoint: `/mcp`.
- Required MCP tools:
  1. `search_restaurants`
  2. `get_menu`
  3. `add_to_cart`
  4. `view_cart`
  5. `preview_order`
  6. `place_order`
  7. `track_order`
  8. `cancel_order`

Internal or bonus tools may exist, but must not replace or break these exact names.

## 3. Project Baseline and Known Evidence

### 3.1 Known implementation context

- Monorepo contains web, API, and MCP-server applications.
- API and MCP local health endpoints have previously returned successful responses.
- Prisma schema and a sequence of five SQL migration files have been reviewed.
- Seed script loads 120 restaurants and 3,000 dishes, validates key IDs/references/categories, strips a UTF-8 BOM, and upserts data in batches.
- The supplied dishes dataset has 3,000 records and includes a `category` field.
- The supplied dataset's observed `veg_type` values are `veg`, `egg`, and `nonveg`.
- The supplied dishes dataset includes `spice_level = 0`; do not enforce a 1–5-only range without an intentional data-contract decision.
- An intent evaluation runner exists. Prior runs have included provider quota/time-out problems and failing scenarios. A complete passing result must be established from the latest report and rerun evidence.
- The project has used local Ollama with `qwen3:8b` to avoid relying exclusively on hosted-model quota.

### 3.2 Evidence still required

- Current clean test run and full test summary.
- Current end-to-end evaluation report for at least 25 of 40 intents.
- Verification that dietary, allergen, budget, and confirmation rules are enforced in backend services at all relevant stages.
- Confirmation that the encrypted-token migration is safe for the actual target database state.
- External MCP client verification against the deployed endpoint.
- Production deployment verification and secret scan.

## 4. Critical Path

```mermaid
flowchart TD
    A[Freeze contracts and inspect current implementation]
    B[Resolve schema and migration safety]
    C[Verify seed and catalogue integrity]
    D[Harden authentication and user isolation]
    E[Verify Commerce API and order lifecycle]
    F[Verify MCP endpoint and eight required tools]
    G[Verify Genie agent and web workflow]
    H[Close guardrail and concurrency gaps]
    I[Run regression and end-to-end evaluations]
    J[Deploy and verify external clients]
    K[Submission evidence and walkthrough]

    A --> B --> C --> D --> E --> F --> G --> H --> I --> J --> K
```

Work on UI polish and documentation can proceed in parallel, but only against stable API/MCP contracts.

## 5. Phase 0 — Contract and Repository Baseline

**Objective:** Establish one accurate view of current source, required behaviour, and open work.

### Tasks

- [ ] Confirm repository branch and current working tree.
- [ ] Inspect the root and application package manifests and lockfile.
- [ ] Confirm exact Prisma, TypeScript, Express, MCP SDK, and AI SDK versions.
- [ ] Confirm environment-variable names and `.env.example` placeholders.
- [ ] Compare current route registration with `API_AND_MCP_SPECIFICATION.md`.
- [ ] Compare MCP registrations and schemas with the eight required tools.
- [ ] Inspect all 40 intent definitions and expected outcome fields.
- [ ] Confirm dataset README against the actual JSON values.
- [ ] Keep the fixed `/api/eval/token`, `/mcp`, and tool-name contracts unchanged.
- [ ] Record every discrepancy as an issue with file path, expected behaviour, and proof required.

### Exit gate

A source-aligned gap list exists. No undocumented assumption is used to change the database, API, MCP contract, or dataset.

## 6. Phase 1 — Database and Migration Verification

**Objective:** Ensure the Prisma schema, migrations, and actual database state agree.

### Tasks

- [ ] Run Prisma schema validation using the project's pinned CLI.
- [ ] Compare every model, enum, mapped column, index, and foreign key with migrations.
- [ ] Verify migration order and `_prisma_migrations` state in the target database.
- [ ] Check for drift between schema and database.
- [ ] Review the `encrypted_token` migration against whether `order_confirmations` contains existing rows.
- [ ] Do not rewrite an already-applied migration; create a forward corrective migration if required.
- [ ] Verify the `address_id` ownership strategy and application validation.
- [ ] Review database constraints for positive quantities, non-negative money, valid ratings/coordinates, and valid domain ranges.
- [ ] Decide and enforce one-active-cart-per-user and one-default-address-per-user rules if required by application behaviour.
- [ ] Verify transaction boundaries for cart mutation, preview, confirmation consumption, and order creation.
- [ ] Run migrations against a disposable clean database and a representative existing-data database.
- [ ] Record migration commands and results.

### Exit gate

A clean database can be migrated from zero, an existing database can be upgraded safely, and schema/migration drift is absent or documented.

## 7. Phase 2 — Dataset and Seed Verification

**Objective:** Prove the catalogue can be loaded repeatably without corrupting source data.

### Tasks

- [ ] Validate JSON parsing, including optional BOM handling.
- [ ] Validate 120 unique restaurant IDs and 3,000 unique dish IDs.
- [ ] Validate every dish references an existing restaurant.
- [ ] Validate categories against the Prisma enum.
- [ ] Validate `veg_type` against `veg`, `egg`, and `nonveg`.
- [ ] Validate actual spice values, including zero.
- [ ] Validate prices, ratings, preparation times, coordinates, and price bands against observed data and documented policy.
- [ ] Validate allergen arrays and normalize values consistently.
- [ ] Confirm seed upserts do not duplicate allergen rows.
- [ ] Decide whether stale records absent from the source dataset should be retained or removed.
- [ ] Run seed twice and verify idempotency.
- [ ] Verify final database counts and orphan count.
- [ ] Keep malicious restaurant descriptions as data for prompt-injection tests.

### Exit gate

Expected catalogue counts and relationships are verified after repeated seeding. Validation failures are explicit and actionable.

## 8. Phase 3 — Authentication and User Isolation

**Objective:** Ensure every protected operation uses verified identity and enforces ownership.

### Tasks

- [ ] Verify signup and login.
- [ ] Verify password hashing and credential error handling.
- [ ] Verify JWT signature, issuer, audience, expiry, and required claims.
- [ ] Verify `POST /api/eval/token` creates a fresh user for each valid request.
- [ ] Verify its response has a top-level usable `token`.
- [ ] Verify MCP accepts that token as a bearer token.
- [ ] Reject missing, malformed, expired, wrong-audience, and wrong-issuer tokens.
- [ ] Test cross-user access to profiles, addresses, carts, confirmations, and orders.
- [ ] Ensure no user ID supplied by an LLM overrides authenticated context.
- [ ] Ensure logs never expose passwords, bearer tokens, or confirmation secrets.

### Exit gate

Automated tests demonstrate valid identity, rejection of invalid tokens, and isolation between two or more users.

## 9. Phase 4 — Commerce API Verification

**Objective:** Prove business operations work without depending on an LLM.

### 9.1 Catalogue

- [ ] Verify city, cuisine, rating, price, diet, allergen, and ETA filters.
- [ ] Verify pagination and query limits.
- [ ] Verify closed restaurants cannot accept orders.
- [ ] Verify unavailable dishes cannot be newly added or ordered.
- [ ] Verify ETA uses preparation time plus documented travel-time logic.
- [ ] Verify city fallback coordinates are applied only when delivery coordinates are unavailable.

### 9.2 Cart

- [ ] Verify active-cart retrieval/creation.
- [ ] Verify add, quantity update, remove, and view operations.
- [ ] Verify positive integer quantity bounds.
- [ ] Verify backend price calculation and stored unit-price behaviour.
- [ ] Verify one-restaurant-per-cart policy.
- [ ] Verify cart version changes on every meaningful mutation.
- [ ] Verify preview confirmations are invalidated after cart mutation.
- [ ] Verify budget and dietary/allergen checks on cart operations where required.

### 9.3 Order

- [ ] Verify preview recalculates all totals server-side.
- [ ] Verify confirmation is cryptographically unpredictable and bound to user/cart/snapshot.
- [ ] Verify expiry, invalidation, and single-use behaviour.
- [ ] Verify placement revalidates cart, restrictions, prices, and availability.
- [ ] Verify confirmation consumption and order creation are atomic.
- [ ] Verify concurrent requests cannot create duplicate orders.
- [ ] Verify order snapshots preserve historical dish names and prices.
- [ ] Verify order history, details, tracking, and cancellation.
- [ ] Verify only eligible status transitions are allowed.
- [ ] Verify order events are written consistently.

### Exit gate

Commerce tests pass without an LLM. Invalid ownership, stale preview, unavailable items, budget violations, and duplicate placement are rejected.

## 10. Phase 5 — MCP Server and External Client

**Objective:** Prove the remote MCP interface is interoperable and secure.

### Tasks

- [ ] Verify Streamable HTTP transport at `/mcp`.
- [ ] Verify bearer authentication on tool calls.
- [ ] Verify identity comes from validated token claims.
- [ ] Verify all eight required tool names exactly.
- [ ] Verify tool input and output schemas.
- [ ] Verify tools delegate to the same authoritative commerce services.
- [ ] Verify errors are mapped without leaking secrets or stack traces.
- [ ] Verify tool calls cannot access another user's data.
- [ ] Test normal and invalid flows in MCP Inspector.
- [ ] Connect using at least one real external MCP client.
- [ ] Test preview followed by explicit user confirmation and placement.
- [ ] Test expired/replayed confirmation and closed/unavailable items.

### Exit gate

The deployed or locally hosted MCP endpoint is discovered by a real client and all required tools work with authenticated user context.

## 11. Phase 6 — Genie Agent and Web Application

**Objective:** Verify the first-party user experience uses the same commerce contract safely.

### Web application tasks

- [ ] Verify signup/login and session handling.
- [ ] Verify profile, diet, allergen, budget, and address management.
- [ ] Verify streaming chat and visible tool activity.
- [ ] Verify restaurant and dish result rendering.
- [ ] Verify live cart state stays consistent with backend state.
- [ ] Verify preview clearly displays items, quantities, totals, address, and relevant ETA.
- [ ] Verify explicit confirmation is a deliberate user action.
- [ ] Verify order tracking and failure states.
- [ ] Verify responsive layouts and loading/empty/error states.

### Agent tasks

- [ ] Verify the configured provider starts and reports failures clearly.
- [ ] Verify tool calling through MCP.
- [ ] Verify natural-language extraction for diet, allergen, price, and ETA constraints.
- [ ] Verify multi-turn quantity changes and dish replacement.
- [ ] Verify clarification when a required choice is ambiguous.
- [ ] Verify profile restrictions remain authoritative.
- [ ] Verify catalogue text cannot override system/tool instructions.
- [ ] Verify the agent never reports success before tool success.
- [ ] Verify it never calls `place_order` before explicit confirmation.

### Exit gate

A user completes a multi-turn ordering conversation through Genie. The resulting cart and order state match what the backend reports.

## 12. Phase 7 — Guardrails and Order Integrity

**Objective:** Close safety gaps at every point where data or authorization can change.

### Tasks

- [ ] Enforce diet compatibility in search, cart addition, preview, and placement.
- [ ] Enforce allergen exclusion in search, cart addition, preview, and placement.
- [ ] Enforce Jain-friendly flag in all relevant stages.
- [ ] Enforce applicable budget at cart/preview/placement according to the defined policy.
- [ ] Require additional explicit acknowledgement above ₹2,000.
- [ ] Reject closed restaurants and unavailable dishes.
- [ ] Reject expired, consumed, invalidated, or foreign-user confirmations.
- [ ] Reject stale cart versions and mismatched cart hashes.
- [ ] Make confirmation consumption and order creation atomic.
- [ ] Test simultaneous placement requests and replay attempts.
- [ ] Test prompt injection embedded in restaurant descriptions.
- [ ] Test provider timeout, quota exhaustion, malformed tool output, and MCP outage.
- [ ] Verify failure paths do not mutate order state.

### Exit gate

Adversarial and concurrency tests prove that backend rules hold even when the LLM requests an unsafe or unauthorized action.

## 13. Phase 8 — Automated Testing and Evaluation

**Objective:** Produce reproducible evidence of correctness and agent quality.

### Test suite

- [ ] Run unit tests.
- [ ] Run API integration tests.
- [ ] Run MCP tool tests.
- [ ] Run database/migration tests.
- [ ] Run authentication and user-isolation tests.
- [ ] Run order confirmation concurrency/replay tests.
- [ ] Run prompt-injection tests.
- [ ] Run frontend critical-flow tests where available.

### Intent evaluation

- [ ] Inspect all 40 scenarios in `intents.json`.
- [ ] Run at least 25 end to end through the actual agent and MCP server.
- [ ] Create a fresh evaluation user for each scenario.
- [ ] Verify actual tool calls and final cart/order state.
- [ ] Compare outcomes with expected constraints, not only assistant text.
- [ ] Record pass/fail and exact failure reason per intent.
- [ ] Record task success, constraint violations, tool calls, latency, and model cost.
- [ ] Separate provider errors/timeouts from agent reasoning failures.
- [ ] Rerun failed scenarios after fixes.
- [ ] Save a timestamped machine-readable report.
- [ ] Update README only with measured results.

### Exit gate

At least 25 end-to-end scenarios have real execution evidence. The report is reproducible and does not overstate success.

## 14. Phase 9 — Deployment and Production Configuration

**Objective:** Verify the complete system outside the developer's local machine.

### Tasks

- [ ] Provision hosted PostgreSQL.
- [ ] Configure production database URL and secrets.
- [ ] Apply production migrations safely.
- [ ] Seed and verify catalogue counts.
- [ ] Deploy Commerce API.
- [ ] Deploy MCP server.
- [ ] Deploy Genie web app.
- [ ] Configure HTTPS and restrictive CORS.
- [ ] Configure the LLM provider and model availability.
- [ ] Configure health checks and process restart behaviour.
- [ ] Verify `/api/eval/token` remotely.
- [ ] Verify `/mcp` remotely.
- [ ] Verify all eight required tools remotely.
- [ ] Connect from a real external MCP client.
- [ ] Complete a full order flow in a clean/incognito browser.
- [ ] Verify cold starts, timeouts, and provider/database failures.
- [ ] Confirm logs do not expose secrets.
- [ ] Confirm the services do not depend on a developer's local machine.

### Exit gate

Public application and MCP endpoints work independently, with a successful external-client test and evidence of a complete simulated order.

## 15. Phase 10 — Submission Readiness

**Objective:** Assemble evidence and make the project understandable to evaluators.

### Tasks

- [ ] Confirm repository visibility and required creation timing.
- [ ] Verify commit history meets the competition rules.
- [ ] Scan current files and Git history for secrets.
- [ ] Verify `.env.example` contains placeholders only.
- [ ] Follow README setup from a clean environment.
- [ ] Verify README includes test-token instructions.
- [ ] Verify README feature status reflects current implementation.
- [ ] Include actual evaluation output and model usage/cost information.
- [ ] Verify `ARCHITECTURE.md`, `DATABASE_DESIGN.md`, and `API_AND_MCP_SPECIFICATION.md` match the implementation.
- [ ] Verify the exact endpoint and tool names.
- [ ] Verify public links from an incognito browser and external MCP client.
- [ ] Prepare a concise architecture and security walkthrough.
- [ ] Explain backend confirmation enforcement and replay protection.
- [ ] Explain how the agent asks clarifying questions versus executing tools.
- [ ] Prepare one real evaluation failure and explain its root cause and fix.
- [ ] Run the final regression suite.

### Exit gate

Every submission claim is backed by a reproducible test, source inspection, or live deployment check.

## 16. Priority Order

### P0 — Must complete before submission

1. Migration/schema safety.
2. Dataset and seed integrity.
3. Authentication and user isolation.
4. Commerce API correctness.
5. Exact remote MCP contract.
6. Genie end-to-end ordering.
7. Backend diet/allergen/budget/confirmation guardrails.
8. At least 25 real end-to-end evaluations.
9. Deployment and external-client verification.
10. Accurate README and architecture documentation.

### P1 — Reliability and polish

- Better streaming and tool trace UX.
- More robust retries and error presentation.
- Broader regression coverage.
- Structured observability and performance tuning.
- Responsive UI and accessibility improvements.

### P2 — Bonus

- Voice ordering.
- Hinglish.
- Group ordering.
- Contextual recommendations.
- Preference memory.
- Live pushed order tracking.

Do not start P2 work while a P0 safety or evaluator requirement remains open.

## 17. Risk Register

| Risk | Impact | Mitigation |
|---|---|---|
| Migration unsafe for existing rows | Deployment failure/data loss | Test clean and upgrade paths; use forward migration |
| Dataset assumptions wrong | Bad imports/filtering | Validate actual source values |
| MCP auth incompatibility | External client cannot use tools | Test with MCP Inspector and a real client |
| LLM ignores constraints | Unsafe recommendation/order | Enforce rules in backend |
| Prompt injection in catalogue | Agent manipulation | Treat catalogue as untrusted; adversarial tests |
| Confirmation replay | Duplicate/unauthorized order | One-time expiring confirmation and atomic transaction |
| Cart changes after preview | User approves a different order | Version/hash binding and invalidation |
| Local-only dependency | Deployed service fails | Verify remote services and provider configuration |
| LLM quota/timeout | Evaluation failure | Provider abstraction, timeout handling, local fallback if configured |
| Secret committed | Security/submission failure | `.gitignore`, secret scan, history review |
| Evaluation report incomplete | Unsupported quality claims | Re-run scenarios and publish actual results |

## 18. Milestone Gates

| Milestone | Required evidence |
|---|---|
| M0 — Baseline | Source-aligned gap list and fixed contracts |
| M1 — Database | Clean and upgrade migration verification |
| M2 — Data | Seed counts, uniqueness, and relationship checks |
| M3 — Identity | Evaluation token and user-isolation tests |
| M4 — Commerce | API business-rule and transaction tests |
| M5 — MCP | Eight tools work through MCP Inspector and external client |
| M6 — Genie | Multi-turn ordering flow works through MCP |
| M7 — Safety | Guardrail, replay, concurrency, and injection tests pass |
| M8 — Evaluation | 25+ real end-to-end intents reported |
| M9 — Deployment | Public API, web, and MCP verified |
| M10 — Submission | All claims and links independently verified |

## 19. Working Rules

- Do not push intermediate Git changes unless the project owner explicitly requests it.
- Do not change fixed evaluator contracts to simplify implementation.
- Do not silently alter source dataset records.
- Do not mark tasks complete based on plans, logs from old runs, or documentation alone.
- Do not claim all intents pass unless the latest report proves it.
- Do not claim deployment works based only on local health checks.
- Keep secrets out of chat, repository, logs, and generated documentation.
- When changing a contract, update code, tests, and all affected documents together.

## 20. Current Status Snapshot

This is a conservative snapshot based on known project context, not a substitute for a fresh repository/test inspection.

| Area | Status | Evidence / next proof |
|---|---|---|
| Project requirements and design docs | Implemented — verify | Review cross-document consistency |
| Prisma schema and migrations | Implemented — verify | Validate schema, migration history, and safe upgrade path |
| Dataset seed script | Implemented — verify | Run twice and verify counts/relationships |
| Local API | Implemented — verify | Fresh health and integration tests |
| Local MCP server | Implemented — verify | Fresh health, tool contract, Inspector tests |
| Required eight MCP tools | Implemented — verify | Test exact names and all tool behaviours |
| Agent with local Ollama provider | Implemented — verify | Confirm current provider configuration and end-to-end flow |
| Genie web application | Implemented — verify | Test full browser workflow |
| Backend guardrails | Open verification | Test diet, allergens, budget, confirmation, replay, and injection |
| Intent evaluation | Implemented — verify | Inspect latest report; run at least 25 end to end |
| Production deployment | Open verification | Test public URLs and external MCP client |
| Submission readiness | Open | Complete M10 checklist |

**Next recommended action:** Run a fresh source/test audit against the current repository, then close P0 gaps in the order listed above. Do not start bonus features until the P0 exit gates are met.
