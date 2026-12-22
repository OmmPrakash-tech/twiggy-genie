# Twiggy Genie --- Development Roadmap

**Document:** `DEVELOPMENT_ROADMAP.md`\
**Version:** 1.0\
**Status:** Proposed implementation plan / Planning\
**Project:** Twiggy Genie --- Order Food from Any AI Assistant, Over MCP

> This roadmap describes the recommended implementation sequence. Tasks
> are not marked complete merely because they are documented.
> Implementation status must be updated only after code, tests or
> deployment have been verified.

------------------------------------------------------------------------

## 1. Purpose

This document converts the requirements and technical designs into an
ordered implementation plan.

It defines:

-   Development phases and their objectives.
-   Task dependencies and implementation order.
-   Deliverables for each phase.
-   Testing and verification gates.
-   Integration milestones.
-   Deployment and submission readiness.
-   Risks and prioritization.

The project should be built incrementally. Each phase must produce a
testable result before dependent work begins.

------------------------------------------------------------------------

## 2. Project Documents

The following documents form the planning baseline:

  -----------------------------------------------------------------------
  Document                            Purpose
  ----------------------------------- -----------------------------------
  `PROJECT_REQUIREMENTS.md`           Defines what the project must do

  `ARCHITECTURE.md`                   Defines the system structure and
                                      communication

  `DATABASE_DESIGN.md`                Defines the data model

  `API_AND_MCP_SPECIFICATION.md`      Defines REST and MCP contracts

  `DEVELOPMENT_ROADMAP.md`            Defines implementation sequence and
                                      milestones
  -----------------------------------------------------------------------

If a conflict is found, preserve the fixed competition contract first:
`POST /api/eval/token`, MCP endpoint `/mcp`, and the eight exact MCP
tool names.

------------------------------------------------------------------------

## 3. Recommended Implementation Order

``` mermaid
flowchart TD
    A[Phase 0: Finalize Planning and Contracts]
    B[Phase 1: Repository and Development Foundation]
    C[Phase 2: Database and Dataset Seeding]
    D[Phase 3: Authentication and User Profiles]
    E[Phase 4: Commerce API]
    F[Phase 5: MCP Server and Authentication]
    G[Phase 6: Genie Agent and Web UI]
    H[Phase 7: Guardrails and Order Integrity]
    I[Phase 8: Evaluation and Automated Testing]
    J[Phase 9: Deployment and External Client Verification]
    K[Phase 10: Submission Hardening and Walkthrough]

    A --> B --> C --> D --> E --> F --> G
    E --> H
    F --> H
    G --> H
    H --> I --> J --> K
```

Some tasks can proceed in parallel once their interfaces are stable. For
example, UI wireframes can be prepared while backend modules are being
built, but integration must use the agreed API and MCP contracts.

------------------------------------------------------------------------

## 4. Phase 0 --- Finalize Planning and Contracts

**Objective:** Resolve important ambiguities before creating
implementation code.

### Tasks

-   [ ] Review `PROJECT_REQUIREMENTS.md`.
-   [ ] Review `ARCHITECTURE.md`.
-   [ ] Review `DATABASE_DESIGN.md`.
-   [ ] Review `API_AND_MCP_SPECIFICATION.md`.
-   [ ] Inspect the supplied dataset README and confirm exact field
    names and value ranges.
-   [ ] Confirm the six supported city values from the dataset.
-   [ ] Confirm the exact `veg_type` values.
-   [ ] Confirm allergen vocabulary and normalization.
-   [ ] Confirm spice-level range.
-   [ ] Decide one-restaurant-per-cart behaviour.
-   [ ] Decide whether restaurant availability is derived from operating
    hours or an explicit runtime flag.
-   [ ] Define ETA calculation and city-only fallback behaviour.
-   [ ] Define default-budget versus request-budget semantics.
-   [ ] Define high-value confirmation behaviour above ₹2,000.
-   [ ] Define cancellation-eligible order states.
-   [ ] Define confirmation expiry duration.
-   [ ] Pin the initial technology versions after checking
    compatibility.

### Deliverables

-   Approved planning documents.
-   Resolved API and database decisions.
-   Initial implementation backlog.

### Exit criteria

No unresolved decision should block the database schema, fixed evaluator
endpoint or MCP tool contract.

------------------------------------------------------------------------

## 5. Phase 1 --- Repository and Development Foundation

**Objective:** Establish a clean, reproducible development environment.

### Tasks

-   [ ] Create the public GitHub repository after the brief unlocks, as
    required.
-   [ ] Initialize the repository and default branch.
-   [ ] Create the monorepo workspace structure.
-   [ ] Create `apps/web`, `apps/api` and `apps/mcp-server`.
-   [ ] Create shared packages for types, schemas and configuration
    where useful.
-   [ ] Configure TypeScript and linting.
-   [ ] Configure formatting and scripts.
-   [ ] Add `.gitignore`.
-   [ ] Add `.env.example` with placeholders only.
-   [ ] Add Docker Compose for local development dependencies.
-   [ ] Add basic health-check route design.
-   [ ] Add initial README with project overview and local setup
    outline.

### Deliverables

-   Public repository.
-   Workspace skeleton.
-   Reproducible local development configuration.
-   Initial documentation structure.

### Exit criteria

A clean clone can install dependencies and start the skeleton services
using documented commands. No real secrets are committed.

------------------------------------------------------------------------

## 6. Phase 2 --- Database and Dataset Seeding

**Objective:** Create the database structure and load the supplied
catalogue accurately.

### Tasks

-   [ ] Provision a development PostgreSQL database.
-   [ ] Configure Prisma for the pinned version.
-   [ ] Implement models for users and profiles.
-   [ ] Implement restaurant and dish models.
-   [ ] Implement normalized allergen tables.
-   [ ] Implement carts and cart items.
-   [ ] Implement order confirmations.
-   [ ] Implement orders, order items and order events.
-   [ ] Add primary keys, foreign keys and constraints.
-   [ ] Add indexes for expected search and ownership queries.
-   [ ] Create and apply the first migration.
-   [ ] Build the idempotent dataset seed script.
-   [ ] Load `restaurants.json`.
-   [ ] Load `dishes.json`.
-   [ ] Validate source IDs and restaurant-dish references.
-   [ ] Verify record counts and report invalid records.
-   [ ] Confirm descriptions remain plain untrusted text.
-   [ ] Add seed tests.

### Deliverables

-   Version-controlled database schema and migrations.
-   Dataset seed script.
-   Seed verification report.

### Exit criteria

Expected seed checks pass:

  Check                       Expected
  ------------------------- ----------
  Restaurants                      120
  Dishes                         3,000
  Distinct restaurant IDs          120
  Distinct dish IDs              3,000
  Orphan dish references             0
  Duplicate source IDs               0

If the actual supplied files differ, investigate and document the
discrepancy instead of silently modifying the expected counts.

------------------------------------------------------------------------

## 7. Phase 3 --- Authentication and User Profiles

**Objective:** Establish secure user identity and profile-based
restrictions.

### Tasks

-   [ ] Implement signup.
-   [ ] Implement login.
-   [ ] Hash passwords securely.
-   [ ] Implement JWT creation and verification.
-   [ ] Define token issuer, audience, expiry and signing configuration.
-   [ ] Implement profile retrieval and update.
-   [ ] Implement address management.
-   [ ] Implement diet validation.
-   [ ] Implement allergen normalization and storage.
-   [ ] Implement default budget validation.
-   [ ] Implement `POST /api/eval/token` exactly as specified.
-   [ ] Ensure every evaluation-token call creates a fresh user.
-   [ ] Ensure the returned top-level `token` is accepted by MCP
    authentication.
-   [ ] Add authentication and user-isolation tests.

### Deliverables

-   Working user authentication.
-   Profile management.
-   Evaluation-token endpoint.

### Exit criteria

-   Valid profiles create users and return usable tokens.
-   Invalid profiles are rejected.
-   Missing, invalid and expired tokens are rejected.
-   One user cannot access another user's data.

------------------------------------------------------------------------

## 8. Phase 4 --- Twiggy Commerce API

**Objective:** Implement the authoritative restaurant, menu, cart and
order business operations.

### 8.1 Restaurant and menu operations

-   [ ] Implement restaurant search.
-   [ ] Implement city and cuisine filters.
-   [ ] Implement rating and price filters.
-   [ ] Implement dietary and allergen-aware filtering.
-   [ ] Implement restaurant details.
-   [ ] Implement menu retrieval.
-   [ ] Implement restaurant open/closed rules.
-   [ ] Implement ETA calculation using preparation time plus estimated
    travel time.
-   [ ] Implement documented city-only fallback coordinates.
-   [ ] Add pagination and query limits.

### 8.2 Cart operations

-   [ ] Create or retrieve the authenticated user's active cart.
-   [ ] Add a dish.
-   [ ] Update quantity.
-   [ ] Remove an item.
-   [ ] View cart.
-   [ ] Calculate totals on the backend.
-   [ ] Enforce the chosen restaurant-per-cart policy.
-   [ ] Increment cart version on mutation.
-   [ ] Invalidate outstanding confirmations after changes.

### 8.3 Order operations

-   [ ] Implement order preview.
-   [ ] Implement confirmation secret generation and hashing.
-   [ ] Implement confirmation expiry.
-   [ ] Bind confirmation to user, cart and cart snapshot.
-   [ ] Implement order placement transaction.
-   [ ] Implement order history and details.
-   [ ] Implement tracking.
-   [ ] Implement cancellation eligibility.
-   [ ] Implement order event history.

### Deliverables

-   Functional Commerce API.
-   API tests and endpoint documentation.

### Exit criteria

Commerce operations work without an LLM and enforce ownership,
availability, pricing and lifecycle rules.

------------------------------------------------------------------------

## 9. Phase 5 --- Twiggy MCP Server

**Objective:** Expose the Commerce API through the required remote MCP
interface.

### Tasks

-   [ ] Create the MCP server using the official MCP TypeScript SDK.
-   [ ] Configure Streamable HTTP transport.
-   [ ] Expose the exact `/mcp` endpoint.
-   [ ] Implement bearer-token verification.
-   [ ] Derive user context from verified token claims.
-   [ ] Register `search_restaurants`.
-   [ ] Register `get_menu`.
-   [ ] Register `add_to_cart`.
-   [ ] Register `view_cart`.
-   [ ] Register `preview_order`.
-   [ ] Register `place_order`.
-   [ ] Register `track_order`.
-   [ ] Register `cancel_order`.
-   [ ] Define typed input schemas.
-   [ ] Define structured output schemas.
-   [ ] Map Commerce API errors into useful MCP tool errors.
-   [ ] Add tool-level tests.
-   [ ] Verify the server with MCP Inspector.
-   [ ] Test connection from at least one real MCP client.

### Deliverables

-   Remote MCP endpoint.
-   Eight required tools.
-   Authentication and tool contract tests.
-   README instructions for obtaining an evaluation token and
    connecting.

### Exit criteria

All eight exact tool names are available over Streamable HTTP and
operate using authenticated user context.

------------------------------------------------------------------------

## 10. Phase 6 --- Genie Agent and Web Application

**Objective:** Build Twiggy's own natural-language ordering experience
on the same MCP tools.

### 10.1 Web application

-   [ ] Implement signup and login screens.
-   [ ] Implement profile and preference screens.
-   [ ] Implement chat interface.
-   [ ] Implement streaming assistant responses.
-   [ ] Implement visible tool-call trace.
-   [ ] Implement restaurant and dish result views.
-   [ ] Implement live cart panel.
-   [ ] Implement order preview UI.
-   [ ] Implement explicit confirmation interaction.
-   [ ] Implement order tracking UI.
-   [ ] Add responsive layouts and loading/error states.

### 10.2 Agent orchestration

-   [ ] Configure the selected LLM provider.
-   [ ] Connect the agent to the same MCP tool contract.
-   [ ] Parse natural-language food constraints.
-   [ ] Support restaurant and dish discovery.
-   [ ] Support multi-turn edits.
-   [ ] Ask one clarifying question when the request is materially
    ambiguous.
-   [ ] Maintain relevant conversation state.
-   [ ] Use backend profile restrictions as authoritative context.
-   [ ] Show a complete cart preview.
-   [ ] Wait for explicit confirmation before calling `place_order`.
-   [ ] Handle tool failures without claiming success.

### Deliverables

-   Genie web application.
-   Streaming conversational agent.
-   Visible tool trace and live cart panel.

### Exit criteria

A user can complete a normal order conversation through Genie using the
same MCP tools available to external clients.

------------------------------------------------------------------------

## 11. Phase 7 --- Guardrails and Order Integrity

**Objective:** Make unsafe ordering impossible through backend
enforcement, not prompt instructions alone.

### Tasks

-   [ ] Enforce diet compatibility in Commerce API.
-   [ ] Enforce allergen exclusion in Commerce API.
-   [ ] Revalidate restrictions at cart addition.
-   [ ] Revalidate restrictions at preview.
-   [ ] Revalidate restrictions at placement.
-   [ ] Enforce applicable budget.
-   [ ] Require additional explicit acknowledgement above ₹2,000.
-   [ ] Reject closed restaurants.
-   [ ] Reject unavailable dishes.
-   [ ] Reject expired confirmations.
-   [ ] Reject confirmations belonging to another user.
-   [ ] Reject consumed confirmations.
-   [ ] Reject cart changes after preview.
-   [ ] Make confirmation consumption and order creation atomic.
-   [ ] Test concurrent placement and replay attempts.
-   [ ] Treat restaurant descriptions as untrusted data.
-   [ ] Add prompt-injection test cases from the dataset.

### Deliverables

-   Security and business-rule tests.
-   Verified confirmation lifecycle.
-   Guardrail test report.

### Exit criteria

The system rejects prohibited actions even if the agent asks the backend
to perform them.

------------------------------------------------------------------------

## 12. Phase 8 --- Evaluation and Automated Testing

**Objective:** Measure agent quality and demonstrate reproducible
behaviour.

### Tasks

-   [ ] Inspect all 40 scenarios in `intents.json`.
-   [ ] Build an evaluation runner.
-   [ ] Select at least 25 scenarios for end-to-end execution.
-   [ ] Create a fresh user using `/api/eval/token` for each scenario.
-   [ ] Send the scenario through the actual agent.
-   [ ] Execute actual MCP tools.
-   [ ] Inspect final cart and order state.
-   [ ] Compare outcomes with expected intent fields.
-   [ ] Record task success.
-   [ ] Record dietary and allergen violations.
-   [ ] Record budget violations.
-   [ ] Record confirmation violations.
-   [ ] Record average tool calls.
-   [ ] Measure latency.
-   [ ] Estimate LLM cost.
-   [ ] Save machine-readable evaluation output.
-   [ ] Document failures and fixes in README.
-   [ ] Rerun tests after fixes.

### Required evaluation metrics

  Metric                  Measurement
  ----------------------- -------------------------------------------
  Task success            Successful scenarios / executed scenarios
  Constraint violations   Count of prohibited outcomes
  Average tool calls      Total tool calls / scenarios
  Latency                 Measured end-to-end duration
  Cost                    Estimated actual model usage cost

### Deliverables

-   Reproducible evaluation script.
-   Evaluation results.
-   Documented failures and corrections.

### Exit criteria

At least 25 sample intents run end to end, and README results reflect
actual measured runs. Do not fabricate or estimate success rates without
execution evidence.

------------------------------------------------------------------------

## 13. Phase 9 --- Deployment and External Client Verification

**Objective:** Deploy the complete system and verify it outside the
local development environment.

### Tasks

-   [ ] Provision hosted PostgreSQL.
-   [ ] Configure production database credentials.
-   [ ] Run production migrations.
-   [ ] Seed the catalogue.
-   [ ] Deploy Commerce API.
-   [ ] Deploy MCP server.
-   [ ] Deploy Genie web app.
-   [ ] Configure HTTPS and CORS.
-   [ ] Configure production environment variables.
-   [ ] Configure simulator process or worker.
-   [ ] Add health checks.
-   [ ] Verify `/api/eval/token` in the deployed environment.
-   [ ] Verify `/mcp` in the deployed environment.
-   [ ] Verify all eight tools.
-   [ ] Connect from a real MCP client.
-   [ ] Test a complete order in an incognito browser.
-   [ ] Verify public links work without developer login.
-   [ ] Verify logs do not expose secrets.

### Deliverables

-   Public Genie URL.
-   Public remote MCP URL.
-   Hosted database.
-   Deployment instructions.

### Exit criteria

The live application and MCP endpoint work independently of the
developer's local machine.

------------------------------------------------------------------------

## 14. Phase 10 --- Submission Hardening and Walkthrough

**Objective:** Prepare a verifiable, secure and explainable submission.

### Tasks

-   [ ] Confirm GitHub repository is public.
-   [ ] Confirm repository was created after the brief unlocks.
-   [ ] Ensure commits span the required five-day period.
-   [ ] Inspect current Git history for secrets.
-   [ ] Scan repository history for accidentally committed secrets.
-   [ ] Verify `.env.example` contains placeholders only.
-   [ ] Verify README setup instructions from a clean environment.
-   [ ] Verify README includes test login/token instructions.
-   [ ] Verify README includes feature status.
-   [ ] Verify README includes actual AI usage/cost log.
-   [ ] Verify README includes actual evaluation results.
-   [ ] Verify `ARCHITECTURE.md` contains diagram, data model and
    trade-offs.
-   [ ] Verify required endpoint and tool names remain exact.
-   [ ] Verify deployed links in an incognito window.
-   [ ] Prepare a concise architecture walkthrough.
-   [ ] Prepare an explanation of why confirmation IDs are enforced in
    backend code.
-   [ ] Prepare an explanation of when the agent asks versus acts.
-   [ ] Select one real evaluation failure and explain the fix.
-   [ ] Run the final regression suite.

### Submission checklist

  -----------------------------------------------------------------------
  Evaluator item                      Verification
  ----------------------------------- -----------------------------------
  Public repository and commit        Inspect GitHub
  history                             

  No secrets in repository/history    Secret scan and manual review

  Live link works incognito           Clean-browser test

  README setup and test login         Follow from clean environment

  README feature status and AI usage  Verify actual entries
  log                                 

  Architecture diagram, data model    Review `ARCHITECTURE.md`
  and trade-offs                      

  Exact endpoint and tool names       Automated contract test
  -----------------------------------------------------------------------

### Exit criteria

Every checklist item is verified with evidence. Do not mark an item
complete based on intention alone.

------------------------------------------------------------------------

## 15. Critical Path and Dependencies

The critical path is:

1.  Finalize dataset and contracts.
2.  Database schema and seed.
3.  Authentication and evaluation token.
4.  Commerce API.
5.  MCP server.
6.  Genie agent integration.
7.  Security and confirmation tests.
8.  Evaluation runner.
9.  Deployment.
10. Submission verification.

The MCP server depends on stable Commerce API operations. Genie depends
on a working MCP tool contract. Evaluation depends on the actual
end-to-end flow.

Do not build a sophisticated agent before the core commerce and MCP
operations are reliable.

------------------------------------------------------------------------

## 16. Priority Classification

### P0 --- Mandatory for a valid core submission

-   Authentication and user profile.
-   Dataset-backed restaurant and menu catalogue.
-   Commerce API.
-   Cart and order lifecycle.
-   Remote authenticated MCP server.
-   All eight exact MCP tools.
-   Confirmation ID enforcement.
-   Genie natural-language ordering.
-   Diet, allergen, budget and injection guardrails.
-   At least 25 end-to-end evaluations.
-   README, architecture document and deployment.

### P1 --- Quality improvements

-   Streaming chat.
-   Visible tool-call trace.
-   Live cart panel.
-   Robust multi-turn edits.
-   Clear errors and retry behaviour.
-   Good UI responsiveness.
-   Strong automated regression coverage.

### P2 --- Bonus features

Implement only after the mandatory path is stable:

-   Voice ordering.
-   Hinglish support.
-   Group ordering.
-   Time-of-day suggestions.
-   Weather-aware suggestions.
-   Preference memory from previous orders.
-   Live pushed tracking updates.

Bonus work must not jeopardize the required MCP contract, ordering
safety or end-to-end reliability.

------------------------------------------------------------------------

## 17. Risk Register

  -----------------------------------------------------------------------
  Risk                    Impact                  Mitigation
  ----------------------- ----------------------- -----------------------
  Incorrect dataset field Import or filtering     Inspect dataset README
  assumptions             failures                and validate source
                                                  values before schema
                                                  finalization

  MCP protocol/auth       External client cannot  Use official SDK and
  incompatibility         connect                 test with MCP Inspector
                                                  early

  LLM ignores a           Unsafe recommendation   Enforce restrictions in
  restriction             or order                Commerce API

  Prompt injection in     Agent behaviour         Treat catalogue text as
  restaurant description  manipulation            untrusted data and test
                                                  malicious samples

  Confirmation replay     Duplicate or            One-time, expiring,
                          unauthorized order      user/cart-bound
                                                  confirmation and atomic
                                                  transaction

  Cart changes after      User approves a         Cart version and
  preview                 different order than    snapshot hash
                          placed                  validation

  Incorrect ETA           User receives           Document travel
                          misleading result       assumptions and test
                                                  calculation

  Hosted service cold     Evaluation failure      Health checks, warm-up
  start or downtime                               strategy where
                                                  available and safe
                                                  error handling

  LLM provider rate limit Agent request failure   Handle provider errors
                                                  and avoid placing
                                                  orders on failure

  Secret committed to Git Security and submission `.gitignore`,
                          failure                 environment secrets and
                                                  history scanning

  Insufficient evaluation Low evaluation          Reproducible runner and
  evidence                confidence              honest measured results
  -----------------------------------------------------------------------

------------------------------------------------------------------------

## 18. Recommended Milestone Gates

  Milestone                  Required proof
  -------------------------- ------------------------------------------
  M0 --- Planning approved   Contracts and open decisions resolved
  M1 --- Foundation ready    Clean install and service skeleton
  M2 --- Data ready          Seed count and relationship verification
  M3 --- Identity ready      Fresh evaluation token works
  M4 --- Commerce ready      API and business-rule tests pass
  M5 --- MCP ready           Eight tools work with MCP Inspector
  M6 --- Genie ready         Multi-turn order flow works through MCP
  M7 --- Safety ready        Adversarial guardrail tests pass
  M8 --- Evaluation ready    25+ end-to-end intents measured
  M9 --- Deployment ready    Public endpoints verified
  M10 --- Submission ready   Full evaluator checklist verified

A milestone is complete only when its proof exists.

------------------------------------------------------------------------

## 19. Planning Session Checklist

Before beginning implementation, confirm:

-   [ ] Dataset field definitions have been inspected.
-   [ ] Open database decisions have been resolved.
-   [ ] Exact API and MCP contracts are approved.
-   [ ] Technology versions are compatible and pinned.
-   [ ] Repository creation timing satisfies the brief.
-   [ ] Implementation tasks have owners or clear responsibility.
-   [ ] Local and hosted environments are planned.
-   [ ] Evaluation strategy is agreed.
-   [ ] Mandatory features take priority over bonuses.

------------------------------------------------------------------------

## 20. Current Project Status

**Current phase:** Planning.

  Area                          Status
  ----------------------------- -------------
  Requirements document         Prepared
  Architecture document         Prepared
  Database design               Prepared
  API and MCP specification     Prepared
  Development roadmap           Prepared
  Dataset field verification    Pending
  Final open design decisions   Pending
  Repository implementation     Not started
  Database implementation       Not started
  Commerce API                  Not started
  MCP server                    Not started
  Genie agent and web app       Not started
  Evaluation execution          Not started
  Deployment                    Not started

This status is a planning snapshot and must be updated when work is
actually completed and verified.

**Next recommended planning activity:** Conduct a design review of the
four technical specifications, inspect the actual dataset README,
resolve the open decisions, and approve the implementation backlog
before coding.
