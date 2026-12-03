# pstack in Qoder

pstack came from Cursor. Where a skill still uses a Cursor name, read this file once per session and map it with the tables below. `<pstack>` means the folder that holds `skills/` and `docs/`. If a Cursor field has no row, drop it and say so. Never pass a field or value the tool schema rejects.

## Config directory

`<QODER_CONFIG_DIR>` means the active Qoder user configuration directory:

1. `QODERCN_CONFIG_DIR` for Qoder CN, then `QODER_CONFIG_DIR`.
2. `%USERPROFILE%\.qoder-cn` when it exists (Qoder CN), otherwise `%USERPROFILE%\.qoder`.
3. On macOS and Linux the same names apply with `$HOME` instead of `%USERPROFILE%`.

Qoder workspace files live under `<workspace>/.qoder/`. Project skills and commands use `.qoder/skills/` and `.qoder/commands/`.

## Tools

| Cursor | Qoder |
| --- | --- |
| `Task` | `Agent` |
| `AskQuestion` | `AskUserQuestion` |
| Open a todolist, or copy steps into the todolist tool | Use `TaskCreate` for each step and `TaskUpdate` to change its status. If those are absent, keep the list in your reply and update it at each phase. |
| Run another pstack skill (`/name` or "the **name** skill") | Use the `Skill` tool with the skill's name when the session offers it. Otherwise `Read` `<pstack>/skills/<name>/SKILL.md` and follow it. When you tell the user to type it, write `/name`. If Qoder shows the plugin namespace, write `/pstack:<name>`. |
| `Grep`, `Glob` | `Grep` and `Glob` |
| A Cursor custom mode or `/loop` | No direct equivalent. Continue the task in the same conversation, or use Qoder Automations for a scheduled wakeup. See Cursor-only features. |

## Subagent fields

| Cursor | Qoder |
| --- | --- |
| `subagent_type: generalPurpose` | `subagent_type: "general-purpose"` |
| `poteto-agent`, `comment-sicko` | `subagent_type: "pstack:poteto-agent"` and `"pstack:comment-sicko"`. Check the `@` menu for the exact name Qoder shows; if the plugin agent is unavailable, use `general-purpose` and put the pstack skill path in the brief. |
| `readonly: true` | `subagent_type: "Explore"`, and the brief also says "do not edit files". If the work needs `Bash` and `Explore` cannot run it, use `general-purpose` with the same no-edit instruction and check `git status` afterward. |
| `readonly: false` | `general-purpose`, or a configured Qoder Agent when the role names one. |
| `environment: "cloud"` | Use the Qoder Cloud Agents MCP tools when the session lists them (server `qca`: `create_agent`, `create_environment`, `create_session`, `send_session_events`, `list_session_events`, `get_file`, `archive_session`). Create or reuse an agent, start a session on an environment, send the brief, follow events, collect results. Depends on the Qoder Cloud Agents plugin. If its tools are absent, point the user to Cloud Mode (`云端` view, `qoder --remote`, qoder.com/agents). The `Agent` tool cannot spawn into the cloud. |
| `environment: "local"` | Omit. |
| `cloud_base_branch: <b>` | Pass `<b>` as the `checkout` branch on the session's `github_repository` mount; without a repo mount, tell the worker to check out `<b>` first. |
| `run_in_background: true` | Pass `run_in_background: true` when the tool supports it. Otherwise omit; background is the default and the completion notification wakes you. |
| `resume` | Qoder cannot resume a finished subagent. Spawn a fresh one with the original brief, the later directives, and the earlier report. |
| `file_attachments` | List the absolute paths in the brief. |
| `model: <slug>`, effort tokens embedded in a model slug | Qoder's `Agent` tool takes no `model` or `effort` per call. Resolve the role to an agent profile instead. See Models and roles. Never pass a Cursor model slug to `Agent`. Cloud workers are the exception: `create_agent` takes a Qoder model id with effort and context window from `list_models`, never a Cursor slug. |

## Models and roles

Qoder chooses the task model in the model picker and an Agent's model and effort in **Settings → Agent**. Subagents run on the session model unless they are spawned as a configured Agent with its own model.

`<QODER_CONFIG_DIR>/pstack-models.md` holds pstack's role choices. Each value is one of:

- `inherit`: spawn `general-purpose` on the session model. This is the default and the Qoder equivalent of `auto` / `inherit-parent`.
- A Qoder Agent name the user configured. Spawn that `subagent_type`; its model and effort come from Settings → Agent.

Rules:

- Read the file at the start of a `/poteto-mode` run. If it or a role line is missing, use the skill's default, which is `inherit`.
- A panel value is a list. Each entry is one subagent, so list length sets fan-out. `inherit` entries give independent contexts on the same model, not model diversity.
- True multi-model panels require the user to configure Agents on different vendors and name them in the list. Without that, say the vendor check was skipped and judge with a fresh independent context.
- Never write a Cursor slug such as `claude-opus-5-5-xhigh-fast` into a Qoder role or an `Agent` call. If an old pstack file contains one, replace it with `inherit` and tell the user.

## setup-pstack

Qoder has no always-applied rules directory. `setup-pstack` writes `<QODER_CONFIG_DIR>/pstack-models.md`, a plain Markdown file that `poteto-mode` and the routed skills read. Follow its steps with these changes:

- Detect. List the Qoder Agents available in the `@` menu, or through `qoder-settings` `manage_app_agent` when that tool exists. Built-ins are `general-purpose`, `Explore`, and `Plan`; plugin agents include `pstack:poteto-agent` and `pstack:comment-sicko`. Ask the user to name any custom Agents they configured. `inherit` is always valid.
- Defaults. Keep the same role labels. Use `inherit` for every single-value role and repeat `inherit` in panel lists to preserve fan-out counts.
- Budget. Qoder Agent effort values are `max`, `high`, `medium`, and `low`. Record the budget as guidance for the user to set in Settings → Agent; the config file cannot change an Agent's effort itself.
- Write. Overwrite `<QODER_CONFIG_DIR>/pstack-models.md` with no YAML frontmatter: the comment lines, `# defaults: 3`, `# budget: <label> (<effort>)`, then one line per role. Keep re-runs idempotent.
- Confirm. Tell the user the file applies as soon as the next pstack skill reads it, and that they must pick the task model in Qoder's model picker and set each pstack Agent's model and effort in Settings → Agent.

## Paths

| Cursor | Qoder |
| --- | --- |
| `.cursor/skills/`, `~/.cursor/skills/` | `.qoder/skills/`, `<QODER_CONFIG_DIR>/skills/` |
| `.cursor/commands/` | `.qoder/commands/` |
| `~/.cursor/plugins/`, `.cursor-plugin/plugin.json` | `<QODER_CONFIG_DIR>/plugins/cache/`, `.qoder-plugin/plugin.json` |
| `.cursor/rules/*.mdc` (such as `pstack-models.mdc`), always-applied rules | No direct equivalent. Use `<QODER_CONFIG_DIR>/pstack-models.md` for pstack roles, or `AGENTS.md` for project instructions. Qoder does not read `.mdc` files. |
| `.cursor/worktrees/` | `<QODER_CONFIG_DIR>/worktrees/` |
| `~/Library/Application Support/Cursor` caches (`state.vscdb.backup`, `snapshots/roots/<root>`) | Qoder's app data folder (`%APPDATA%\QoderCN` on Windows; the Qoder app-support or config folder on macOS and Linux, per your install). Session state sits in `User/globalStorage/state.vscdb`. Clear only caches the user approved. |
| `https://github.com/cursor/plugins/blob/main/pstack/<path>` | `<pstack>/<path>` when that file exists. The plugin ships the skills, `docs/guide/`, and `README.md`. Read the local copy and never fetch it. Give the user the URL when they need a link. |
| Transcripts in `~/.cursor/projects/<slug>/agent-transcripts/` | `<QODER_CONFIG_DIR>/projects/<slug>/<session>.jsonl`. The slug is the workspace's absolute path with each `:`, `/`, and `\` replaced by `-`, so `D:\pstack` becomes `D--pstack`. The newest `.jsonl` directly in that folder is the current session. Read only this workspace's folder. When a `<session>/subagents/` folder exists, its files hold subagent transcripts; otherwise the session file is the record. Never glob across `<QODER_CONFIG_DIR>/projects/*/`. |
| `.cursor/automations/benny/` | Cursor-only as written. Qoder Automations can run the same prompts; see `automations/benny/QODER.md`. Do not add the pack to a plugin manifest. |

## Cursor-only features

Qoder has no Cursor Automations webhooks, `cursor-team-kit`, custom modes, or `/loop`. Bugbot, Cursor cloud agents, and Grok Bot have Qoder counterparts: Qoder Action, Cloud Agents (Cloud Mode `云端` tasks or the Cloud Agents MCP tools where the session lists them), and Qbot. When a step needs one, use the Qoder equivalent below. Only when no equivalent exists, put one line in your reply, `Skipped in Qoder: <step>. <reason>.`, then go to the next step. Do not stop, ask, or retry.

| Cursor | Qoder |
| --- | --- |
| Cursor Automations: routines, `update_state` routine calls, `api2.cursor.sh/automations` webhooks, routine wakes, and `SendToUser` secret requests | No equivalent for in-task webhook routines. For scheduled work, use Qoder Automations (local or cloud scheduled tasks) with a prompt that reads the relevant pstack playbook. For a one-off long run, keep working in the same task. Skip a step that needs a webhook routine or a secret card, with the line. `/make-bot-ui` is therefore Cursor-only. |
| Bugbot | Qoder's counterpart is Qoder Action (`QoderAI/qoder-action`, the `qoderai` GitHub App): automatic PR review plus `@qoder` explain and fix in comments. Where a repo runs it, triage its threads exactly like Bugbot's with `gh` or `origin pr`, using `skills/poteto-mode/references/bugbot-triage.md` for the rubric. Where it does not, treat bot comments as ordinary review threads. If a step only starts, waits for, or configures Bugbot by name and the repo has no Qoder Action, skip it with the line. |
| Cursor cloud agents | Drive one through the Qoder Cloud Agents MCP tools when the session lists them (server `qca`; the `environment: "cloud"` row in Subagent fields has the sequence), otherwise hand the job to Cloud Mode (`云端` tasks): `qoder --remote`, `/remote-env`, the `云端` view in the app (Ctrl+Alt+2), or qoder.com/agents. Depends on the Qoder Cloud Agents plugin. The `Agent` tool cannot spawn into the cloud. An always-on Grok Bot teammate is a separate product; see its row. |
| Grok Bot (Cursor's always-on teammate with its own cloud computer, bundled into Cursor plans) | Qoder's counterpart is Qbot: an always-on AI team that takes tasks in chat, runs them on a cloud computer, follows up on its own, and can hand work to authorized local devices. Qbot has no webhook wake, so `/make-bot-ui` stays Cursor-only; assign the task to a Qbot in conversation instead. Grok Bot is neither Bugbot nor a cloud agent; keep the three apart. |
| `cursor-team-kit`: `/deslop`, `control-ui`, `control-cli` | Not bundled. Do the same work directly: strip narrating comments, guards that cannot fire, dead compatibility paths, and unrelated edits; drive the real surface with the project's `verify-*` skill or a scripted driver. That is not a skip, so write no line. |
| Cursor custom modes, `/loop`, `/add-plugin`, `/create-skill` | No custom modes or `/loop`; use Qoder Automations for scheduled repeats. Plugins install from **Extensions → Plugins → Add Plugins**. Use Qoder's `skill-creator` skill for new skills. |
| A built-in PR tool | Use the forge command that the step gives, such as `gh pr create`. That is not a skip, so write no line. |