# Twiggy Genie --- Bonus Features Roadmap

> **Purpose:** This document tracks optional features to implement only
> after all mandatory requirements (M1--M6) are complete, tested,
> documented, and stable.
>
> **Priority rule:** Do not start bonus work while mandatory guardrails,
> hidden-test readiness, evaluation results, deployment, or required
> documentation remain incomplete.

## 1. Completion Gate Before Bonus Work

Before selecting any bonus feature, confirm all of the following:

-   [ ] M1--M6 mandatory requirements are implemented.
-   [ ] At least 25 sample intents run end to end through a reproducible
    evaluation script.
-   [ ] Evaluation reports task success, constraint violations, average
    tool calls, latency, and cost.
-   [ ] Evaluation results and known limitations are documented in
    `README.md`.
-   [ ] Allergen, diet, budget, prompt-injection, user-isolation, and
    confirmation-flow tests pass.
-   [ ] MCP server works from at least one real MCP client (MCP
    Inspector, Claude Desktop, or Cursor).
-   [ ] API, web app, and MCP server have passing type checks and
    relevant automated tests.
-   [ ] Deployment and `ARCHITECTURE.md` are complete.
-   [ ] No known critical or high-severity defects remain.

If any item is unchecked, return to mandatory implementation instead of
starting bonus work.

## 2. Bonus Feature Overview

  ----------------------------------------------------------------------------
  ID            Feature          Evaluation value Suggested     Complexity
                                                  priority      
  ------------- --------------- ----------------- ------------- --------------
  G1            Streaming            Good-to-have High          Medium
                replies and                                     
                readable                                        
                tool-call trace                                 

  G2            Preference           Good-to-have Medium        Medium--High
                memory from                                     
                past orders                                     

  G3            Live order           Good-to-have High          Medium
                tracking inside                                 
                chat                                            

  B1            Voice ordering              Bonus Medium        High
                (speech in and                                  
                out)                                            

  B2            Hinglish                    Bonus High          Medium
                ordering                                        

  B3            Group ordering              Bonus Low           High
                through a                                       
                shared link                                     

  B4            Time-of-day and             Bonus Low           Medium
                weather-aware                                   
                suggestions                                     
  ----------------------------------------------------------------------------

Priorities are recommendations, not a required implementation order.
Select based on remaining time, reliability, and demonstrable value.

------------------------------------------------------------------------

## 3. G1 --- Streaming Replies and Readable Tool-Call Trace

### Goal

Show the assistant's response as it is generated and make tool activity
understandable to the user without exposing secrets or internal
implementation details.

### Proposed implementation

-   Use Server-Sent Events (SSE) from the API to the Next.js web app,
    unless an existing streaming mechanism already meets the
    requirement.
-   Stream typed events such as:
    -   `message_start`
    -   `text_delta`
    -   `tool_call_started`
    -   `tool_call_completed`
    -   `tool_call_failed`
    -   `message_completed`
-   Display tool activity in a compact timeline, for example:
    -   Searching restaurants
    -   Checking the menu
    -   Adding the selected dish to the cart
    -   Preparing an order preview
-   Keep user-facing explanations separate from raw tool payloads.
-   Do not stream access tokens, confirmation tokens, private addresses,
    raw authorization headers, or sensitive provider data.
-   Handle reconnects, cancelled requests, timeouts, and partial
    responses.
-   Ensure streamed output does not imply an order was placed before the
    API confirms it.

### Acceptance criteria

-   [ ] Assistant text appears incrementally rather than only after the
    full response.
-   [ ] Tool calls appear in the correct order with success/failure
    states.
-   [ ] Failed or timed-out tools produce a clear user-facing message.
-   [ ] Sensitive fields are redacted from the trace and server logs.
-   [ ] Streaming and non-streaming paths produce consistent final
    answers.
-   [ ] The UI remains usable if the connection closes mid-response.

## 4. G2 --- Preference Memory from Past Orders

### Goal

Allow the assistant to use a user's previous orders to answer requests
such as "your usual from Meghana's?" while keeping the user in control.

### Proposed implementation

-   Derive preference signals from the authenticated user's own order
    history.
-   Start with transparent, explainable signals:
    -   Frequently ordered dishes
    -   Frequently visited restaurants
    -   Typical spice preference, only when explicitly provided or
        reliably represented
    -   Common dietary selections
    -   Typical order size or budget range
-   Store structured preference summaries, not unrestricted conversation
    transcripts.
-   Scope every query and record by authenticated `userId`.
-   Provide controls to view, correct, disable, and delete preference
    memory.
-   Treat historical order data as preference evidence, not as
    permission to place an order.
-   Re-check current availability, price, diet, allergens, budget, and
    restaurant opening status on every new order.
-   Ask the user when the remembered preference is ambiguous or
    conflicts with current instructions.

### Acceptance criteria

-   [ ] A user's memory cannot be accessed by another user.
-   [ ] The assistant can explain which past-order pattern informed a
    suggestion.
-   [ ] Current explicit instructions override remembered preferences.
-   [ ] Dietary and allergen guardrails always run again.
-   [ ] Users can disable and clear preference memory.
-   [ ] Memory never bypasses preview and explicit order confirmation.

## 5. G3 --- Live Order Tracking Inside Chat

### Goal

Push order status updates into the assistant conversation while an order
progresses through the lifecycle.

### Proposed implementation

-   Reuse the existing order lifecycle and `OrderEvent` records.
-   Publish status events through SSE; use WebSockets only if
    bidirectional communication is genuinely required.
-   Authenticate the stream and verify that the requested order belongs
    to the current user.
-   Send only necessary event fields, such as order ID, status,
    timestamp, and safe status note.
-   Support reconnecting from the last received event, preferably with
    event IDs or a persisted cursor.
-   Show a compact tracking timeline in the chat.
-   Fall back to polling or a manual refresh if the stream is
    unavailable.
-   Do not allow a client to publish or forge order status transitions.

### Acceptance criteria

-   [ ] A user receives updates for their own order without repeatedly
    refreshing.
-   [ ] Another user's order cannot be subscribed to or observed.
-   [ ] Events appear in lifecycle order and are not duplicated in the
    UI.
-   [ ] Reconnecting clients can recover missed events.
-   [ ] The UI handles cancellation, delivery, disconnects, and stale
    connections.
-   [ ] The database remains the source of truth for order status.

------------------------------------------------------------------------

## 6. B1 --- Voice Ordering (Speech In and Out)

### Goal

Allow users to speak an order and hear the assistant's response.

### Proposed implementation

-   Add a microphone control with explicit recording state and
    permission handling.
-   Convert speech to text using a speech-recognition service supported
    by the deployment environment.
-   Pass the recognized text through the existing Genie agent and the
    same MCP tools.
-   Read assistant responses aloud using text-to-speech.
-   Show the recognized transcript before consequential actions.
-   Require the normal cart preview and explicit confirmation flow;
    voice input must not bypass it.
-   Provide a text-only fallback when microphone permission,
    recognition, or playback is unavailable.
-   Define retention and deletion behaviour for audio and transcripts.
    Avoid storing raw audio unless necessary and explicitly disclosed.

### Acceptance criteria

-   [ ] User can start, stop, and cancel recording.
-   [ ] Recognized text is visible and can be corrected.
-   [ ] Speech recognition errors do not trigger unintended cart or
    order actions.
-   [ ] Spoken responses match the final text response.
-   [ ] The user must explicitly confirm the order after seeing the
    preview.
-   [ ] Permission denial and unsupported browsers have usable
    fallbacks.

## 7. B2 --- Hinglish Ordering

### Goal

Support natural mixed Hindi-English requests, including common
food-ordering phrases.

### Proposed implementation

-   Add Hinglish examples to the agent's language and intent tests.
-   Preserve dish, restaurant, address, and brand names accurately; do
    not translate catalog identifiers.
-   Support common patterns such as:
    -   "Ek paneer roll add kar do."
    -   "Isko do quantity kar do."
    -   "Kuch less spicy suggest karo."
    -   "Mera order kahan tak pahucha?"
-   Ask a clarification question when the language or item reference is
    ambiguous.
-   Keep prices, quantities, allergens, and confirmation wording
    unambiguous.
-   Apply the same server-side guardrails regardless of language.
-   Add a small evaluation set covering Hindi, English, and
    mixed-language requests.

### Acceptance criteria

-   [ ] Common Hinglish ordering requests map to the correct intents and
    tools.
-   [ ] Dish and restaurant names are not silently changed.
-   [ ] Quantity changes and substitutions are correctly understood.
-   [ ] Ambiguous requests trigger clarification instead of guessing.
-   [ ] Diet, allergen, budget, and confirmation rules behave
    identically across languages.

## 8. B3 --- Group Ordering Through a Shared Link

### Goal

Let multiple participants add items to a shared group cart before one
authorized person reviews and places the order.

### Proposed implementation

-   Create a group session linked to an owner and a restaurant.
-   Generate a high-entropy, revocable invite token with an expiry time.
-   Store only a hash of the invite token where practical.
-   Give participants scoped permissions to add, edit, or remove only
    their own contributions.
-   Keep participant identity and item ownership visible.
-   Enforce one restaurant per group cart unless cross-restaurant
    ordering is explicitly designed and supported.
-   Revalidate availability, prices, dietary constraints, and allergens
    at preview time.
-   Let the group owner review the consolidated cart and resolve
    conflicts.
-   Require the owner to complete the normal preview and explicit
    confirmation process.
-   Add limits for participant count, session lifetime, and abuse
    prevention.

### Acceptance criteria

-   [ ] Participants can join only with a valid, unexpired invite.
-   [ ] Revoked or expired links stop working.
-   [ ] Participants cannot modify another participant's items without
    permission.
-   [ ] The owner can see who added each item.
-   [ ] Group totals and item quantities are calculated correctly.
-   [ ] Final order placement still requires a valid preview
    confirmation.
-   [ ] Group sessions cannot expose private profile or address data to
    participants.

## 9. B4 --- Time-of-Day and Weather-Aware Suggestions

### Goal

Offer relevant suggestions based on local time and, when available,
current weather.

### Proposed implementation

-   Use the user's saved city or an explicitly selected delivery
    location; do not infer a precise location without permission.
-   Treat time-of-day as a soft ranking signal, not a hard restriction.
-   Use a weather provider only after checking availability, cost, rate
    limits, and data-use terms.
-   Clearly distinguish live weather data from unavailable or stale
    data.
-   Explain suggestions briefly, for example, "Suggested because it is
    rainy in your selected city."
-   Never claim a restaurant is open or a dish is available based only
    on time or weather.
-   Re-check live restaurant hours, menu availability, delivery area,
    and prices through the Commerce API.

### Acceptance criteria

-   [ ] Suggestions use the correct local time zone.
-   [ ] Weather-based suggestions appear only when fresh weather data is
    available.
-   [ ] Users can ignore or disable contextual suggestions.
-   [ ] No unavailable dish or closed restaurant is recommended as
    orderable.
-   [ ] Time and weather signals never override user preferences or
    guardrails.

------------------------------------------------------------------------

## 10. Shared Engineering and Security Rules

All bonus features must follow these rules:

1.  **Server-side enforcement:** Never rely on the prompt or frontend
    alone for authorization, diet, allergen, budget, ownership, or order
    confirmation.
2.  **User isolation:** Every user-specific query must be scoped to the
    authenticated user or an explicitly authorized group session.
3.  **Least privilege:** Give shared links and streaming connections
    only the permissions they need.
4.  **Secret handling:** Never expose JWTs, MCP access tokens,
    confirmation tokens, API keys, or private provider payloads in the
    UI, logs, or evaluation output.
5.  **Explicit confirmation:** No bonus feature may place, cancel, or
    materially change an order without the required user authorization.
6.  **Failure handling:** Every external service and real-time
    connection needs timeout, error, retry, and fallback behaviour.
7.  **Observability:** Log safe event metadata and errors without
    storing unnecessary personal data.
8.  **Testing:** Add unit, integration, authorization, and regression
    tests for each feature.
9.  **Documentation:** Update `README.md` and `ARCHITECTURE.md` with
    actual behaviour, configuration, limitations, and setup steps.
10. **Honest claims:** Mark a feature complete only after its acceptance
    criteria pass.

## 11. Suggested Implementation Order

If time is limited, use this order:

1.  **G1 --- Streaming and tool trace:** Improves transparency and the
    user experience.
2.  **G3 --- Live order tracking:** Builds naturally on the existing
    order lifecycle and event records.
3.  **B2 --- Hinglish:** Adds language accessibility without requiring a
    major infrastructure change.
4.  **G2 --- Preference memory:** Adds useful personalization with
    additional privacy and data-model work.
5.  **B1 --- Voice ordering:** Adds speech recognition and synthesis
    integration.
6.  **B4 --- Time/weather suggestions:** Optional contextual
    recommendations dependent on reliable external data.
7.  **B3 --- Group ordering:** Highest coordination and authorization
    complexity; implement only with sufficient time for security
    testing.

This is a suggested sequence, not a commitment. Reassess after mandatory
work is complete.

## 12. Bonus Completion Tracker

  Feature                        Planned   In progress   Tested   Documented
  ----------------------------- --------- ------------- -------- ------------
  G1 Streaming and tool trace     \[ \]       \[ \]      \[ \]      \[ \]
  G2 Preference memory            \[ \]       \[ \]      \[ \]      \[ \]
  G3 Live order tracking          \[ \]       \[ \]      \[ \]      \[ \]
  B1 Voice ordering               \[ \]       \[ \]      \[ \]      \[ \]
  B2 Hinglish                     \[ \]       \[ \]      \[ \]      \[ \]
  B3 Group ordering               \[ \]       \[ \]      \[ \]      \[ \]
  B4 Time/weather suggestions     \[ \]       \[ \]      \[ \]      \[ \]

## 13. Definition of Done

A bonus feature is complete only when:

-   Its acceptance criteria pass.
-   Automated tests cover normal, invalid, unauthorized, and failure
    scenarios.
-   It does not regress M1--M6.
-   It has been tested in the deployed or intended runtime environment.
-   Setup and configuration are documented.
-   Secrets and personal data are handled safely.
-   The README describes the feature accurately and does not claim
    unimplemented behaviour.

**Final rule:** Mandatory requirements first. Bonus features only when
the core system is secure, evaluated, reproducible, and ready to
demonstrate.
