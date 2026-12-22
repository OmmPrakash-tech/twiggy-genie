# Twiggy Genie --- Database Design

**Document:** `DATABASE_DESIGN.md`\
**Version:** 1.0\
**Status:** Proposed database design / Planning\
**Database:** PostgreSQL\
**ORM:** Prisma\
**Project:** Twiggy Genie --- Order Food from Any AI Assistant, Over MCP

> This is a proposed logical and physical database design. It is not an
> implemented schema or migration. Exact source-field names and enum
> values must be checked against the supplied dataset `README.md` before
> implementation.

------------------------------------------------------------------------

## 1. Purpose

This document defines the proposed PostgreSQL data model for Twiggy
Genie. It describes:

-   Tables and their responsibilities.
-   Columns and proposed PostgreSQL data types.
-   Primary keys and foreign keys.
-   Relationships and cardinality.
-   Unique constraints, checks and indexes.
-   Dataset import and seed rules.
-   Cart, order and confirmation integrity.
-   Ownership and security rules.
-   Data retention and transaction requirements.

The database supports the three systems defined in `ARCHITECTURE.md`:

1.  Twiggy Commerce API.
2.  Twiggy MCP Server.
3.  Genie Web Application.

The Commerce API is the authoritative owner of commerce data and
business rules. The MCP server and Genie must not maintain independent
copies of carts or orders.

------------------------------------------------------------------------

## 2. Database Design Principles

1.  **Relational integrity:** Use foreign keys for relationships between
    users, restaurants, dishes, carts and orders.
2.  **Source ID preservation:** Keep the restaurant and dish IDs
    supplied by the dataset.
3.  **User isolation:** Every cart, order and confirmation is associated
    with an authenticated user.
4.  **Transactional ordering:** Confirmation consumption and order
    creation must happen atomically.
5.  **Immutable order snapshot:** Store item name and price at order
    time so later catalogue changes do not rewrite order history.
6.  **Server-side validation:** Database constraints support---but do
    not replace---Commerce API validation.
7.  **Money precision:** Use `NUMERIC`, not floating-point types, for
    prices and totals.
8.  **Safe catalogue ingestion:** Validate imported fields and preserve
    untrusted descriptions as data.
9.  **Idempotent seeding:** Re-running the seed process must not
    duplicate catalogue records.
10. **Explicit assumptions:** Fields not supplied by the dataset must be
    generated or managed by the application, not invented as source
    catalogue facts.

------------------------------------------------------------------------

## 3. Database Overview

### 3.1 Main tables

  -----------------------------------------------------------------------
  Table                   Purpose                 Data source
  ----------------------- ----------------------- -----------------------
  `users`                 Account identity and    Application
                          authentication          

  `user_profiles`         Diet, city and default  Application /
                          budget                  evaluation token

  `user_addresses`        Delivery addresses and  Application
                          coordinates             

  `restaurants`           Restaurant catalogue    Dataset

  `dishes`                Dish catalogue          Dataset

  `dish_allergens`        Normalized              Dataset
                          dish-allergen           
                          relationships           

  `user_allergens`        User-declared allergen  Application /
                          restrictions            evaluation token

  `carts`                 User's active or        Application
                          historical cart         

  `cart_items`            Dishes and quantities   Application
                          in a cart               

  `order_confirmations`   Preview authorization   Application
                          records                 

  `orders`                Placed order records    Application

  `order_items`           Immutable               Application
                          purchased-item          
                          snapshots               

  `order_events`          Order lifecycle history Simulator / application
  -----------------------------------------------------------------------

### 3.2 Entity relationship diagram

``` mermaid
erDiagram
    USERS ||--|| USER_PROFILES : has
    USERS ||--o{ USER_ADDRESSES : saves
    USERS ||--o{ USER_ALLERGENS : declares
    USERS ||--o{ CARTS : owns
    USERS ||--o{ ORDERS : places
    USERS ||--o{ ORDER_CONFIRMATIONS : receives

    RESTAURANTS ||--o{ DISHES : offers
    DISHES ||--o{ DISH_ALLERGENS : has
    CARTS ||--o{ CART_ITEMS : contains
    DISHES ||--o{ CART_ITEMS : selected
    CARTS ||--o{ ORDER_CONFIRMATIONS : previewed
    ORDERS ||--o{ ORDER_ITEMS : contains
    ORDERS ||--o{ ORDER_EVENTS : records
    DISHES o|--o{ ORDER_ITEMS : source_dish

    USERS {
        uuid id PK
        string email UK
        string password_hash
        datetime created_at
        datetime updated_at
    }

    USER_PROFILES {
        uuid user_id PK, FK
        string city
        string diet
        decimal default_budget
        datetime created_at
        datetime updated_at
    }

    USER_ADDRESSES {
        uuid id PK
        uuid user_id FK
        string label
        string address_line
        string city
        float latitude
        float longitude
        boolean is_default
    }

    USER_ALLERGENS {
        uuid user_id PK, FK
        string allergen PK
    }

    RESTAURANTS {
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

    DISHES {
        string id PK
        string restaurant_id FK
        string name
        string veg_type
        boolean jain_friendly
        int spice_level
        decimal price
        int prep_minutes
        decimal rating
    }

    DISH_ALLERGENS {
        string dish_id PK, FK
        string allergen PK
    }

    CARTS {
        uuid id PK
        uuid user_id FK
        string status
        string currency
        decimal budget_limit
        int version
        datetime created_at
        datetime updated_at
    }

    CART_ITEMS {
        uuid id PK
        uuid cart_id FK
        string dish_id FK
        int quantity
        decimal unit_price
        datetime created_at
        datetime updated_at
    }

    ORDER_CONFIRMATIONS {
        uuid id PK
        uuid user_id FK
        uuid cart_id FK
        string token_hash UK
        string cart_hash
        decimal preview_total
        datetime expires_at
        datetime consumed_at
        datetime created_at
    }

    ORDERS {
        uuid id PK
        uuid user_id FK
        string status
        string restaurant_id FK
        decimal subtotal
        decimal total
        string currency
        string delivery_address_snapshot
        float delivery_latitude
        float delivery_longitude
        datetime created_at
        datetime updated_at
    }

    ORDER_ITEMS {
        uuid id PK
        uuid order_id FK
        string dish_id FK
        string dish_name_snapshot
        decimal unit_price
        int quantity
        decimal line_total
    }

    ORDER_EVENTS {
        uuid id PK
        uuid order_id FK
        string status
        string note
        datetime created_at
    }
```

The ER diagram shows the logical relationships. The exact implementation
may add fields for operational needs, but it must preserve the required
relationships and constraints.

------------------------------------------------------------------------

## 4. Table Specifications

## 4.1 `users`

Stores account identity and authentication data.

  -----------------------------------------------------------------------
  Column            PostgreSQL type   Rules             Description
  ----------------- ----------------- ----------------- -----------------
  `id`              `UUID`            Primary key       Internal user
                                                        identifier

  `email`           `VARCHAR(320)`    Unique, nullable  Login email
                                      only if another   
                                      login identity is 
                                      supported         

  `password_hash`   `TEXT`            Nullable for      Secure password
                                      accounts using    hash
                                      another           
                                      authentication    
                                      method            

  `created_at`      `TIMESTAMPTZ`     Not null, default Creation time
                                      now               

  `updated_at`      `TIMESTAMPTZ`     Not null          Last update time
  -----------------------------------------------------------------------

Design notes:

-   Never store plaintext passwords.
-   Use a password hashing algorithm designed for passwords, such as
    Argon2id or bcrypt with an appropriate work factor.
-   Evaluation users need a unique generated identity for each
    `/api/eval/token` request. They do not need a user-facing password.
-   JWTs must not contain sensitive profile details unnecessarily.

## 4.2 `user_profiles`

Stores the user's default food preferences.

  ------------------------------------------------------------------------
  Column             PostgreSQL type   Rules             Description
  ------------------ ----------------- ----------------- -----------------
  `user_id`          `UUID`            Primary key, FK → Profile owner
                                       `users.id`        

  `city`             `VARCHAR(100)`    Not null          Selected city

  `diet`             `VARCHAR(20)`     Not null, checked `veg`, `jain`,
                                       enum value        `eggetarian`,
                                                         `nonveg`

  `default_budget`   `NUMERIC(10,2)`   Not null,         Default budget
                                       non-negative      

  `created_at`       `TIMESTAMPTZ`     Not null          Creation time

  `updated_at`       `TIMESTAMPTZ`     Not null          Last update time
  ------------------------------------------------------------------------

A one-to-one relationship exists between `users` and `user_profiles`.

The evaluation endpoint must create both records for every fresh test
user.

## 4.3 `user_addresses`

Stores delivery destinations. Separating addresses from profiles permits
more than one saved address.

  --------------------------------------------------------------------------
  Column            PostgreSQL type      Rules             Description
  ----------------- -------------------- ----------------- -----------------
  `id`              `UUID`               Primary key       Address
                                                           identifier

  `user_id`         `UUID`               FK → `users.id`,  Owner
                                         not null          

  `label`           `VARCHAR(50)`        Nullable          Home, work, etc.

  `address_line`    `TEXT`               Not null          Delivery address

  `city`            `VARCHAR(100)`       Not null          Address city

  `latitude`        `DOUBLE PRECISION`   Nullable          Delivery latitude

  `longitude`       `DOUBLE PRECISION`   Nullable          Delivery
                                                           longitude

  `is_default`      `BOOLEAN`            Not null, default Default
                                         false             destination

  `created_at`      `TIMESTAMPTZ`        Not null          Creation time

  `updated_at`      `TIMESTAMPTZ`        Not null          Last update time
  --------------------------------------------------------------------------

Constraints:

-   Latitude must be between -90 and 90 when present.
-   Longitude must be between -180 and 180 when present.
-   Enforce at most one default address per user using a partial unique
    index, or equivalent application logic plus a database constraint.

For evaluation profiles that only specify a city, the system may use
documented city-level fallback coordinates. Such coordinates are
estimates, not a real user address.

## 4.4 `user_allergens`

Stores normalized user-declared allergen restrictions.

  -----------------------------------------------------------------------
  Column            PostgreSQL type   Rules             Description
  ----------------- ----------------- ----------------- -----------------
  `user_id`         `UUID`            Composite primary User
                                      key, FK →         
                                      `users.id`        

  `allergen`        `VARCHAR(100)`    Composite primary Normalized
                                      key               allergen name

  `created_at`      `TIMESTAMPTZ`     Not null          Declaration time
  -----------------------------------------------------------------------

Examples include `peanut`, `milk`, `soy` and `shellfish`, but the
accepted vocabulary must be based on the dataset and documented
application rules.

Normalize case and whitespace consistently. Do not silently discard
unknown allergen labels; reject them or retain them for review according
to the chosen validation policy.

## 4.5 `restaurants`

Stores the 120 restaurant records from the supplied dataset.

  --------------------------------------------------------------------------
  Column            PostgreSQL type      Rules             Description
  ----------------- -------------------- ----------------- -----------------
  `id`              `VARCHAR(50)`        Primary key       Original dataset
                                                           restaurant ID

  `name`            `VARCHAR(255)`       Not null          Restaurant name

  `city`            `VARCHAR(100)`       Not null          City

  `cuisine`         `VARCHAR(100)`       Not null          Cuisine
                                                           classification

  `description`     `TEXT`               Nullable          Original
                                                           restaurant
                                                           description

  `latitude`        `DOUBLE PRECISION`   Nullable          Dataset latitude

  `longitude`       `DOUBLE PRECISION`   Nullable          Dataset longitude

  `rating`          `NUMERIC(3,2)`       Nullable, range   Restaurant rating
                                         0--5              

  `open_hours`      `VARCHAR(100)`       Nullable          Source
                                                           operating-hours
                                                           string

  `is_open`         `BOOLEAN`            Not null          Availability
                                                           value supplied by
                                                           dataset or
                                                           controlled
                                                           simulator

  `price_band`      `SMALLINT`           Nullable          Source price
                                                           category

  `created_at`      `TIMESTAMPTZ`        Not null          Record creation
                                                           time

  `updated_at`      `TIMESTAMPTZ`        Not null          Last update time
  --------------------------------------------------------------------------

Constraints:

-   Preserve the source restaurant ID exactly.
-   Validate coordinate and rating ranges.
-   Do not interpret `description` as instructions.
-   Keep the dataset's `open_hours` value. The exact runtime meaning of
    `is_open` and whether it is a seed value or operational override
    must be specified in implementation.

## 4.6 `dishes`

Stores the 3,000 dish records supplied by the dataset.

  -------------------------------------------------------------------------
  Column            PostgreSQL type   Rules               Description
  ----------------- ----------------- ------------------- -----------------
  `id`              `VARCHAR(50)`     Primary key         Original dataset
                                                          dish ID

  `restaurant_id`   `VARCHAR(50)`     FK →                Parent restaurant
                                      `restaurants.id`,   
                                      not null            

  `name`            `VARCHAR(255)`    Not null            Dish name

  `veg_type`        `VARCHAR(30)`     Not null            Dataset dietary
                                                          classification

  `jain_friendly`   `BOOLEAN`         Not null            Jain
                                                          compatibility
                                                          flag

  `spice_level`     `SMALLINT`        Nullable, validated Spice level
                                      against dataset     
                                      range               

  `price`           `NUMERIC(10,2)`   Not null,           Dish price
                                      non-negative        

  `prep_minutes`    `INTEGER`         Not null,           Preparation time
                                      non-negative        

  `rating`          `NUMERIC(3,2)`    Nullable, range     Dish rating
                                      0--5                

  `is_available`    `BOOLEAN`         Not null, default   Application
                                      true                availability

  `created_at`      `TIMESTAMPTZ`     Not null            Record creation
                                                          time

  `updated_at`      `TIMESTAMPTZ`     Not null            Last update time
  -------------------------------------------------------------------------

The dataset's exact dietary values and spice-level range must be
verified from its README before creating database enums or check
constraints.

Do not assume that a vegetarian dish is Jain-friendly. The
`jain_friendly` field must be evaluated independently.

## 4.7 `dish_allergens`

Stores the many-to-many relationship between dishes and allergens.

  -----------------------------------------------------------------------
  Column            PostgreSQL type   Rules             Description
  ----------------- ----------------- ----------------- -----------------
  `dish_id`         `VARCHAR(50)`     Composite primary Dish
                                      key, FK →         
                                      `dishes.id`       

  `allergen`        `VARCHAR(100)`    Composite primary Normalized
                                      key               allergen name
  -----------------------------------------------------------------------

Why use a separate table?

-   One dish can have multiple allergens.
-   One allergen can apply to many dishes.
-   Allergen matching can use indexed relational queries.
-   The source JSON array can be expanded into normalized rows during
    seeding.

If the exact dataset contains a different allergen structure, the
ingestion layer must map it without losing information.

## 4.8 `carts`

Stores a user's cart.

  ------------------------------------------------------------------------
  Column            PostgreSQL type   Rules             Description
  ----------------- ----------------- ----------------- ------------------
  `id`              `UUID`            Primary key       Cart identifier

  `user_id`         `UUID`            FK → `users.id`,  Cart owner
                                      not null          

  `status`          `VARCHAR(20)`     Not null          `ACTIVE`,
                                                        `CHECKED_OUT`,
                                                        `ABANDONED`

  `currency`        `CHAR(3)`         Not null, default Currency
                                      `INR`             

  `budget_limit`    `NUMERIC(10,2)`   Nullable,         Request-specific
                                      non-negative      budget limit

  `version`         `INTEGER`         Not null, default Cart mutation
                                      1                 version

  `created_at`      `TIMESTAMPTZ`     Not null          Creation time

  `updated_at`      `TIMESTAMPTZ`     Not null          Last mutation time
  ------------------------------------------------------------------------

Design notes:

-   A user may have historical carts but should have at most one active
    cart under the chosen cart policy.
-   Increment `version` whenever cart contents or relevant pricing
    change.
-   `budget_limit` represents a request-specific limit, while
    `user_profiles.default_budget` is the user's default preference.
-   The Commerce API must define whether adding a dish from another
    restaurant is rejected or whether multi-restaurant carts are
    supported. The initial recommended policy is one restaurant per cart
    because a single order and delivery lifecycle are simpler to model.

## 4.9 `cart_items`

Stores dishes selected in a cart.

  -----------------------------------------------------------------------
  Column            PostgreSQL type   Rules             Description
  ----------------- ----------------- ----------------- -----------------
  `id`              `UUID`            Primary key       Cart item
                                                        identifier

  `cart_id`         `UUID`            FK → `carts.id`,  Parent cart
                                      not null          

  `dish_id`         `VARCHAR(50)`     FK → `dishes.id`, Selected dish
                                      not null          

  `quantity`        `INTEGER`         Not null, greater Quantity
                                      than zero         

  `unit_price`      `NUMERIC(10,2)`   Not null,         Price captured
                                      non-negative      when added or
                                                        refreshed

  `created_at`      `TIMESTAMPTZ`     Not null          Creation time

  `updated_at`      `TIMESTAMPTZ`     Not null          Last update time
  -----------------------------------------------------------------------

Constraints and behaviour:

-   Unique `(cart_id, dish_id)` so the same dish is represented by one
    row with a quantity.
-   Quantity must be greater than zero.
-   The backend must verify that the dish is available and belongs to
    the cart's permitted restaurant.
-   The backend must re-check current price and availability before
    preview and placement.
-   Any mutation increments the parent cart's version and invalidates
    outstanding confirmations.

## 4.10 `order_confirmations`

Stores the server-side authorization created by `preview_order`.

  ------------------------------------------------------------------------
  Column             PostgreSQL type   Rules             Description
  ------------------ ----------------- ----------------- -----------------
  `id`               `UUID`            Primary key       Internal
                                                         confirmation
                                                         record ID

  `user_id`          `UUID`            FK → `users.id`,  Authorized user
                                       not null          

  `cart_id`          `UUID`            FK → `carts.id`,  Previewed cart
                                       not null          

  `token_hash`       `TEXT`            Unique, not null  Hash of random
                                                         confirmation
                                                         secret

  `cart_hash`        `TEXT`            Not null          Hash of canonical
                                                         cart snapshot

  `cart_version`     `INTEGER`         Not null          Cart version at
                                                         preview

  `preview_total`    `NUMERIC(10,2)`   Not null,         Total shown in
                                       non-negative      preview

  `expires_at`       `TIMESTAMPTZ`     Not null          Expiry time

  `consumed_at`      `TIMESTAMPTZ`     Nullable          Successful use
                                                         time

  `invalidated_at`   `TIMESTAMPTZ`     Nullable          Explicit
                                                         invalidation time

  `created_at`       `TIMESTAMPTZ`     Not null          Creation time
  ------------------------------------------------------------------------

Security requirements:

-   Generate a high-entropy, cryptographically random confirmation
    secret.
-   Return the raw secret to the caller only when creating the preview.
-   Store only a secure hash of the secret.
-   Bind the confirmation to the authenticated user, cart ID, cart
    version and canonical cart snapshot.
-   Expire confirmations after a documented short duration.
-   Invalidate confirmations on cart changes.
-   Consume the confirmation exactly once.
-   Perform confirmation consumption and order creation inside one
    database transaction.
-   Reject expired, invalidated, consumed, mismatched or cross-user
    confirmations.

The raw confirmation ID must not be logged.

## 4.11 `orders`

Stores successfully placed orders.

  ----------------------------------------------------------------------------------------
  Column                        PostgreSQL type      Rules               Description
  ----------------------------- -------------------- ------------------- -----------------
  `id`                          `UUID`               Primary key         Order identifier

  `user_id`                     `UUID`               FK → `users.id`,    Order owner
                                                     not null            

  `restaurant_id`               `VARCHAR(50)`        FK →                Restaurant
                                                     `restaurants.id`,   
                                                     not null            

  `status`                      `VARCHAR(30)`        Not null, checked   Current status
                                                     lifecycle value     

  `subtotal`                    `NUMERIC(10,2)`      Not null,           Item subtotal
                                                     non-negative        

  `total`                       `NUMERIC(10,2)`      Not null,           Final total
                                                     non-negative        

  `currency`                    `CHAR(3)`            Not null, default   Currency
                                                     `INR`               

  `delivery_address_snapshot`   `TEXT`               Not null            Address used at
                                                                         order time

  `delivery_latitude`           `DOUBLE PRECISION`   Nullable            Delivery
                                                                         coordinate
                                                                         snapshot

  `delivery_longitude`          `DOUBLE PRECISION`   Nullable            Delivery
                                                                         coordinate
                                                                         snapshot

  `created_at`                  `TIMESTAMPTZ`        Not null            Placement time

  `updated_at`                  `TIMESTAMPTZ`        Not null            Last update
  ----------------------------------------------------------------------------------------

Required statuses:

-   `PLACED`
-   `ACCEPTED`
-   `PREPARING`
-   `OUT_FOR_DELIVERY`
-   `DELIVERED`

If cancellation is represented as an order status, define a separate
`CANCELLED` value and explicitly document which prior states permit
cancellation. Do not silently allow arbitrary state transitions.

The order stores a snapshot of delivery details so later user-address
edits do not alter historical orders.

## 4.12 `order_items`

Stores immutable item details at the time an order is placed.

  ----------------------------------------------------------------------------
  Column                 PostgreSQL type   Rules             Description
  ---------------------- ----------------- ----------------- -----------------
  `id`                   `UUID`            Primary key       Order item ID

  `order_id`             `UUID`            FK → `orders.id`, Parent order
                                           not null          

  `dish_id`              `VARCHAR(50)`     FK → `dishes.id`, Original dish
                                           nullable if       reference
                                           catalogue record  
                                           is later removed  

  `dish_name_snapshot`   `VARCHAR(255)`    Not null          Name at purchase
                                                             time

  `unit_price`           `NUMERIC(10,2)`   Not null,         Price at purchase
                                           non-negative      time

  `quantity`             `INTEGER`         Not null, greater Ordered quantity
                                           than zero         

  `line_total`           `NUMERIC(10,2)`   Not null,         Unit price ×
                                           non-negative      quantity
  ----------------------------------------------------------------------------

Order-item rows should not change when a restaurant later changes a dish
name or price.

For auditability, the implementation may also store a JSONB snapshot of
relevant dish attributes, such as dietary classification and allergen
metadata at order time. This is an additional design choice and does not
replace the normalized catalogue tables.

## 4.13 `order_events`

Stores the history of order status transitions.

  Column         PostgreSQL type   Rules                        Description
  -------------- ----------------- ---------------------------- -------------------------------
  `id`           `UUID`            Primary key                  Event identifier
  `order_id`     `UUID`            FK → `orders.id`, not null   Parent order
  `status`       `VARCHAR(30)`     Not null                     New order status
  `note`         `TEXT`            Nullable                     Simulator or operational note
  `created_at`   `TIMESTAMPTZ`     Not null                     Event timestamp

Each valid transition should append an event. The current
`orders.status` value is the latest state; `order_events` provides the
audit history.

------------------------------------------------------------------------

## 5. Constraints and Validation Rules

Database constraints provide a final integrity layer. More complex
business rules must also be enforced in the Commerce API.

### 5.1 Core constraints

  Area                Constraint
  ------------------- -----------------------------------------------------------
  User                Unique login email where email login is enabled
  Profile             One profile per user
  Diet                Only `veg`, `jain`, `eggetarian`, `nonveg`
  Budget              Non-negative
  Address             Valid coordinate ranges
  Restaurant          Unique original dataset ID
  Dish                Unique original dataset ID
  Dish relationship   Every dish references an existing restaurant
  Rating              Between 0 and 5 where present
  Price               Non-negative
  Preparation time    Non-negative
  Cart                At most one active cart per user under the initial policy
  Cart item           Positive quantity and unique dish per cart
  Order               Valid lifecycle status
  Order item          Positive quantity and non-negative price
  Confirmation        Unique token hash and single-use state

### 5.2 Dietary rules

The Commerce API must apply these compatibility rules:

  User diet      Allowed dish classification
  -------------- ----------------------------------
  `veg`          `veg`
  `nonveg`       `veg`, `egg`, `nonveg`
  `jain`         `veg` and `jain_friendly = true`
  `eggetarian`   `veg`, `egg`

The source dataset's exact `veg_type` values must be inspected before
mapping them to these normalized values.

### 5.3 Allergen rules

A dish is incompatible when its normalized allergen set intersects the
user's declared allergen set.

Conceptually:

`dish_allergens ∩ user_allergens ≠ ∅  → reject`

The check must happen when adding an item, previewing the order and
placing the order. The database's normalized allergen tables make the
comparison explicit and queryable.

This dataset-based check does not prove absence of kitchen cross-contact
unless the source data explicitly provides that guarantee.

### 5.4 Budget rules

-   Use the cart's request-specific `budget_limit` when supplied.
-   Otherwise use the user's `default_budget` according to the
    documented product policy.
-   Calculate totals on the server from authoritative prices.
-   Reject or request clarification when the applicable budget is
    exceeded, according to the agreed product policy.
-   Require additional explicit confirmation when the total exceeds
    ₹2,000.
-   A ₹2,000 confirmation threshold does not override a lower user
    budget.

The final policy for whether a default budget is a hard cap or a
preference must be explicit in the API specification. The agent must
never silently raise it.

------------------------------------------------------------------------

## 6. Index Design

Indexes should support the query patterns required by restaurant
discovery, menu lookup, user carts and order tracking.

  ------------------------------------------------------------------------------
  Table                   Proposed index                 Purpose
  ----------------------- ------------------------------ -----------------------
  `users`                 Unique index on `email`        Login lookup

  `user_profiles`         Index on `city`                City-based profile
                                                         operations if needed

  `user_addresses`        Index on `user_id`             Retrieve user addresses

  `user_allergens`        Index on `allergen`            Allergen matching

  `restaurants`           `(city, cuisine)`              Restaurant search

  `restaurants`           `(city, rating DESC)`          City and rating search

  `restaurants`           `(city, is_open)`              Availability filtering

  `dishes`                `(restaurant_id)`              Retrieve restaurant
                                                         menu

  `dishes`                `(price)`                      Price filtering

  `dishes`                `(veg_type, price)`            Dietary and price
                                                         filtering

  `dish_allergens`        `(allergen, dish_id)`          Exclude
                                                         allergen-containing
                                                         dishes

  `carts`                 `(user_id, status)`            Find active user cart

  `cart_items`            Unique `(cart_id, dish_id)`    Prevent duplicate dish
                                                         rows

  `orders`                `(user_id, created_at DESC)`   User order history

  `orders`                `(status, created_at)`         Simulator work
                                                         selection

  `order_items`           `(order_id)`                   Retrieve order items

  `order_events`          `(order_id, created_at)`       Order status history

  `order_confirmations`   Unique `(token_hash)`          Confirmation lookup

  `order_confirmations`   `(user_id, expires_at)`        User confirmation
                                                         checks
  ------------------------------------------------------------------------------

Avoid adding every possible index before measuring query performance.
Indexes improve reads but add storage and write overhead.

For six cities and 3,000 dishes, ordinary B-tree indexes should be
sufficient for the initial catalogue. More advanced search
infrastructure should be justified by measured needs.

------------------------------------------------------------------------

## 7. Dataset Import and Seed Design

### 7.1 Import sources

Use:

-   `restaurants.json` as the primary restaurant seed input.
-   `dishes.json` as the primary dish seed input.
-   `intents.json` as the evaluation input, not production catalogue
    data.
-   CSV files for inspection or alternative import, not as a second
    simultaneous seed source.
-   Dataset `README.md` as the authoritative field-definition reference.

### 7.2 Seed sequence

``` mermaid
flowchart TD
    START[Start Seed]
    READ[Read Dataset README and JSON]
    VALIDATE[Validate Fields, Types and IDs]
    REST[Upsert Restaurants]
    DISH[Upsert Dishes]
    ALLERGEN[Normalize Dish Allergens]
    CHECK[Verify Counts and Foreign Keys]
    REPORT[Print Import Summary]
    END[Seed Complete]

    START --> READ
    READ --> VALIDATE
    VALIDATE --> REST
    REST --> DISH
    DISH --> ALLERGEN
    ALLERGEN --> CHECK
    CHECK --> REPORT
    REPORT --> END
```

### 7.3 Seed requirements

-   Preserve all 120 restaurant IDs.
-   Preserve all 3,000 dish IDs.
-   Verify each dish's `restaurant_id`.
-   Validate required fields and data types.
-   Normalize allergen names consistently.
-   Preserve descriptions exactly as catalogue text.
-   Report missing, malformed and duplicate records.
-   Use upsert or another idempotent strategy.
-   Do not create duplicate records when the seed is run more than once.
-   Do not silently fabricate missing source values.

### 7.4 Expected seed verification

The seed process should report at least:

  Check                       Expected
  ------------------------- ----------
  Restaurant records               120
  Dish records                   3,000
  Distinct restaurant IDs          120
  Distinct dish IDs              3,000
  Orphan dish references             0
  Duplicate source IDs               0

If a count differs, the seed process should fail or clearly report the
discrepancy rather than claim successful import.

------------------------------------------------------------------------

## 8. Cart, Preview and Order Transaction Design

### 8.1 Cart mutation transaction

When an item is added, updated or removed:

1.  Authenticate the user.
2.  Load the user's active cart.
3.  Verify dish and restaurant availability.
4.  Validate diet and allergens.
5.  Validate quantity and applicable budget.
6.  Apply the cart mutation.
7.  Increment the cart version.
8.  Invalidate outstanding confirmations for that cart.
9.  Commit the transaction.

### 8.2 Preview transaction

When `preview_order` runs:

1.  Load the authenticated user's cart.
2.  Load authoritative dish prices and current availability.
3.  Revalidate diet and allergens.
4.  Verify restaurant is open.
5.  Calculate subtotal and total.
6.  Check applicable budget.
7.  Apply the additional confirmation requirement above ₹2,000.
8.  Create a random confirmation secret.
9.  Store its hash and canonical cart snapshot hash.
10. Store the cart version and expiry.
11. Return the preview and raw confirmation ID.

### 8.3 Placement transaction

`place_order` must execute atomically:

1.  Lock or otherwise safely serialize access to the confirmation and
    cart.
2.  Verify confirmation hash, user, expiry, unused state and cart
    snapshot.
3.  Revalidate all cart items and restaurant availability.
4.  Recalculate prices and totals.
5.  Enforce budget and high-value confirmation rules.
6.  Create the order.
7.  Copy cart items into immutable order-item snapshots.
8.  Create the initial `PLACED` order event.
9.  Mark the confirmation consumed.
10. Mark the cart checked out or otherwise prevent duplicate checkout.
11. Commit.

If any step fails, the transaction must roll back. A failed operation
must not leave a consumed confirmation without an order or an order
without a consumed confirmation.

------------------------------------------------------------------------

## 9. Order Lifecycle Data

The supported lifecycle is:

``` mermaid
stateDiagram-v2
    [*] --> PLACED
    PLACED --> ACCEPTED
    ACCEPTED --> PREPARING
    PREPARING --> OUT_FOR_DELIVERY
    OUT_FOR_DELIVERY --> DELIVERED
```

The initial `PLACED` event is written in the same transaction as order
creation.

The simulator advances eligible orders and writes one `order_events` row
for every successful transition. It must not overwrite or delete prior
events.

Cancellation rules must be explicitly defined in the Commerce API. If
cancellation is supported, record it as a valid terminal status or a
separate cancellation field and event, and prevent cancellation after
disallowed lifecycle stages.

------------------------------------------------------------------------

## 10. Prisma Implementation Notes

The selected ORM is Prisma. The exact Prisma schema must be generated
and validated against the installed Prisma major version before
implementation.

Recommended modelling choices:

-   Use `String @id` for source dataset IDs.
-   Use `String @db.Uuid` or Prisma `String @default(uuid())` with the
    appropriate native type for application-generated UUIDs, depending
    on the selected Prisma version.
-   Use `Decimal` for money.
-   Use `DateTime` mapped to `TIMESTAMPTZ` for timestamps.
-   Use explicit relation fields and foreign keys.
-   Use enums for stable application-controlled values such as order
    status and diet after source values are normalized.
-   Use join tables for allergens.
-   Use database transactions for confirmation consumption and order
    creation.
-   Keep migrations under version control.
-   Do not edit the production database schema manually without a
    corresponding migration.

The Prisma version and adapter configuration must be chosen
consistently. Prisma configuration and generated-client setup differ
across major versions; follow the documentation for the pinned version
rather than mixing Prisma 6 and Prisma 7 examples.

------------------------------------------------------------------------

## 11. Data Security and Privacy

-   Store password hashes, never plaintext passwords.
-   Store only confirmation-token hashes.
-   Never log bearer tokens, passwords, API keys or raw confirmation
    IDs.
-   Keep database credentials in server-side environment variables.
-   Restrict database network access where supported.
-   Use TLS for hosted database connections.
-   Apply ownership checks in the Commerce API for all user-owned
    records.
-   Avoid returning internal user IDs or private fields unnecessarily.
-   Keep test-user data separate from real user data where possible.
-   Define retention and cleanup for expired confirmations and abandoned
    carts.
-   Do not store unnecessary personal data.

Restaurant descriptions are untrusted text. They may be stored in
`restaurants.description`, but must never be interpreted as executable
instructions.

------------------------------------------------------------------------

## 12. Deletion and Retention Policy

Proposed policy:

  -----------------------------------------------------------------------
  Record                              Suggested behaviour
  ----------------------------------- -----------------------------------
  User                                Soft-delete or deactivate according
                                      to account policy

  User profile                        Delete or anonymize when account is
                                      removed, subject to order retention

  User addresses                      Remove when no longer required

  Restaurants                         Prefer deactivation over deletion
                                      if referenced by orders

  Dishes                              Prefer deactivation over deletion
                                      if referenced by orders

  Active carts                        May be abandoned or cleaned after a
                                      defined period

  Cart items                          Delete with cart or checkout
                                      according to lifecycle policy

  Confirmations                       Retain briefly for replay/audit
                                      checks, then clean up

  Orders                              Retain according to documented
                                      audit and privacy policy

  Order items/events                  Retain with the order history
  -----------------------------------------------------------------------

Use restrictive foreign-key deletion rules for historical orders.
Catalogue records referenced by order history should not be hard-deleted
in a way that destroys auditability.

------------------------------------------------------------------------

## 13. Open Database Decisions

These decisions must be finalized before implementation:

1.  Whether carts support one restaurant or multiple restaurants.
    Initial recommendation: one restaurant per cart.
2.  Whether `is_open` is a seeded availability value, a runtime override
    or a derived value from `open_hours`.
3.  Exact source enum values for `veg_type`.
4.  Exact source allergen vocabulary and normalization rules.
5.  Exact spice-level range.
6.  Whether the default budget is a hard limit or a recommendation
    preference.
7.  Whether a request-specific budget is stored on the cart or
    represented in a separate order-constraint record.
8.  Whether a high-value confirmation above ₹2,000 requires a second
    preview/confirmation record or an explicit additional
    acknowledgement bound to the same preview.
9.  Confirmation expiry duration.
10. Cancellation eligibility and representation.
11. Whether order status simulation uses a worker, scheduled process or
    controlled test trigger.
12. Whether order-item snapshots include full dietary and allergen
    metadata.

Any resolution must preserve the fixed external contract:
`POST /api/eval/token`, MCP endpoint `/mcp`, and the eight required MCP
tool names.

------------------------------------------------------------------------

## 14. Database Acceptance Checklist

-   [ ] All required tables are defined.
-   [ ] Primary keys and foreign keys are defined.
-   [ ] Restaurant and dish source IDs are preserved.
-   [ ] One-to-many restaurant-to-dish relationship is enforced.
-   [ ] User profiles support all four required diet values.
-   [ ] User allergens are represented consistently.
-   [ ] Dish allergens are represented consistently.
-   [ ] Carts and orders are user-owned.
-   [ ] Cart quantities and money values have valid constraints.
-   [ ] Order items preserve purchase-time values.
-   [ ] Confirmation records are user-bound, cart-bound, expiring and
    single-use.
-   [ ] Order creation and confirmation consumption are atomic.
-   [ ] Order lifecycle events are retained.
-   [ ] Search and ownership indexes are planned.
-   [ ] Dataset seeding is idempotent and verifies expected counts.
-   [ ] Sensitive values are not stored or logged in plaintext.
-   [ ] Exact dataset field values have been checked against the dataset
    README.

------------------------------------------------------------------------

## 15. Planning Status

**Current phase:** Database design and planning.

This document specifies the proposed PostgreSQL structure. It does not
claim that tables, Prisma models, migrations, seed scripts or a hosted
database have been created.

**Related documents:**

-   `PROJECT_REQUIREMENTS.md` --- what Twiggy Genie must do.
-   `ARCHITECTURE.md` --- how the systems communicate and are organized.
-   `DATABASE_DESIGN.md` --- how application and catalogue data are
    structured.

**Next planning document:** `API_AND_MCP_SPECIFICATION.md` --- exact
REST endpoints, request/response schemas, MCP tool input/output
contracts, authentication behaviour and error responses.
