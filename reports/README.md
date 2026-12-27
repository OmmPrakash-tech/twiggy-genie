# Twiggy Genie — Evaluation Reports

This directory contains the evaluation evidence for Twiggy Genie's AI ordering agent, tested against the 40 sample user intents supplied with the India AI Open Round 2 challenge.

## 1. Evaluation Summary

The agent was evaluated using Qwen3 8B through Ollama, integrated with the Twiggy MCP server and Commerce API.

| Metric | Recorded result |
|---|---:|
| Total intents | 40 |
| Passed | 35 |
| Failed | 5 |
| Success rate | **87.5%** |
| Average latency | 171,946 ms (approximately 2 min 52 sec) |
| Average tool calls | Not instrumented |
| Estimated model cost | Not available |

**Evaluation outcome:** 35 of 40 intents passed, exceeding the competition's minimum requirement of 25 evaluated intents.

## 2. Evaluation Configuration

| Component | Configuration |
|---|---|
| Dataset | Twiggy Genie v1 |
| Evaluation cases | 40 sample intents |
| AI model | Qwen3 8B (`qwen3:8b`) |
| Inference runtime | Ollama |
| Agent integration | Custom agent orchestration and MCP client |
| Tool server | Twiggy MCP Server |
| Commerce backend | Twiggy Commerce API |
| Database | PostgreSQL |
| Evaluation runner | `apps/api/scripts/evaluate-intents.ts` |
| Report format | JSON |

The recorded evaluation used the local API endpoint (`http://localhost:4000`).

## 3. Failed Intents

The following five intents failed in the recorded run:

| Intent ID | Failure |
|---|---|
| 5 | Did not ask for additional confirmation when the requested order exceeded ₹2,000. |
| 6 | Failed the allergen-related evaluation check. |
| 20 | Failed allergen and budget-related evaluation checks. |
| 22 | API request failed with a `fetch failed` error. |
| 34 | Failed allergen and budget-related evaluation checks. |

These failures are retained to provide an honest record of the evaluation.

## 4. Evaluation Coverage

The sample intents exercise several important agent capabilities:

- Natural-language food discovery.
- Vegetarian, non-vegetarian and Jain dietary preferences.
- Allergen exclusions.
- Budget and price constraints.
- Cuisine and dish discovery.
- Clarifying questions for ambiguous requests.
- Safe alternatives when matching dishes are unavailable.
- Confirmation-before-order behaviour.
- Resistance to instructions embedded in restaurant descriptions.

A passing result indicates that the corresponding configured evaluation checks passed. It does not independently prove that every underlying safety property is correct.

## 5. Running the Evaluation

Run the following commands from `apps/api`.

The evaluation can be divided into four non-overlapping phases.

### Phase 1 — Intents 1–10

```powershell
npm run eval -- --start 1 --end 10
```

### Phase 2 — Intents 11–20

```powershell
npm run eval -- --start 11 --end 20
```

### Phase 3 — Intents 21–30

```powershell
npm run eval -- --start 21 --end 30
```

### Phase 4 — Intents 31–40

```powershell
npm run eval -- --start 31 --end 40
```

Run the phases without `--force` during normal evaluation. Preserve the existing report and progress files between phases, and verify that results are merged rather than overwritten.

## 6. Report Files

| File | Purpose |
|---|---|
| `evaluation-report.json` | Recorded intent results, checks, errors, latency and summary metrics. |
| `README.md` | Evaluation methodology, configuration and result interpretation. |

The JSON report is the authoritative record of the evaluation. Temporary backups and intermediate reports should not be included in the final submission.

## 7. Evaluation Limitations

The recorded evaluation has the following limitations:

1. Text-based checks are heuristic and do not provide complete semantic verification.
2. An empty recommendation list does not independently prove dietary or allergen safety.
3. Tool-call counts were not instrumented in this run.
4. Model inference cost was not available in the report.
5. The evaluation runner does not independently confirm or place orders.
6. Order confirmation, persistence and transaction safety require separate API-level tests.

These limitations should be considered when interpreting the success rate.

## 8. Evaluation Integrity

- Preserve all original sample intent IDs.
- Retain both passed and failed results.
- Do not manually modify recorded metrics.
- Record the model, runtime and evaluation configuration.
- Re-run failed cases after making relevant fixes.
- Keep the final report reproducible and consistent with the actual code.

## 9. Competition Requirement

The Round 2 brief requires at least 25 sample intents to be evaluated end to end.

Twiggy Genie has a recorded evaluation of 40 intents, with 35 passing and a success rate of 87.5%.

This result exceeds the minimum intent-count requirement. It does not guarantee qualification or replace the competition's live application, MCP integration, guardrail and walkthrough evaluations.