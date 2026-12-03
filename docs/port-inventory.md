# 端口差异清单

基线：`D:\pstack`（上游 0.15.48，commit `9e278fe`）与上游 `cursor/plugins@pstack@9e278fe` 的逐文件 diff，忽略行尾 CR。统计于 2026-12-01。

实测 48 个文件有内容差异，+275 / −249 行；另有 4 项新增。此前记录的"15 个文件、196 行"不完整：只数了部分 SKILL.md，漏掉 playbooks、docs/guide 和 README。本清单以实测为准。

`LICENSE` 与 `agents/comment-sicko.md` 与上游逐字节一致，不在清单内。根目录 `plugin.json` 也与上游一致。

## 分类口径与去向

| 类别 | 定义 | 去向 |
|---|---|---|
| mechanical | 词、路径、字段、功能名的可规则化替换 | `harness/qoder.md` 映射行。上游原文保留，端口的物理改写丢弃 |
| semantic | 需要重写句子含义的改动 | `harness/overrides/<path>` 整文件替换，记录上游 base sha256 |
| packaging | 清单、README、目录结构、打包产物 | `templates/` 或生成器转换规则 |
| stale | 端口基于的旧上游文本已被 0.15.50 改掉 | 丢弃，按 0.15.50 重做 |

两类文件的去向不同。模型运行时读的文件（SKILL.md、playbooks、references、agents）走映射行，映射表靠 SKILL.md 的注入行保证被读到。人读的文件（docs/guide、README）没有注入机制，必须整文件改写。这条决定把 override 数量从 20 个压到 13 个。

| 类别 | 文件数 | + 行 | − 行 |
|---|---|---|---|
| mechanical | 33 | 74 | 74 |
| semantic | 13 | 165 | 135 |
| packaging | 2 | 36 | 40 |
| 合计 | 48 | 275 | 249 |

另有新增文件 4 项，见打包一节。stale 不单独占文件：4 个文件同时属于其他类别，statechart 没有端口差异。

## 人读文档与语义改写：13 个整文件改写

去向 `harness/overrides/`，每个文件记录上游 `9e278fe` 对应文件的 sha256。

| 文件 | +/− | 改写内容 |
|---|---|---|
| `README.md` | 36/39 | 安装改 Extensions、角色映射、Custom Mode 撤销、loop→automation。同时 stale，见下 |
| `docs/guide/01-setup.md` | 17/21 | 安装步骤、`pstack-models.md`、todolist→task list、Custom Mode 撤销 |
| `docs/guide/02-poteto-mode.md` | 2/2 | Custom Mode 撤销、cloud subagent→worktree |
| `docs/guide/05-build-and-clean.md` | 3/3 | `/deslop` 改为手动清理 |
| `docs/guide/06-verify-and-ship.md` | 1/1 | `.qoder/skills/`。同时 stale，见下 |
| `docs/guide/07-overnight.md` | 9/9 | `/loop`、cloud agent、Cursor Project、reviewer 跨 vendor |
| `docs/guide/09-make-it-yours.md` | 3/3 | `skill-creator`、`.qoder` 路径、transcripts 路径 |
| `docs/guide/10-recipes-and-pitfalls.md` | 3/3 | `/loop`、cloud agent、`auto`→`inherit` |
| `automations/benny/README.md` | 2/0 | 顶部加 Cursor-only 横幅，指向 QODER.md |
| `agents/poteto-agent.md` | 14/4 | frontmatter 去 `model` slug、加 `effort`；插件缓存路径改为 Qoder 目录；要求读 qoder.md |
| `skills/make-bot-ui/SKILL.md` | 6/3 | description 与正文加 Cursor-only 标注 |
| `skills/poteto-help/SKILL.md` | 25/26 | 安装、FAQ、角色映射改写。同时 stale，见下 |
| `skills/poteto-mode/SKILL.md` | 19/16 | Agent 默认、resume 语义、TaskCreate 步骤、vendor 检查；frontmatter 去 `icon`/`color` |
| `skills/setup-pstack/SKILL.md` | 61/44 | 全流程重写：检测 Agent、写 `pstack-models.md`、budget 只作建议 |

`README.md` 的最终形态是 `templates/README.md`，不放进 overrides：它是发布物的门面，构建时整文件生成。

## 模型读的指令：33 个文件走映射行

端口的物理改写全部丢弃，上游原文随快照保留。E 表示 `qoder.md` 已有行覆盖；N 表示需要新增，见"映射行缺口"。

| 文件 | +/− | 依赖的映射行 |
|---|---|---|
| `skills/arena/SKILL.md` | 3/3 | E：模型 slug、todolist |
| `skills/automate-me/SKILL.md` | 13/13 | E：`create-skill`、`AskQuestion`、`.cursor/skills`、transcripts、模型角色 |
| `skills/create-verification-skill/SKILL.md` | 3/3 | E：`.cursor/skills` |
| `skills/figure-it-out/SKILL.md` | 1/1 | E：模型角色 |
| `skills/how/SKILL.md` | 1/1 | E：`readonly` |
| `skills/interrogate/SKILL.md` | 1/1 | E：模型角色 |
| `skills/maintain-verification-skill/SKILL.md` | 1/1 | E：`.cursor/skills` |
| `skills/no-comments/SKILL.md` | 1/1 | E：`poteto-agent`/`comment-sicko` |
| `skills/recall/SKILL.md` | 3/3 | E：transcripts、模型角色 |
| `skills/reflect/SKILL.md` | 1/1 | E：`.cursor/skills` |
| `skills/show-me-your-work/SKILL.md` | 3/3 | E：transcripts、模型角色 |
| `skills/swarm/SKILL.md` | 4/4 | E：`environment: cloud`、`cloud_base_branch`、模型角色、todolist |
| `skills/poteto-help/references/prompting.md` | 2/2 | E：Custom Mode、`/loop` |
| `skills/poteto-help/references/recipes.md` | 1/1 | E：`/loop` |
| `skills/poteto-mode/references/bugbot-triage.md` | 3/3 | E：Bugbot |
| `skills/poteto-mode/playbooks/authoring-a-skill.md` | 1/1 | E：`create-skill` |
| `skills/poteto-mode/playbooks/autonomous-run.md` | 2/2 | E：`/loop`、`AskQuestion`、模型角色 |
| `skills/poteto-mode/playbooks/autopilot-full.md` | 4/4 | E：cloud agent、`cursor-team-kit`、模型角色、`/loop` |
| `skills/poteto-mode/playbooks/babysit.md` | 1/1 | E：Bugbot |
| `skills/poteto-mode/playbooks/bug-fix.md` | 4/4 | E：`cursor-team-kit`、`/loop`、模型角色 |
| `skills/poteto-mode/playbooks/eval.md` | 3/3 | E：模型角色、transcripts |
| `skills/poteto-mode/playbooks/feature.md` | 1/1 | E：模型角色 |
| `skills/poteto-mode/playbooks/hillclimb.md` | 1/1 | E：模型角色 |
| `skills/poteto-mode/playbooks/opening-a-pr.md` | 1/1 | E：`cursor-team-kit` |
| `skills/poteto-mode/playbooks/perf-issue.md` | 2/2 | E：`cursor-team-kit`、模型角色 |
| `skills/poteto-mode/playbooks/prototype.md` | 1/1 | E：`cursor-team-kit` |
| `skills/poteto-mode/playbooks/refactoring.md` | 2/2 | E：模型角色、`cursor-team-kit` |
| `skills/poteto-mode/playbooks/runtime-forensics.md` | 2/2 | E：`cursor-team-kit`、模型角色 |
| `skills/poteto-mode/playbooks/session-pickup.md` | 1/1 | E：模型角色、transcripts |
| `skills/poteto-mode/playbooks/shipping.md` | 2/2 | E：cloud agent、`cursor-team-kit`、`/loop` |
| `skills/poteto-mode/playbooks/trace-forensics.md` | 1/1 | E：模型角色 |
| `skills/poteto-mode/playbooks/visual-parity.md` | 1/1 | E：`cursor-team-kit`、`/loop` |
| `skills/poteto-mode/playbooks/worktree-cleanup.md` | 3/3 | E：`.cursor/worktrees`。N：Qoder 应用缓存路径 |

## 打包：2 个文件与 4 项新增

| 项 | +/− | 去向 |
|---|---|---|
| `README.md`（发布物门面） | 36/39 | `templates/README.md`，按 0.15.50 重写 |
| `skills/typescript-best-practices/SKILL.md` 的 `paths:` | 0/1 | 转换规则：frontmatter 去掉 Qoder 不接受的键。Qoder 若接受则丢弃该改写 |
| `docs/harness/qoder.md`（新增） | 新文件约 92 行 | 即 `harness/qoder.md`，映射表本体 |
| `automations/benny/QODER.md`（新增） | 新文件 | 随树分发，说明如何在 Qoder 重建 benny 流程 |
| `.qoder-plugin/plugin.json`（新增） | 新文件 27 行 | `templates/plugin.json`，版本按 `<upstream>-qoder.<n>` 生成 |
| `pstack-0.15.48.zip`（新增） | 安装包 | 丢弃，由 `dist/` 与 release zip 取代 |

生成器转换规则汇总：产出 `.qoder-plugin/plugin.json`（不产出 `.cursor-plugin/`）；LICENSE 逐字复制；skills frontmatter 去掉 `icon`、`color`、`paths`（以首次构建报错为准）；agent frontmatter 去 Cursor 模型 slug；树外链接指向 GitHub；映射表落在 `docs/harness/qoder.md`。

## stale：5 项

上游 0.15.48→0.15.50 改了 `plugin.json`、`README.md`、`docs/guide/06-verify-and-ship.md`、`skills/poteto-help/SKILL.md` 和 statechart 整套（Lean 4）。

| 项 | 上游变化 | 处理 |
|---|---|---|
| `README.md` | statechart 行改成 TLA+/Lean 双支持 | 模板按 0.15.50 重写 |
| `docs/guide/06-verify-and-ship.md` | statechart 段加 Lean 4 一句 | override 基线换成 0.15.50，重并 |
| `skills/poteto-help/SKILL.md` | statechart 路由行改写 | override 重并，构建会打印 `re-merge` |
| 根 `plugin.json` | 版本号 0.15.48→0.15.50 | 生成器直接取上游，无人工项 |
| `skills/statechart/**` | 整套 Lean 4 新增 | 端口没改过 statechart，切到 0.15.50 快照后自动获得，不需要 override |

## 映射行缺口

`qoder.md` 现有行覆盖了 33 个 mechanical 文件依赖的绝大多数概念。还缺两张行和一个术语清单。

新增适配行：

| 新行 | 触发词 | 原因 |
|---|---|---|
| Cursor Project → Qoder Project | `Cursor Project` | 07-overnight 引用 Project 的持久线程与默认云端 subagent。Qoder 用 Project 承载，云 agent 视 build 支持，否则保持机器唤醒 |
| Cursor 应用数据缓存 → Qoder 应用数据 | `Application Support/Cursor`、`state.vscdb` | worktree-cleanup 清理 `~/Library/Application Support/Cursor`；Qoder 对应路径按产品版本和 OS 调整 |

TERMS 需要补的触发词（行已存在，只是扫描不到）：`Custom Mode`、`/loop`、`/add-plugin`、`create-skill`、`cursor-team-kit`、`/deslop`、`control-ui`、`control-cli`、`/in-cloud`、`cloud subagent`、`Grok Bot`。上游脚本的 TERMS 面向 Claude Code（`claude-`、`grok-`、`gpt-` 等），这些 Qoder 侧词一个都不在列表里。不补的话，只用这些词的 SKILL.md 不会被注入"先读映射表"行。

## 未分类项

无。48 个差异文件与 4 项新增全部有类别和去向。

## 3.3 首构建时要做的核对

2026-12-02 状态：基线重录（06、poteto-help）、数量核对（22 个 playbook 实测一致）、TERMS 补齐与覆盖率检查（`scripts/check.mjs` 已实现并通过）、Grok Bot 4 处说明均已完成；仅剩本地安装验证与 typescript `paths:` 去留待真实安装确认。

- override 基线用 0.15.50（`43fc4fd`）重新记录，README、06、poteto-help 三处重并。
- `.qoder-plugin/plugin.json` 的 `description` 里"59 skills, 22 playbooks"按 0.15.50 实际数量核对。
- `typescript-best-practices` 的 `paths:` 去留，以 Qoder 装不上时的实际报错为准。
- 补 TERMS 后跑覆盖率检查，确认 33 个 mechanical 文件里每个用到的词都有行。
- guide 02/07/10 里 "cloud agent→worktree" 的旧改写与新 `qoder.md` 的 QCA MCP 行对齐。已于 2026-12-02 完成；Cloud Mode 仅作云端插件缺席时的降级指引。
- 含 Grok Bot 的 4 处（`make-bot-ui/SKILL.md`、`poteto-help/SKILL.md`、guide 09、README）重并时补一句：Grok Bot 的对端是 Qbot，Qbot 无 webhook 唤醒，改为对话派任务。`make-bot-ui` 横幅已预改。
- 2026-12-02：`environment: "cloud"` 的映射从 Cloud Mode / worktree 兜底改为 Qoder Cloud Agents (QCA) MCP 工具序列（`create_agent` → `create_session` → `send_session_events` → `list_session_events` → `get_file` → `archive_session`）。已对照真实工具 schema 核对：`create_agent` 的 `model` 接受 Qoder 模型 id 加 `effort`/`context_window`（取值见 `list_models`）；`create_session` 的 `github_repository.checkout` 承接 `cloud_base_branch`。guide 02/07/10、`poteto-help` override 与 `templates/README.md` 的并行 worker 段已对齐。落地产物（`dist/`）仍待阶段 2 生成器；插件缓存中的 0.15.48 安装件不受影响。

## 变更记录

- 2026-12-02（下午）：阶段 2 生成器落地。`scripts/generate-qoder-tree.mjs` 从 `upstream/pstack` 渲染 `dist/pstack`（641 文件）：复制技能/代理/指南/automations、应用 14 个 override（校验 baseSha256）、按 TERMS 扫描注入 14 个 SKILL.md 映射表行、树外链接改 GitHub URL、裁剪 `icon`/`color`/`paths` 与 agent 的 `model`/`is_background`、生成 `.qoder-plugin/plugin.json`（版本 `0.15.50-qoder.1`）。`scripts/check.mjs` 六项检查全部通过；连续两次构建树哈希一致。`upstream/file-sha256.json` 随 sync 生成，供 check 发现快照手改。两处过期 override 已按 0.15.50 重并并换基线；覆盖率缺口补 `pstack-models.mdc` 字面量与 Cursor 应用数据行；Grok Bot 的 Qbot 说明补齐 4 处。本地安装与触发验证未做：Qoder 应用运行中无法安全换装，`qoderclicn -p` 被服务端停用（sdk_worker_removed）；待用 Extensions 导入 `dist/pstack` 或退出应用后更新 `installed_plugins_v2.json` 验证。
- 2026-12-01：Qoder 0.6.1 新增 **Qbot**（全天候云端搭档：云电脑执行、主动跟进、可委派到已授权本地设备、对话内交付）。对端判定：**Cursor Cloud Agents ↔ Qoder Cloud Mode / 云端任务**（`qoder --remote`、`/remote-env`、桌面「云端」Ctrl+Alt+2、qoder.com/agents）；**Bugbot ↔ Qoder Action**（`QoderAI/qoder-action`，`qoderai` GitHub App，自动 PR 审查 + `@qoder` 解释/修复）；**Qbot ↔ Grok Bot**（SpaceXAI 收购 Cursor 后推出的常驻 AI 队友：独立云端电脑、多 Bot 团队、主动跟进、定时例程、经 Tailscale 触达设备，随 Cursor Ultra/Premium Teams 捆绑，2026-09 出企业版）。上游 0.15.50 已有 Grok Bot 引用（`make-bot-ui`、README、guide 09、`poteto-help`，均为 webhook 唤醒用法），都是 override 文件。已在 `D:\pstack\docs\harness\qoder.md` 更新 `environment: "cloud"` 行、导语、Cursor cloud agents 行，新增 Grok Bot 行（指向 Qbot，注明无 webhook 唤醒、`/make-bot-ui` 仍 Cursor-only），Bugbot 行指向 Qoder Action；`make-bot-ui/SKILL.md` 横幅补 Qbot 说明。1.3 迁移 qoder.md 时以此为准。
