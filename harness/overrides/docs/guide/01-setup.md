# Set up pstack

In this page you install the plugin, map each pstack role to a Qoder agent, and run your first task. Setup is one install plus a short conversation.

## Install the plugin

This guide covers the Qoder port. In Qoder Desktop, open the Extensions view and install the plugin from a local folder, or import a ZIP whose root contains `.qoder-plugin/plugin.json`. Reload plugins if Qoder asks. The plugin adds the skills and the two agents, `pstack:poteto-agent` and `pstack:comment-sicko`.

Upstream pstack still installs in Cursor and Claude Code. The [Claude Code adapter](../harness/claude-code.md) covers that harness, and the [Qoder adapter](../harness/qoder.md) maps Cursor's tools, fields, roles, and paths to Qoder.

## Map roles and pick a budget

Run:

```text
/setup-pstack
```

[`/setup-pstack`](../../skills/setup-pstack/SKILL.md) detects the agents you have configured, asks for a reasoning budget, shows you each role (code delegates, judgment, the review panels), and asks what you want. Answer the questions. It writes `<QODER_CONFIG_DIR>/pstack-models.md`, a small file every pstack skill reads.

`<QODER_CONFIG_DIR>` is Qoder's config root: `QODERCN_CONFIG_DIR` or `QODER_CONFIG_DIR` when set, otherwise `~/.qoder-cn` for Qoder CN and `~/.qoder` otherwise.

The defaults use `inherit`. Every role spawns `general-purpose` on the session model, and no role raises its effort. The `large` budget tells the main chat to run at maximum effort, `medium` at high, and `small` at medium. Qoder's `Agent` tool takes no per-call `model` or `effort`; a role gets a different model only when it names a Qoder agent whose model and effort you set in Settings → Agent.

You only override what you care about. A role with no line in the file keeps `inherit`. To restore a default, delete that role's line. A rerun of `/setup-pstack` keeps any role whose agent differs from the default. When a default changes, a file written before the change still pins the old default until you run `/setup-pstack` again. That run replaces the old defaults it recognizes, tells you which, and keeps your other choices. To drop a pin it does not recognize, delete that role's line or the file first.

A panel role holds a list, and one subagent runs per entry, so the list length sets the panel size. With only `inherit` entries, a panel shares one model on every arm; the judge says the vendor check was skipped. Add a configured agent on another vendor to make the comparison real. Setup also configures `swarm workers`, the default agent for every `/swarm` worker unless a race names an agent for each arm.

## Accept the verification offers, or don't

At the end of setup, `/setup-pstack` looks for a way to prove app behavior in your project, either a `verify-*` skill or an existing harness. If it finds neither, it offers once to generate one with [`/create-verification-skill`](../../skills/create-verification-skill/SKILL.md).

Say yes and it writes `.qoder/skills/verify-<app>/` in the project, a skill that teaches agents to drive your app the way a user does. It proves the skill works once before handing it over. Say no and setup moves on. You can run `/create-verification-skill` yourself any time. [Verify and ship](./06-verify-and-ship.md#create-a-project-verification-skill) covers it in depth.

If you're new to pstack, say yes. An agent that can check its own work keeps going until the check passes. An agent that can't hands every result back to you to check by hand. Of everything in this guide, the verification skill pays off the most.

Then setup offers once to generate a formal verification skill with [`/create-formal-verification-skill`](../../skills/create-formal-verification-skill/SKILL.md), unless the project already has one. Tests check the cases someone thought to write. A formal verification skill checks one key property of your code, such as "a job never runs twice at once", in every case within a stated scope. Say yes when your code has concurrency, retries, a state machine, or a parser, where a bug is costly and tests rarely reach the case that breaks. Otherwise say no, and run it later if that changes. [Verify and ship](./06-verify-and-ship.md#prove-a-property-with-a-formal-verification-skill) covers it.

After setup, start a new chat. Skills read `<QODER_CONFIG_DIR>/pstack-models.md` once per session.

## Keep the cost in check

pstack spends extra tokens on subagents and review panels. That's the price of the rigor. To spend fewer:

- Rerun `/setup-pstack` and pick a smaller reasoning budget or cheaper agents. A strong model in the main chat with cheaper, faster Qoder agents in the code roles is a good split.
- Keep a role on `inherit` so it runs on the session model, and run the session on a cheaper model.
- Shorten a panel list. Each entry runs one subagent.
- Save `/poteto-mode` for work that needs rigor. A small, obvious edit doesn't.

## Run your first task

Pick something real but small, and describe it the way you'd describe it to a colleague:

```text
/poteto-mode add a --json flag to this command. text output stays byte-identical. verify both.
```

Watch the task list. Its first items are the matched playbook's steps copied in, the Feature playbook for this prompt.

From here you can type normal follow-ups. Qoder doesn't have a Custom Mode, so a skill attaches to one message. To keep the style, start each new task with `/poteto-mode`.

Next: [Route work through `/poteto-mode`](./02-poteto-mode.md).