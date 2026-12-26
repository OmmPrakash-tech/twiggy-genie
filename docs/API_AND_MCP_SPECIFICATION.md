# Twiggy Genie --- Implemented API & MCP Reference

> **Repository:** `OmmPrakash-tech/twiggy-genie`\
> **Audited commit:** `c45a209eeccc8f7e8f674530fcdf516f38931c1a`\
> **Status:** Source-aligned reference for the implementation at the
> audited commit.\
> **Important:** This document describes code found in the repository.
> It is not a statement that the system has passed runtime, integration,
> security, or deployment testing.

------------------------------------------------------------------------

## 1. Purpose and scope

This document replaces the earlier proposed API/MCP contract as the
implementation reference for the audited source tree.

It records: - The REST routes mounted by the Express API. - Implemented
request fields and validation rules visible in route code. -
Authentication and user-context behaviour. - The exact required
competition MCP tool names. - Additional MCP tools currently registered
for the product. - How MCP tools call the Commerce API. - Order preview
and confirmation behaviour. - Differences between the earlier proposed
contract and the current source. - Outstanding correctness, security,
and deployment work.

The authoritative source for exact behaviour remains the implementation
at the commit above. If code changes, update this document and the
relevant tests together.

## 2. Implemented service topology

``` mermaid
flowchart TB
    WEB[Next.js Web App] -->|REST + Bearer JWT| API[Express Commerce API]

    subgraph API_SERVICE[apps/api]
      API --> AUTH[Authentication Middleware]
      API --> AUTHR[Auth + Evaluation Routes]
      API --> PROFILE[Profile + Address Routes]
      API --> CATALOG[Restaurant + Dish Routes]
      API --> CART[Cart Routes]
      API --> ORDERS[Order Routes]
      API --> AGENT[Agent Route]
      AGENT --> OB[Ollama MCP Bridge]
      AGENT --> GB[Gemini MCP Bridge]
      OB --> MC[MCP Client]
      GB --> MC
    end

    MC -->|Streamable HTTP| MCP[apps/mcp-server /mcp]
    MCP -->|Bearer token forwarded| API

    API --> PRISMA[Prisma Client]
    PRISMA --> DB[(PostgreSQL)]
    API --> CRYPTO[Order Confirmation Crypto]
    API --> LIFECYCLE[Order Lifecycle Simulator]
    OB --> OLLAMA[Ollama]
    GB --> GEMINI[Gemini API]
```

### 2.1 Current process ports

  Service          Default port Source behaviour
  -------------- -------------- -------------------------------------------------------
  Commerce API           `4000` `PORT` in `apps/api/src/config/env.ts`
  MCP server             `4001` `PORT` in `apps/mcp-server/src/config/env.ts`
  Ollama                `11434` API default base URL
  Web                    `3000` Next.js development convention; verify deployed value

The MCP server is explicitly bound to `127.0.0.1` in
`apps/mcp-server/src/index.ts`. This is suitable only when the caller
can reach the same loopback network namespace. It is a deployment
blocker if the MCP service must be reached from another container or
remote host.

The API calls `app.listen(env.PORT)` without an explicit host, which
normally binds to the runtime's unspecified interface. Confirm the
effective behaviour in the target platform.

## 3. Authentication

### 3.1 JWT contract

Protected REST routes use:

``` http
Authorization: Bearer <access_token>
```

The authentication middleware: - Requires a Bearer authorization
header. - Verifies JWTs using `HS256`. - Checks the configured issuer
and audience. - Requires a non-empty string `sub` claim. - Sets
`req.user.id` from `sub`. - Returns `401` for missing, malformed,
invalid, or expired tokens.

The current middleware does not accept a user ID from request bodies as
an authentication identity.

### 3.2 Current JWT configuration

The API environment schema requires:

  Variable           Current validation/default
  ------------------ ------------------------------------------
  `JWT_SECRET`       Required, minimum 32 characters
  `JWT_ISSUER`       Required, non-empty
  `JWT_AUDIENCE`     Required, non-empty
  `JWT_EXPIRES_IN`   Positive integer, default `3600` seconds

Tokens are signed with `HS256`, issuer, audience, and expiry.

### 3.3 Signup

**Route:** `POST /api/auth/signup`

Request:

``` json
{
  "name": "Example User",
  "email": "user@example.com",
  "password": "strong-password"
}
```

Validation: - `name`: trimmed, 2--100 characters. - `email`: valid
email, max 320 characters, normalized to lowercase. - `password`: 8--128
characters.

Success: `201`

``` json
{
  "success": true,
  "data": {
    "user": {
      "id": "uuid",
      "name": "Example User",
      "email": "user@example.com"
    },
    "access_token": "jwt"
  }
}
```

Duplicate email returns `409 EMAIL_ALREADY_REGISTERED`. Password hash is
not included in the response.

### 3.4 Login

**Route:** `POST /api/auth/login`

Request:

``` json
{
  "email": "user@example.com",
  "password": "strong-password"
}
```

Email is normalized to lowercase. Password must be 1--128 characters.
Success returns the user and `access_token`. Invalid credentials are
rejected without returning the password hash.

### 3.5 Evaluation token

`<badge color="success">`{=html}Implemented`</badge>`{=html}

**Fixed route:** `POST /api/eval/token`

Request:

``` json
{
  "diet": "veg",
  "allergens": ["peanut"],
  "city": "Bengaluru",
  "budget": 500
}
```

Validation: - `diet`: `veg | jain | eggetarian | nonveg`. - `allergens`:
array of supported values
`dairy | egg | gluten | peanut | shellfish | soy | tree_nut`, maximum 7.
Empty array is valid. - `city`:
`Bengaluru | Chennai | Delhi | Hyderabad | Mumbai | Pune`. - `budget`:
finite, non-negative number, maximum 1,000,000.

For each valid request, the route creates a fresh user, profile, and
allergen records, signs a JWT, and returns the exact top-level token
shape required by the evaluator:

``` json
{
  "token": "generated-bearer-token"
}
```

The endpoint returns `400` for invalid input and `500` for an internal
creation/signing failure.

## 4. REST API route inventory

All routes below are mounted by `apps/api/src/app.ts`. Route handlers
marked as protected call the authentication middleware.

  -----------------------------------------------------------------------------------
  Method            Path                          Auth              Purpose
  ----------------- ----------------------------- ----------------- -----------------
  `POST`            `/api/auth/signup`            Public            Create an account

  `POST`            `/api/auth/login`             Public            Authenticate an
                                                                    account

  `POST`            `/api/eval/token`             Public            Create a fresh
                                                                    evaluator user
                                                                    and return a
                                                                    token

  `GET`             `/api/profile`                Required          Read profile,
                                                                    allergens, and
                                                                    default address

  `PATCH`           `/api/profile`                Required          Update profile
                                                                    fields and/or
                                                                    allergens

  `GET`             `/api/addresses`              Required          List the user's
                                                                    addresses

  `POST`            `/api/addresses`              Required          Create an address

  `PATCH`           `/api/addresses/:id`          Required          Update an owned
                                                                    address

  `DELETE`          `/api/addresses/:id`          Required          Delete an owned
                                                                    address

  `GET`             `/api/restaurants`            Public in current Search
                                                  route             restaurants

  `GET`             `/api/restaurants/:id`        Public in current Read restaurant
                                                  route             details

  `GET`             `/api/restaurants/:id/menu`   Public in current Read a
                                                  route             restaurant's
                                                                    available menu

  `GET`             `/api/dishes`                 Public in current Search/filter
                                                  route             dishes

  `GET`             `/api/cart`                   Required          Read active cart

  `POST`            `/api/cart/items`             Required          Add a dish or
                                                                    increase its
                                                                    quantity

  `PATCH`           `/api/cart/items/:itemId`     Required          Update cart item
                                                                    quantity

  `DELETE`          `/api/cart/items/:itemId`     Required          Remove an item

  `DELETE`          `/api/cart/items`             Required          Clear active cart

  `POST`            `/api/orders/preview`         Required          Create a
                                                                    short-lived order
                                                                    preview

  `POST`            `/api/orders/confirm`         Required          Confirm and place
                                                                    the order

  `POST`            `/api/orders/approve`         Required          Alias of the
                                                                    confirmation
                                                                    handler

  `GET`             `/api/orders`                 Required          Paginated order
                                                                    history

  `GET`             `/api/orders/:id`             Required          Read an owned
                                                                    order and events

  `POST`            `/api/orders/:id/cancel`      Required          Cancel an
                                                                    eligible owned
                                                                    order

  `POST`            `/api/agent/chat`             Required          Run an Ollama or
                                                                    Gemini agent turn

  `GET`             `/health`                     Public            API/database
                                                                    health check
  -----------------------------------------------------------------------------------

The catalog routes are public in the current source. Cart, order,
profile, address, and agent routes are authenticated. MCP tools forward
a user token when they call protected commerce operations.

## 5. Profile API

### 5.1 Read profile

**`GET /api/profile`**

Returns: - `data.user`: user ID, name, email, and profile. -
`data.allergens`: saved allergen labels. - `data.default_address`:
default address record or `null`.

### 5.2 Update profile

**`PATCH /api/profile`**

Accepted fields: - `city`: trimmed string, 2--100 characters. - `diet`:
`veg | jain | eggetarian | nonveg`. - `defaultBudget`: non-negative
number, maximum 1,000,000. - `allergens`: string array, each trimmed and
1--100 characters, max 50 entries.

At least one field is required. When creating a missing profile, `city`,
`diet`, and `defaultBudget` must all be supplied. Allergen values are
lowercased and deduplicated before persistence.

**Important implementation note:** Unlike the evaluation token endpoint,
profile update accepts arbitrary non-empty allergen strings rather than
restricting values to the fixed evaluation enum. The supported allergen
vocabulary should be unified before relying on it for strict safety
enforcement.

## 6. Address API

### 6.1 Create

**`POST /api/addresses`**

``` json
{
  "label": "Home",
  "addressLine": "Example street and building",
  "city": "Bengaluru",
  "latitude": 12.9,
  "longitude": 77.6,
  "isDefault": true
}
```

`label` is optional, 1--50 characters. `addressLine` is required,
5--1000 characters. `city` is required, 2--100 characters. Coordinates
are optional and range-checked. `isDefault` is optional. The first
address becomes default unless another default is explicitly selected.
When an address is made default, existing default addresses are cleared
in the same transaction.

### 6.2 List, update, delete

-   `GET /api/addresses` lists only the authenticated user's addresses.
-   `PATCH /api/addresses/:id` updates only an address owned by the
    authenticated user. At least one field must be supplied.
-   `DELETE /api/addresses/:id` deletes only an address owned by the
    authenticated user.

Missing or inaccessible addresses return `404 ADDRESS_NOT_FOUND`.

## 7. Restaurant API

### 7.1 Search

**`GET /api/restaurants`**

Implemented query parameters:

  Parameter     Type          Validation/default
  ------------- ------------- --------------------------------------
  `city`        string        Optional, 2--100 chars
  `cuisine`     string        Optional, 2--100 chars
  `search`      string        Optional, 1--100 chars
  `isOpen`      string enum   Optional, `"true"` or `"false"`
  `minRating`   number        Optional, 0--5
  `priceBand`   integer       Optional, 1--4
  `sortBy`      enum          `rating` or `name`; default `rating`
  `page`        integer       Default 1, minimum 1
  `limit`       integer       Default 20, range 1--100

Response:

``` json
{
  "success": true,
  "data": {
    "restaurants": [],
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 0,
      "totalPages": 0,
      "hasNextPage": false,
      "hasPreviousPage": false
    }
  }
}
```

The response contains actual database restaurant records. `priceBand` is
a restaurant-level filter, not a per-dish `max_price` filter.

### 7.2 Restaurant details

**`GET /api/restaurants/:id`**

Returns `{ "success": true, "data": { "restaurant": ... } }`. IDs are
trimmed and limited to 50 characters. Unknown IDs return
`404 RESTAURANT_NOT_FOUND`.

### 7.3 Menu

**`GET /api/restaurants/:id/menu`**

Query: - `page`: default 1, minimum 1. - `limit`: default 25, range
1--100.

Returns restaurant details and paginated available dishes. The route
filters dishes by restaurant ID and `isAvailable: true`.

## 8. Dish API

**`GET /api/dishes`**

Implemented query parameters:

  -----------------------------------------------------------------------
  Parameter               Type                    Validation
  ----------------------- ----------------------- -----------------------
  `search`                string                  Optional, 1--100 chars

  `restaurantId`          string                  Optional, 1--50 chars

  `city`                  string                  Optional, 2--100 chars

  `cuisine`               string                  Optional, 2--100 chars

  `category`              enum                    `starter`,
                                                  `main_course`,
                                                  `dessert`, `snack`,
                                                  `beverage`, `other`

  `vegType`               enum                    `veg`, `egg`, `nonveg`

  `jainFriendly`          string enum             `"true"` or `"false"`

  `excludeAllergens`      string                  Optional
                                                  comma-separated list,
                                                  max 500 chars

  `minPrice`              number                  Optional, 0--100,000

  `maxPrice`              number                  Optional, 0--100,000

  `maxSpiceLevel`         integer                 Optional, 1--5

  `minRating`             number                  Optional, 0--5

  `sortBy`                enum                    `price`, `rating`,
                                                  `name`; default
                                                  `rating`

  `page`                  integer                 Default 1, minimum 1

  `limit`                 integer                 Default 20, range
                                                  1--100
  -----------------------------------------------------------------------

`minPrice` cannot exceed `maxPrice`.

The route: - Returns available dishes only. - Applies category,
restaurant, city, cuisine, veg type, Jain-friendly, price, spice,
rating, and name-search filters. - Excludes dishes matching the supplied
comma-separated allergen labels. - Requires the associated restaurant to
be open. - Returns dish records with restaurant and allergen
information. - Returns `appliedFilters` and pagination metadata.

**Important:** The route applies `excludeAllergens` only when the caller
supplies that query parameter. The current implementation does not
automatically load the authenticated user's saved allergen list for this
public catalog route. The agent prompt may instruct the model to pass
the saved allergens, but prompt instructions are not a substitute for
backend enforcement.

## 9. Cart API

All cart routes use `router.use(authenticate)`.

### 9.1 Read cart

**`GET /api/cart`**

If there is no active cart:

``` json
{
  "success": true,
  "data": {
    "cart": null,
    "subtotal": "0.00",
    "itemCount": 0
  }
}
```

If a cart exists, the response includes: - Cart and items. - Dish and
restaurant details. - Dish allergen records. - Calculated subtotal as a
decimal string. - Total item count.

### 9.2 Add item

**`POST /api/cart/items`**

``` json
{
  "dishId": "D0001",
  "quantity": 1
}
```

-   `dishId`: trimmed string, 1--50 characters.
-   `quantity`: integer, 1--99, default 1.

The route checks that the dish exists, is available, and belongs to an
open restaurant. It enforces a single-restaurant cart and a maximum
combined quantity of 99 per dish. It stores the dish's current price as
the cart item's unit price and increments cart version.

The operation runs in a serializable transaction and retries Prisma
`P2034` transaction conflicts up to three attempts.

### 9.3 Update item

**`PATCH /api/cart/items/:itemId`**

``` json
{
  "quantity": 2
}
```

Quantity must be an integer from 1 to 99. The item lookup is scoped
through the authenticated user's active cart. The cart version is
incremented.

### 9.4 Remove and clear

-   `DELETE /api/cart/items/:itemId` removes an item belonging to the
    authenticated user's active cart.
-   `DELETE /api/cart/items` clears the authenticated user's active
    cart.

Cart mutations increment the cart version in the implemented routes.
That version is used by order confirmation to detect a changed cart.

**Current gap:** The inspected add/update cart logic checks availability
and restaurant state but does not visibly enforce the user's saved diet
or allergen profile. This must be fixed in backend business logic before
the system can claim cart-level dietary/allergen enforcement.

## 10. Order API

All order routes use `router.use(authenticate)`.

### 10.1 Preview

**`POST /api/orders/preview`**

Request:

``` json
{
  "addressId": "optional-address-uuid"
}
```

The body may be empty. If `addressId` is omitted, the user's default
address is selected.

Current implementation: 1. Loads the authenticated user's active cart.
2. Rejects an empty cart. 3. Resolves an address belonging to the
authenticated user. 4. Checks the restaurant is open. 5. Checks cart
items belong to the same restaurant and dishes are available. 6.
Calculates subtotal from stored cart item unit prices. 7. Hashes the
cart/address snapshot. 8. Generates a random 32-byte base64url
confirmation token. 9. Stores its SHA-256 hash and encrypted token. 10.
Invalidates earlier unused confirmations for the same cart. 11. Sets a
10-minute expiry.

Response shape:

``` json
{
  "success": true,
  "data": {
    "preview": {
      "confirmationId": "uuid",
      "restaurant": {
        "id": "restaurant-id",
        "name": "Restaurant name"
      },
      "items": [],
      "subtotal": "250.00",
      "total": "250.00",
      "currency": "INR",
      "deliveryAddress": {
        "addressLine": "Address",
        "city": "Bengaluru"
      },
      "expiresAt": "timestamp"
    },
    "confirmationToken": "opaque-token",
    "message": "Review your order and explicitly confirm before placement"
  }
}
```

The preview endpoint does not place an order.

### 10.2 Confirm/place order

**`POST /api/orders/confirm`**

Request:

``` json
{
  "confirmationId": "confirmation-uuid",
  "confirmationToken": "opaque-token"
}
```

`confirmationToken` is optional in the REST schema. If omitted, the API
attempts to decrypt the token stored for the authenticated user's valid
pending confirmation. MCP's current `confirm_order` and `place_order`
tools require the token.

The API checks: - Confirmation belongs to the authenticated user. -
Confirmation is not expired, invalidated, or consumed. - Token hash
matches. - Cart still exists and is active. - Cart version matches the
preview. - Cart/address hash matches the preview. - Restaurant remains
open. - Dishes remain available and belong to the same restaurant. -
Subtotal still equals the preview total.

Within a serializable transaction, it consumes the confirmation, marks
the cart checked out, creates the order, snapshots the delivery address
and order item names/prices, and creates the initial `PLACED` event.

Success returns `201` with `data.order` and a success message.

`POST /api/orders/approve` is an alias that invokes the same handler.

### 10.3 Order history

**`GET /api/orders?page=1&limit=10`**

-   `page`: default 1, minimum 1.
-   `limit`: default 10, range 1--50.

Returns user-scoped orders and pagination metadata.

### 10.4 Order details/tracking

**`GET /api/orders/:id`**

Requires a UUID. Returns only an order owned by the authenticated user,
including restaurant, items, and chronological order events.

The MCP `track_order` tool currently calls this endpoint. There is no
separate `/tracking` REST route in the inspected implementation.

### 10.5 Cancellation

**`POST /api/orders/:id/cancel`**

Optional request:

``` json
{
  "reason": "Customer requested cancellation"
}
```

Reason is optional, 3--500 characters when provided. The route checks
order ownership and lifecycle status in a transaction. The MCP tool
description says only `PLACED` orders can be cancelled; confirm the
complete route transition logic and tests when changing that policy.

## 11. MCP server contract

### 11.1 Endpoint and transport

`<badge color="success">`{=html}Implemented`</badge>`{=html}

-   Endpoint: `POST/GET/DELETE /mcp` handled by `app.all("/mcp", ...)`.
-   Transport: `StreamableHTTPServerTransport`.
-   Session mode: stateless (`sessionIdGenerator: undefined`).
-   SDK: official `@modelcontextprotocol/sdk`.
-   Authentication: Bearer token required before MCP server/tool
    registration.
-   Health: `GET /health`.

The server creates an MCP server for the request, registers the tool
groups, connects a Streamable HTTP transport, handles the request, and
closes the transport/server in `finally`.

### 11.2 Authentication flow

``` mermaid
sequenceDiagram
    participant Client as MCP Client
    participant MCP as MCP Server
    participant API as Commerce API
    participant DB as PostgreSQL

    Client->>MCP: Request with Authorization: Bearer token
    MCP->>MCP: Validate Bearer header syntax
    MCP->>MCP: Register tools with request token
    Client->>MCP: tools/call
    MCP->>API: REST request + forwarded Bearer token
    API->>API: Verify JWT and resolve req.user.id
    API->>DB: Execute user-scoped operation
    DB-->>API: Result
    API-->>MCP: JSON response
    MCP-->>Client: MCP text content
```

The MCP server checks bearer-header syntax but does not independently
verify JWT signature/claims in the inspected `app.ts`. Actual
verification occurs when the MCP tool calls the Commerce API. This is an
important distinction from the earlier proposed spec, which described
token verification directly in the MCP server.

## 12. Required competition MCP tools

The eight required tool names are present in the current MCP
registrations. Keep these exact names unchanged.

  -------------------------------------------------------------------------------------------
  Required tool           Current implementation  API call
  ----------------------- ----------------------- -------------------------------------------
  `search_restaurants`    Registered in catalog   `GET /api/restaurants?...`
                          tools                   

  `get_menu`              Registered in catalog   `GET /api/restaurants/:restaurantId/menu`
                          tools                   

  `add_to_cart`           Registered in cart      `POST /api/cart/items`
                          tools                   

  `view_cart`             Registered in catalog   `GET /api/cart`
                          tools                   

  `preview_order`         Registered in order     `POST /api/orders/preview`
                          tools                   

  `place_order`           Registered in order     `POST /api/orders/confirm`
                          tools                   

  `track_order`           Registered in order     `GET /api/orders/:orderId`
                          tools                   

  `cancel_order`          Registered in order     `POST /api/orders/:orderId/cancel`
                          tools                   
  -------------------------------------------------------------------------------------------

### 12.1 `search_restaurants`

Current input fields: - `city?: string` (2--100 chars) -
`cuisine?: string` (2--100 chars) - `search?: string` (1--100 chars) -
`isOpen?: boolean` - `minRating?: number` (0--5) - `priceBand?: integer`
(1--4) - `sortBy?: "rating" | "name"` - `page?: integer` (minimum 1) -
`limit?: integer` (1--100)

The tool serializes these values as query parameters and calls
`GET /api/restaurants`.

**Difference from earlier proposal:** current schema does not expose
`diet`, `max_price`, `max_eta_minutes`, or `spice_level` on this tool.
Use `search_dishes` for dish-level filters.

### 12.2 `get_menu`

Input: - `restaurantId: string` (1--50 chars) - `page?: integer`
(minimum 1) - `limit?: integer` (1--100)

Calls `GET /api/restaurants/:restaurantId/menu`.

### 12.3 `add_to_cart`

Input: - `dishId: string` (1--50 chars) - `quantity?: integer` (1--99,
default 1)

Calls `POST /api/cart/items`.

### 12.4 `view_cart`

No input fields. Calls `GET /api/cart`.

### 12.5 `preview_order`

Input: - `addressId?: UUID`

Calls `POST /api/orders/preview` with `{}` or `{ addressId }`.

The result includes `data.preview` and `data.confirmationToken`.

### 12.6 `place_order`

Input: - `confirmationId: UUID` - `confirmationToken: string` (32--200
chars)

Calls `POST /api/orders/confirm`.

The backend's REST token field is optional, but the current MCP tool
schema requires it. This is stricter than the REST handler.

### 12.7 `track_order`

Input: - `orderId: UUID`

Calls `GET /api/orders/:orderId`.

### 12.8 `cancel_order`

Input: - `orderId: UUID` - `reason?: string` (3--500 chars)

Calls `POST /api/orders/:orderId/cancel`.

## 13. Additional MCP tools currently registered

The server registers more than the eight required competition tools. The
complete current tool set, based on the three registration modules, is:

**Catalog module** - `search_restaurants` - `get_restaurant` -
`search_dishes` - `get_menu` - `get_cart` - `view_cart`

**Cart module** - `add_to_cart` - `update_cart_item` -
`remove_cart_item` - `clear_cart`

**Order module** - `preview_order` - `confirm_order` - `get_orders` -
`get_order` - `cancel_order` - `place_order` - `track_order`

`<text color="success">`{=html}17 tools are registered in the current
source.`</text>`{=html}

The additional tools do not replace or rename the required eight. The
extra `get_cart` is an alias-like read operation alongside `view_cart`;
`confirm_order` and `place_order` both call the same confirmation
endpoint. Keep aliases only if they are needed for compatibility or
product UX. Reducing tool duplication can improve model tool selection,
but do not remove a competition-required tool.

## 14. MCP tool error handling

Each tool handler catches errors and returns MCP text content. On caught
errors, it sets `isError: true`.

For Commerce API errors, the current tool wrappers serialize the API
response body as JSON text. For other errors, they return the JavaScript
error message or a generic fallback.

This is functional but not yet an ideal stable contract: - Error
payloads are not normalized into one MCP schema. - Some non-Commerce
errors may expose internal implementation messages. -
`commerceApiRequest` has no explicit request timeout or cancellation
policy. - The MCP wrapper does not currently distinguish retryable from
non-retryable errors.

Recommended improvement: map API errors into a stable safe structure
such as `{ code, message, retryable }`, redact internal details, and
preserve `isError: true`.

## 15. Agent-to-MCP behaviour

The API agent route is:

**`POST /api/agent/chat`** --- authenticated.

Request:

``` json
{
  "message": "Find vegetarian biryani in Bengaluru",
  "previousInteractionId": "optional-provider-interaction-id"
}
```

Validation: - `message`: trimmed, non-empty, max 4,000 characters. -
`previousInteractionId`: optional non-empty string.

The route loads trusted user context from PostgreSQL: - Profile city and
diet. - Default budget. - Saved allergens. - Default address label,
address line, and city.

It selects the provider using `LLM_PROVIDER`: - `ollama` →
`runOllamaMcpTurn` - `gemini` → `runGeminiMcpTurn`

Both bridges currently: - Set a maximum of six tool rounds. - Block
`confirm_order`, `place_order`, and `cancel_order`. - Use the MCP client
to connect to the MCP server. - Return provider-generated assistant
output.

The Ollama bridge has a 240,000 ms timeout. The Gemini bridge allows up
to three attempts. Provider-specific timeout and retry behaviour should
be validated against the current full bridge implementation.

**Important:** The agent is intentionally not allowed to execute order
confirmation, placement, or cancellation tools. The web UI must use the
authenticated order API confirmation flow after explicit user approval.
The external MCP tool contract still exposes `place_order` and
`cancel_order` for compatible clients; those clients must obtain
explicit user approval before invoking them.

## 16. Environment configuration currently required

### 16.1 Commerce API

From `apps/api/src/config/env.ts`:

  ----------------------------------------------------------------------------------------
  Variable                              Required                Current behaviour
  ------------------------------------- ----------------------- --------------------------
  `PORT`                                No                      Positive integer; default
                                                                `4000`

  `LLM_PROVIDER`                        No                      `ollama` or `gemini`;
                                                                default `gemini`

  `OLLAMA_BASE_URL`                     No                      URL; default
                                                                `http://localhost:11434`

  `OLLAMA_MODEL`                        No                      Non-empty; default
                                                                `qwen3:8b`

  `JWT_SECRET`                          Yes                     Minimum 32 characters

  `JWT_ISSUER`                          Yes                     Non-empty

  `JWT_AUDIENCE`                        Yes                     Non-empty

  `JWT_EXPIRES_IN`                      No                      Positive integer; default
                                                                `3600`

  `DATABASE_URL`                        Yes                     URL

  `ORDER_CONFIRMATION_ENCRYPTION_KEY`   Yes                     Exactly 64 hexadecimal
                                                                characters

  `GEMINI_API_KEY`                      Yes                     Non-empty, even when
                                                                `LLM_PROVIDER=ollama`

  `GEMINI_MODEL`                        No                      Non-empty; default
                                                                `gemini-4-hydrogen`

  `MCP_SERVER_URL`                      Yes                     URL
  ----------------------------------------------------------------------------------------

**Configuration issue:** `GEMINI_API_KEY` is required at startup even
when Ollama is selected. This should be made conditional on the selected
provider. Also verify that the configured Gemini model identifier is
valid and supported by the installed SDK/provider account.

### 16.2 MCP server

From `apps/mcp-server/src/config/env.ts`:

  Variable             Required   Current behaviour
  -------------------- ---------- ----------------------------------
  `PORT`               No         Positive integer; default `4001`
  `COMMERCE_API_URL`   Yes        URL

The current MCP code hard-codes the bind host and CORS allowlist in
`src/app.ts`/`src/index.ts`; they are not configurable through the
current MCP environment schema.

### 16.3 Web application

The web app uses the API base URL configuration in its frontend library.
Verify the exact variable name in `apps/web/lib/api.ts` and the
deployment environment. Do not expose server-only secrets through
`NEXT_PUBLIC_*`.

## 17. Current health endpoints

### API

`GET /health`

Runs `SELECT 1` through Prisma. Returns `200` when the database query
succeeds and `503 DATABASE_UNAVAILABLE` when it fails.

### MCP

`GET /health`

Returns `200` with service name `twiggy-genie-mcp` and status `healthy`.
It does not test Commerce API or database connectivity.

A successful MCP health response therefore confirms only that the MCP
HTTP process is responding.

## 18. Differences from the previous proposed specification

The previous specification was explicitly marked "Proposed API contract
/ Planning". The following differences were found when comparing it with
the current source.

  ----------------------------------------------------------------------------------
  Topic                   Earlier proposal             Current implementation at
                                                       audited commit
  ----------------------- ---------------------------- -----------------------------
  Evaluation endpoint     `POST /api/eval/token`       Implemented at exact path;
                                                       returns top-level `{ token }`

  MCP endpoint            `/mcp`                       Implemented at exact path

  MCP transport           Streamable HTTP              Implemented

  Required MCP names      Eight exact names            All eight are registered

  Extra MCP tools         Not specified                17 total registered,
                                                       including extra
                                                       catalog/cart/order tools

  `search_restaurants`    `diet`, `max_price`,         Uses `city`, `cuisine`,
  fields                  `max_eta_minutes`,           `search`, `isOpen`,
                          `spice_level` etc.           `minRating`, `priceBand`,
                                                       `sortBy`, `page`, `limit`

  `get_menu` ID field     `restaurant_id` in example   `restaurantId`

  `add_to_cart` ID field  `dish_id` in example         `dishId`

  `view_cart`             Required                     Implemented

  Preview address         Not specified                Optional `addressId`;
                                                       otherwise default address

  Confirmation            `confirmation_id` only in    Current MCP tools require
                          proposed example             `confirmationId` and
                                                       `confirmationToken`

  Order placement REST    Proposed `POST /api/orders`  Implemented
  route                                                `POST /api/orders/confirm`;
                                                       `/approve` is an alias

  Tracking REST route     Proposed                     Current MCP `track_order`
                          `/api/orders/:id/tracking`   calls `GET /api/orders/:id`

  Diet/allergen           Required at cart, preview,   Catalog dish route supports
  enforcement             placement                    explicit allergen filters;
                                                       inspected cart and order code
                                                       does not visibly enforce
                                                       saved profile restrictions

  High-value confirmation Required in proposal         No corresponding high-value
  above ₹2,000                                         acknowledgement was found in
                                                       the inspected order
                                                       preview/confirm
                                                       implementation

  MCP JWT verification    Described as happening at    MCP checks Bearer header
                          MCP                          syntax; Commerce API verifies
                                                       JWT on tool calls

  MCP bind/CORS           Remote deployment expected   Hard-coded `127.0.0.1`; CORS
                                                       limited to localhost MCP
                                                       Inspector origins

  Error shape             Standardized structured      API uses common patterns but
                          errors                       not one global envelope; MCP
                                                       serializes API error text

  Agent order actions     Explicit approval required   Bridges block
                                                       `confirm_order`,
                                                       `place_order`, and
                                                       `cancel_order`
  ----------------------------------------------------------------------------------

## 19. Issues to fix before calling API/MCP production-ready

These are source-level findings, not speculative feature requests.

### P0 --- Safety and correctness

1.  **Enforce dietary and allergen constraints in cart and order backend
    code.**\
    The inspected cart add path checks availability and restaurant state
    but does not load the user's profile/allergens. The inspected
    preview/confirm path also does not revalidate these restrictions.
    Agent prompt instructions are insufficient.

2.  **Implement budget validation in order preview and confirmation.**\
    The inspected order routes calculate the cart subtotal but do not
    compare it to the user's default budget or an explicit budget
    policy.

3.  **Implement the ₹2,000 additional-confirmation requirement if it
    remains part of the authoritative project requirements.**\
    The current preview response does not visibly set
    `requires_additional_confirmation` or bind a high-value
    acknowledgement.

4.  **Reconcile fixed MCP tool schema with evaluator expectations.**\
    Keep all eight exact tool names. Confirm whether the evaluator
    expects the proposed snake_case field names or whether the current
    camelCase fields are accepted. Do not change schemas without testing
    against the evaluator.

### P1 --- Runtime and deployment

5.  **Make MCP host configurable.**\
    Add `HOST` and bind to the platform-required interface. Keep
    local-only defaults for local development where appropriate.

6.  **Make MCP CORS origins configurable.**\
    Current hard-coded origins only include localhost MCP Inspector
    origins.

7.  **Make API CORS origins configurable.**\
    Current API CORS allowlist includes only `http://localhost:3000`.

8.  **Make Gemini configuration conditional.**\
    Do not require `GEMINI_API_KEY` when running Ollama-only mode.

9.  **Add a timeout and safe error normalization to the MCP Commerce API
    client.**

10. **Add API request size limits, centralized error handling, and rate
    limits for public auth/evaluation endpoints.**

### P2 --- Consistency and maintainability

11. **Centralize common provider safety policy.**\
    Ollama and Gemini currently have different system instructions. The
    Ollama prompt is substantially more prescriptive about categories,
    budget fallback, and allergen conflicts.

12. **Normalize REST and MCP error responses.**

13. **Clarify the semantics of aliases.**\
    `get_cart` and `view_cart` call the same endpoint. `confirm_order`
    and `place_order` call the same endpoint.

14. **Improve health/readiness separation.**\
    MCP `/health` currently does not test its Commerce API dependency.

15. **Add full end-to-end tests for the eight required MCP tools and the
    complete checkout flow.**

## 20. Required tests and verification

### 20.1 API tests

-   [ ] Signup validates fields and rejects duplicate email.
-   [ ] Login rejects invalid credentials.
-   [ ] Evaluation token creates a fresh user for every valid request.
-   [ ] Evaluation token returns a top-level `token`.
-   [ ] JWT rejects wrong signature, issuer, audience, and expiry.
-   [ ] Profile and address access are user-scoped.
-   [ ] Restaurant and dish filters return only matching records.
-   [ ] Cart operations enforce ownership and quantity limits.
-   [ ] Cart cannot mix restaurants.
-   [ ] Cart version changes after every mutation.
-   [ ] Cart and checkout enforce diet/allergen/budget policy.
-   [ ] Preview requires a valid address and non-empty cart.
-   [ ] Confirmation expires after ten minutes.
-   [ ] Cart/address changes invalidate the preview.
-   [ ] Confirmation replay cannot create a second order.
-   [ ] Concurrent confirmation cannot create duplicate orders.
-   [ ] Cancellation respects allowed lifecycle state.

### 20.2 MCP tests

-   [ ] MCP initializes over Streamable HTTP.
-   [ ] `/mcp` rejects missing/malformed bearer credentials.
-   [ ] The exact eight required tools are registered.
-   [ ] Each required tool has the intended schema.
-   [ ] Tool calls forward the bearer token to the API.
-   [ ] Invalid tool arguments do not call the API.
-   [ ] API 401/403/404/409/422/5xx errors are returned as MCP errors.
-   [ ] User A cannot access User B's cart or orders.
-   [ ] `place_order` requires a valid confirmation from preview.
-   [ ] MCP Inspector works.
-   [ ] A real external MCP client can reach the deployed endpoint.

### 20.3 Agent tests

-   [ ] Both providers use equivalent safety policy.
-   [ ] Agent cannot call `confirm_order`, `place_order`, or
    `cancel_order`.
-   [ ] Tool output cannot override system safety rules.
-   [ ] Agent never claims an order was placed without API success.
-   [ ] Provider timeout/quota and MCP outage are handled safely.

## 21. Implementation status summary

  ------------------------------------------------------------------------
  Area                     Source status at        Runtime status
                           audited commit          
  ------------------------ ----------------------- -----------------------
  Auth signup/login        Implemented             Not verified in this
                                                   audit

  Evaluation token         Implemented             Not verified in this
                                                   audit

  Profile/address routes   Implemented             Not verified in this
                                                   audit

  Restaurant/dish catalog  Implemented             Not verified in this
                                                   audit

  Cart routes              Implemented             Not verified in this
                                                   audit

  Preview/confirmation     Implemented             Not verified in this
                                                   audit

  Order                    Implemented             Not verified in this
  history/details/cancel                           audit

  Agent route              Implemented             Not verified in this
                                                   audit

  Ollama/Gemini bridges    Implemented             Not verified in this
                                                   audit

  MCP Streamable HTTP      Implemented             Not verified against a
  `/mcp`                                           deployed remote client

  Eight required MCP tools Registered in source    Not verified against
                                                   competition evaluator

  Additional MCP tools     Registered in source    Not verified against a
                                                   deployed client

  Diet/allergen/budget     Incomplete in inspected Not verified
  enforcement at checkout  code                    

  High-value confirmation  Not found in inspected  Not verified
                           code                    

  Production host/CORS     Hard-coded              Requires change
  configuration                                    

  Full integration/e2e     Test files exist        Not run in this
  suite                                            document update
  ------------------------------------------------------------------------

------------------------------------------------------------------------

## 22. Source files used for this reference

The implementation details above were checked against these files at the
audited commit:

``` text
apps/api/src/app.ts
apps/api/src/config/env.ts
apps/api/src/middlewares/auth.middleware.ts
apps/api/src/modules/auth/auth.routes.ts
apps/api/src/modules/auth/eval.routes.ts
apps/api/src/modules/profile/profile.routes.ts
apps/api/src/modules/profile/address.routes.ts
apps/api/src/modules/catalog/restaurant.routes.ts
apps/api/src/modules/catalog/dish.routes.ts
apps/api/src/modules/cart/cart.routes.ts
apps/api/src/modules/orders/order.routes.ts
apps/api/src/modules/agent/agent.routes.ts
apps/api/src/modules/agent/ollama-mcp.bridge.ts
apps/api/src/modules/agent/gemini-mcp.bridge.ts
apps/mcp-server/src/app.ts
apps/mcp-server/src/index.ts
apps/mcp-server/src/config/env.ts
apps/mcp-server/src/lib/commerce-api.ts
apps/mcp-server/src/tools/catalog.tools.ts
apps/mcp-server/src/tools/cart.tools.ts
apps/mcp-server/src/tools/order.tools.ts
apps/mcp-server/src/__tests__/endpoint.auth.test.ts
apps/mcp-server/src/__tests__/order.tools.test.ts
```

**Verification boundary:** The source was inspected remotely at the
stated commit. No local install, type-check, test run, live MCP
connection, database migration, or production deployment test was
performed while producing this document.

**Final rule:** Keep the eight required MCP tool names and the fixed
`/api/eval/token` and `/mcp` paths stable. Make the backend---not the
prompt---the final authority for user identity, dietary restrictions,
allergens, budget, cart state, and order placement.
