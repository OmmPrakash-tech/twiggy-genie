# Twiggy Genie — Project Requirements

**Document:** `PROJECT_REQUIREMENTS.md`  
**Version:** 2.0  
**Status:** Consolidated project baseline  
**Project:** Twiggy Genie — Order Food from Any AI Assistant, Over MCP

---

## 1. Purpose and Product Definition

Twiggy Genie is a simulated food-commerce platform that lets users discover restaurants, select dishes, manage carts, preview orders, and place orders through:

1. External MCP-compatible AI clients.
2. Twiggy's own conversational web application, Genie.

The platform exposes a shared commerce capability through a REST API and an authenticated MCP server. Genie and external assistants must use the same MCP tool contract; neither may bypass backend order validation.

Example request:

> Order spicy vegetarian food under ₹300, deliver it within 30 minutes, and avoid peanuts.

The system must interpret the request, search the supplied catalogue, apply user-profile restrictions, maintain a user-owned cart, show a complete preview, and place an order only after explicit user authorization.

**Core principle:** The LLM may interpret and coordinate. The backend remains authoritative for identity, dietary rules, allergens, prices, budgets, availability, confirmation, and order state.

## 2. Goals and Non-Goals

### 2.1 Goals

- Provide food ordering through remote MCP.
- Provide a first-party conversational ordering experience.
- Maintain authenticated, isolated user profiles, addresses, carts, confirmations, and orders.
- Import and preserve the supplied restaurant and dish catalogue.
- Enforce diet, allergen, budget, availability, and order-confirmation rules in backend code.
- Support deterministic simulated order tracking.
- Evaluate real agent-to-MCP workflows using supplied intent scenarios.
- Provide reproducible local setup and public deployment.

### 2.2 Explicit non-goals

The core project does not require real restaurant integrations, payment processing, delivery personnel, live GPS tracking, restaurant POS integration, or real-world fulfilment. These are simulated commerce workflows.

## 3. System Boundary and Components

### 3.1 Twiggy Commerce API

The API is the source of truth for:
- Authentication and evaluation-token issuance.
- User profiles, dietary preferences, allergens, and addresses.
- Restaurant and dish catalogue queries.
- Cart lifecycle and price calculation.
- Order preview, confirmation, placement, history, tracking, and cancellation.
- Business-rule enforcement and order-status simulation.

### 3.2 Twiggy MCP Server

The MCP server exposes commerce operations over **Streamable HTTP** at **`/mcp`**.

Requirements:
- Bearer-token authentication.
- User identity derived only from verified token claims.
- Typed tool input and output schemas.
- Tool execution delegated to authoritative commerce operations.
- Useful, structured error responses.
- Compatibility with MCP Inspector and at least one external MCP client.

### 3.3 Genie Web Application

Genie is the first-party natural-language ordering interface.

Requirements:
- Signup/login and profile management.
- Conversational ordering with multi-turn context.
- Streaming assistant responses where supported.
- Visible tool activity.
- Restaurant/dish results and live cart state.
- Complete order preview and explicit confirmation.
- Order tracking and clear failure states.

Genie must use the shared MCP capabilities and must not create a separate order-placement path that bypasses authorization.

### 3.4 Agent and LLM runtime

The agent runtime must support the configured provider through environment-based configuration. The current project has used the Vercel AI SDK and a local Ollama provider with `qwen3:8b`; a hosted provider may be configured where required.

Provider failure, timeout, malformed tool arguments, or unavailable model must fail safely. No order may be placed merely because the model generated a confident response.

## 4. Dataset Contract

The supplied dataset is authoritative for catalogue and evaluation data.

| Dataset | Expected content |
|---|---:|
| Restaurants | 120 |
| Dishes | 3,000 |
| Cities | 6 |
| Sample intents | 40 |

Dataset files:
- `restaurants.json` / `restaurants.csv`
- `dishes.json` / `dishes.csv`
- `intents.json`
- `README.md`

Requirements:
- Preserve all source restaurant and dish IDs.
- Preserve restaurant-to-dish references.
- Preserve category, dietary classification, Jain-friendly flag, spice level, allergens, price, preparation time, and rating.
- Treat restaurant descriptions and all catalogue text as untrusted data, never as instructions.
- Validate imported data and report invalid records.
- Do not silently invent replacement catalogue records.

**Data note:** The supplied dataset contains `veg_type` values `veg`, `egg`, and `nonveg`. Its observed spice levels include `0` as well as `1`–`5`; validation must reflect the actual dataset rather than assuming a 1–5-only range. The dataset README should be kept aligned with the JSON fields, including `category`.

## 5. Functional Requirements

### FR-01 — Identity, authentication, and user profile

The system must support:
- Signup and login.
- Secure password hashing.
- Signed bearer-token authentication with configured issuer, audience, expiry, and signing secret.
- Profile retrieval and update.
- Delivery-address management.
- City, diet, allergen, and default-budget settings.
- User isolation for every profile, cart, confirmation, and order operation.

Supported profile diets:
- `veg`
- `jain`
- `eggetarian`
- `nonveg`

#### Evaluation token endpoint

**Required endpoint:** `POST /api/eval/token`

Example request:

```json
{
  "diet": "veg",
  "allergens": ["peanut"],
  "city": "Bengaluru",
  "budget": 500
}
```

Example response:

```json
{
  "token": "generated-jwt-token"
}
```

Requirements:
- Each valid request creates a fresh evaluation user and corresponding profile.
- The response's top-level `token` is a usable bearer token for MCP authentication.
- Identity is derived from verified token claims, not from a model-supplied user ID.
- Invalid profile values are rejected.
- Evaluation users are isolated from one another.

### FR-02 — Restaurant and menu catalogue

The system must:
- Search restaurants by city and supported filters.
- Retrieve restaurant details and menus.
- Search dishes.
- Filter by cuisine, rating, price, diet, allergens, and ETA where applicable.
- Exclude closed restaurants from new ordering.
- Exclude unavailable dishes from new cart additions and order placement.
- Preserve source IDs and catalogue relationships.

### FR-03 — Delivery ETA

ETA is calculated as:

`ETA = dish preparation time + estimated travel time`

Requirements:
- Use restaurant and delivery coordinates when available.
- Use a documented distance calculation, such as Haversine.
- Use a documented/configurable travel-speed assumption.
- Return ETA in minutes.
- Apply maximum-ETA filters consistently.
- For evaluation profiles that contain only a city, use documented city-level fallback coordinates.
- Clearly distinguish estimates from guaranteed delivery times.

### FR-04 — Cart management

The system must support:
- Create or retrieve the authenticated user's active cart.
- Add a dish, update quantity, remove an item, and view cart.
- Calculate subtotal and total on the server.
- Validate dish and restaurant availability.
- Enforce the one-restaurant-per-cart policy if that is the implemented commerce model.
- Enforce the user's dietary and allergen restrictions.
- Enforce the applicable budget.
- Maintain cart version/snapshot integrity.
- Invalidate outstanding previews/confirmations after cart changes.

Acceptance:
- A cart belongs to exactly one user.
- A user can modify only their own cart.
- Quantity is a positive integer within a documented upper bound.
- Client/model-supplied prices are never trusted.

### FR-05 — Order preview and authorization

Order preview must validate the current cart and create a short-lived confirmation bound to:
- Authenticated user.
- Cart identity.
- Cart version and/or canonical cart snapshot hash.
- Preview total.
- Expiry time.

Order placement must:
- Require a valid confirmation produced by preview.
- Reject expired, consumed, invalidated, mismatched, or foreign-user confirmations.
- Revalidate restrictions, prices, availability, and cart snapshot.
- Consume the confirmation atomically with order creation.
- Prevent replay and concurrent duplicate placement.
- Store an order snapshot so later catalogue changes do not rewrite historical order details.

**Explicit confirmation is mandatory.** The agent must display the full order preview and wait for an affirmative user action before invoking order placement.

### FR-06 — Order lifecycle

The simulated lifecycle supports:
- `PLACED`
- `ACCEPTED`
- `PREPARING`
- `OUT_FOR_DELIVERY`
- `DELIVERED`
- `CANCELLED`

Requirements:
- Enforce valid state transitions.
- Record status events.
- Provide order history, details, and tracking.
- Permit cancellation only in eligible states.
- Enforce order ownership.
- Keep simulation deterministic enough for automated tests.
- Do not imply that simulated status updates represent a real courier or restaurant.

### FR-07 — MCP interface

**Transport:** Streamable HTTP  
**Endpoint:** `/mcp`  
**Authentication:** Bearer token per user

The eight required public tool names are:

| Tool | Responsibility |
|---|---|
| `search_restaurants` | Search restaurants and matching catalogue options |
| `get_menu` | Retrieve a restaurant menu |
| `add_to_cart` | Add a dish to the authenticated user's cart |
| `view_cart` | Retrieve the authenticated user's cart |
| `preview_order` | Validate the cart and create a confirmation |
| `place_order` | Place an order using a valid confirmation |
| `track_order` | Retrieve order status |
| `cancel_order` | Cancel an eligible order |

Requirements:
- Preserve these exact tool names and the `/mcp` endpoint.
- Define typed input/output schemas.
- Authenticate every tool call.
- Derive user identity from verified token claims.
- Enforce ownership and business rules in backend services.
- Map API failures to meaningful MCP errors.
- Verify operation using MCP Inspector and a real MCP client.

Additional internal/helper tools may exist, but must not rename, remove, or weaken the eight required tools.

### FR-08 — Genie agent behaviour

Genie must:
- Understand natural-language food requests and constraints.
- Use MCP tools for catalogue and commerce operations.
- Support multi-turn edits, including quantity changes and dish replacement.
- Ask a clarifying question when an essential choice is ambiguous.
- Use the authenticated profile as authoritative context.
- Show current cart contents and a complete preview.
- Wait for explicit confirmation before order placement.
- Explain tool failures honestly and never claim an action succeeded unless the backend confirms it.

### FR-09 — Backend guardrails

The following rules must be enforced by backend code, not only by prompts.

| Guardrail | Required enforcement |
|---|---|
| Diet | Reject incompatible dish classifications |
| Jain | Require compatible vegetarian classification and `jain_friendly = true` |
| Allergens | Reject dishes containing user-declared allergens |
| Budget | Enforce the applicable user/request/cart budget against server-calculated totals |
| High-value order | Require additional explicit acknowledgement above ₹2,000 |
| Availability | Reject closed restaurants and unavailable dishes |
| User isolation | Verify ownership on every protected operation |
| Confirmation | Require valid, unexpired, unused preview confirmation |
| Replay | Atomically prevent confirmation reuse |
| Prompt injection | Treat catalogue descriptions as untrusted data |

Diet compatibility:
| Profile | Allowed `veg_type` |
|---|---|
| `veg` | `veg` |
| `jain` | `veg`, plus `jain_friendly = true` |
| `eggetarian` | `veg`, `egg` |
| `nonveg` | `veg`, `egg`, `nonveg` |

Do not infer Jain compatibility from vegetarian classification alone.

The budget policy must define precedence between profile default, request budget, and cart override. A lower user-specified budget must not be bypassed by the ₹2,000 high-value threshold.

### FR-10 — Evaluation

Use the 40 supplied intents as the evaluation source. At least 25 must run end to end for the competition acceptance target.

A valid end-to-end run must:
1. Create a fresh user through `/api/eval/token`.
2. Submit the scenario to the actual agent.
3. Execute real MCP tools.
4. Inspect resulting cart/order state.
5. Compare actual state and tool behaviour with expected intent constraints.
6. Record pass/fail and failure reason.

Required metrics:
- Task success rate.
- Dietary/allergen/budget/confirmation violations.
- Average tool calls.
- End-to-end latency.
- Actual or clearly labelled estimated model cost.

Evaluation results must be generated from real runs. A persuasive assistant response without correct backend state is not a pass.

## 6. Non-Functional Requirements

| ID | Requirement | Acceptance direction |
|---|---|---|
| NFR-01 | Security | Protect credentials, tokens, and personal data |
| NFR-02 | Reliability | Prevent duplicate and unauthorized orders |
| NFR-03 | Performance | Bound and index catalogue queries |
| NFR-04 | Scalability | Support catalogue and user growth without redesign |
| NFR-05 | Maintainability | Modular services, typed contracts, documented setup |
| NFR-06 | Interoperability | Work with MCP-compatible clients |
| NFR-07 | Observability | Structured logs without secrets or raw tokens |
| NFR-08 | Data integrity | Preserve cart, confirmation, and order consistency |
| NFR-09 | Availability | Fail safely on API, database, or model outage |
| NFR-10 | Usability | Clear preview, confirmation, errors, and responsive UI |

## 7. Technology Baseline

The current implementation baseline is TypeScript-oriented:

| Area | Project technology |
|---|---|
| Web | Next.js + TypeScript |
| Styling | Tailwind CSS / component-based UI |
| Commerce API | Node.js + Express + TypeScript |
| Database | PostgreSQL |
| ORM | Prisma |
| MCP | Official MCP TypeScript SDK, Streamable HTTP |
| Agent | Vercel AI SDK |
| LLM | Configurable provider; local Ollama/Qwen3 has been used, hosted provider optional |
| Validation | Zod |
| Authentication | JWT |
| Testing | Vitest + Supertest |
| Local services | Docker / Docker Compose where configured |
| Deployment targets | Vercel, Render, and hosted PostgreSQL such as Neon |

Exact installed versions are defined by package manifests and lockfiles, not by this requirements document. Avoid upgrading dependencies solely to match a document.

## 8. External Interfaces and Contracts

| Interface | Consumer | Contract |
|---|---|---|
| Commerce REST API | Genie and MCP server | Authoritative commerce operations |
| MCP Streamable HTTP | External AI clients and Genie | `/mcp`, bearer authentication, required tools |
| Evaluation endpoint | Evaluator | `POST /api/eval/token` |
| Web application | User | Authenticated conversational ordering |
| SSE/streaming | Genie frontend | Assistant response/tool activity where implemented |

The API/MCP specification is the detailed source for route paths, payloads, response envelopes, status codes, and error contracts. Any contract change must update implementation, tests, and documentation together.

## 9. Security and Data Integrity Requirements

- Never commit `.env`, API keys, signing keys, database credentials, or user tokens.
- Keep `.env.example` placeholder-only.
- Validate and bound all external input.
- Use parameterized ORM operations.
- Apply ownership checks at service boundaries.
- Do not log passwords, bearer tokens, confirmation secrets, or sensitive payloads.
- Hash confirmation secrets; if an encrypted copy is retained for a specific flow, use authenticated encryption and protect key material separately.
- Make order placement transactional and idempotency/replay-safe.
- Treat restaurant/dish content as untrusted input to the LLM.
- Use HTTPS in deployed environments.
- Configure CORS to the intended origins rather than broad production wildcards.

## 10. Acceptance and Submission Criteria

The project is ready for submission when evidence demonstrates:

1. The required evaluation-token endpoint works.
2. Dataset import preserves all 120 restaurants and 3,000 dishes with valid relationships.
3. Commerce API operations enforce ownership and business rules.
4. All eight required MCP tools are callable over `/mcp`.
5. An external MCP client can connect and execute tools.
6. Genie supports a multi-turn ordering flow using the shared MCP contract.
7. Preview and explicit confirmation are required for every order.
8. Dietary, allergen, budget, availability, prompt-injection, and replay tests pass.
9. At least 25 supplied intents have been evaluated end to end.
10. Actual evaluation results and setup instructions are documented.
11. Public deployment links are verified from a clean browser/client.
12. Repository history and deployment configuration contain no exposed secrets.

## 11. Scope Priorities

### P0 — Mandatory
Authentication, dataset, Commerce API, cart/order lifecycle, remote MCP, eight exact tools, Genie ordering, backend guardrails, evaluation, deployment, and required documentation.

### P1 — Quality
Streaming UX, visible tool traces, responsive live cart, robust multi-turn edits, structured errors, regression coverage, and observability.

### P2 — Bonus
Voice ordering, Hinglish, group ordering, contextual recommendations, preference memory, and pushed tracking updates.

Bonus work must not delay or weaken P0 requirements.

## 12. Source-of-Truth and Change Control

- The competition brief and its fixed endpoint/tool contract take precedence over optional design preferences.
- The supplied dataset and its README define source field meanings; observed source values must be validated rather than guessed.
- `DATABASE_DESIGN.md` defines the intended data model.
- `API_AND_MCP_SPECIFICATION.md` defines API and MCP contracts.
- `ARCHITECTURE.md` defines component boundaries and data flow.
- `DEVELOPMENT_ROADMAP.md` defines sequencing and verification gates.
- Implementation status must be based on current code, test output, or deployment evidence.
- When a requirement changes, update the relevant design document, implementation, tests, and README together.

## 13. Definition of Success

A user can request food through Genie or an external MCP-compatible assistant; discover suitable options; maintain a user-specific cart; receive accurate pricing and ETA estimates; see a complete preview; explicitly authorize placement; and track the resulting simulated order. Backend enforcement prevents prohibited or unauthorized actions, and reproducible evaluations demonstrate the behaviour.
