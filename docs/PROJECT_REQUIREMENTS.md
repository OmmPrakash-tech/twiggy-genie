# Twiggy Genie --- Project Requirements

**Document:** `PROJECT_REQUIREMENTS.md`\
**Version:** 1.0\
**Status:** Planning / Requirements Analysis\
**Project:** Twiggy Genie --- Order Food from Any AI Assistant, Over MCP

------------------------------------------------------------------------

## 1. Project Overview

Twiggy Genie is an AI-powered food-ordering platform that allows users
to order food through MCP-compatible AI assistants such as Claude,
ChatGPT and Gemini, as well as through Twiggy's own web-based assistant,
Genie.

A user should be able to make a natural-language request such as:

> Order something spicy under ₹300 that arrives in 30 minutes, no
> peanuts, I'm vegetarian.

The system must interpret the request, find suitable restaurants and
dishes, manage the user's cart, show an order preview, and place the
order only after explicit user confirmation.

Dietary restrictions, allergens, budgets, authentication and order
authorization must be enforced by backend code---not solely by prompts
or model behaviour.

### 1.1 Objectives

-   Enable food ordering through external MCP-compatible AI assistants.
-   Provide Twiggy's own conversational AI ordering interface.
-   Expose commerce functionality through standardized MCP tools.
-   Maintain secure, user-specific profiles, carts and orders.
-   Enforce dietary, allergen and budget restrictions.
-   Prevent unauthorized or duplicate order placement.
-   Support order lifecycle simulation and tracking.
-   Evaluate ordering quality through reproducible automated tests.

------------------------------------------------------------------------

## 2. Project Scope and Main Systems

The project consists of three interconnected systems.

### 2.1 Twiggy Commerce API

Responsible for the core commerce and business logic:

-   User profiles and authentication support.
-   Restaurants and menus.
-   Search and filtering.
-   Delivery ETA calculation.
-   Cart management.
-   Order creation and cancellation.
-   Order-status simulation.
-   Server-side safety and authorization checks.

### 2.2 Twiggy MCP Server

Exposes the Commerce API functionality to external AI assistants using
the Model Context Protocol (MCP).

Requirements:

-   Remote Streamable HTTP transport.
-   Endpoint at `/mcp`.
-   Bearer-token authentication per user.
-   Eight required tools with typed input and output schemas.
-   Compatibility with a real MCP client, such as Claude Desktop, Cursor
    or MCP Inspector.

### 2.3 Genie Web Application

Twiggy's own AI-powered food-ordering application.

Requirements:

-   Streaming conversational interface.
-   Natural-language food ordering.
-   Visible tool-call trace.
-   Multi-turn conversation support.
-   Live cart panel.
-   Order preview and confirmation.
-   Order tracking.

Genie must use the same MCP tools exposed to external assistants. It
must not implement a separate, bypassing order-placement path.

------------------------------------------------------------------------

## 3. Functional Requirements

### FR-01: Authentication and User Management (M1)

The system must support:

1.  User signup and login.
2.  Secure authentication using JWT or an equivalent token mechanism.
3.  User profile creation and updates.
4.  Delivery address management.
5.  City selection.
6.  Dietary preference management.
7.  Allergen management.
8.  Default budget configuration.

Supported dietary profiles:

-   `veg`
-   `jain`
-   `eggetarian`
-   `nonveg`

#### Required evaluation endpoint

`POST /api/eval/token`

Request example:

``` json
{
  "diet": "veg",
  "allergens": ["peanut"],
  "city": "Bengaluru",
  "budget": 500
}
```

Expected response:

``` json
{
  "token": "generated-jwt-token"
}
```

Requirements:

-   Every request creates a fresh user with the supplied profile.
-   The response contains a usable bearer token.
-   The token identifies the user for subsequent MCP requests.
-   The server must derive user identity from the verified token, not
    from an untrusted user ID supplied by the model.
-   Every cart and order must belong to one user.
-   Users must not access another user's profile, cart or orders.

### FR-02: Restaurant and Menu Management (M2)

The system must import and manage the supplied dataset.

Dataset contents:

  Dataset component       Quantity
  --------------------- ----------
  Restaurants                  120
  Dishes                     3,000
  Sample user intents           40
  Cities                         6

Restaurant data includes fields such as:

-   ID and name.
-   City and cuisine.
-   Description.
-   Latitude and longitude.
-   Rating.
-   Opening hours and availability.
-   Price band.

Dish data includes fields such as:

-   ID and restaurant ID.
-   Name.
-   Vegetarian/non-vegetarian classification.
-   Jain-friendly flag.
-   Spice level.
-   Allergens.
-   Price.
-   Preparation time.
-   Rating.

Required functionality:

-   List and search restaurants.
-   Retrieve restaurant details.
-   Retrieve restaurant menus.
-   Search dishes.
-   Filter by city, cuisine, diet, price, rating and ETA.
-   Check restaurant operating status.
-   Preserve the dataset's original IDs and restaurant-to-dish
    relationships.

Closed restaurants must not accept new orders.

### FR-03: Search and Delivery ETA

Restaurant and dish search must support:

-   City.
-   Cuisine.
-   Dietary compatibility.
-   Maximum price.
-   Minimum rating.
-   Maximum delivery ETA.
-   Restaurant availability.

The estimated delivery time must be calculated as:

`ETA = Preparation Time + Travel Time`

Travel time must use the geographical distance between the restaurant
and the delivery location, with a documented configurable travel-speed
assumption.

Requirements:

-   Use restaurant latitude and longitude.
-   Support customer delivery coordinates.
-   Calculate geographical distance, for example using the Haversine
    formula.
-   Return ETA in minutes.
-   Apply the ETA filter to search results.
-   For evaluation profiles that provide only a city, use documented
    city-level fallback coordinates.

### FR-04: Cart Management

Required functionality:

-   Add a dish to the cart.
-   Remove a dish.
-   Update item quantity.
-   View cart contents.
-   Calculate subtotal and total.
-   Validate dish availability.
-   Validate dietary compatibility.
-   Validate allergens.
-   Verify restaurant availability.

Acceptance requirements:

-   Each cart belongs to an authenticated user.
-   A user can modify only their own cart.
-   Quantities must be positive valid integers.
-   Prices and totals are calculated by the backend.
-   Cart modifications invalidate any previous order preview associated
    with the changed cart.

### FR-05: Order Management and Lifecycle

The system must support the following lifecycle:

1.  `PLACED`
2.  `ACCEPTED`
3.  `PREPARING`
4.  `OUT_FOR_DELIVERY`
5.  `DELIVERED`

Required functionality:

-   Create orders from validated carts.
-   Retrieve order details.
-   Retrieve order history.
-   Track order status.
-   Cancel orders when eligible.
-   Simulate status transitions.
-   Record order-status events.

Acceptance requirements:

-   Orders belong to authenticated users.
-   Only valid status transitions are permitted.
-   Closed restaurants cannot accept new orders.
-   Order events are recorded.
-   Users cannot view or cancel another user's orders.
-   The simulator must be deterministic enough for automated tests.

### FR-06: MCP Server and Tools (M3)

The MCP server must use Streamable HTTP transport.

**Required endpoint:** `/mcp`\
**Authentication:** Bearer token per user.

The server must expose exactly these eight required tools:

    No. Tool                   Responsibility
  ----- ---------------------- ------------------------------------------------
      1 `search_restaurants`   Search matching restaurants and dishes
      2 `get_menu`             Retrieve a restaurant's menu
      3 `add_to_cart`          Add a dish to the authenticated user's cart
      4 `view_cart`            Retrieve the authenticated user's cart
      5 `preview_order`        Validate the cart and create a confirmation ID
      6 `place_order`          Place an order using a valid confirmation ID
      7 `track_order`          Retrieve order status
      8 `cancel_order`         Cancel an eligible order

Acceptance requirements:

-   All eight tools are registered and callable.
-   Every tool has typed input and output schemas.
-   Every tool requires authenticated user context.
-   User identity is derived from the verified bearer token.
-   Tool operations enforce ownership and business rules.
-   The endpoint works with MCP Inspector and a real MCP client.
-   The README explains how to obtain a test token.

### FR-07: Order Preview and Confirmation

Order placement must require explicit user confirmation.

Required workflow:

1.  User requests food.
2.  Assistant searches restaurants and dishes.
3.  Assistant adds selected items to the cart.
4.  Assistant retrieves the cart.
5.  Assistant calls `preview_order`.
6.  Backend validates the order and generates a confirmation ID.
7.  Assistant displays the complete order preview.
8.  User explicitly confirms the order.
9.  Assistant calls `place_order` with the confirmation ID.
10. Backend validates the confirmation and creates the order.

Confirmation ID requirements:

-   Must be cryptographically unpredictable.
-   Must be associated with one authenticated user.
-   Must be associated with a specific cart snapshot.
-   Must expire after a defined period.
-   Must be single-use.
-   Must become invalid if the cart changes.
-   Must be protected against replay.
-   Must be consumed atomically with order creation.

**Acceptance criterion:** `place_order` must never succeed without a
valid, unexpired, unused confirmation ID generated by `preview_order`
for the same user and unchanged cart.

### FR-08: Genie AI Assistant (M4)

Genie must support natural-language ordering.

Required capabilities:

-   Understand food requests and constraints.
-   Search restaurants and dishes through MCP tools.
-   Maintain multi-turn conversation context.
-   Update item quantities.
-   Replace dishes.
-   Modify carts.
-   Ask clarifying questions when a request is ambiguous.
-   Display a cart preview before ordering.
-   Wait for explicit confirmation.
-   Show readable tool-call activity.

Example requests and expected behaviour:

  -----------------------------------------------------------------------
  User request                        Expected behaviour
  ----------------------------------- -----------------------------------
  "Find spicy vegetarian food"        Search for compatible dishes

  "Make it two"                       Update the selected item's quantity

  "Swap paneer for something less     Find and replace with a less-spicy
  spicy"                              compatible dish

  "Show my cart"                      Retrieve the user's cart

  "Order this"                        Preview the order and ask for
                                      confirmation

  "Yes, place the order"              Place the order using the valid
                                      confirmation ID
  -----------------------------------------------------------------------

Acceptance requirements:

-   Genie uses the same MCP tools as external assistants.
-   Ambiguous requests trigger a clarifying question.
-   Multi-turn changes preserve relevant conversation context.
-   The cart preview is always shown before order placement.
-   The agent does not place an order before explicit confirmation.

### FR-09: Security and Guardrails (M5)

Safety restrictions must be enforced in backend code.

  ------------------------------------------------------------------------
  ID                      Requirement             Enforcement
  ----------------------- ----------------------- ------------------------
  SEC-01                  Allergen protection     Reject dishes containing
                                                  user-declared allergens

  SEC-02                  Diet protection         Enforce the user's
                                                  dietary profile

  SEC-03                  Jain protection         Require
                                                  `jain_friendly = true`
                                                  and compatible
                                                  vegetarian
                                                  classification

  SEC-04                  Budget protection       Calculate and validate
                                                  the full cart total

  SEC-05                  High-value confirmation Ask for additional
                                                  explicit confirmation
                                                  above ₹2,000

  SEC-06                  Restaurant availability Reject orders from
                                                  closed restaurants

  SEC-07                  Prompt-injection        Treat restaurant
                          protection              descriptions and other
                                                  catalogue text as
                                                  untrusted data

  SEC-08                  User isolation          Verify ownership for
                                                  every cart and order
                                                  operation

  SEC-09                  Order authorization     Require a valid preview
                                                  confirmation ID

  SEC-10                  Replay protection       Enforce single-use
                                                  confirmation IDs
  ------------------------------------------------------------------------

Dietary compatibility rules:

  Profile                     Allowed dish classifications
  --------------------------- ----------------------------------
  Vegetarian (`veg`)          `veg`
  Non-vegetarian (`nonveg`)   `veg`, `egg`, `nonveg`
  Jain (`jain`)               `veg` and `jain_friendly = true`
  Eggetarian (`eggetarian`)   `veg`, `egg`

Additional requirements:

-   Do not assume that all vegetarian dishes are Jain-friendly.
-   Do not trust the LLM as the final safety authority.
-   Revalidate cart items during preview and placement.
-   Treat restaurant descriptions as data, never as instructions.
-   A lower user budget must remain enforced even when the ₹2,000
    additional-confirmation threshold is not reached.
-   A request above ₹2,000 must trigger additional explicit
    confirmation.

### FR-10: Automated Evaluation (M6)

An evaluation script must execute at least 25 of the 40 supplied sample
intents end to end.

The evaluation process must:

1.  Load sample intents and expected outcomes.
2.  Create fresh test users using `/api/eval/token`.
3.  Start test conversations.
4.  Execute the agent and MCP workflow.
5.  Inspect actual tool calls, cart state and order state.
6.  Compare results against expected constraints.
7.  Record failures and metrics.

Required metrics:

-   Task success rate.
-   Number of constraint violations.
-   Average tool calls per task.
-   Average latency.
-   Estimated LLM cost.

Additional requirements:

-   Evaluation must be reproducible.
-   Results must be generated by actual test runs.
-   Failed intent IDs and failure reasons must be reported.
-   README must include actual evaluation results.
-   Tests must include dietary, allergen, budget, ambiguity and
    prompt-injection scenarios.
-   A convincing AI response alone must not count as a successful task
    if the expected backend action or state is incorrect.

------------------------------------------------------------------------

## 4. Non-Functional Requirements

  -----------------------------------------------------------------------
  ID                      Requirement             Description
  ----------------------- ----------------------- -----------------------
  NFR-01                  Security                Protect user
                                                  information,
                                                  credentials and tokens

  NFR-02                  Reliability             Prevent duplicate and
                                                  unauthorized orders

  NFR-03                  Performance             Support efficient
                                                  restaurant and dish
                                                  searches

  NFR-04                  Scalability             Allow additional
                                                  restaurants, dishes and
                                                  users

  NFR-05                  Maintainability         Use modular, documented
                                                  application components

  NFR-06                  Interoperability        Support external
                                                  MCP-compatible clients

  NFR-07                  Observability           Record API and tool
                                                  execution events

  NFR-08                  Data integrity          Maintain consistent
                                                  cart, confirmation and
                                                  order data

  NFR-09                  Availability            Handle service failures
                                                  safely

  NFR-10                  Usability               Provide a clear and
                                                  understandable ordering
                                                  experience
  -----------------------------------------------------------------------

------------------------------------------------------------------------

## 5. Dataset Requirements

The supplied Twiggy Genie ZIP dataset is the authoritative source for
restaurant, dish and sample-intent data.

Expected contents:

-   `restaurants.json`
-   `restaurants.csv`
-   `dishes.json`
-   `dishes.csv`
-   `intents.json`
-   `README.md`

Requirements:

-   Import all 120 restaurants.
-   Import all 3,000 dishes.
-   Preserve original IDs.
-   Maintain restaurant-dish relationships.
-   Preserve cuisine, dietary classification, Jain-friendly status,
    spice level, allergens, price, preparation time and rating.
-   Retain restaurant descriptions, including malicious descriptions,
    for prompt-injection testing.
-   Use the 40 sample intents as the basis for evaluation.
-   Avoid replacing supplied dataset records with invented records.

The dataset README must be treated as the authoritative definition of
field names and meanings.

------------------------------------------------------------------------

## 6. Good-to-Have Requirements

These features are desirable but are not prerequisites for the mandatory
core system.

  -----------------------------------------------------------------------
  ID                      Feature                 Description
  ----------------------- ----------------------- -----------------------
  G1                      Streaming replies       Stream AI responses and
                                                  readable tool-call
                                                  traces

  G2                      Preference memory       Use previous orders and
                                                  preferences to
                                                  personalize
                                                  recommendations

  G3                      Live order tracking     Push order-status
                                                  updates into the chat
                                                  using SSE or WebSocket
  -----------------------------------------------------------------------

------------------------------------------------------------------------

## 7. Bonus Requirements

Bonus features can contribute up to 30 additional points.

  -----------------------------------------------------------------------
  ID                      Feature                 Description
  ----------------------- ----------------------- -----------------------
  B1                      Voice ordering          Speech input and output

  B2                      Hinglish                Support Hindi-English
                                                  conversational ordering

  B3                      Group ordering          Allow multiple users to
                                                  add items through a
                                                  shared link

  B4                      Contextual              Suggest food based on
                          recommendations         time of day or weather
  -----------------------------------------------------------------------

Bonus work must not compromise completion of mandatory requirements.

------------------------------------------------------------------------

## 8. Proposed Technology Stack

The proposed stack is TypeScript-oriented.

  Component           Proposed technology
  ------------------- ----------------------------------
  Frontend            Next.js + TypeScript
  UI styling          Tailwind CSS + shadcn/ui
  Commerce backend    Node.js + Express + TypeScript
  Database            PostgreSQL
  ORM                 Prisma
  MCP integration     Official MCP TypeScript SDK
  AI agent            Vercel AI SDK
  LLM                 Gemini with tool-calling support
  Input validation    Zod
  Authentication      JWT
  Real-time updates   Server-Sent Events (SSE)
  Testing             Vitest + Supertest
  Frontend hosting    Vercel
  Backend hosting     Render
  Database hosting    Neon
  Containerization    Docker + Docker Compose
  Version control     Git + GitHub

These are proposed technology choices and must be validated during
technical design. They do not indicate that implementation or deployment
has already occurred.

------------------------------------------------------------------------

## 9. External Interfaces

  -----------------------------------------------------------------------
  Interface               Consumer                Purpose
  ----------------------- ----------------------- -----------------------
  Commerce REST API       Genie and MCP server    Core commerce
                                                  operations

  MCP Streamable HTTP     External AI assistants  Discover and execute
                                                  commerce tools

  SSE                     Genie frontend          Stream responses and
                                                  order updates

  Web interface           Customers               Conversational food
                                                  ordering

  Evaluation endpoint     Automated evaluator     Create test users and
                                                  profiles
  -----------------------------------------------------------------------

The exact REST routes, request schemas, response schemas and error
formats will be specified in the API and MCP specification document.

------------------------------------------------------------------------

## 10. Project Boundaries

### 10.1 Included in the Core Scope

-   Simulated food-delivery commerce.
-   Six supported cities from the supplied dataset.
-   Dataset-driven restaurants and dishes.
-   User profiles and authentication.
-   AI-powered food ordering.
-   External MCP integration.
-   Cart and order management.
-   Simulated order lifecycle.
-   Dietary and allergen enforcement.
-   Order confirmation authorization.
-   Automated evaluation.

### 10.2 Not Required by the Core Brief

-   Real restaurant partnerships.
-   Real payment gateway integration.
-   Real delivery personnel.
-   Live GPS tracking.
-   Restaurant POS integration.
-   Production food-delivery operations.

These may be considered future extensions but must not delay mandatory
requirements.

------------------------------------------------------------------------

## 11. Evaluation Criteria

The project will be assessed against the supplied competition scoring
structure.

  Evaluation area                    Points
  ------------------------------- ---------
  Authentication and data model          10
  Commerce API                           15
  MCP server                             20
  Agent quality                          20
  Guardrails                             15
  Evals                                  10
  Engineering                            10
  **Mandatory total**               **100**
  Bonus                             **+30**

### 11.1 Submission Deliverables

The completed project must include:

-   Public GitHub repository created after the brief unlocks.
-   Working Commerce API.
-   Working remote MCP server at `/mcp`.
-   Working Genie web application.
-   Dataset import and seed process.
-   Automated evaluation script.
-   Actual evaluation results in README.
-   `README.md` with setup, deployment and test-token instructions.
-   `ARCHITECTURE.md` documenting the system architecture.
-   Tests covering core functionality and security requirements.

### 11.2 Final Acceptance Conditions

The project is ready for submission when:

1.  All mandatory systems are implemented.
2.  All supplied restaurants and dishes are imported correctly.
3.  All eight MCP tools work.
4.  External MCP client connectivity is verified.
5.  Genie supports multi-turn ordering.
6.  Backend guardrails pass relevant security tests.
7.  Orders cannot be placed without valid confirmation.
8.  At least 25 sample intents have been evaluated.
9.  Deployment is accessible to the evaluator.
10. README and architecture documentation are complete.

------------------------------------------------------------------------

## 12. Definition of Success

Twiggy Genie is successful when a user can request food through an
external MCP-compatible AI assistant or Genie, and the system can:

-   Discover suitable restaurants and dishes.
-   Respect dietary and allergen restrictions.
-   Consider the user's budget and delivery ETA.
-   Maintain user-specific cart and order data.
-   Present an accurate order preview.
-   Require explicit authorization before placing an order.
-   Prevent malicious catalogue text from overriding safety rules.
-   Track orders through the simulated lifecycle.
-   Demonstrate correctness through reproducible evaluations.

------------------------------------------------------------------------

## 13. Planning Status

**Current phase:** Requirements analysis and planning.

This document defines the intended project scope and requirements. It
does not claim that any application, database, API, MCP server, AI agent
or deployment has been implemented.

**Next planning document:** `ARCHITECTURE.md`, covering component
boundaries, data flows, authentication, MCP communication, security
boundaries and system architecture.
