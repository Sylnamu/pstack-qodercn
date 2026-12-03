# benny on Qoder

This pack targets Cursor Automations. It is kept unchanged as the reference implementation, is not registered in the Qoder plugin manifest, and its files are not slash skills. Read this page before reusing it on Qoder.

## What carries over

- The intent, gates, boundaries, and templates in [`FOR_AGENTS.md`](./FOR_AGENTS.md) are plain instructions. Reuse them as the prompt for a Qoder automation, or run them on demand in a scheduled or manual Qoder chat.
- The split between the committed pack and user-owned configuration still applies. Keep secrets, feature maps, and routing maps outside the committed pack.
- The draft-PR-only and fail-closed rules are policy, not Cursor features. Keep them.

## What does not carry over

- Cursor Automation triggers, `api2.cursor.sh` webhook routines, and the `SendToUser` secret card. Qoder has no equivalent webhook-routine API in this plugin's supported surface. See the Cursor-only note in [`skills/make-bot-ui/SKILL.md`](../../skills/make-bot-ui/SKILL.md).
- The `.cursor/automations/benny/` and `.cursor/settings.json` paths. Cursor setup copies the pack there; Qoder setup should not write Cursor paths.
- `control-ui` and `control-cli` from `cursor-team-kit`. Replace them with the project's `verify-*` skill.

## Suggested port

1. Configure the Slack and tracker connectors you need as MCP servers in Qoder, with credentials stored by Qoder rather than in this pack.
2. Create one Qoder automation (or scheduled task) per role: triage, and reproduce-and-fix. If your Qoder build has no Slack-message trigger, run triage on demand or from a short schedule.
3. Paste the matching prompt from [`templates/triage-automation-prompt.md`](./templates/triage-automation-prompt.md) or [`templates/reproduce-automation-prompt.md`](./templates/reproduce-automation-prompt.md) into that automation, and point it at your committed configuration and feature map.
4. Keep the prompts reading their operational files directly. Do not rely on plugin cache paths or slash-skill discovery.
5. Send a harmless test report and verify every reply stays in the original thread, no root message is posted, and a missing connector fails closed.

The result is a Qoder-native adaptation, not a drop-in install of this pack. Cursor users should keep following [`FOR_AGENTS.md`](./FOR_AGENTS.md) as written.