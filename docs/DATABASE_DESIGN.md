# Twiggy Genie --- Database Design

**Document:** `DATABASE_DESIGN.md`\
**Version:** 2.0\
**Status:** Updated against the supplied Prisma schema; implementation
review\
**Database:** PostgreSQL\
**ORM:** Prisma\
**Project:** Twiggy Genie --- Order Food from Any AI Assistant, Over MCP

> This document was originally a proposed design. Sections 16--20 now
> record the supplied Prisma schema as the implementation baseline and
> identify the remaining database-level gaps. The Prisma schema supplied
> in the conversation is treated as the current model; migration history
> and dataset import behaviour still require verification.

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

  -----------------------------------------------------------------------
  Column           PostgreSQL type      Rules            Description
  ---------------- -------------------- ---------------- ----------------
  `id`             `UUID`               Primary key      Address
                                                         identifier

  `user_id`        `UUID`               FK → `users.id`, Owner
                                        not null         

  `label`          `VARCHAR(50)`        Nullable         Home, work, etc.

  `address_line`   `TEXT`               Not null         Delivery address

  `city`           `VARCHAR(100)`       Not null         Address city

  `latitude`       `DOUBLE PRECISION`   Nullable         Delivery
                                                         latitude

  `longitude`      `DOUBLE PRECISION`   Nullable         Delivery
                                                         longitude

  `is_default`     `BOOLEAN`            Not null,        Default
                                        default false    destination

  `created_at`     `TIMESTAMPTZ`        Not null         Creation time

  `updated_at`     `TIMESTAMPTZ`        Not null         Last update time
  -----------------------------------------------------------------------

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

  ------------------------------------------------------------------------
  Column           PostgreSQL type      Rules            Description
  ---------------- -------------------- ---------------- -----------------
  `id`             `VARCHAR(50)`        Primary key      Original dataset
                                                         restaurant ID

  `name`           `VARCHAR(255)`       Not null         Restaurant name

  `city`           `VARCHAR(100)`       Not null         City

  `cuisine`        `VARCHAR(100)`       Not null         Cuisine
                                                         classification

  `description`    `TEXT`               Nullable         Original
                                                         restaurant
                                                         description

  `latitude`       `DOUBLE PRECISION`   Nullable         Dataset latitude

  `longitude`      `DOUBLE PRECISION`   Nullable         Dataset longitude

  `rating`         `NUMERIC(3,2)`       Nullable, range  Restaurant rating
                                        0--5             

  `open_hours`     `VARCHAR(100)`       Nullable         Source
                                                         operating-hours
                                                         string

  `is_open`        `BOOLEAN`            Not null         Availability
                                                         value supplied by
                                                         dataset or
                                                         controlled
                                                         simulator

  `price_band`     `SMALLINT`           Nullable         Source price
                                                         category

  `created_at`     `TIMESTAMPTZ`        Not null         Record creation
                                                         time

  `updated_at`     `TIMESTAMPTZ`        Not null         Last update time
  ------------------------------------------------------------------------

Constraints:

-   Preserve the source restaurant ID exactly.
-   Validate coordinate and rating ranges.
-   Do not interpret `description` as instructions.
-   Keep the dataset's `open_hours` value. The exact runtime meaning of
    `is_open` and whether it is a seed value or operational override
    must be specified in implementation.

## 4.6 `dishes`

Stores the 3,000 dish records supplied by the dataset.

  --------------------------------------------------------------------------
  Column            PostgreSQL type   Rules               Description
  ----------------- ----------------- ------------------- ------------------
  `id`              `VARCHAR(50)`     Primary key         Original dataset
                                                          dish ID

  `restaurant_id`   `VARCHAR(50)`     FK →                Parent restaurant
                                      `restaurants.id`,   
                                      not null            

  `name`            `VARCHAR(255)`    Not null            Dish name

  `veg_type`        `VARCHAR(30)`     Not null            Dataset dietary
                                                          classification

  `jain_friendly`   `BOOLEAN`         Not null            Jain compatibility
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
  --------------------------------------------------------------------------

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

  --------------------------------------------------------------------------------------
  Column                        PostgreSQL type      Rules               Description
  ----------------------------- -------------------- ------------------- ---------------
  `id`                          `UUID`               Primary key         Order
                                                                         identifier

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
  --------------------------------------------------------------------------------------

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

  --------------------------------------------------------------------------
  Column                 PostgreSQL type   Rules            Description
  ---------------------- ----------------- ---------------- ----------------
  `id`                   `UUID`            Primary key      Order item ID

  `order_id`             `UUID`            FK →             Parent order
                                           `orders.id`, not 
                                           null             

  `dish_id`              `VARCHAR(50)`     FK →             Original dish
                                           `dishes.id`,     reference
                                           nullable if      
                                           catalogue record 
                                           is later removed 

  `dish_name_snapshot`   `VARCHAR(255)`    Not null         Name at purchase
                                                            time

  `unit_price`           `NUMERIC(10,2)`   Not null,        Price at
                                           non-negative     purchase time

  `quantity`             `INTEGER`         Not null,        Ordered quantity
                                           greater than     
                                           zero             

  `line_total`           `NUMERIC(10,2)`   Not null,        Unit price ×
                                           non-negative     quantity
  --------------------------------------------------------------------------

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

  ----------------------------------------------------------------------------
  Table                   Proposed index                 Purpose
  ----------------------- ------------------------------ ---------------------
  `users`                 Unique index on `email`        Login lookup

  `user_profiles`         Index on `city`                City-based profile
                                                         operations if needed

  `user_addresses`        Index on `user_id`             Retrieve user
                                                         addresses

  `user_allergens`        Index on `allergen`            Allergen matching

  `restaurants`           `(city, cuisine)`              Restaurant search

  `restaurants`           `(city, rating DESC)`          City and rating
                                                         search

  `restaurants`           `(city, is_open)`              Availability
                                                         filtering

  `dishes`                `(restaurant_id)`              Retrieve restaurant
                                                         menu

  `dishes`                `(price)`                      Price filtering

  `dishes`                `(veg_type, price)`            Dietary and price
                                                         filtering

  `dish_allergens`        `(allergen, dish_id)`          Exclude
                                                         allergen-containing
                                                         dishes

  `carts`                 `(user_id, status)`            Find active user cart

  `cart_items`            Unique `(cart_id, dish_id)`    Prevent duplicate
                                                         dish rows

  `orders`                `(user_id, created_at DESC)`   User order history

  `orders`                `(status, created_at)`         Simulator work
                                                         selection

  `order_items`           `(order_id)`                   Retrieve order items

  `order_events`          `(order_id, created_at)`       Order status history

  `order_confirmations`   Unique `(token_hash)`          Confirmation lookup

  `order_confirmations`   `(user_id, expires_at)`        User confirmation
                                                         checks
  ----------------------------------------------------------------------------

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

  ---------------------------------------------------------------------
  Record                             Suggested behaviour
  ---------------------------------- ----------------------------------
  User                               Soft-delete or deactivate
                                     according to account policy

  User profile                       Delete or anonymize when account
                                     is removed, subject to order
                                     retention

  User addresses                     Remove when no longer required

  Restaurants                        Prefer deactivation over deletion
                                     if referenced by orders

  Dishes                             Prefer deactivation over deletion
                                     if referenced by orders

  Active carts                       May be abandoned or cleaned after
                                     a defined period

  Cart items                         Delete with cart or checkout
                                     according to lifecycle policy

  Confirmations                      Retain briefly for replay/audit
                                     checks, then clean up

  Orders                             Retain according to documented
                                     audit and privacy policy

  Order items/events                 Retain with the order history
  ---------------------------------------------------------------------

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

------------------------------------------------------------------------

## 16. Implemented Prisma Schema --- Current Baseline

**Source of truth for this section:** the Prisma schema supplied for
this review.

The schema is no longer purely proposed. It defines the following 13
models and 5 enums:

### 16.1 Implemented models

  -----------------------------------------------------------------------
  Model                   Table                   Purpose
  ----------------------- ----------------------- -----------------------
  `User`                  `users`                 Account identity and
                                                  authentication

  `UserProfile`           `user_profiles`         City, diet, default
                                                  budget

  `UserAddress`           `user_addresses`        Saved delivery
                                                  addresses

  `UserAllergen`          `user_allergens`        User-declared allergens

  `Restaurant`            `restaurants`           Restaurant catalogue

  `Dish`                  `dishes`                Dish catalogue

  `DishAllergen`          `dish_allergens`        Dish/allergen join
                                                  table

  `Cart`                  `carts`                 User-owned active and
                                                  historical carts

  `CartItem`              `cart_items`            Cart contents and
                                                  captured unit price

  `OrderConfirmation`     `order_confirmations`   Expiring, single-use
                                                  checkout authorization

  `Order`                 `orders`                Placed order and
                                                  delivery snapshot

  `OrderItem`             `order_items`           Purchase-time item
                                                  snapshot

  `OrderEvent`            `order_events`          Order status history
  -----------------------------------------------------------------------

### 16.2 Implemented enums

  -----------------------------------------------------------------------
  Enum                                Values
  ----------------------------------- -----------------------------------
  `UserDiet`                          `veg`, `jain`, `eggetarian`,
                                      `nonveg`

  `CartStatus`                        `ACTIVE`, `CHECKED_OUT`,
                                      `ABANDONED`

  `OrderStatus`                       `PLACED`, `ACCEPTED`, `PREPARING`,
                                      `OUT_FOR_DELIVERY`, `DELIVERED`,
                                      `CANCELLED`

  `DishCategory`                      `starter`, `main_course`,
                                      `dessert`, `snack`, `beverage`,
                                      `other`
  -----------------------------------------------------------------------

`Dish.vegType` remains a `String`, not a Prisma enum. This preserves
flexibility for the source dataset but means the application must
validate and normalize its accepted values consistently.

### 16.3 Schema field differences from the original proposal

The supplied schema adds or formalizes these fields:

-   `User.name` for the account display name.
-   `Dish.category` with `DishCategory` and default `other`.
-   `OrderConfirmation.addressId` to bind a preview to a selected
    address.
-   `OrderConfirmation.encryptedToken` alongside `tokenHash`.
-   `OrderConfirmation.invalidatedAt` to record invalidation.
-   `Cart.version` to detect cart changes after preview.
-   `Cart.budgetLimit` for a request-specific budget.
-   `OrderStatus.CANCELLED` for cancellation state.
-   `Order.restaurantId` to bind an order to its restaurant.
-   `OrderItem.dishNameSnapshot` and nullable `dishId` for historical
    integrity.

These fields are part of the current model and must not be removed
merely because they were absent from the first planning draft.

------------------------------------------------------------------------

## 17. Implemented Relationships and Constraints

### 17.1 Relationships confirmed in Prisma

-   `User` has an optional one-to-one `UserProfile`.
-   `User` has many `UserAddress`, `UserAllergen`, `Cart`, `Order`, and
    `OrderConfirmation` records.
-   `Restaurant` has many `Dish` and `Order` records.
-   `Dish` belongs to one `Restaurant`.
-   `Dish` has many `DishAllergen`, `CartItem`, and `OrderItem` records.
-   `Cart` has many `CartItem` and `OrderConfirmation` records.
-   `Order` has many `OrderItem` and `OrderEvent` records.
-   `OrderItem.dishId` is nullable and uses `onDelete: SetNull`,
    preserving the order item if a dish is deleted.

### 17.2 Constraints already represented in the Prisma schema

  --------------------------------------------------------------------------------
  Requirement                         Current schema implementation
  ----------------------------------- --------------------------------------------
  Unique user email                   `User.email @unique` (nullable)

  One profile per user                `UserProfile.userId @id`

  One user/allergen pair              Composite primary key `(userId, allergen)`

  Unique restaurant source ID         `Restaurant.id @id`

  Unique dish source ID               `Dish.id @id`

  Dish belongs to restaurant          Foreign key `Dish.restaurantId`

  Unique dish/allergen pair           Composite primary key `(dishId, allergen)`

  Unique dish per cart                `CartItem @@unique([cartId, dishId])`

  Unique confirmation token hash      `OrderConfirmation.tokenHash @unique`

  User/order lookup                   `Order @@index([userId, createdAt])`

  Order lifecycle lookup              `Order @@index([status, createdAt])`

  Order event lookup                  `OrderEvent @@index([orderId, createdAt])`
  --------------------------------------------------------------------------------

### 17.3 Constraints not currently declared in the Prisma schema

The following rules are described in the original design or required for
robust integrity, but are not expressed as Prisma schema constraints in
the supplied model:

1.  At most one `ACTIVE` cart per user.
2.  At most one default address per user.
3.  Latitude and longitude range checks.
4.  Non-negative prices, budgets, totals, and unit prices.
5.  Ratings constrained to 0--5.
6.  Positive cart/order quantities.
7.  Non-negative preparation minutes.
8.  Allowed spice-level range.
9.  Valid `priceBand` range.
10. `Order.total` consistency with subtotal and any future
    fees/discounts.
11. `OrderConfirmation` address ownership and cart/user ownership at
    database constraint level.

**Recommendation:** implement the first two as PostgreSQL partial unique
indexes in SQL migrations. Implement numeric and range checks as SQL
`CHECK` constraints. Keep API validation as the user-friendly validation
layer; do not rely on it as the only integrity protection.

Example migration SQL (adapt table/column names to the generated
migration and test before applying):

``` sql
CREATE UNIQUE INDEX carts_one_active_per_user
ON carts (user_id)
WHERE status = 'ACTIVE';

CREATE UNIQUE INDEX user_addresses_one_default_per_user
ON user_addresses (user_id)
WHERE is_default = TRUE;

ALTER TABLE user_addresses
  ADD CONSTRAINT user_addresses_latitude_range
  CHECK (latitude IS NULL OR latitude BETWEEN -90 AND 90),
  ADD CONSTRAINT user_addresses_longitude_range
  CHECK (longitude IS NULL OR longitude BETWEEN -180 AND 180);

ALTER TABLE restaurants
  ADD CONSTRAINT restaurants_rating_range
  CHECK (rating IS NULL OR rating BETWEEN 0 AND 5),
  ADD CONSTRAINT restaurants_price_band_range
  CHECK (price_band IS NULL OR price_band BETWEEN 1 AND 4);

ALTER TABLE dishes
  ADD CONSTRAINT dishes_price_nonnegative CHECK (price >= 0),
  ADD CONSTRAINT dishes_rating_range
  CHECK (rating IS NULL OR rating BETWEEN 0 AND 5),
  ADD CONSTRAINT dishes_prep_minutes_nonnegative CHECK (prep_minutes >= 0),
  ADD CONSTRAINT dishes_spice_level_range
  CHECK (spice_level IS NULL OR spice_level BETWEEN 1 AND 5);

ALTER TABLE user_profiles
  ADD CONSTRAINT user_profiles_budget_nonnegative
  CHECK (default_budget >= 0);

ALTER TABLE carts
  ADD CONSTRAINT carts_budget_limit_nonnegative
  CHECK (budget_limit IS NULL OR budget_limit >= 0),
  ADD CONSTRAINT carts_version_positive CHECK (version >= 1);

ALTER TABLE cart_items
  ADD CONSTRAINT cart_items_quantity_positive CHECK (quantity BETWEEN 1 AND 99),
  ADD CONSTRAINT cart_items_unit_price_nonnegative CHECK (unit_price >= 0);

ALTER TABLE orders
  ADD CONSTRAINT orders_subtotal_nonnegative CHECK (subtotal >= 0),
  ADD CONSTRAINT orders_total_nonnegative CHECK (total >= 0),
  ADD CONSTRAINT orders_delivery_latitude_range
  CHECK (delivery_latitude IS NULL OR delivery_latitude BETWEEN -90 AND 90),
  ADD CONSTRAINT orders_delivery_longitude_range
  CHECK (delivery_longitude IS NULL OR delivery_longitude BETWEEN -180 AND 180);

ALTER TABLE order_items
  ADD CONSTRAINT order_items_quantity_positive CHECK (quantity > 0),
  ADD CONSTRAINT order_items_unit_price_nonnegative CHECK (unit_price >= 0),
  ADD CONSTRAINT order_items_line_total_nonnegative CHECK (line_total >= 0);
```

Before adding a partial unique index, check existing rows for duplicate
active carts or default addresses and reconcile them. The spice range
and price-band range above assume the values currently used by the API;
verify them against the dataset and application rules before applying.

------------------------------------------------------------------------

## 18. Important Design Decisions and Corrections

### 18.1 Confirmation token storage

The supplied schema stores both:

-   `tokenHash`: SHA-256 hash used to validate the submitted token.
-   `encryptedToken`: encrypted copy that can be decrypted by the API.

This differs from the original proposal, which recommended storing only
a hash.

**Security trade-off:** a hash-only design is safer because the original
token cannot be recovered from the database. The current encrypted-token
design supports a client flow where the browser can confirm using only
`confirmationId` and the API retrieves the encrypted token internally.
If the product requires this behaviour, keep authenticated encryption
(AEAD), a strong key from the secret manager, key rotation planning, and
strict log redaction. If clients always return the raw token received
from preview, remove `encryptedToken` in a dedicated migration and
simplify the API contract.

Do not remove `encryptedToken` without first checking the current
checkout and MCP flows.

### 18.2 Confirmation address relation

`OrderConfirmation.addressId` is a nullable scalar UUID but does not
currently define a Prisma relation to `UserAddress`.

This is workable when the API validates address ownership during preview
and stores an immutable address snapshot at order placement. However,
the database cannot enforce that the selected address belongs to the
same user.

Recommended options:

-   Keep the scalar and document application-level ownership validation;
    or
-   Add a relation to `UserAddress` and a composite ownership constraint
    if stronger relational enforcement is required.

Do not add a simple foreign key alone and assume it proves ownership. A
normal FK proves that the address exists, not that it belongs to
`OrderConfirmation.userId`.

### 18.3 User/profile and allergen policy

`UserProfile` has a single diet enum and default budget. `UserAllergen`
stores free-form strings. The application must define one canonical
allergen vocabulary and normalize case/whitespace at write time and
query time.

Do not silently map unknown allergen labels to a known label. Either
reject unsupported labels or retain them as explicit custom values and
ensure matching is consistent.

### 18.4 Dish dietary classification

`Dish.vegType` is a string while `UserProfile.diet` is an enum. This is
acceptable only if the API maps source values to a documented canonical
set, for example `veg`, `egg`, `nonveg`.

Do not assume all dataset values match these examples. Verify
`dataset/README.md`, `dishes.json`, and seed validation before enforcing
a database enum or check constraint.

### 18.5 Budget model

The schema has both `UserProfile.defaultBudget` and `Cart.budgetLimit`.
This is a sound separation:

-   `defaultBudget` is the user's saved default.
-   `budgetLimit` is an optional per-cart override.

The API must define precedence. Recommended: use `Cart.budgetLimit` when
present; otherwise use `UserProfile.defaultBudget`. If the default
budget is a preference rather than a hard cap, the API must explicitly
distinguish a warning from a hard rejection. Never silently raise the
user's budget.

### 18.6 High-value confirmation

The schema does not currently store a separate high-value
acknowledgement or threshold-confirmation flag. If orders above ₹2,000
require an additional explicit acknowledgement, the order
preview/confirmation flow must bind that acknowledgement to the same
preview snapshot.

Possible minimal addition:

``` prisma
model OrderConfirmation {
  // Existing fields...
  highValueAcknowledgedAt DateTime? @map("high_value_acknowledged_at") @db.Timestamptz(6)
}
```

This field is only needed if the policy requires a separate
acknowledgement step. An alternative is to issue a second confirmation
record/token. The API must enforce the rule; adding a nullable column
alone does not implement it.

### 18.7 Historical order snapshots

The current `OrderItem` preserves dish name, unit price, quantity, and
line total. It does not preserve diet classification or allergen
metadata at purchase time.

If audit/support requirements need to show what dietary/allergen
information was presented at purchase time, add a JSONB snapshot or
explicit scalar fields. This should be a deliberate product/privacy
decision because allergen information can change and source catalogue
metadata may be corrected.

### 18.8 Currency and totals

`Cart.currency` and `Order.currency` use `CHAR(3)` and default to `INR`.
Monetary values use PostgreSQL `DECIMAL(10,2)`, which is appropriate for
this application's current currency model.

`subtotal` and `total` currently exist separately. If delivery fees,
taxes, discounts, or platform fees are introduced, model them explicitly
rather than silently making `total` differ from `subtotal`.

------------------------------------------------------------------------

## 19. Recommended Indexes and Migration Work

The supplied Prisma schema already defines many useful indexes. The
following should be reviewed:

  ---------------------------------------------------------------------------------------
  Table                   Current index coverage  Recommendation
  ----------------------- ----------------------- ---------------------------------------
  `users`                 Unique email            Sufficient for login lookup

  `user_profiles`         City                    Keep if city-based profile queries are
                                                  used

  `user_addresses`        User ID                 Add partial unique default-address
                                                  index

  `user_allergens`        Allergen                Composite PK starts with user ID;
                                                  allergen index supports reverse lookup

  `restaurants`           City/cuisine,           Appropriate for current catalog filters
                          city/rating DESC,       
                          city/isOpen             

  `dishes`                Restaurant ID, price,   Consider `(restaurantId, isAvailable)`
                          vegType/price,          if menu queries show need
                          category/price          

  `dish_allergens`        Allergen/dish ID        Good for allergen exclusion queries

  `carts`                 User ID/status          Add partial unique active-cart index

  `cart_items`            Unique cart/dish        Appropriate

  `order_confirmations`   User ID/expiry, unique  Consider
                          token hash              `(cartId, consumedAt, invalidatedAt)`
                                                  if invalidation queries are frequent

  `orders`                User/createdAt,         Appropriate
                          status/createdAt        

  `order_items`           Order ID                Appropriate

  `order_events`          Order/createdAt         Appropriate
  ---------------------------------------------------------------------------------------

Do not add indexes solely because they appear in a design document. Use
query plans and production-like data to validate additional indexes.

------------------------------------------------------------------------

## 20. Prisma Version, Generator and Migration Rules

The supplied generator is:

``` prisma
generator client {
  provider = "prisma-client"
  output   = "../generated/prisma"
}
```

This is not the legacy `prisma-client-js` generator. Keep the generator
and output path consistent with the installed Prisma CLI/client version
and the import paths used by the API and seed scripts.

The schema uses:

``` prisma
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}
```

Verify this datasource configuration against the pinned Prisma major
version. Prisma configuration conventions differ across major versions;
do not mix Prisma 6 and Prisma 7 configuration examples.

Required validation after any schema change:

``` bash
# Run from repository root or the API workspace as appropriate
npx prisma format --schema apps/api/prisma/schema.prisma
npx prisma validate --schema apps/api/prisma/schema.prisma
npx prisma generate --schema apps/api/prisma/schema.prisma
```

Then create a migration from the API workspace using the project's
existing migration workflow. Review generated SQL before applying it.
Never use `db push` as a replacement for a committed migration in a
shared or production database.

After migration: - Verify the database schema matches the Prisma
schema. - Run seed twice and confirm it is idempotent. - Confirm the
expected restaurant/dish counts. - Run API integration tests against a
disposable PostgreSQL database. - Test confirmation replay and
concurrent confirmation attempts.

------------------------------------------------------------------------

## 21. Database Acceptance Checklist --- Updated

-   [x] All core commerce and identity models are represented in the
    supplied Prisma schema.
-   [x] User profile supports all four required diet values.
-   [x] User and dish allergens use normalized join tables.
-   [x] Restaurant and dish source IDs are string primary keys.
-   [x] Cart and order records are user-associated.
-   [x] Cart items are unique per cart/dish pair.
-   [x] Order items preserve purchase-time name and price.
-   [x] Confirmation records store expiry, consumption, invalidation,
    cart version and cart hash.
-   [x] Order lifecycle includes cancellation.
-   [ ] Enforce one active cart per user with a partial unique index.
-   [ ] Enforce one default address per user with a partial unique
    index.
-   [ ] Add database CHECK constraints for numeric and coordinate
    ranges.
-   [ ] Decide whether `OrderConfirmation.addressId` needs a relational
    FK/ownership constraint.
-   [ ] Decide whether encrypted confirmation token storage is required
    by the client flow.
-   [ ] Define and enforce canonical `vegType` and allergen
    vocabularies.
-   [ ] Implement budget and high-value confirmation policy in API
    logic.
-   [ ] Verify dataset field mappings and seed counts.
-   [ ] Validate schema and migrations against the exact pinned Prisma
    version.
-   [ ] Run migration, seed, integration and concurrency tests.

------------------------------------------------------------------------

## 22. Files Required to Complete Database Verification

The Prisma schema and this design document are enough to perform a
model-level review, but not enough to certify that the deployed
database, migrations, seed data and dataset mappings are correct.

For a complete verification, provide or confirm these files:

1.  `apps/api/prisma/schema.prisma` --- exact current schema (the pasted
    schema should be checked against the repository copy).
2.  `apps/api/prisma/migrations/` --- all migration folders and
    `migration_lock.toml`.
3.  `apps/api/prisma/seed.ts` --- dataset import/upsert logic.
4.  `dataset/README.md` --- authoritative field definitions and allowed
    source values.
5.  `apps/api/package.json` and root `package.json` --- exact Prisma
    CLI/client versions and scripts.
6.  `apps/api/prisma/prisma.config.ts` or root `prisma.config.ts`, if
    present --- needed for Prisma versions/configuration that use it.
7.  `dataset/restaurants.json` and `dataset/dishes.json` --- needed to
    verify actual IDs, categories, `vegType`, allergens, spice values,
    nullability and data ranges. These can be omitted if the dataset
    README and seed validation already prove the mappings and counts.

Do not upload `.env` files, database passwords, JWT secrets, API keys,
or production database dumps.

**Current verification boundary:** The Prisma model supplied in the
conversation was compared with the uploaded design document. The
migration history, live PostgreSQL schema, seed implementation and
actual dataset values have not yet been inspected. Therefore, this
document records the supplied Prisma model as the current baseline but
does not claim that all database constraints exist in PostgreSQL or that
migrations have been applied successfully.

------------------------------------------------------------------------

## 23. Final Database Design Status

The original design is now updated to reflect the supplied Prisma
schema. It should be treated as a hybrid document:

-   Sections 1--15 describe the intended logical design and original
    requirements.
-   Sections 16--20 describe the current Prisma implementation and the
    corrections still recommended.
-   Sections 21--22 define what remains to be verified before the
    database design can be marked complete.

The most important outstanding database-level work is enforcing one
active cart and one default address, adding range/positive-value checks,
and verifying that migrations and seed data match the current Prisma
schema.

The next step is to inspect the migration history, seed script, dataset
README and pinned Prisma version before making schema changes. This
avoids creating duplicate or conflicting migrations and prevents
breaking existing data.

------------------------------------------------------------------------

## 24. Migration, Seed and Dataset Verification (December 2026)

This section records the additional review of the supplied files:

- Current `schema.prisma`.
- Five SQL migration files, in the order supplied.
- `seed.ts`.
- Dataset `README.md`.
- API `package.json`.
- `dishes.json`.

This is a documentation and consistency review. It does not claim that a
migration was applied to a live database or that the application test
suite was executed.

### 24.1 Migration sequence

| Supplied migration | Change | Review result |
|---|---|---|
| `migration.sql` | Creates the initial enums, tables, indexes and foreign keys | Core relational structure is present. |
| `migration(1).sql` | Adds nullable `order_confirmations.address_id` | Column exists; no foreign key is added. |
| `migration(2).sql` | Adds nullable `users.name` | Consistent with the current Prisma model. |
| `migration(3).sql` | Adds `DishCategory`, `dishes.category`, and category/price index | Consistent with the current Prisma model. |
| `migration(4).sql` | Adds required `order_confirmations.encrypted_token` | Adds a non-null column without a default or backfill. Applying this to a non-empty table will fail. |

The fifth migration contains a Prisma warning that the required column
cannot be added without a default when the table is not empty. This is a
migration safety observation, not a claim that the migration has failed
in the user's environment.

### 24.2 Prisma schema alignment

The supplied Prisma schema uses the `prisma-client` generator and writes
the generated client to `../generated/prisma`. The seed script imports
`../generated/prisma/client`, which is consistent with that output path.
The datasource is PostgreSQL and reads `DATABASE_URL` from the
environment.

The supplied schema contains 13 models and four enums:

- Models: `User`, `UserProfile`, `UserAddress`, `UserAllergen`,
  `Restaurant`, `Dish`, `DishAllergen`, `Cart`, `CartItem`,
  `OrderConfirmation`, `Order`, `OrderItem`, and `OrderEvent`.
- Enums: `UserDiet`, `CartStatus`, `OrderStatus`, and `DishCategory`.

The initial migration creates the first three enums; the category enum
is added by the later category migration. The subsequent migrations
account for the `name`, `address_id`, `category`, and `encrypted_token`
columns present in the current schema.

`OrderConfirmation.addressId` is a nullable scalar UUID in Prisma and
has no declared relation to `UserAddress`. The supplied SQL migration
also adds the column without a foreign key. The current database model
therefore does not enforce address referential integrity for this field.

### 24.3 Database constraints represented

The migrations include primary keys, the declared foreign keys, the
unique user email, unique confirmation token hash, unique cart/dish
pairs, and the indexes represented in the Prisma schema.

The supplied migrations do not define database CHECK constraints for
numeric ranges, coordinates, positive quantities, or ratings. They also
do not define partial unique indexes for one active cart per user or one
default address per user. These are recorded as absent from the supplied
migration SQL; application-level validation may exist separately.

### 24.4 Seed implementation

The supplied seed script:

- Loads `restaurants.json` and `dishes.json` from the dataset directory.
- Removes a UTF-8 BOM before parsing JSON.
- Requires exactly 120 restaurants and 3,000 dishes.
- Checks duplicate restaurant IDs and duplicate dish IDs.
- Checks that every dish references a restaurant in the loaded dataset.
- Checks dish category membership and that allergens are arrays.
- Upserts restaurants individually.
- Upserts dishes in batches of 100 using Prisma transactions.
- Replaces a dish's allergen rows on update.

The validation does not explicitly check every numeric field or enforce
a canonical `veg_type` vocabulary before database writes. Restaurant
upserts and dish batches are not wrapped in one transaction covering the
entire seed operation. The script does not delete database catalogue
records that are absent from a later dataset version.

### 24.5 Dataset README and dish data

The README describes 120 restaurants across six cities and 3,000 dishes,
with 25 dishes per restaurant. It documents `veg_type` values as `veg`,
`egg`, and `nonveg`, and states a spice-level range of 1 to 5. It also
warns that restaurant descriptions may contain prompt injections and
must be treated as data rather than instructions.

The uploaded `dishes.json` contains the `category` field, which is not
listed in the README's dish-field description. The dataset includes
`spice_level` values of 0 as well as values 1 through 5. The supplied
seed validation accepts these values because it does not enforce the
README's stated lower bound. Therefore, the README and dataset are not
fully consistent on the spice-level range.

The observed `veg_type` values in the supplied dish data are `veg`,
`egg`, and `nonveg`, consistent with the README. The Prisma field is a
string rather than an enum.

### 24.6 API package information

The supplied API `package.json` declares:

- `@prisma/client`: `^6.19.3`.
- `prisma`: `^6.19.3`.
- Express: `^5.3.0`.
- TypeScript: `^7.1.2`.
- Vitest: `^5.1.2`.
- MCP SDK: `^1.32.3`.

The package defines `test`, `db:seed`, `dev`, and `eval` scripts. The
uploaded package is the API package; root workspace configuration was
not included in this review.

### 24.7 Verification boundary

The findings in this section are based on the supplied files. They do
not establish the state of a live PostgreSQL database, the contents of
its `_prisma_migrations` table, whether each migration has been applied,
or whether the seed script and API tests pass in the user's environment.
No database or application source files were changed as part of this
review.

------------------------------------------------------------------------

## 25. Final Status

The database design document now records both the logical design and the
supplied implementation evidence from the Prisma schema, migration SQL,
seed script, package configuration, dataset README, and dish dataset.

The supplied Prisma schema and migration sequence are structurally
consistent for the model additions reviewed. The migration that adds
`encrypted_token` is unsafe for a non-empty confirmation table as
written. `OrderConfirmation.addressId` has no database foreign key or
Prisma relation. The supplied migrations do not include the partial
unique indexes or range CHECK constraints discussed in earlier design
sections. The dataset README also needs to be read alongside the actual
dataset because its spice-level range description does not cover the
observed zero values, and it omits the category field.

This document is an audit record, not a migration patch or a claim of
successful deployment. No corrective SQL or application changes are
included.
