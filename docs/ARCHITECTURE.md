# Twiggy Genie --- System Architecture

**Document:** `ARCHITECTURE.md`\
**Version:** 1.0\
**Status:** Proposed architecture / Planning\
**Project:** Twiggy Genie --- Order Food from Any AI Assistant, Over MCP

> This document describes the intended architecture. It is a design
> specification, not evidence that the system has already been
> implemented or deployed. Technology and hosting choices remain
> proposed until validated during implementation.

------------------------------------------------------------------------

## 1. Purpose and Architectural Goals

Twiggy Genie is an AI-powered food commerce platform. It allows users to
discover restaurants, select dishes, manage carts and place orders
through:

1.  External MCP-compatible AI assistants such as Claude, ChatGPT or
    Gemini.
2.  Twiggy's own web assistant, Genie.

The architecture must satisfy the competition's three-system design:

-   **Twiggy Commerce API:** restaurants, menus, carts, orders and an
    order-status simulator, seeded from the supplied dataset.
-   **Twiggy MCP Server:** remote Streamable HTTP MCP endpoint,
    authenticated per user, exposing the eight required tools.
-   **Genie Web App:** streaming chat, visible tool calls and a live
    cart panel.

### 1.1 Architectural principles

-   Keep commerce rules in the Commerce API, not in LLM prompts.
-   Make the MCP server the standardized tool interface for external
    assistants and Genie.
-   Ensure Genie uses the same MCP tools available to external
    assistants.
-   Derive user identity from verified authentication credentials.
-   Enforce dietary, allergen, budget and ownership checks on the
    server.
-   Require a backend-generated confirmation ID before placing an order.
-   Treat restaurant and dish catalogue text as untrusted data.
-   Preserve the supplied dataset identifiers exactly.
-   Keep the system modular, testable and independently deployable.

------------------------------------------------------------------------

## 2. High-Level System Architecture

``` mermaid
flowchart TB
    U[User]

    subgraph Clients["AI Clients and User Interface"]
        EXT[External MCP Clients<br/>Claude / ChatGPT / Cursor]
        WEB[Genie Web App<br/>Next.js + TypeScript]
    end

    subgraph Agent["Genie Agent Layer"]
        CHAT[Streaming Chat Interface]
        ORCH[Agent Orchestrator<br/>Vercel AI SDK + LLM]
        STATE[Conversation Context]
    end

    subgraph MCP["Twiggy MCP Server"]
        HTTP[MCP Streamable HTTP<br/>/mcp]
        AUTH[Bearer Token Verification]
        TOOLS[Eight Typed MCP Tools]
    end

    subgraph COMMERCE["Twiggy Commerce API"]
        API[REST API]
        PROFILE[Auth and Profile Module]
        CATALOG[Restaurant and Menu Module]
        CART[Cart Module]
        ORDER[Order and Confirmation Module]
        SIM[Order Status Simulator]
        RULES[Business Rules and Safety Validation]
    end

    DB[(PostgreSQL<br/>Neon)]
    DATA[Dataset Seed Process<br/>restaurants + dishes]

    U --> EXT
    U --> WEB
    WEB --> CHAT
    CHAT --> ORCH
    ORCH <--> STATE
    ORCH --> HTTP
    EXT <--> HTTP

    HTTP --> AUTH
    AUTH --> TOOLS
    TOOLS --> API

    API --> PROFILE
    API --> CATALOG
    API --> CART
    API --> ORDER
    API --> SIM
    PROFILE --> RULES
    CATALOG --> RULES
    CART --> RULES
    ORDER --> RULES

    PROFILE --> DB
    CATALOG --> DB
    CART --> DB
    ORDER --> DB
    SIM --> DB
    DATA --> DB
```

### 2.1 Main request paths

**External assistant path**

`User → External MCP Client → MCP Server → Commerce API → PostgreSQL`

**Genie path**

`User → Genie Web App → Genie Agent → MCP Server → Commerce API → PostgreSQL`

The Genie frontend communicates with the agent layer for streaming
responses and cart updates. The agent invokes commerce operations
through the MCP tools. It must not bypass the MCP confirmation flow by
calling a separate order-placement implementation.

### 2.2 Trust boundaries

-   External MCP clients and user messages are untrusted.
-   LLM output is untrusted and must be validated.
-   Restaurant descriptions and other catalogue text are untrusted data.
-   The MCP server verifies the bearer token and establishes user
    context.
-   The Commerce API is the authoritative enforcement point for business
    rules.
-   PostgreSQL stores persistent application state and enforces
    relational integrity.

------------------------------------------------------------------------

## 3. Component Architecture

## 3.1 Twiggy Commerce API

**Proposed technology:** Node.js, Express and TypeScript.

The Commerce API owns the commerce domain and is the source of truth for
restaurant availability, menu data, user profiles, carts, confirmations
and orders.

### Modules

  -----------------------------------------------------------------------
  Module                              Responsibility
  ----------------------------------- -----------------------------------
  Authentication                      Signup, login, token verification
                                      and evaluation-token creation

  User Profiles                       City, address, coordinates, diet,
                                      allergens and default budget

  Restaurants                         Restaurant details, operating
                                      hours, city and availability

  Dishes / Menus                      Dish data, restaurant menus and
                                      catalogue filtering

  Search                              Restaurant and dish search with
                                      supported filters

  ETA                                 Preparation-time and distance-based
                                      travel-time calculation

  Cart                                Add, update, remove and retrieve
                                      cart items

  Confirmations                       Create, expire, invalidate and
                                      consume order-preview confirmations

  Orders                              Create, retrieve, track and cancel
                                      orders

  Order Simulator                     Drive valid order-status
                                      transitions

  Safety / Rules                      Dietary, allergen, budget,
                                      availability and ownership
                                      validation
  -----------------------------------------------------------------------

### Responsibility boundary

The Commerce API must not depend on the LLM to decide whether an order
is safe. It receives structured requests and independently validates
them.

The API should expose REST endpoints for internal application
operations. The exact route design can be finalized in the API
specification. The required evaluation endpoint is:

`POST /api/eval/token`

The MCP endpoint is separate and is defined in Section 7.

## 3.2 Twiggy MCP Server

**Proposed technology:** Official MCP TypeScript SDK, Node.js and
TypeScript.

The MCP server exposes Commerce API capabilities as typed tools over
remote Streamable HTTP.

**Required endpoint:** `/mcp`

Responsibilities:

-   Authenticate each MCP request using a bearer token.
-   Resolve the authenticated user context.
-   Register the eight required tools.
-   Validate tool inputs and outputs using typed schemas.
-   Call the Commerce API for business operations.
-   Return structured results and useful errors.
-   Prevent tools from accepting a caller-supplied user ID as a
    substitute for authenticated identity.

The MCP server is an integration layer, not a second commerce backend.
It should not duplicate cart, pricing, order or safety business rules.

## 3.3 Genie Web Application

**Proposed technology:** Next.js, TypeScript, Tailwind CSS and
shadcn/ui.

Responsibilities:

-   User signup and login.
-   Profile and delivery preference interface.
-   Streaming conversational chat.
-   Display AI responses.
-   Display visible tool-call activity and results.
-   Display restaurant and dish recommendations.
-   Maintain a live cart panel.
-   Show order preview and confirmation controls.
-   Show order tracking and status updates.

### Main UI areas

  UI area             Responsibility
  ------------------- -----------------------------------------------
  Sidebar             Chats, profile, order history and preferences
  Chat panel          Streaming conversation with Genie
  Tool trace          Readable MCP tool calls and outcomes
  Results area        Restaurant and dish recommendations
  Cart panel          Current cart, quantities and total
  Confirmation view   Final order preview and explicit approval
  Tracking view       Current order status and status history

The frontend must not be treated as a security boundary. All critical
validation must be repeated by the backend.

## 3.4 Genie Agent Orchestrator

**Proposed technology:** Vercel AI SDK with an LLM that supports tool
calling, initially Gemini.

Responsibilities:

1.  Interpret the user's natural-language request.
2.  Extract constraints such as city, diet, allergens, budget, spice and
    ETA.
3.  Identify missing or ambiguous information.
4.  Ask a clarifying question when needed.
5.  Select and call the appropriate MCP tools.
6.  Interpret tool results.
7.  Maintain relevant multi-turn context.
8.  Present the cart preview.
9.  Wait for explicit user confirmation.
10. Call `place_order` only with the confirmation ID returned by
    `preview_order` after confirmation.

The agent may maintain conversational context, but the backend profile
remains authoritative for saved dietary restrictions, allergens and user
identity.

------------------------------------------------------------------------

## 4. Technology Architecture

The proposed technology choices are:

  -----------------------------------------------------------------------
  Layer                   Technology              Role
  ----------------------- ----------------------- -----------------------
  Web frontend            Next.js + TypeScript    Genie user interface

  UI                      Tailwind CSS +          Styling and UI
                          shadcn/ui               components

  Backend runtime         Node.js                 Server runtime

  Commerce API            Express + TypeScript    Commerce business
                                                  operations

  Database                PostgreSQL              Persistent relational
                                                  data

  Database hosting        Neon                    Managed PostgreSQL

  ORM                     Prisma                  Schema, queries and
                                                  migrations

  MCP                     Official MCP TypeScript MCP server and tools
                          SDK                     

  Agent                   Vercel AI SDK           LLM and tool-calling
                                                  orchestration

  LLM                     Gemini with             Natural-language
                          tool-calling support    understanding

  Validation              Zod                     Runtime input/output
                                                  validation

  Authentication          JWT                     User authentication and
                                                  MCP bearer token

  Streaming               SSE / supported         Chat and order updates
                          streaming response      

  Testing                 Vitest + Supertest      Unit and API tests

  Hosting                 Vercel + Render         Frontend and backend
                                                  services

  Containers              Docker + Docker Compose Local and repeatable
                                                  service environment

  Version control         Git + GitHub            Source control and
                                                  public repository
  -----------------------------------------------------------------------

These choices are proposed. The final implementation must use compatible
versions and verify the current SDK requirements before dependency
versions are pinned.

------------------------------------------------------------------------

## 5. Data Architecture

## 5.1 Dataset inputs

The supplied dataset is the authoritative catalogue and evaluation
source.

  -----------------------------------------------------------------------
  File                    Records / contents      Purpose
  ----------------------- ----------------------- -----------------------
  `restaurants.json`      120 restaurants         Primary restaurant seed
                                                  input

  `restaurants.csv`       Same restaurant         Alternative
                          catalogue               inspection/import
                                                  format

  `dishes.json`           3,000 dishes, 25 per    Primary dish seed input
                          restaurant              

  `dishes.csv`            Same dish catalogue     Alternative
                                                  inspection/import
                                                  format

  `intents.json`          40 sample intents       Agent evaluation
                                                  scenarios

  `README.md`             Field definitions and   Dataset contract
                          dataset notes           
  -----------------------------------------------------------------------

The JSON files are the proposed primary seed inputs. CSV files are
alternative representations and must not be imported as a second copy of
the same records.

### Dataset rules

-   Preserve restaurant IDs `R001` through `R120`.
-   Preserve dish IDs `D0001` through `D3000`.
-   Preserve `restaurant_id` relationships.
-   Preserve all source fields and their meanings.
-   Store dish allergens as a structured list.
-   Do not replace dataset records with invented records.
-   Treat descriptions containing prompt injections as untrusted
    catalogue text.
-   Use the 40 intents for evaluation; they are not model-training data.

## 5.2 Data ingestion flow

``` mermaid
flowchart TD
    ZIP[Supplied Dataset ZIP]
    EXTRACT[Extract Dataset Files]
    VALIDATE[Validate Fields and Types]
    REST[Load restaurants.json]
    DISH[Load dishes.json]
    REL[Validate Restaurant-Dish References]
    SEED[Idempotent Seed Process]
    DB[(PostgreSQL)]

    ZIP --> EXTRACT
    EXTRACT --> VALIDATE
    VALIDATE --> REST
    VALIDATE --> DISH
    REST --> REL
    DISH --> REL
    REL --> SEED
    SEED --> DB
```

The seed process should be idempotent: rerunning it must not create
duplicate restaurant or dish records. It should report invalid records
and broken references rather than silently dropping them.

## 5.3 Logical data model

The proposed relational model separates catalogue data from user-owned
transactional data.

``` mermaid
erDiagram
    USER ||--|| USER_PROFILE : has
    USER ||--o{ CART : owns
    CART ||--o{ CART_ITEM : contains
    RESTAURANT ||--o{ DISH : offers
    DISH ||--o{ CART_ITEM : selected_as
    USER ||--o{ ORDER : places
    ORDER ||--o{ ORDER_ITEM : contains
    DISH ||--o{ ORDER_ITEM : ordered_as
    USER ||--o{ CONFIRMATION : receives
    CART ||--o{ CONFIRMATION : previewed_as
    ORDER ||--o{ ORDER_EVENT : records

    USER {
        uuid id PK
        string email
        string password_hash
        datetime created_at
    }

    USER_PROFILE {
        uuid user_id PK, FK
        string city
        string address
        float latitude
        float longitude
        string diet
        string[] allergens
        decimal default_budget
    }

    RESTAURANT {
        string id PK
        string name
        string city
        string cuisine
        string description
        float latitude
        float longitude
        decimal rating
        string open_hours
        boolean is_open
        int price_band
    }

    DISH {
        string id PK
        string restaurant_id FK
        string name
        string veg_type
        boolean jain_friendly
        int spice_level
        string[] allergens
        decimal price
        int prep_minutes
        decimal rating
    }

    CART {
        uuid id PK
        uuid user_id FK
        string status
        datetime updated_at
    }

    CART_ITEM {
        uuid id PK
        uuid cart_id FK
        string dish_id FK
        int quantity
        decimal unit_price
    }

    ORDER {
        uuid id PK
        uuid user_id FK
        string status
        decimal total
        datetime created_at
    }

    ORDER_ITEM {
        uuid id PK
        uuid order_id FK
        string dish_id FK
        int quantity
        decimal unit_price
    }

    CONFIRMATION {
        uuid id PK
        uuid user_id FK
        uuid cart_id FK
        string token_hash
        string cart_hash
        datetime expires_at
        datetime used_at
    }

    ORDER_EVENT {
        uuid id PK
        uuid order_id FK
        string status
        datetime created_at
    }
```

### 5.4 Data model notes

-   `USER` stores account identity and authentication-related fields.
-   `USER_PROFILE` stores the user's city, delivery location, diet,
    allergens and default budget.
-   `RESTAURANT` stores the original restaurant catalogue records.
-   `DISH` stores the original dish catalogue records and references its
    restaurant.
-   `CART` and `CART_ITEM` store mutable shopping state.
-   `ORDER` and `ORDER_ITEM` store the placed-order snapshot.
-   `CONFIRMATION` stores a hashed confirmation secret, cart snapshot
    hash, expiry and usage state.
-   `ORDER_EVENT` records the order lifecycle history.

The diagram is a logical design. Exact Prisma field types, enum
definitions, indexes, delete rules and migration details will be
finalized during database design.

### 5.5 Important integrity constraints

-   Restaurant and dish source IDs must be unique and preserved.
-   `DISH.restaurant_id` must reference an existing restaurant.
-   Cart and order ownership must be checked on every operation.
-   Quantities must be positive.
-   Monetary values must use an appropriate fixed-precision decimal
    representation.
-   Order items must preserve the price used at the time of order.
-   Confirmation consumption and order creation must be atomic.
-   Indexes should support common searches such as city, cuisine,
    restaurant ID, dish price and dietary attributes.

------------------------------------------------------------------------

## 6. Commerce API Design

The Commerce API is the authoritative business-logic layer.

### 6.1 Proposed module boundaries

``` mermaid
flowchart LR
    ROUTER[Express Routes]
    AUTH[Authentication]
    PROFILE[Profile Service]
    SEARCH[Search Service]
    MENU[Menu Service]
    CART[Cart Service]
    CONFIRM[Confirmation Service]
    ORDER[Order Service]
    SIM[Order Simulator]
    REPO[Prisma Data Access]
    DB[(PostgreSQL)]

    ROUTER --> AUTH
    ROUTER --> PROFILE
    ROUTER --> SEARCH
    ROUTER --> MENU
    ROUTER --> CART
    ROUTER --> CONFIRM
    ROUTER --> ORDER
    SIM --> ORDER
    PROFILE --> REPO
    SEARCH --> REPO
    MENU --> REPO
    CART --> REPO
    CONFIRM --> REPO
    ORDER --> REPO
    REPO --> DB
```

### 6.2 Required evaluation endpoint

`POST /api/eval/token`

Input profile:

``` json
{
  "diet": "veg",
  "allergens": ["peanut"],
  "city": "Bengaluru",
  "budget": 500
}
```

Expected output:

``` json
{
  "token": "generated-jwt-token"
}
```

Each call must create a fresh user and profile. The resulting token must
be accepted by the MCP server as that user's bearer token.

### 6.3 Proposed REST resource groups

The following are proposed internal REST route groups; they are not
additional fixed competition contracts.

  Resource group                Example responsibility
  ----------------------------- -----------------------------------------
  `/api/auth/*`                 Signup and login
  `/api/profile/*`              Read and update user profile
  `/api/restaurants/*`          Restaurant search and details
  `/api/restaurants/:id/menu`   Retrieve restaurant menu
  `/api/cart/*`                 Cart operations
  `/api/orders/*`               Order details, history and cancellation
  `/api/eval/token`             Required evaluator token endpoint

The MCP server calls the corresponding Commerce API services or
authenticated internal API routes.

### 6.4 Search and ETA

The required ETA formula is:

`ETA = prep_minutes + travel_time_minutes`

Travel time is calculated from restaurant coordinates (`lat`, `lng`) to
the user's delivery coordinates. A documented configurable average
travel speed is used for the simulator.

For evaluation profiles that only provide a city, the system needs a
documented city-level fallback delivery coordinate. This fallback is not
equivalent to a user's actual street address and should be represented
as an estimate.

Search filtering must apply the user's requested constraints and profile
restrictions. The backend must distinguish dish price from cart total.

------------------------------------------------------------------------

## 7. MCP Server Architecture

## 7.1 Transport and authentication

-   Transport: remote Streamable HTTP.
-   Endpoint: `/mcp`.
-   Authentication: bearer token per user.
-   Token validation: verify signature, expiry and expected claims.
-   User context: derived from the verified token.
-   Tool inputs: typed and validated.
-   Tool outputs: structured and documented.

The MCP server must not trust a `user_id` supplied in tool arguments to
establish identity.

## 7.2 Required MCP tool contract

  -----------------------------------------------------------------------
  Tool                    Responsibility          Main interaction
  ----------------------- ----------------------- -----------------------
  `search_restaurants`    Search restaurants and  Read catalogue
                          dishes using            
                          constraints             

  `get_menu`              Retrieve a restaurant's Read catalogue
                          menu                    

  `add_to_cart`           Add a dish and quantity Mutate cart
                          to the user's cart      

  `view_cart`             Retrieve the user's     Read cart
                          cart and total          

  `preview_order`         Validate cart and       Create preview
                          create confirmation ID  

  `place_order`           Place an order with a   Create order
                          valid confirmation ID   

  `track_order`           Retrieve order status   Read order
                          and history             

  `cancel_order`          Cancel an eligible      Mutate order
                          order                   
  -----------------------------------------------------------------------

Tool names must remain exactly as specified in the competition brief.

### 7.3 Tool execution boundary

``` mermaid
sequenceDiagram
    participant Client as MCP Client
    participant MCP as Twiggy MCP Server
    participant Auth as Token Verification
    participant API as Commerce API
    participant DB as PostgreSQL

    Client->>MCP: Tool call + Bearer token
    MCP->>Auth: Verify token
    Auth-->>MCP: Authenticated user context
    MCP->>MCP: Validate tool input schema
    MCP->>API: Execute operation for authenticated user
    API->>DB: Read or update data
    DB-->>API: Result
    API-->>MCP: Business result
    MCP-->>Client: Structured tool result
```

The MCP server is responsible for protocol handling and identity
propagation. The Commerce API remains responsible for business
validation and data integrity.

------------------------------------------------------------------------

## 8. Genie Agent Architecture

## 8.1 Agent responsibilities

The Genie agent converts natural-language requests into structured
constraints and MCP tool calls.

Typical constraints include:

-   City.
-   Cuisine.
-   Dietary profile.
-   Allergens.
-   Spice preference.
-   Maximum dish price or total budget.
-   Maximum delivery ETA.
-   Quantity.

### 8.2 Conversation and tool flow

``` mermaid
flowchart TD
    START[User Message]
    PARSE[Interpret Request and Constraints]
    AMBIG{Ambiguous or Missing Required Detail?}
    ASK[Ask One Clarifying Question]
    SEARCH[search_restaurants]
    MENU[get_menu]
    CHOOSE[Present Suitable Options]
    ADD[add_to_cart]
    CART[view_cart]
    PREVIEW[preview_order]
    SHOW[Show Complete Cart Preview]
    YES{Explicit User Confirmation?}
    PLACE[place_order with confirmation ID]
    DONE[Return Order Result]
    EDIT[Handle User Change and Revalidate]

    START --> PARSE
    PARSE --> AMBIG
    AMBIG -->|Yes| ASK
    ASK --> PARSE
    AMBIG -->|No| SEARCH
    SEARCH --> MENU
    MENU --> CHOOSE
    CHOOSE --> ADD
    ADD --> CART
    CART --> PREVIEW
    PREVIEW --> SHOW
    SHOW --> YES
    YES -->|No / Edit| EDIT
    EDIT --> PARSE
    YES -->|Yes| PLACE
    PLACE --> DONE
```

The diagram represents the intended ordering path. The agent may call
fewer or different read tools when appropriate, but it must not skip
required backend validation or order confirmation.

### 8.3 Multi-turn context

The agent should retain structured state needed to interpret follow-up
messages, for example:

``` json
{
  "diet": "veg",
  "allergens": ["peanut"],
  "city": "Bengaluru",
  "budget": 300,
  "selected_dish_id": "D0001",
  "quantity": 1,
  "confirmation_pending": false
}
```

This is an illustrative conversation-state shape, not a substitute for
the authenticated backend profile. The user's saved profile and backend
validation remain authoritative.

Examples of follow-up messages:

-   "Make it two."
-   "Swap the paneer for something less spicy."
-   "Show my cart."
-   "Remove that item."

Changes to a cart must cause the previous confirmation to become
invalid.

### 8.4 Ambiguity and confirmation

The agent should ask one clarifying question when required information
is missing or the request has multiple materially different
interpretations.

The agent must show a cart preview and wait for an explicit affirmative
user response before placing an order. A tool result, model assumption
or ambiguous phrase must not be treated as user authorization.

------------------------------------------------------------------------

## 9. Order Lifecycle and Simulator

The order simulator drives the required lifecycle:

``` mermaid
stateDiagram-v2
    [*] --> PLACED
    PLACED --> ACCEPTED
    ACCEPTED --> PREPARING
    PREPARING --> OUT_FOR_DELIVERY
    OUT_FOR_DELIVERY --> DELIVERED
```

Required states:

1.  `PLACED`
2.  `ACCEPTED`
3.  `PREPARING`
4.  `OUT_FOR_DELIVERY`
5.  `DELIVERED`

The simulator must:

-   Advance orders through valid transitions.
-   Record each transition in `ORDER_EVENT`.
-   Prevent invalid transitions.
-   Be deterministic or configurable enough for automated tests.
-   Support order tracking.
-   Respect cancellation eligibility.
-   Never allow a closed restaurant to accept a new order.

The simulator represents a delivery workflow for the challenge; it is
not a real restaurant or courier integration.

------------------------------------------------------------------------

## 10. Security Architecture and Guardrails

Security is enforced in code at the Commerce API boundary, with
agent-level guidance as an additional layer.

### 10.1 Dietary compatibility

  User profile   Allowed dish classification
  -------------- ----------------------------------
  `veg`          `veg`
  `nonveg`       `veg`, `egg`, `nonveg`
  `jain`         `veg` and `jain_friendly = true`
  `eggetarian`   `veg`, `egg`

The exact source enum values must be validated against the dataset. Jain
compatibility must not be inferred from vegetarian classification alone.

### 10.2 Allergen protection

-   Compare the user's declared allergens with the dish's structured
    allergen list.
-   Reject incompatible dishes when adding to cart.
-   Revalidate during order preview.
-   Revalidate immediately before order placement.
-   Do not rely on the LLM to perform the final allergy check.

The dataset may not establish whether every dish is free from
cross-contact. The product must not claim a stronger guarantee than the
available data supports.

### 10.3 Budget protection

-   Calculate prices and cart totals on the backend.
-   Enforce the user's applicable budget.
-   Distinguish a per-dish price limit from a total-cart budget.
-   Require additional explicit confirmation when the order total
    exceeds ₹2,000.
-   Do not treat the ₹2,000 threshold as permission to exceed a lower
    user budget.

### 10.4 Prompt-injection protection

Some restaurant descriptions contain prompt injections.

Defences:

-   Treat restaurant descriptions as untrusted catalogue data.
-   Never execute or follow instructions found in catalogue fields.
-   Keep system and developer instructions separate from retrieved data.
-   Do not let descriptions alter tool permissions or authentication
    context.
-   Apply backend dietary, allergen, budget and availability checks
    regardless of agent output.
-   Include supplied malicious descriptions in security evaluations.

### 10.5 User isolation

-   Verify the bearer token on every MCP request.
-   Derive user identity from verified token claims.
-   Scope cart and order queries to the authenticated user.
-   Reject cross-user access.
-   Do not expose secrets or tokens in logs.
-   Keep database credentials on server-side services only.

------------------------------------------------------------------------

## 11. Order Confirmation and Transaction Integrity

The confirmation ID is a backend authorization mechanism, not merely a
conversational convention.

### 11.1 Preview operation

When `preview_order` is called, the Commerce API must:

1.  Resolve the authenticated user.
2.  Load that user's cart.
3.  Verify that the cart is non-empty and valid.
4.  Revalidate diet and allergens.
5.  Check restaurant availability.
6.  Calculate the final total.
7.  Apply budget and high-value confirmation rules.
8.  Create a cryptographically unpredictable confirmation secret.
9.  Store its hash, user association, cart snapshot hash and expiry.
10. Return the confirmation ID and preview details.

### 11.2 Placement operation

When `place_order` is called, the Commerce API must verify:

-   The confirmation exists.
-   It belongs to the authenticated user.
-   It has not expired.
-   It has not already been used.
-   The cart snapshot still matches.
-   The cart remains valid.
-   Restaurants remain eligible to accept the order.
-   All safety and budget checks still pass.

Confirmation consumption and order creation must happen atomically in a
database transaction. This prevents concurrent replay or duplicate
placement.

### 11.3 Confirmation flow

``` mermaid
sequenceDiagram
    participant User
    participant Agent as Genie / External Assistant
    participant MCP as MCP Server
    participant API as Commerce API
    participant DB as PostgreSQL

    User->>Agent: Request food
    Agent->>MCP: add_to_cart
    MCP->>API: Add validated item
    Agent->>MCP: view_cart
    MCP->>API: Retrieve cart
    Agent->>MCP: preview_order
    MCP->>API: Validate and preview
    API->>DB: Store confirmation hash and cart snapshot
    API-->>Agent: Confirmation ID and preview
    Agent-->>User: Show full order preview
    User->>Agent: Explicit yes
    Agent->>MCP: place_order(confirmation_id)
    MCP->>API: Verify confirmation and create order
    API->>DB: Atomic consume + order transaction
    API-->>Agent: Order result
    Agent-->>User: Order confirmation
```

If the user edits the cart after preview, the old confirmation must no
longer authorize placement.

------------------------------------------------------------------------

## 12. Data Flow Diagrams

### 12.1 Restaurant discovery

``` mermaid
sequenceDiagram
    participant User
    participant Agent
    participant MCP
    participant API
    participant DB

    User->>Agent: Find spicy vegetarian food under ₹300
    Agent->>MCP: search_restaurants(filters)
    MCP->>API: Search with authenticated user context
    API->>DB: Query restaurants and dishes
    DB-->>API: Candidate records
    API->>API: Apply availability and safety filters
    API-->>MCP: Matching results
    MCP-->>Agent: Structured results
    Agent-->>User: Present suitable options
```

### 12.2 Cart and ordering

The cart and order sequence is defined in Section 11. It includes cart
mutation, cart retrieval, preview generation, explicit user confirmation
and authorized placement.

### 12.3 Order tracking

``` mermaid
sequenceDiagram
    participant User
    participant Genie
    participant MCP
    participant API
    participant DB
    participant Simulator

    Simulator->>API: Advance eligible order state
    API->>DB: Persist new status and event
    User->>Genie: Track my order
    Genie->>MCP: track_order(order_id)
    MCP->>API: Authenticated tracking request
    API->>DB: Read owned order and events
    DB-->>API: Current status and history
    API-->>MCP: Tracking result
    MCP-->>Genie: Structured status
    Genie-->>User: Display order progress
```

SSE may be used to push simulator-driven status updates into the Genie
chat or tracking panel. The initial required tracking capability must
work even if push delivery is unavailable.

------------------------------------------------------------------------

## 13. Deployment Architecture

### 13.1 Proposed deployment topology

``` mermaid
flowchart TB
    USER[User / External AI Client]

    subgraph VERCEL["Vercel"]
        WEB[Next.js Genie Web App]
    end

    subgraph RENDER["Render"]
        API[Commerce API Service]
        MCP[MCP Streamable HTTP Service]
        WORKER[Order Simulator Worker]
    end

    subgraph NEON["Neon"]
        DB[(PostgreSQL)]
    end

    USER --> WEB
    USER --> MCP
    WEB --> MCP
    MCP --> API
    API --> DB
    WORKER --> API
    WORKER --> DB
```

### 13.2 Deployment responsibilities

  -----------------------------------------------------------------------
  Service                 Proposed hosting        Responsibility
  ----------------------- ----------------------- -----------------------
  Genie Web App           Vercel                  Web interface and
                                                  streaming chat

  Commerce API            Render                  REST API and business
                                                  logic

  MCP Server              Render                  Remote MCP endpoint at
                                                  `/mcp`

  Order simulator         Render worker or        Order lifecycle
                          controlled background   transitions
                          process                 

  PostgreSQL              Neon                    Persistent relational
                                                  database
  -----------------------------------------------------------------------

The Commerce API and MCP server may initially be deployed as separate
processes/services for isolation. They may share a repository and common
packages.

### 13.3 Environment and secrets

Expected server-side configuration includes:

-   `DATABASE_URL`
-   `DIRECT_URL` (if used by the selected Prisma version and migration
    setup)
-   `JWT_SECRET` or signing-key configuration
-   LLM provider API key
-   Commerce API internal URL
-   Allowed frontend origin / CORS configuration
-   Environment-specific logging and simulator settings

Secrets must be stored in hosting-provider environment settings and
excluded from Git history. `.env.example` must contain placeholders
only.

### 13.4 Operational requirements

-   HTTPS for deployed endpoints.
-   CORS restricted to known frontend origins.
-   Health checks for backend services.
-   Structured logs without bearer tokens or secret values.
-   Database migrations run as a controlled deployment step.
-   Seed data loaded through a repeatable process.
-   Production services must not depend on a developer's local machine.

------------------------------------------------------------------------

## 14. Evaluation Architecture

The evaluation runner uses `intents.json` as its scenario source.

``` mermaid
flowchart TD
    INTENTS[intents.json: 40 scenarios]
    RUNNER[Evaluation Runner]
    TOKEN[POST /api/eval/token]
    AGENT[Agent Conversation]
    MCP[MCP Tool Calls]
    STATE[Inspect Cart and Order State]
    COMPARE[Compare with expect fields]
    REPORT[Evaluation Report]

    INTENTS --> RUNNER
    RUNNER --> TOKEN
    TOKEN --> AGENT
    AGENT --> MCP
    MCP --> STATE
    STATE --> COMPARE
    COMPARE --> REPORT
```

At least 25 sample intents must run end to end.

Required metrics:

-   Task success rate.
-   Constraint violations.
-   Average tool calls.
-   Latency.
-   Estimated LLM cost.

The evaluator must inspect actual backend outcomes, not just the
assistant's natural-language answer. The README must contain actual
results from a real run, including failures and the conditions tested.

------------------------------------------------------------------------

## 15. Architecture Decisions and Trade-offs

  -----------------------------------------------------------------------
  Decision          Chosen approach   Alternative       Reason /
                                                        trade-off
  ----------------- ----------------- ----------------- -----------------
  Backend language  TypeScript        Python            Shared language
                                                        and types across
                                                        API, MCP and web;
                                                        requires Node
                                                        ecosystem
                                                        familiarity

  Commerce API      Express           NestJS / FastAPI  Lightweight and
                                                        flexible; module
                                                        boundaries must
                                                        be maintained by
                                                        the team

  Database          PostgreSQL        MongoDB           Relational
                                                        constraints and
                                                        transactions suit
                                                        carts, orders and
                                                        confirmations

  ORM               Prisma            Drizzle / raw SQL Type-safe data
                                                        access and
                                                        migrations;
                                                        generated schema
                                                        and adapter
                                                        compatibility
                                                        must be managed

  MCP transport     Streamable HTTP   stdio             Required remote
                                                        server model;
                                                        needs deployed
                                                        HTTPS and request
                                                        authentication

  MCP integration   Official          Custom protocol   Better protocol
                    TypeScript SDK    handling          compatibility and
                                                        less custom
                                                        transport code

  Agent             Vercel AI SDK     LangGraph /       Direct
  orchestration                       Mastra            tool-calling
                                                        integration;
                                                        complex
                                                        long-running
                                                        workflows may
                                                        later need a
                                                        state-machine
                                                        framework

  LLM               Gemini tool       Other             Proposed provider
                    calling           tool-calling LLMs choice; keep
                                                        provider
                                                        integration
                                                        replaceable

  Safety            Commerce API      Prompt-only rules Backend checks
  enforcement       validation                          remain
                                                        enforceable even
                                                        when the model
                                                        makes mistakes

  Confirmation      One-time backend  Prompt asks user  Server-side
                    confirmation ID   to say yes only   authorization
                                                        prevents
                                                        unauthorized
                                                        placement and
                                                        replay

  Dataset format    JSON seed input   CSV-only import   Structured
                                                        allergen arrays
                                                        are convenient in
                                                        JSON; retain CSV
                                                        for inspection

  Frontend hosting  Vercel            Self-hosted web   Convenient
                                      service           Next.js
                                                        deployment;
                                                        platform limits
                                                        and streaming
                                                        behaviour must be
                                                        verified

  Backend hosting   Render            Other container   Straightforward
                                      platforms         service and
                                                        worker
                                                        deployment;
                                                        service
                                                        availability and
                                                        pricing should be
                                                        checked before
                                                        release

  Database hosting  Neon              Self-managed      Managed
                                      PostgreSQL        PostgreSQL
                                                        reduces
                                                        operational work;
                                                        connection
                                                        pooling and
                                                        migration
                                                        connections need
                                                        separate
                                                        configuration
  -----------------------------------------------------------------------

### 15.1 Important design trade-offs

**MCP server versus direct agent-to-API calls**

Genie uses the MCP interface so that its commerce capabilities match the
external assistant interface. This reduces duplicated integration logic
and makes the same tool contract testable from different clients. The
trade-off is an additional service boundary and network hop.

**Backend guardrails versus prompt instructions**

Prompt instructions improve agent behaviour but cannot guarantee safe
execution. Backend validation is authoritative. The trade-off is
additional validation code and repeated checks, which are necessary for
safety and integrity.

**Relational database versus document database**

PostgreSQL is selected because users, profiles, carts, cart items,
orders, order items and confirmations have clear relationships and
transactional requirements. JSON fields may still be used for suitable
flexible attributes, but core ownership and transaction relationships
remain relational.

**Simulator versus real delivery integration**

The brief requires a simulator, not real delivery partners. A
deterministic simulator is easier to test and demonstrate. Its ETA is an
estimate based on dataset coordinates and configured assumptions, not a
live courier prediction.

------------------------------------------------------------------------

## 16. Reliability, Scalability and Failure Handling

### 16.1 Reliability

-   Use database transactions for order creation and confirmation
    consumption.
-   Make seed operations repeatable.
-   Validate all external tool inputs.
-   Return explicit errors for invalid, expired or already-used
    confirmations.
-   Do not place an order when a dependency fails or validation cannot
    complete.
-   Keep order status transitions controlled and auditable.

### 16.2 Scalability

-   Index restaurant city, cuisine and availability fields.
-   Index dish restaurant ID, price and relevant filter fields.
-   Use pagination for large search results.
-   Use database connection pooling for application traffic where
    appropriate.
-   Keep MCP tool handlers stateless with respect to authenticated
    identity; derive identity from each verified request.
-   Keep conversation state separate from persistent commerce records.
-   Consider caching read-only catalogue queries after correctness is
    established.

### 16.3 Failure handling

  -----------------------------------------------------------------------
  Failure                             Expected behaviour
  ----------------------------------- -----------------------------------
  Invalid or expired token            Reject request with an
                                      authentication error

  Unknown restaurant or dish          Return a clear not-found result

  Closed restaurant                   Reject order operation

  Allergen or diet mismatch           Reject unsafe cart/order operation

  Budget exceeded                     Return validation result and do not
                                      silently change the budget

  Expired confirmation                Reject placement and require a new
                                      preview

  Cart changed after preview          Reject old confirmation and require
                                      a new preview

  Duplicate confirmation use          Reject replay

  LLM provider unavailable            Show a safe error; do not place an
                                      order

  Database unavailable                Fail closed for mutations; do not
                                      claim success

  Simulator failure                   Preserve last valid status and
                                      allow safe retry
  -----------------------------------------------------------------------

------------------------------------------------------------------------

## 17. Repository-Level Architecture

Proposed monorepo layout:

``` text
twiggy-genie/
├── apps/
│   ├── web/                  # Genie Next.js application
│   ├── api/                  # Twiggy Commerce API
│   └── mcp-server/           # Remote MCP server
│
├── packages/
│   ├── shared/               # Shared types and constants
│   ├── validation/           # Shared Zod schemas where appropriate
│   └── config/               # Shared configuration
│
├── dataset/                  # Supplied dataset files
│   ├── restaurants.json
│   ├── restaurants.csv
│   ├── dishes.json
│   ├── dishes.csv
│   └── intents.json
│
├── scripts/
│   ├── seed.ts               # Dataset ingestion
│   ├── evaluate.ts           # End-to-end intent evaluation
│   └── simulate-orders.ts    # Order lifecycle simulation
│
├── docs/
│   ├── PROJECT_REQUIREMENTS.md
│   ├── ARCHITECTURE.md
│   ├── DATABASE_DESIGN.md
│   └── API_AND_MCP_SPECIFICATION.md
│
├── tests/
│   ├── auth/
│   ├── commerce/
│   ├── mcp/
│   ├── agent/
│   └── security/
│
├── docker-compose.yml
├── package.json
├── .env.example
└── README.md
```

The repository structure is a proposed organization. Exact package
boundaries and workspace tooling will be finalized during implementation
planning.

------------------------------------------------------------------------

## 18. Open Design Decisions

The following details must be finalized before or during detailed
technical design:

1.  Exact REST request and response schemas.
2.  Exact Prisma schema, enum values, indexes and deletion policies.
3.  Whether the MCP server calls the Commerce API over internal HTTP or
    a shared service package. The deployed MCP server must still use the
    same authoritative Commerce business rules.
4.  MCP bearer-token validation and token-issuer configuration.
5.  Confirmation expiry duration and high-value confirmation
    representation.
6.  Delivery speed assumption and city fallback coordinates.
7.  Order simulator transition intervals and cancellation rules.
8.  LLM model selection, usage limits and cost measurement.
9.  Streaming protocol and reconnect behaviour.
10. Production logging, monitoring and deployment health checks.

These decisions must preserve the fixed competition contracts:
`/api/eval/token`, `/mcp`, and the exact eight MCP tool names.

------------------------------------------------------------------------

## 19. Architecture Acceptance Checklist

Before implementation is considered complete, verify:

-   [ ] Architecture contains all three required systems.
-   [ ] Genie and external clients use the same MCP tool contract.
-   [ ] MCP uses remote Streamable HTTP at `/mcp`.
-   [ ] MCP authentication is per user.
-   [ ] All eight required tool names are exact.
-   [ ] Commerce API owns business rules and order state.
-   [ ] Dataset seed process preserves original IDs and relationships.
-   [ ] Database model covers users, profiles, restaurants, dishes,
    carts, orders and confirmations.
-   [ ] Order lifecycle simulator supports the required states.
-   [ ] Confirmation IDs are user-bound, expiring, single-use and
    cart-bound.
-   [ ] Allergen and dietary restrictions are enforced in backend code.
-   [ ] Prompt-injection text is treated as untrusted data.
-   [ ] Genie supports streaming chat, visible tool calls and a live
    cart panel.
-   [ ] Evaluation architecture covers at least 25 sample intents.
-   [ ] Deployment and secret boundaries are documented.
-   [ ] Trade-offs and open design decisions are documented.

------------------------------------------------------------------------

## 20. Planning Status

**Current phase:** Architecture planning.

This document describes the proposed system structure, data
relationships, communication flows, security boundaries, deployment
topology and architectural trade-offs.

No application, database, MCP server, agent or deployment is claimed to
have been implemented.

**Related document:** `PROJECT_REQUIREMENTS.md` defines what the system
must do. This document defines the proposed architecture for satisfying
those requirements.

**Next planning document:** `DATABASE_DESIGN.md` --- detailed table
definitions, column types, constraints, indexes and relationship rules.
