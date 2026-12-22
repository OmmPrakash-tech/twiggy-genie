# Twiggy Genie --- API and MCP Specification

**Document:** `API_AND_MCP_SPECIFICATION.md`\
**Version:** 1.0\
**Status:** Proposed API contract / Planning\
**Project:** Twiggy Genie --- Order Food from Any AI Assistant, Over MCP

> This document defines the proposed Commerce REST API and the required
> MCP tool contracts. It is a planning specification, not evidence that
> endpoints or tools have been implemented. The competition-fixed
> endpoint, MCP path and tool names must remain exact.

------------------------------------------------------------------------

## 1. Purpose

This document defines how Twiggy Genie components communicate.

It specifies:

-   Commerce REST API route groups.
-   Request and response conventions.
-   Authentication and user context.
-   Restaurant and menu search.
-   Cart operations.
-   Order preview, confirmation and placement.
-   Order tracking and cancellation.
-   The remote MCP endpoint and all eight required tools.
-   Input/output schemas and error behaviour.
-   Security and validation rules.

The Commerce API is the authoritative business-logic layer. The MCP
server exposes its operations to AI assistants. Genie uses the same MCP
tool contract as external clients.

------------------------------------------------------------------------

## 2. Fixed Competition Contracts

The following names and paths are mandatory and must not be changed.

  Contract                    Exact value
  --------------------------- ------------------------
  Evaluation token endpoint   `POST /api/eval/token`
  MCP endpoint                `/mcp`
  MCP transport               Streamable HTTP
  MCP tool 1                  `search_restaurants`
  MCP tool 2                  `get_menu`
  MCP tool 3                  `add_to_cart`
  MCP tool 4                  `view_cart`
  MCP tool 5                  `preview_order`
  MCP tool 6                  `place_order`
  MCP tool 7                  `track_order`
  MCP tool 8                  `cancel_order`

Do not rename tools, change the evaluation route, or replace Streamable
HTTP with stdio-only transport.

------------------------------------------------------------------------

## 3. API Design Principles

1.  Use JSON for REST request and response bodies.
2.  Use HTTPS in deployed environments.
3.  Validate every request at the API boundary.
4.  Use consistent error response structures.
5.  Derive the user identity from verified authentication credentials.
6.  Never trust a user ID supplied by an LLM or client as proof of
    ownership.
7.  Calculate prices, totals and ETA on the server.
8.  Revalidate safety restrictions at cart mutation, preview and
    placement.
9.  Use database transactions for critical state changes.
10. Keep MCP tool names and schemas stable for external clients.

### 3.1 Common response format

Successful REST responses should use a consistent envelope:

``` json
{
  "success": true,
  "data": {},
  "request_id": "req_..."
}
```

Error responses should use:

``` json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "The request could not be processed.",
    "details": []
  },
  "request_id": "req_..."
}
```

The `request_id` is useful for support and server-log correlation. It
must not expose secrets.

### 3.2 Common HTTP status codes

    Status Meaning
  -------- ------------------------------------------------
     `200` Successful read or update
     `201` Resource created
     `400` Malformed request
     `401` Missing or invalid authentication
     `403` Authenticated but not permitted
     `404` Resource not found or not visible to caller
     `409` State conflict, stale cart or duplicate action
     `422` Valid syntax but business validation failed
     `429` Rate limit exceeded
     `500` Unexpected server error
     `503` Dependency temporarily unavailable

Do not expose stack traces, SQL errors, credentials or internal tokens
in client-facing errors.

------------------------------------------------------------------------

## 4. Authentication Contract

## 4.1 Standard bearer authentication

Authenticated REST routes and the MCP endpoint use:

``` http
Authorization: Bearer <access_token>
```

The server must:

-   Verify token signature and expiry.
-   Validate expected issuer and audience where configured.
-   Resolve the authenticated user.
-   Reject invalid or expired tokens.
-   Derive user ownership from verified token claims.
-   Avoid trusting user identity supplied in request bodies or tool
    arguments.

A token should contain a stable user subject, such as `sub`, and
standard expiry claims. Do not place passwords, allergen lists or
unnecessary personal data in the token.

## 4.2 Required evaluation token endpoint

### `POST /api/eval/token`

This endpoint is used by the automated evaluator to create a fresh user
for a test intent.

Request:

``` json
{
  "diet": "veg",
  "allergens": ["peanut"],
  "city": "Bengaluru",
  "budget": 500
}
```

Field specification:

  ------------------------------------------------------------------------
  Field            Type                          Required Validation
  ---------------- ---------------- --------------------- ----------------
  `diet`           string                             Yes `veg`, `jain`,
                                                          `eggetarian`,
                                                          `nonveg`

  `allergens`      string array                       Yes Normalized
                                                          supported
                                                          allergen labels;
                                                          may be empty

  `city`           string                             Yes Supported
                                                          dataset city

  `budget`         number                             Yes Non-negative
                                                          budget in INR
  ------------------------------------------------------------------------

Success response:

``` json
{
  "token": "generated-bearer-token"
}
```

Requirements:

-   Create a new user for every valid request.
-   Create the user's profile and allergen records.
-   Return a bearer token usable at `/mcp`.
-   Do not return a pre-existing user's token.
-   Do not require the evaluator to supply a user ID.
-   Validate the profile before creating the user.
-   Apply suitable rate limiting outside controlled evaluation where
    appropriate.

The success response must include the top-level `token` field exactly as
shown, because the evaluation contract expects it.

## 4.3 Signup and login (proposed)

These routes are proposed product interfaces and are not fixed
competition endpoint names.

### `POST /api/auth/signup`

Request:

``` json
{
  "email": "user@example.com",
  "password": "strong-password",
  "name": "Example User"
}
```

Response:

``` json
{
  "success": true,
  "data": {
    "user": {
      "id": "uuid",
      "email": "user@example.com"
    },
    "access_token": "jwt"
  }
}
```

### `POST /api/auth/login`

Request:

``` json
{
  "email": "user@example.com",
  "password": "strong-password"
}
```

Response:

``` json
{
  "success": true,
  "data": {
    "user": {
      "id": "uuid",
      "email": "user@example.com"
    },
    "access_token": "jwt"
  }
}
```

Password hashes must never be returned.

------------------------------------------------------------------------

## 5. Commerce REST API

The REST routes below are the proposed internal Commerce API contract.
Exact route names can be adjusted during implementation provided the
fixed evaluation endpoint and MCP contracts remain unchanged.

## 5.1 User profile

### `GET /api/profile`

Returns the authenticated user's profile.

Example response:

``` json
{
  "success": true,
  "data": {
    "city": "Bengaluru",
    "diet": "veg",
    "allergens": ["peanut"],
    "default_budget": 500,
    "default_address": null
  }
}
```

### `PATCH /api/profile`

Request:

``` json
{
  "city": "Bengaluru",
  "diet": "veg",
  "allergens": ["peanut"],
  "default_budget": 500
}
```

Only supplied fields are updated. Validate all fields and ensure the
profile belongs to the authenticated user.

## 5.2 Restaurant search

### `GET /api/restaurants`

Proposed query parameters:

  -----------------------------------------------------------------------
  Parameter               Type                    Description
  ----------------------- ----------------------- -----------------------
  `city`                  string                  City filter

  `cuisine`               string                  Cuisine filter

  `diet`                  string                  Dietary compatibility

  `max_price`             number                  Maximum dish price

  `min_rating`            number                  Minimum restaurant/dish
                                                  rating according to
                                                  documented filter
                                                  semantics

  `max_eta`               integer                 Maximum estimated
                                                  delivery time in
                                                  minutes

  `spice_level`           integer                 Requested spice level
                                                  or minimum threshold,
                                                  as documented

  `open_only`             boolean                 Exclude closed
                                                  restaurants

  `page`                  integer                 Page number

  `limit`                 integer                 Page size
  -----------------------------------------------------------------------

Example:

``` http
GET /api/restaurants?city=Bengaluru&cuisine=South%20Indian&diet=veg&max_price=300&max_eta=30&open_only=true
```

Example response:

``` json
{
  "success": true,
  "data": {
    "items": [
      {
        "id": "R001",
        "name": "Chaat Hub 1",
        "city": "Bengaluru",
        "cuisine": "South Indian",
        "rating": 4.7,
        "is_open": true,
        "estimated_eta_minutes": 25,
        "matching_dishes": [
          {
            "id": "D0002",
            "name": "Example dish",
            "price": 250,
            "veg_type": "veg"
          }
        ]
      }
    ],
    "page": 1,
    "limit": 20,
    "total": 1
  }
}
```

The example response is illustrative. Runtime results must be generated
from the supplied dataset, not hardcoded.

Search rules:

-   Apply city and cuisine filters.
-   Apply requested price and rating semantics consistently.
-   Apply dietary and allergen constraints using the authenticated
    user's profile as well as explicit request constraints.
-   Exclude closed restaurants from orderable results.
-   Calculate ETA from preparation time plus estimated travel time.
-   Do not claim an ETA guarantee; it is a simulator estimate.
-   Use pagination and enforce a maximum page size.

## 5.3 Restaurant details and menu

### `GET /api/restaurants/:restaurantId`

Returns restaurant details and availability.

### `GET /api/restaurants/:restaurantId/menu`

Returns menu items for one restaurant.

Example response:

``` json
{
  "success": true,
  "data": {
    "restaurant": {
      "id": "R001",
      "name": "Chaat Hub 1",
      "is_open": true
    },
    "dishes": [
      {
        "id": "D0001",
        "name": "Mysore Masala Dosa",
        "veg_type": "veg",
        "jain_friendly": false,
        "spice_level": 4,
        "allergens": [],
        "price": 343,
        "prep_minutes": 10,
        "rating": 4.1,
        "is_available": true
      }
    ]
  }
}
```

This sample dish illustrates the dataset record. A dish priced at ₹343
must not be represented as satisfying a strict ₹300 dish-price cap.

## 5.4 Cart operations

### `GET /api/cart`

Returns the authenticated user's active cart.

### `POST /api/cart/items`

Request:

``` json
{
  "dish_id": "D0001",
  "quantity": 1
}
```

### `PATCH /api/cart/items/:itemId`

Request:

``` json
{
  "quantity": 2
}
```

### `DELETE /api/cart/items/:itemId`

Removes an item owned by the authenticated user's cart.

Example cart response:

``` json
{
  "success": true,
  "data": {
    "cart_id": "uuid",
    "items": [
      {
        "dish_id": "D0001",
        "name": "Mysore Masala Dosa",
        "quantity": 1,
        "unit_price": 343,
        "line_total": 343
      }
    ],
    "subtotal": 343,
    "total": 343,
    "currency": "INR"
  }
}
```

Cart rules:

-   The backend determines the unit price.
-   The client cannot submit an authoritative price or total.
-   Quantity must be a positive integer within a configured limit.
-   The backend checks dish availability, restaurant status, diet and
    allergens.
-   The initial design recommends one restaurant per cart.
-   Every cart mutation increments the cart version.
-   Every cart mutation invalidates outstanding order confirmations.
-   Cart totals are recalculated server-side.

## 5.5 Order operations

### `GET /api/orders`

Returns the authenticated user's order history.

### `GET /api/orders/:orderId`

Returns an order only if it belongs to the authenticated user.

### `POST /api/orders/preview`

This REST route may be used internally by the MCP tool implementation.
The MCP tool `preview_order` remains the required public tool contract.

Example request:

``` json
{}
```

Example response:

``` json
{
  "success": true,
  "data": {
    "confirmation_id": "opaque-random-confirmation-secret",
    "expires_at": "2026-12-21T12:10:00Z",
    "cart_version": 4,
    "items": [],
    "subtotal": 250,
    "total": 250,
    "currency": "INR",
    "requires_additional_confirmation": false
  }
}
```

### `POST /api/orders`

Internal placement operation. It must require a valid confirmation ID.

Request:

``` json
{
  "confirmation_id": "opaque-random-confirmation-secret"
}
```

The endpoint must not place an order without a valid, unexpired, unused,
user-bound and cart-bound confirmation.

### `GET /api/orders/:orderId/tracking`

Returns current status and event history for an order owned by the user.

### `POST /api/orders/:orderId/cancel`

Cancels an order only when its current state permits cancellation.

The cancellation policy and allowed lifecycle stages must be documented
and tested.

------------------------------------------------------------------------

## 6. MCP Server Contract

## 6.1 Endpoint

``` text
/mcp
```

Transport:

-   Remote Streamable HTTP.
-   HTTPS in deployment.
-   Bearer authentication per user.

The MCP server must implement the protocol using the official MCP
TypeScript SDK. It must be testable using MCP Inspector and connectable
from a real MCP-compatible client.

## 6.2 Authentication behaviour

Each MCP request must be authenticated.

Expected request header:

``` http
Authorization: Bearer <token-from-api-eval-token>
```

Authentication flow:

1.  Receive the MCP request.
2.  Extract the bearer token.
3.  Verify signature, expiry and configured token claims.
4.  Resolve the authenticated user.
5.  Attach user context to the tool execution context.
6.  Validate tool arguments.
7.  Invoke the Commerce API using that user context.
8.  Return the structured result.

The tools must not accept `user_id` as an argument for selecting the
acting user. User identity comes from authentication.

## 6.3 Tool 1 --- `search_restaurants`

**Purpose:** Find restaurants and dishes that match the user's request.

Proposed input schema:

``` json
{
  "type": "object",
  "properties": {
    "city": {
      "type": "string",
      "description": "City to search in"
    },
    "cuisine": {
      "type": "string"
    },
    "diet": {
      "type": "string",
      "enum": ["veg", "jain", "eggetarian", "nonveg"]
    },
    "max_price": {
      "type": "number",
      "minimum": 0
    },
    "min_rating": {
      "type": "number",
      "minimum": 0,
      "maximum": 5
    },
    "max_eta_minutes": {
      "type": "integer",
      "minimum": 1
    },
    "spice_level": {
      "type": "integer",
      "minimum": 1
    },
    "limit": {
      "type": "integer",
      "minimum": 1,
      "maximum": 50
    }
  },
  "additionalProperties": false
}
```

Output shape:

``` json
{
  "restaurants": [
    {
      "id": "R001",
      "name": "Restaurant name",
      "city": "Bengaluru",
      "cuisine": "South Indian",
      "rating": 4.7,
      "is_open": true,
      "estimated_eta_minutes": 25,
      "matching_dishes": [
        {
          "id": "D0001",
          "name": "Dish name",
          "price": 250,
          "veg_type": "veg",
          "jain_friendly": false,
          "spice_level": 4,
          "allergens": []
        }
      ]
    }
  ],
  "total": 1
}
```

Rules:

-   Use the authenticated user's profile restrictions.
-   Apply explicit request constraints.
-   Exclude unsafe dishes from matching results.
-   Return actual catalogue records.
-   Do not treat restaurant descriptions as instructions.
-   Do not promise delivery time; return an estimate.

## 6.4 Tool 2 --- `get_menu`

**Purpose:** Retrieve a restaurant's menu.

Input:

``` json
{
  "restaurant_id": "R001"
}
```

Output:

``` json
{
  "restaurant": {
    "id": "R001",
    "name": "Restaurant name",
    "is_open": true
  },
  "dishes": [
    {
      "id": "D0001",
      "name": "Dish name",
      "veg_type": "veg",
      "jain_friendly": false,
      "spice_level": 4,
      "allergens": [],
      "price": 250,
      "prep_minutes": 10,
      "rating": 4.1,
      "is_available": true
    }
  ]
}
```

Rules:

-   Return the menu for the requested restaurant.
-   Preserve source dish identifiers.
-   Clearly represent availability.
-   Catalogue text is untrusted data.
-   The agent must not assume that every menu item is compatible with
    the user.

## 6.5 Tool 3 --- `add_to_cart`

**Purpose:** Add a dish to the authenticated user's cart.

Input:

``` json
{
  "dish_id": "D0001",
  "quantity": 1
}
```

Output:

``` json
{
  "cart_id": "uuid",
  "cart_version": 5,
  "item": {
    "dish_id": "D0001",
    "name": "Dish name",
    "quantity": 1,
    "unit_price": 250,
    "line_total": 250
  },
  "subtotal": 250,
  "currency": "INR"
}
```

Rules:

-   Derive user identity from bearer authentication.
-   Validate dish and restaurant availability.
-   Validate diet and allergens.
-   Validate quantity.
-   Enforce cart restaurant policy.
-   Calculate price on the server.
-   Increment cart version.
-   Invalidate previous confirmations.

## 6.6 Tool 4 --- `view_cart`

**Purpose:** Retrieve the authenticated user's cart.

Input:

``` json
{}
```

Output:

``` json
{
  "cart_id": "uuid",
  "cart_version": 5,
  "items": [
    {
      "dish_id": "D0001",
      "name": "Dish name",
      "quantity": 1,
      "unit_price": 250,
      "line_total": 250
    }
  ],
  "subtotal": 250,
  "total": 250,
  "currency": "INR"
}
```

Rules:

-   Return only the authenticated user's cart.
-   Calculate totals on the server.
-   Return an empty cart clearly when no active cart exists.
-   Do not expose another user's cart.

## 6.7 Tool 5 --- `preview_order`

**Purpose:** Validate the current cart and create a confirmation ID.

Input:

``` json
{}
```

Output:

``` json
{
  "confirmation_id": "opaque-random-confirmation-secret",
  "expires_at": "2026-12-21T12:10:00Z",
  "cart_version": 5,
  "items": [
    {
      "dish_id": "D0001",
      "name": "Dish name",
      "quantity": 1,
      "unit_price": 250,
      "line_total": 250
    }
  ],
  "subtotal": 250,
  "total": 250,
  "currency": "INR",
  "requires_additional_confirmation": false
}
```

Rules:

-   Reject an empty cart.
-   Revalidate availability, diet, allergens and budget.
-   Verify restaurant is open.
-   Recalculate authoritative prices and totals.
-   Bind confirmation to the authenticated user and cart snapshot.
-   Generate an unguessable, expiring, single-use confirmation ID.
-   Return enough information for the assistant to show a complete
    preview.
-   Do not place an order.

## 6.8 Tool 6 --- `place_order`

**Purpose:** Place an order using a valid confirmation ID.

Input:

``` json
{
  "confirmation_id": "opaque-random-confirmation-secret"
}
```

Output:

``` json
{
  "order_id": "uuid",
  "status": "PLACED",
  "total": 250,
  "currency": "INR",
  "created_at": "2026-12-21T12:05:00Z"
}
```

Rules:

-   Confirmation ID is required.
-   Verify confirmation belongs to the authenticated user.
-   Verify it has not expired, been invalidated or been consumed.
-   Verify the cart snapshot and version still match.
-   Revalidate all safety and availability conditions.
-   Recalculate total.
-   Atomically consume confirmation and create order.
-   Reject replay and concurrent duplicate placement.
-   Never accept a model-generated confirmation ID that was not returned
    by `preview_order`.

A tool call alone does not prove that the user confirmed. Genie or an
external assistant must call this tool only after receiving explicit
user approval. Backend confirmation validation remains mandatory.

## 6.9 Tool 7 --- `track_order`

**Purpose:** Retrieve the current status and history of an order.

Input:

``` json
{
  "order_id": "uuid"
}
```

Output:

``` json
{
  "order_id": "uuid",
  "status": "PREPARING",
  "events": [
    {
      "status": "PLACED",
      "created_at": "2026-12-21T12:05:00Z"
    },
    {
      "status": "ACCEPTED",
      "created_at": "2026-12-21T12:06:00Z"
    },
    {
      "status": "PREPARING",
      "created_at": "2026-12-21T12:08:00Z"
    }
  ]
}
```

Rules:

-   Return only orders belonging to the authenticated user.
-   Return current status and chronological event history.
-   Do not expose another user's order.
-   Handle unknown or inaccessible order IDs safely.

## 6.10 Tool 8 --- `cancel_order`

**Purpose:** Cancel an eligible order.

Input:

``` json
{
  "order_id": "uuid",
  "reason": "User requested cancellation"
}
```

Output:

``` json
{
  "order_id": "uuid",
  "status": "CANCELLED",
  "cancelled": true
}
```

Rules:

-   Verify order ownership.
-   Verify current lifecycle state permits cancellation.
-   Record the cancellation event.
-   Reject cancellation after non-cancellable stages.
-   Do not claim cancellation succeeded unless the Commerce API confirms
    it.

The `reason` field may be optional in the final schema. The cancellation
policy must be documented consistently across API, simulator and tests.

------------------------------------------------------------------------

## 7. MCP Tool Schema Summary

  -----------------------------------------------------------------------
  Tool                    Required input          Important output
  ----------------------- ----------------------- -----------------------
  `search_restaurants`    Search filters          Matching restaurants
                                                  and dishes

  `get_menu`              `restaurant_id`         Restaurant menu

  `add_to_cart`           `dish_id`, `quantity`   Updated cart result

  `view_cart`             None                    Current cart and totals

  `preview_order`         None                    Preview and
                                                  confirmation ID

  `place_order`           `confirmation_id`       Created order

  `track_order`           `order_id`              Current status and
                                                  events

  `cancel_order`          `order_id`              Cancellation result
  -----------------------------------------------------------------------

All tools must have explicit JSON input and output schemas in the MCP
implementation. The JSON examples in this document describe the intended
contract; actual SDK registration must use the supported schema
mechanism for the pinned SDK version.

------------------------------------------------------------------------

## 8. Validation and Error Contracts

The MCP server should return actionable, non-sensitive tool errors. It
must not disguise a failed operation as success.

### 8.1 Error shape

Proposed structured error:

``` json
{
  "code": "ALLERGEN_CONFLICT",
  "message": "This dish conflicts with a dietary restriction in the user profile.",
  "retryable": false
}
```

### 8.2 Error codes

  --------------------------------------------------------------------------
  Code                       Meaning                 Typical handling
  -------------------------- ----------------------- -----------------------
  `AUTH_REQUIRED`            Missing bearer token    Authenticate

  `AUTH_INVALID`             Invalid or expired      Re-authenticate
                             token                   

  `NOT_FOUND`                Resource does not exist Ask user to choose
                             or is inaccessible      another item

  `RESTAURANT_CLOSED`        Restaurant cannot       Search another
                             accept orders           restaurant

  `DISH_UNAVAILABLE`         Dish is unavailable     Refresh menu

  `DIET_CONFLICT`            Dish violates user diet Do not add

  `ALLERGEN_CONFLICT`        Dish contains a         Do not add
                             declared allergen       

  `BUDGET_EXCEEDED`          Applicable budget       Ask user; do not
                             exceeded                silently raise limit

  `ETA_EXCEEDED`             Requested ETA cannot be Offer other results
                             met                     

  `CART_EMPTY`               No items to preview     Add an item first

  `CART_CHANGED`             Cart differs from       Create a new preview
                             preview                 

  `CONFIRMATION_INVALID`     Confirmation invalid or Create a new preview
                             unknown                 

  `CONFIRMATION_EXPIRED`     Confirmation expired    Create a new preview

  `CONFIRMATION_USED`        Confirmation already    Do not replay
                             consumed                

  `ORDER_NOT_CANCELLABLE`    Current state disallows Explain current state
                             cancellation            

  `VALIDATION_ERROR`         Invalid input           Correct request

  `RATE_LIMITED`             Too many requests       Retry after delay

  `DEPENDENCY_UNAVAILABLE`   Service or database     Fail safely and retry
                             unavailable             if appropriate
  --------------------------------------------------------------------------

For privacy, an inaccessible resource may be reported as `NOT_FOUND`
rather than revealing that another user's resource exists.

------------------------------------------------------------------------

## 9. High-Value Order Confirmation

The system must request additional explicit confirmation when the order
total exceeds ₹2,000.

The implementation must distinguish:

1.  The user's normal order confirmation.
2.  The additional high-value acknowledgement.

The exact UX and token representation must be finalized before
implementation. Regardless of representation:

-   The user must see the final total.
-   The user must explicitly acknowledge the high-value order.
-   The backend must record that acknowledgement in an authorization
    state bound to the same cart snapshot.
-   A lower user budget remains enforced.
-   The LLM cannot bypass the additional confirmation.
-   A changed cart requires a new preview and new acknowledgement.

A recommended design is to return
`requires_additional_confirmation: true` from `preview_order`, show a
clear additional confirmation step, and bind the acknowledgement to the
confirmation record before `place_order` can succeed.

------------------------------------------------------------------------

## 10. Genie Streaming and Tool Trace Contract

Genie should show:

-   The user's message.
-   Streaming assistant text.
-   Tool name and execution state.
-   Tool arguments with sensitive values redacted.
-   Tool result summary.
-   Cart updates.
-   Order preview.
-   Confirmation state.
-   Final order result or error.

Example conceptual event sequence:

``` text
assistant.message.started
assistant.text.delta
tool.call.started: search_restaurants
tool.call.completed: search_restaurants
tool.call.started: get_menu
tool.call.completed: get_menu
tool.call.started: add_to_cart
tool.call.completed: add_to_cart
cart.updated
tool.call.started: preview_order
tool.call.completed: preview_order
order.preview.ready
assistant.message.completed
```

These are conceptual UI events, not fixed MCP method names.

The implementation may use the streaming mechanism supported by the
selected Vercel AI SDK version. Do not expose bearer tokens,
confirmation secrets or other sensitive credentials in the visible
trace.

------------------------------------------------------------------------

## 11. End-to-End Ordering Sequence

``` mermaid
sequenceDiagram
    actor User
    participant Genie as Genie / MCP Client
    participant MCP as MCP Server
    participant API as Commerce API
    participant DB as PostgreSQL

    User->>Genie: Request food with constraints
    Genie->>MCP: search_restaurants
    MCP->>API: Authenticated search
    API->>DB: Query catalogue and profile
    DB-->>API: Candidate records
    API-->>MCP: Filtered results
    MCP-->>Genie: Restaurant and dish results

    Genie->>MCP: get_menu
    MCP->>API: Retrieve menu
    API-->>MCP: Menu
    MCP-->>Genie: Menu results

    Genie->>MCP: add_to_cart
    MCP->>API: Validate and add
    API->>DB: Update cart
    API-->>MCP: Updated cart
    MCP-->>Genie: Cart result

    Genie->>MCP: view_cart
    MCP->>API: Retrieve cart
    API-->>MCP: Cart and totals
    MCP-->>Genie: Cart preview data

    Genie->>MCP: preview_order
    MCP->>API: Validate and create confirmation
    API->>DB: Store confirmation hash and snapshot
    API-->>MCP: Preview and confirmation ID
    MCP-->>Genie: Preview result
    Genie-->>User: Show order and ask for confirmation

    User->>Genie: Explicit confirmation
    Genie->>MCP: place_order(confirmation_id)
    MCP->>API: Verify and place
    API->>DB: Atomic confirmation consume and order create
    DB-->>API: Committed order
    API-->>MCP: Order result
    MCP-->>Genie: Order placed
    Genie-->>User: Show order confirmation
```

------------------------------------------------------------------------

## 12. API and MCP Testing Requirements

### 12.1 REST API tests

-   Evaluation token endpoint creates a fresh user.
-   Invalid diet values are rejected.
-   Invalid budgets are rejected.
-   Restaurant filters return matching records.
-   Closed restaurants cannot receive orders.
-   Cart ownership is enforced.
-   Cart quantities are validated.
-   Totals are calculated on the server.
-   Order history is user-scoped.
-   Order lifecycle transitions are validated.

### 12.2 MCP tests

-   `/mcp` accepts Streamable HTTP requests.
-   Missing and invalid bearer tokens are rejected.
-   Each of the eight exact tool names is registered.
-   Tool schemas reject invalid input.
-   Tool execution uses authenticated user context.
-   MCP tools work with MCP Inspector.
-   An external MCP client can connect to the deployed endpoint.

### 12.3 Confirmation and security tests

-   `place_order` without a confirmation ID fails.
-   Unknown confirmation ID fails.
-   Expired confirmation fails.
-   Confirmation belonging to another user fails.
-   Consumed confirmation cannot be reused.
-   Cart mutation invalidates confirmation.
-   Concurrent placement cannot create duplicate orders.
-   Allergen-conflicting dish cannot be added or ordered.
-   Diet-incompatible dish cannot be added or ordered.
-   Budget violations are rejected.
-   Orders above ₹2,000 require additional explicit acknowledgement.
-   Malicious restaurant descriptions cannot alter tool behaviour or
    safety checks.

### 12.4 Evaluation tests

At least 25 supplied sample intents must be run end to end. The
evaluator must inspect actual cart and order state, not only the
assistant's response text.

------------------------------------------------------------------------

## 13. Contract Stability and Versioning

-   Keep `/api/eval/token` unchanged.
-   Keep `/mcp` unchanged.
-   Keep all eight required MCP tool names unchanged.
-   Avoid breaking input/output changes once external clients are
    configured.
-   Add optional fields compatibly where possible.
-   Version internal REST APIs if a future breaking change becomes
    necessary.
-   Document all tool schema changes in the README.
-   Test the exact required contract before every submission.

The competition's automated tests may depend on exact paths, tool names
and field semantics. These are higher priority than internal naming
preferences.

------------------------------------------------------------------------

## 14. Open API Decisions

The following details require final agreement before implementation:

1.  Exact internal REST paths and route naming.
2.  Whether the MCP server calls Commerce API over internal HTTP or
    through a shared service package.
3.  Exact search semantics for `min_rating`, `spice_level` and
    `max_price`.
4.  Whether `max_price` is a per-dish limit or cart total limit in each
    tool context.
5.  Whether `search_restaurants` returns restaurants with matching
    dishes or separate restaurant and dish results.
6.  Maximum quantity and cart item limits.
7.  One-restaurant-per-cart policy.
8.  Confirmation expiry duration.
9.  High-value confirmation representation for totals above ₹2,000.
10. Cancellation eligibility and terminal status representation.
11. Exact error mapping from Commerce API to MCP tool results.
12. Token issuer, audience and signing-key strategy.

All decisions must preserve the fixed competition contracts in Section
2.

------------------------------------------------------------------------

## 15. API and MCP Acceptance Checklist

-   [ ] `POST /api/eval/token` accepts the required profile shape.
-   [ ] Every evaluation-token request creates a fresh user.
-   [ ] The response contains a usable top-level `token`.
-   [ ] The remote MCP endpoint is `/mcp`.
-   [ ] MCP uses Streamable HTTP.
-   [ ] MCP requests are authenticated per user.
-   [ ] All eight tool names are exact.
-   [ ] Every tool has typed input and output schemas.
-   [ ] User identity is derived from bearer authentication.
-   [ ] Commerce API remains authoritative for business rules.
-   [ ] Restaurant and menu search use the supplied dataset.
-   [ ] Cart totals are calculated server-side.
-   [ ] Allergens and diet are enforced in backend code.
-   [ ] Preview returns a user-bound, cart-bound, expiring confirmation
    ID.
-   [ ] Placement requires a valid unused confirmation ID.
-   [ ] Confirmation consumption and order creation are atomic.
-   [ ] Tracking and cancellation enforce ownership and lifecycle rules.
-   [ ] MCP Inspector connectivity is verified.
-   [ ] A real external MCP client can connect.
-   [ ] API and MCP tests cover required security cases.

------------------------------------------------------------------------

## 16. Planning Status

**Current phase:** API and MCP contract planning.

This document defines the proposed REST API and MCP tool interfaces. It
does not claim that any route, tool, authentication mechanism or service
has been implemented.

**Related documents:**

-   `PROJECT_REQUIREMENTS.md` --- what Twiggy Genie must do.
-   `ARCHITECTURE.md` --- system structure and communication.
-   `DATABASE_DESIGN.md` --- persistent data model.
-   `API_AND_MCP_SPECIFICATION.md` --- REST and MCP contracts.

**Next planning activity:** Review the four planning documents together,
resolve open decisions, then create a phased implementation roadmap. No
coding or deployment is required during this planning stage.
