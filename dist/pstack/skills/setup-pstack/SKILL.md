---
name: setup-pstack
description: Configure how pstack runs on Qoder: the Agent profile each role uses and the reasoning budget. Writes a small profile that pstack reads. Use for /setup-pstack, "configure pstack models", "pstack budget", or changing pstack's model choices.
---

# Setup pstack

In Qoder, read [the Qoder adapter](../../docs/harness/qoder.md) once per session before you follow this skill. It maps the Cursor names in pstack skills to Qoder.

Write `<QODER_CONFIG_DIR>/pstack-models.md`, the profile `poteto-mode` and the routed skills read at the start of a run.

Qoder picks the model for a task in the model picker, and each Agent's model and effort in Settings → Agent. The `Agent` tool takes no model or effort per call. So a pstack role is either `inherit` (spawn `general-purpose` on the session model) or the name of a Qoder Agent the user configured. Never write a Cursor model slug to this file.

Resolve `<QODER_CONFIG_DIR>` in this order: `QODERCN_CONFIG_DIR`, then `QODER_CONFIG_DIR`, then `~/.qoder-cn` when it exists, else `~/.qoder`.

## Steps

### 1. Detect available agents

The dependable source is the `@` menu and Settings → Agent. Built-in agents are `general-purpose`, `Explore`, and `Plan`. pstack adds `pstack:poteto-agent` and `pstack:comment-sicko`; the plugin prefix may differ, so use the exact name Qoder shows. If the session exposes `qoder-settings` `manage_app_agent`, list agents with it. Otherwise ask the user which custom Agents they can spawn, and say they can skip this and use `inherit` everywhere.

Only an agent that can write and run tools qualifies for a code role. Do not assign `Explore` or `Plan` to code, refactoring, bug-fix, perf, hillclimb, or swarm roles. `inherit` is always valid.

### 2. Load current state

If `<QODER_CONFIG_DIR>/pstack-models.md` exists, read it. Keep its `# budget` line and role values. Drop a line whose role is not in step 4, such as `hardest tasks`, `architect runners`, `reflect tooling`, or `why investigators`; those are retired roles.

A Cursor model slug or an `auto` / `inherit-parent` value comes from the pre-Qoder setup. Replace it with `inherit`, and tell the user which entries you replaced. Do not try to translate a slug to a Qoder model name.

### 3. Ask for a budget

Prefer `AskUserQuestion` over free text. Offer these three options with these exact labels, and name the current budget when the file records one. With no file, say that `large` matches the defaults.

- `large — maximum effort`
- `medium — high effort`
- `small — medium effort`

Qoder's Agent effort values are `max`, `high`, `medium`, and `low`. The budget records what the user should choose for the pstack Agents in **Settings → Agent**. It cannot change an Agent's effort by itself. The session model still comes from Qoder's model picker; for the hardest work, pick the strongest model there.

### 4. Map the roles, then confirm

Build the table from the defaults below. On a re-run, keep any value the user set, including lists and agent names. Each list entry is one subagent, so list length sets fan-out.

- `feature, refactoring`: `inherit`
- `bug-fix`: `inherit`
- `perf-issue`: `inherit`
- `hillclimb`: `inherit`
- `judgment and prose`: `inherit`
- `arena runners`: `inherit, inherit, inherit`
- `arena cross-judge pool`: `inherit, inherit`
- `swarm workers`: `inherit`
- `interrogate reviewers`: `inherit, inherit, inherit, inherit`

A role value that is not `inherit` must be an agent name from step 1, or marked as needing a choice. `arena cross-judge pool` runs one judge, so order its entries by preference. If every panel entry is `inherit`, the fan-out still happens but every seat shares the session model; say that the cross-vendor check will be skipped.

Show every role with its value, marking any unknown agent as needing a choice. Also list each line step 2 dropped. Ask whether to accept as-is or change specific roles. Offer `inherit` and the known agents; if the user says `auto`, treat it as `inherit`. Prefer `AskUserQuestion` over free text.

For real model diversity, explain once: create two or three Qoder Agents with different models in **Settings → Agent**, then name them in `arena runners`, `arena cross-judge pool`, and `interrogate reviewers`.

### 5. Validate

Every non-`inherit` value must be an agent name confirmed in step 1. If a chosen agent is unavailable, stop and ask again. Do not write a model slug.

### 6. Write the profile

Write `<QODER_CONFIG_DIR>/pstack-models.md`. Overwrite the whole file so re-runs stay idempotent. No YAML frontmatter. Shape:

```markdown
# pstack model configuration for Qoder. One line per role.
# `inherit`: spawn general-purpose on the session model. An agent name: spawn that Qoder Agent and use its own model.
# Panel lines are lists. Each entry is one subagent. Arena cross-judge pool tries entries in order; only one judge runs.
# defaults: 3
# budget: large (max)
feature, refactoring: inherit
bug-fix: inherit
perf-issue: inherit
hillclimb: inherit
judgment and prose: inherit
arena runners: inherit, inherit, inherit
arena cross-judge pool: inherit, inherit
swarm workers: inherit
interrogate reviewers: inherit, inherit, inherit, inherit
```

### 7. Confirm

Tell the user the profile was written. It applies the next time a pstack skill reads it; no restart is needed. Also tell them:

- Pick the task model in Qoder's model picker for `/poteto-mode` work. pstack cannot switch it for you.
- In **Settings → Agent**, set the model and effort for each Agent they named. Use the budget's effort as the starting point.
- Re-running `/setup-pstack` updates the file.

### 8. Offer a verification skill (optional)

Check whether the project has a way to drive the real app for proof (a `verify-*` skill, or an existing harness). If not, offer once: "want a project-local verification skill, so agents can drive the app the way a user does and prove changes work? I can generate one with /create-verification-skill." On yes, invoke `/create-verification-skill` (resolves wherever pstack is installed: workspace, user, or plugin). On no, move on without pushing.

### 9. Offer a formal verification skill (optional)

Check whether the project already has a formal verification skill (a project skill that runs a model checker, a proof, or another verifier against the code). If not, offer once: "want a formal verification skill, so agents can prove a key property of your code holds in every case in scope, not only the cases tests reach? I can generate one with /create-formal-verification-skill." On yes, invoke `/create-formal-verification-skill` (resolves wherever pstack is installed: workspace, user, or plugin). On no, move on without pushing.