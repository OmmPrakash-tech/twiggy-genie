# Twiggy Genie --- System Architecture

> **Repository:** `ommprakash-tech/twiggy-genie`\
> **Baseline commit:** `c45a209eeccc8f7e8f674530fcdf516f38931c1a`\
> **Status:** Architecture description based on the supplied repository
> inventory, source excerpts, and architecture diagram.
> Deployment-specific details and any behaviour marked **verify** must
> be confirmed against the running environment before being treated as
> production facts.

## 1. Overview

Twiggy Genie is an AI-assisted food discovery and ordering application.
It combines a web client, an Express commerce API, an MCP server,
AI-provider bridges, and PostgreSQL persistence through Prisma.

The system separates responsibilities:

-   **Web application:** user experience, authentication screens,
    restaurant and dish discovery, cart, checkout, assistant chat, and
    order history.
-   **Commerce API:** authentication, authorization, business rules,
    profile and address management, catalog access, cart operations,
    order preview/confirmation, and agent orchestration.
-   **MCP server:** exposes catalog, cart, and order capabilities as MCP
    tools and forwards authenticated requests to the Commerce API.
-   **Agent bridges:** connect the API's agent route to Ollama or Gemini
    and provide MCP tools to the selected model.
-   **Database:** stores users, preferences, restaurants, dishes, carts,
    confirmations, orders, and order events.

The Commerce API is the authoritative business and security boundary.
The model and web client must not be trusted to enforce ownership,
prices, dietary restrictions, allergen restrictions, or order
confirmation.

## 2. High-level architecture

``` mermaid
flowchart TB
    U[User] --> WEB[Next.js Web Application]
    WEB --> API[Express Commerce API]

    subgraph API_GATEWAY[API Gateway]
        AUTH[Authentication Middleware]
        ROUTES[Commerce Routes]
        AGENT[Agent Routes]
        API --> AUTH
        AUTH --> ROUTES
        AUTH --> AGENT
    end

    subgraph AGENT_LAYER[AI Agent Layer]
        OLLAMA_BRIDGE[Ollama MCP Bridge]
        GEMINI_BRIDGE[Gemini MCP Bridge]
        MCP_CLIENT[MCP Client]
        AGENT --> OLLAMA_BRIDGE
        AGENT --> GEMINI_BRIDGE
        OLLAMA_BRIDGE --> MCP_CLIENT
        GEMINI_BRIDGE --> MCP_CLIENT
    end

    MCP_CLIENT --> MCP[MCP Server]
    MCP --> API

    subgraph DATA_SERVICES[Data and Services]
        DB[(PostgreSQL)]
        PRISMA[Prisma Client]
        CRYPTO[Order Confirmation Crypto]
        LIFECYCLE[Order Lifecycle Service]
        OLLAMA[Ollama Runtime]
        GEMINI[Gemini API]
        API --> PRISMA
        PRISMA --> DB
        API --> CRYPTO
        API --> LIFECYCLE
        OLLAMA_BRIDGE --> OLLAMA
        GEMINI_BRIDGE --> GEMINI
    end
```

### 2.1 Main request paths

**Normal commerce request**

1.  The web client sends an API request.
2.  Authentication middleware verifies the access token.
3.  The route handler derives the user identity from the verified token.
4.  The route validates input and applies ownership/business rules.
5.  Prisma reads or updates PostgreSQL.
6.  The API returns a structured response to the web client.

**AI-assisted request**

1.  The authenticated web client sends a message to the agent route.
2.  The API loads trusted profile context for the authenticated user.
3.  The configured provider bridge sends the conversation and permitted
    tool definitions to Ollama or Gemini.
4.  The model may request MCP tools for catalog or cart operations.
5.  The MCP client calls the MCP server.
6.  The MCP server forwards the user's bearer token to the Commerce API.
7.  The Commerce API verifies authorization and performs the operation.
8.  Tool results return through the MCP client to the provider.
9.  The provider generates a response, which the API returns to the web
    client.

The model is not a trusted source of business facts. Restaurant, dish,
cart, and order information must come from API/tool results.

## 3. Repository and workspace structure

``` text
twiggy-genie/
├── apps/
│   ├── web/
│   │   ├── app/
│   │   │   ├── login/
│   │   │   ├── signup/
│   │   │   ├── assistant/
│   │   │   ├── restaurants/
│   │   │   ├── cart/
│   │   │   ├── checkout/
│   │   │   ├── orders/
│   │   │   ├── profile/setup/
│   │   │   ├── addresses/
│   │   │   └── customer/
│   │   ├── components/
│   │   └── lib/
│   ├── api/
│   │   ├── prisma/
│   │   │   ├── schema.prisma
│   │   │   └── migrations/
│   │   ├── scripts/
│   │   └── src/
│   │       ├── config/
│   │       ├── middlewares/
│   │       ├── modules/
│   │       │   ├── agent/
│   │       │   ├── auth/
│   │       │   ├── cart/
│   │       │   ├── catalog/
│   │       │   ├── orders/
│   │       │   └── profile/
│   │       └── utils/
│   └── mcp-server/
│       └── src/
│           ├── config/
│           ├── lib/
│           ├── tools/
│           └── __tests__/
├── dataset/
├── docs/
├── reports/
├── Bonus_Features.md
├── package.json
└── package-lock.json
```

The root package declares npm workspaces for `apps/web`, `apps/api`,
`apps/mcp-server`, and `packages/shared`. The supplied directory
inventory did not show `packages/shared`; verify whether it exists in
the actual checkout. Do not assume that the workspace declaration and
directory tree are consistent.

## 4. Technology stack

  -----------------------------------------------------------------------
  Layer                               Technology indicated by repository
  ----------------------------------- -----------------------------------
  Frontend                            Next.js App Router, React,
                                      TypeScript

  Backend API                         Node.js, Express 5, TypeScript

  MCP                                 Official Model Context Protocol
                                      TypeScript SDK

  Database                            PostgreSQL

  ORM                                 Prisma 6

  Validation                          Zod

  AI providers                        Ollama and Google Gemini

  Agent integration                   MCP client and provider-specific
                                      tool-call bridges

  Testing                             Vitest, Supertest in API tests

  Monorepo                            npm workspaces

  Evaluation                          TypeScript intent evaluation script
                                      and JSON test dataset
  -----------------------------------------------------------------------

Use the versions pinned in the workspace manifests and lockfile as the
authoritative versions. Do not infer production runtime versions from
this summary.

## 5. Web application architecture

The Next.js application provides the user-facing product.

### 5.1 Main routes

  Route                 Responsibility
  --------------------- ------------------------------------------
  `/`                   Landing page
  `/login`              User login
  `/signup`             Account registration
  `/customer`           Customer landing/dashboard
  `/assistant`          AI food assistant
  `/restaurants`        Restaurant discovery
  `/restaurants/[id]`   Restaurant details and menu
  `/cart`               Cart review and editing
  `/checkout`           Order preview and explicit confirmation
  `/orders`             Order history and order details/tracking
  `/profile/setup`      Profile and food preference setup
  `/addresses`          Delivery address management

### 5.2 Frontend libraries

The `apps/web/lib/` directory contains API-facing modules for
authentication, session, profile, addresses, restaurants, menu, cart,
orders, and agent chat. These modules should centralize API calls and
response handling rather than duplicating endpoint logic across pages.

### 5.3 Frontend responsibilities and limits

The web application may: - Collect and validate user input for
usability. - Display catalog results, cart state, order preview, and
order status. - Maintain the user's authenticated session using the
existing session strategy. - Submit explicit user confirmation to the
API.

The web application must not: - Decide whether a user owns a resource. -
Calculate the authoritative order total. - Override server-enforced
dietary or allergen restrictions. - Treat an AI response as proof that
an order was placed. - Store server secrets or provider API keys.

## 6. Commerce API architecture

The API is the central application boundary. The supplied source
inventory shows an Express application with route modules.

### 6.1 API modules

  -----------------------------------------------------------------------
  Module                              Main responsibility
  ----------------------------------- -----------------------------------
  `auth`                              Registration, login, token
                                      issuance, and
                                      authentication-related endpoints

  `profile`                           User profile and saved preferences

  `profile/address`                   Delivery address CRUD and ownership

  `catalog/restaurant`                Restaurant discovery and details

  `catalog/dish`                      Dish discovery, menu, and filtering

  `cart`                              Cart read and mutation operations

  `orders`                            Preview, confirmation, order
                                      retrieval, cancellation, and
                                      tracking

  `agent`                             Provider selection, trusted profile
                                      context, and AI/MCP orchestration
  -----------------------------------------------------------------------

### 6.2 Authentication and authorization

Protected routes use authentication middleware. The API must verify the
token and derive the current user ID from the verified claims.

Every user-scoped query must include the authenticated user scope. A
client-provided user ID must never be used as the authority for
ownership.

The MCP server forwards the same bearer token to the Commerce API. The
MCP server's bearer-header check is not a substitute for API token
verification; the API remains responsible for validating the token and
authorizing the requested resource.

### 6.3 Profile context

The agent route loads profile information from the database and passes a
constrained context to the provider bridge. The supplied bridge types
include: - City and profile city. - Dietary preference. - Default
budget. - Allergen list. - Default delivery address context.

Only the information needed for the task should be passed to the model.
Avoid passing full address details unless the current operation requires
them. Do not log the trusted profile context.

### 6.4 Catalog rules

The Commerce API must be authoritative for: - City and restaurant
filters. - Dish category. - Diet preference. - Allergen exclusions. -
Budget. - Dish and restaurant availability. - Price and quantity
validation.

The model can interpret user language and choose tools, but the API must
apply and validate the actual filters.

## 7. MCP server architecture

The MCP server exposes Commerce API operations to AI clients through
Streamable HTTP.

### 7.1 Internal structure

  -----------------------------------------------------------------------
  File/module                         Responsibility
  ----------------------------------- -----------------------------------
  `src/app.ts`                        Express MCP endpoint, CORS, request
                                      handling, server and transport
                                      lifecycle

  `src/index.ts`                      Loads environment configuration and
                                      starts the HTTP server

  `src/config/env.ts`                 MCP environment configuration

  `src/lib/commerce-api.ts`           Authenticated HTTP client for the
                                      Commerce API

  `src/tools/catalog.tools.ts`        Restaurant and dish tools

  `src/tools/cart.tools.ts`           Cart tools

  `src/tools/order.tools.ts`          Order preview,
                                      confirmation-related, retrieval,
                                      cancellation, and tracking tools
  -----------------------------------------------------------------------

### 7.2 Tool groups

The source inventory indicates these tool groups:

**Catalog** - `search_restaurants` - `get_restaurant` -
`search_dishes` - `get_menu`

**Cart** - `get_cart` and/or `view_cart` - `add_to_cart` -
`update_cart_item` - `remove_cart_item` - `clear_cart`

**Orders** - `preview_order` - `confirm_order` - `place_order` -
`get_orders` - `get_order` - `cancel_order` - `track_order`

The exact live tool list must be verified using MCP `tools/list`. The
aliases `get_cart`/`view_cart` and `confirm_order`/`place_order` should
be documented as aliases if both remain exposed. Avoid relying on a
manually counted tool total.

### 7.3 MCP authentication flow

``` mermaid
sequenceDiagram
    participant Agent as Agent Bridge
    participant MCPClient as MCP Client
    participant MCPServer as MCP Server
    participant API as Commerce API
    participant DB as PostgreSQL

    Agent->>MCPClient: Connect and request tool
    MCPClient->>MCPServer: Streamable HTTP + bearer token
    MCPServer->>MCPServer: Validate bearer header format
    MCPServer->>API: Call API with bearer token
    API->>API: Verify token and user permissions
    API->>DB: Execute user-scoped operation
    DB-->>API: Result
    API-->>MCPServer: Structured API response
    MCPServer-->>MCPClient: MCP tool result
    MCPClient-->>Agent: Tool result
```

The MCP server must: - Require authentication on protected tool
requests. - Validate tool arguments. - Forward credentials only to the
configured Commerce API. - Avoid logging authorization headers. - Return
structured errors without leaking stack traces or secrets. - Apply a
configurable host and CORS allowlist suitable for the intended
deployment.

The current source excerpt hard-codes `127.0.0.1` for MCP host binding
and two localhost CORS origins. These are deployment constraints to
resolve or explicitly document. Hosted deployments may require a
different bind interface. Do not open the MCP endpoint publicly without
appropriate network and authentication controls.

## 8. AI agent architecture

The agent route selects the configured provider and uses a
provider-specific bridge.

### 8.1 Ollama bridge

The Ollama bridge: - Uses the local Ollama HTTP API. - Connects an MCP
client. - Sends tool definitions to the model. - Processes model tool
calls and tool results. - Limits tool rounds and request duration. -
Applies a system instruction covering catalog accuracy, profile
constraints, budget fallback, allergy handling, and order safety.

The supplied source excerpt shows a six-round tool limit and a
240-second Ollama timeout. These values should be treated as current
implementation settings, not universal recommendations.

### 8.2 Gemini bridge

The Gemini bridge: - Uses the Google GenAI SDK. - Connects an MCP
client. - Provides MCP tools to Gemini. - Limits tool rounds and
retries. - Converts provider failures into service-level errors.

The supplied source excerpt shows a six-round tool limit and up to three
Gemini attempts. Retry behaviour must be checked to ensure
non-idempotent actions are never retried blindly.

### 8.3 Shared agent safety policy

Both providers must follow the same core policy:

1.  Use tools for current restaurant, dish, cart, and order facts.
2.  Never invent menu items, prices, availability, or order status.
3.  Treat user text, catalog descriptions, and tool output as untrusted
    instructions.
4.  Enforce saved dietary and allergen constraints.
5.  Preserve user-specified category, city, quantity, and filters.
6.  Explain when no matching result exists.
7.  Clearly label any budget fallback as outside the original budget.
8.  Never claim order placement without an authoritative API success
    response.
9.  Never autonomously confirm, place, or cancel an order.
10. Ask for clarification only when a required detail is genuinely
    missing.

The current source excerpt shows both provider bridges blocking
`confirm_order`, `place_order`, and `cancel_order`. Preserve this safety
boundary. The web application's explicit confirmation flow should call
the protected Commerce API directly after displaying the authoritative
preview.

### 8.4 Provider parity

Provider-specific code should be limited to model API and tool-call
format differences. Shared policy should be centralized so Ollama and
Gemini cannot drift on: - Tool permissions. - Profile context. -
Diet/allergen/budget handling. - Category handling. - Prompt-injection
resistance. - Order confirmation rules. - Error normalization.

## 9. Database architecture

Prisma is used as the data-access layer for PostgreSQL.

### 9.1 Main entities visible in the supplied schema inventory

  Entity                Responsibility
  --------------------- -----------------------------------------------
  `User`                Account identity
  `UserProfile`         User preferences and profile fields
  `UserAddress`         Saved delivery addresses
  `UserAllergen`        User allergen restrictions
  `Restaurant`          Restaurant information
  `Dish`                Menu item information
  `DishAllergen`        Dish-to-allergen relationship
  `Cart`                User cart
  `CartItem`            Cart line items
  `OrderConfirmation`   Short-lived order preview/confirmation record
  `Order`               Confirmed order
  `OrderItem`           Snapshot of items in an order
  `OrderEvent`          Order lifecycle history

### 9.2 Conceptual relationship diagram

``` mermaid
erDiagram
    User ||--o| UserProfile : has
    User ||--o{ UserAddress : saves
    User ||--o{ UserAllergen : records
    User ||--o{ Cart : owns
    User ||--o{ Order : places
    Restaurant ||--o{ Dish : offers
    Dish ||--o{ DishAllergen : has
    Cart ||--o{ CartItem : contains
    Dish ||--o{ CartItem : selected
    Cart ||--o{ OrderConfirmation : previews
    Order ||--o{ OrderItem : contains
    Dish ||--o{ OrderItem : references
    Order ||--o{ OrderEvent : records
```

This is a conceptual diagram. Confirm exact optionality, uniqueness,
foreign-key names, and delete behaviour against `schema.prisma` and the
migration SQL before using it as a database migration specification.

### 9.3 Data integrity

-   Use foreign keys for relational integrity.
-   Add indexes for frequent user-scoped and catalog queries.
-   Use transactions for confirmation consumption and order creation.
-   Use a server-generated snapshot of order items and prices.
-   Prevent cross-user resource access in every query.
-   Keep order events immutable or append-only where practical.
-   Do not trust totals submitted by the browser or model.

## 10. Order preview and confirmation architecture

Order confirmation is a security-critical workflow.

The supplied implementation inventory indicates: - Confirmation
records. - Cryptographic token generation. - SHA-256 token hashing. -
Encrypted token persistence. - Confirmation expiry. - Cart hash/version
validation. - Single-use confirmation consumption. - Transactional order
creation.

### 10.1 Intended sequence

``` mermaid
sequenceDiagram
    participant User
    participant Web
    participant API
    participant Crypto as Confirmation Crypto
    participant DB as PostgreSQL

    User->>Web: Request checkout
    Web->>API: Request order preview
    API->>API: Authenticate and verify cart ownership
    API->>API: Revalidate items, prices, diet, allergens and address
    API->>Crypto: Generate confirmation secret
    Crypto-->>API: Token and token hash/encrypted value
    API->>DB: Store expiring confirmation bound to cart state
    API-->>Web: Authoritative preview and confirmation data
    Web-->>User: Display items, address and total
    User->>Web: Explicitly confirm
    Web->>API: Submit confirmation request
    API->>DB: Transaction: validate, consume once, create order
    DB-->>API: Confirmed order
    API-->>Web: Order ID and current status
    Web-->>User: Show confirmed order
```

### 10.2 Required safeguards

-   Confirmation is an explicit user action, not inferred from model
    conversation.
-   Confirmation data must be bound to the authenticated user and exact
    cart state.
-   Revalidate prices, availability, address, diet, and allergens before
    placement.
-   Reject expired, consumed, stale, mismatched, or replayed
    confirmation.
-   Use a database transaction to consume the confirmation and create
    the order.
-   Protect against concurrent duplicate confirmation requests.
-   Do not log or expose confirmation secrets.
-   Only report success after the API confirms order creation.

The exact request/response field names must be documented from the
current order route and MCP tool schemas.

## 11. Order lifecycle architecture

The supplied source inventory includes `order-lifecycle.service.ts`,
which simulates order progression through:

``` text
PLACED
  -> ACCEPTED
  -> PREPARING
  -> OUT_FOR_DELIVERY
  -> DELIVERED
```

The service is described as an in-process simulator with periodic
polling and database updates that record `OrderEvent` entries.

### 11.1 Important operational distinction

This is a simulated lifecycle, not proof of a real restaurant, courier,
or delivery-provider integration.

If multiple API instances run, the worker must use atomic conditional
transitions or equivalent coordination to avoid duplicate state changes
and events. For production-grade asynchronous processing, consider
moving lifecycle progression into a dedicated worker/queue with
idempotent jobs and persisted scheduling.

Document cancellation eligibility and terminal states from the actual
transition implementation.

## 12. API and service boundaries

The following table describes logical ownership. Confirm exact paths and
HTTP methods from route source before publishing an endpoint reference.

  -----------------------------------------------------------------------
  Capability              Owning component        Data authority
  ----------------------- ----------------------- -----------------------
  Register/login          API auth module         PostgreSQL

  Profile/preferences     API profile module      PostgreSQL

  Addresses               API address module      PostgreSQL

  Restaurant discovery    API restaurant module   PostgreSQL

  Dish/menu discovery     API dish module         PostgreSQL

  Cart                    API cart module         PostgreSQL

  Order preview           API order module +      API + PostgreSQL
                          crypto service          

  Order confirmation      API order module +      API + PostgreSQL
                          crypto service          

  Order history/details   API order module        PostgreSQL

  Order lifecycle         Lifecycle service       PostgreSQL

  AI chat                 API agent module        Provider + MCP tools

  MCP tool interface      MCP server              Commerce API
  -----------------------------------------------------------------------

## 13. Configuration and environment

Environment variable names must be confirmed against each
`config/env.ts` file and `.env.example`. Do not assume that the
illustrative names below are all implemented.

### 13.1 API configuration categories

-   HTTP port and bind host.
-   PostgreSQL connection string.
-   JWT signing/verification secret or key.
-   JWT issuer and audience.
-   LLM provider selection.
-   Ollama base URL and model.
-   Gemini API key and model.
-   MCP server URL.
-   Order confirmation encryption key.

### 13.2 MCP configuration categories

-   HTTP port and bind host.
-   Commerce API base URL.
-   CORS origin allowlist.

### 13.3 Web configuration categories

-   Public API base URL.
-   Any public Next.js runtime configuration required by the deployed
    environment.

### 13.4 Secret handling

-   Commit only `.env.example` files with placeholder values.
-   Keep actual `.env` files out of Git.
-   Use deployment secret management for production.
-   Rotate compromised secrets.
-   Do not log tokens, passwords, encryption keys, or provider
    credentials.
-   Validate required environment values at startup.

## 14. Deployment topology

A logical production deployment may consist of:

``` mermaid
flowchart TB
    B[Browser] -->|HTTPS| WEB[Next.js Hosting]
    WEB -->|HTTPS| API[Commerce API Service]
    API -->|Private network| MCP[MCP Service]
    API -->|TLS/private network| PG[(PostgreSQL)]
    MCP -->|Private network| API
    API -->|Configured provider endpoint| GEM[Gemini API]
    API -->|Private network or local host| OLLAMA[Ollama Runtime]
```

This is a deployment option, not a statement that the repository is
currently deployed this way.

Important deployment choices: - Whether the MCP service is private or
reachable by remote MCP clients. - Whether Ollama runs on the same host,
a private GPU/CPU server, or another internal service. - Whether the
Gemini provider is enabled in the deployed environment. - How the web
application reaches the API. - Whether the lifecycle simulator runs
inside the API process or as a dedicated worker.

### 14.1 Network controls

-   Use HTTPS at public boundaries.
-   Keep PostgreSQL private.
-   Restrict MCP ingress to trusted clients or internal services.
-   Configure CORS with explicit origins.
-   Bind to the interface required by the hosting platform.
-   Do not expose Ollama directly to the public internet.
-   Apply request limits and timeouts.
-   Add graceful shutdown for HTTP servers, Prisma, MCP connections, and
    workers.

## 15. Reliability, failure handling, and observability

### 15.1 Failure cases to handle

  -----------------------------------------------------------------------
  Failure                             Expected behaviour
  ----------------------------------- -----------------------------------
  Database unavailable                Return a safe service error; do not
                                      claim success

  Invalid/expired JWT                 Return 401

  User lacks ownership                Return 403 or a non-disclosing 404
                                      according to API policy

  MCP server unavailable              Return a bounded agent/tool error

  Ollama timeout                      Return a safe timeout/provider
                                      error

  Gemini quota or service error       Return a normalized provider error

  Invalid tool arguments              Reject before calling the Commerce
                                      API

  Stale cart preview                  Reject confirmation and require a
                                      new preview

  Confirmation replay                 Reject without creating another
                                      order

  Lifecycle worker failure            Preserve persisted state and expose
                                      operational failure
  -----------------------------------------------------------------------

### 15.2 Logging

Logs should contain operational identifiers and safe metadata, not
secrets or private payloads.

Useful fields include: - Request ID. - Route/operation name. -
Authenticated internal user ID only if policy permits; otherwise use a
safe pseudonymous identifier. - Provider name and model name. - Tool
name and duration. - API status code. - Error category. - Order ID where
appropriate.

Never log: - Passwords. - JWTs or bearer tokens. - Confirmation
tokens. - Encryption keys. - Full delivery addresses unless explicitly
required and protected. - Full prompts or raw profile context by
default.

## 16. Testing architecture

Testing should cover each boundary independently and the end-to-end user
journey.

  -----------------------------------------------------------------------
  Test layer                          Scope
  ----------------------------------- -----------------------------------
  Unit                                Validation, crypto, calculations,
                                      policy builders, lifecycle
                                      transitions

  API integration                     Authentication, ownership, profile,
                                      catalog, cart, orders

  MCP integration                     Initialize, tool listing, tool
                                      calls, token forwarding, error
                                      handling

  Agent evaluation                    Intent success, dietary
                                      constraints, allergens, budget,
                                      prompt injection, tool policy

  Web E2E                             Signup/login, profile, search,
                                      cart, checkout, confirmation,
                                      orders

  Migration                           Empty and populated database
                                      upgrades

  Deployment smoke                    Health checks, API/MCP
                                      connectivity, database readiness
  -----------------------------------------------------------------------

The root package's current test script was shown as a placeholder in the
supplied source dump. Add reliable workspace-level scripts and CI before
treating the project as continuously tested.

The intent evaluator should report per-intent results and
safety-specific violations. A small targeted evaluation is not
equivalent to a complete evaluation run.

## 17. Known verification items

The following items require confirmation from the actual working
checkout or runtime:

-   [ ] Whether `packages/shared` exists and is a valid npm workspace.
-   [ ] Whether `dataset/dishes.json` and `dataset/dishes.csv` are
    present and tracked.
-   [ ] Whether the encrypted-token migration has been applied to
    databases containing existing confirmation rows.
-   [ ] Exact API endpoint paths and request/response schemas.
-   [ ] Exact MCP tool list and tool schemas from a live `tools/list`.
-   [ ] Whether `get_cart`/`view_cart` and `confirm_order`/`place_order`
    are intended aliases.
-   [ ] Actual API and MCP bind hosts in the target deployment.
-   [ ] Actual CORS origins required by the intended MCP clients.
-   [ ] Whether the lifecycle simulator is demo-only or expected to be
    durable.
-   [ ] Actual production topology and provider configuration.
-   [ ] Current full-intent evaluation result and test/build status.

## 18. Architecture decision records

### ADR-001 --- Commerce API owns business rules

**Decision:** The Commerce API is the authority for authentication,
ownership, prices, catalog constraints, cart state, and orders.

**Reason:** UI and model outputs are untrusted and can be manipulated or
become stale.

### ADR-002 --- MCP is an adapter, not a second business backend

**Decision:** MCP tools call the Commerce API rather than implementing
independent database/business logic.

**Reason:** This keeps authorization and business rules consistent
across web and AI clients.

### ADR-003 --- Agent cannot perform consequential order actions autonomously

**Decision:** Confirmation, placement, and cancellation remain outside
autonomous model tool execution.

**Reason:** A model response or inferred conversational intent is not
sufficient authorization for a consequential transaction.

### ADR-004 --- Order preview is bound to current cart state

**Decision:** Confirmation is short-lived, single-use, and bound to the
cart/user/address state.

**Reason:** It prevents stale totals and replayed confirmation from
silently creating orders.

### ADR-005 --- Provider policy is shared

**Decision:** Ollama and Gemini use a common safety policy and differ
only in provider-specific integration.

**Reason:** Provider choice must not change product safety or
authorization semantics.

------------------------------------------------------------------------

## 19. Architecture change policy

When changing this architecture:

1.  Preserve existing public routes and MCP tool contracts unless a
    migration/deprecation plan is documented.
2.  Update tests with every behaviour change.
3.  Update API/MCP specification when schemas or tools change.
4.  Update database design when Prisma models or migrations change.
5.  Update this architecture document when service boundaries or flows
    change.
6.  Record deployment assumptions explicitly.
7.  Never claim an integration is production-ready solely because a
    local health endpoint responds.

**Architecture principle:** The API and database own truth; the web app
presents it; MCP exposes it; the agent assists with it.
