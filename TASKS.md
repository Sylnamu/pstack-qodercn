# pstack Qoder 任务清单

依据 `PLAN.md`。执行顺序固定：阶段 0 到阶段 3 先通过一次真实构建，再进入 GitHub 自动化和发布。阶段 3.3 没通过之前，不要做阶段 4。

## 阶段 0 立项与清单

- [x] 0.1 创建公开仓库 `pstack-qodercn`，加入 MIT LICENSE，保留 Lauren Tan 2026 的版权行。README 写明这是非官方 Qoder 移植，与 Cursor 团队无关。
  验收：仓库可公开访问，LICENSE 与上游逐字一致。
- [x] 0.2 写 `docs/port-inventory.md`。把现有端口的差异逐条列出。实测 48 个文件、524 行增删（+275/−249），另有 4 项新增；原记录的"15 个文件 196 行"是漏数。每条标成以下四类之一，并写明去向：映射行、整文件改写、转换规则、丢弃。
  - mechanical：路径、工具名、字段名的替换。
  - semantic：指令或行为改写。
  - packaging：`plugin.json`、README、目录结构。
  - stale：上游已改，端口没跟。
  验收：没有未分类项。
- [x] 0.3 写 `upstream.pin.json`，记录 repo、commit `43fc4fd`、version `0.15.50`、tarball sha256。
  验收：重新下载 tarball 得到同一 hash。

## 阶段 1 上游快照与骨架

- [x] 1.1 建目录：`upstream/`、`harness/`、`scripts/`、`dist/`、`templates/`、`.github/workflows/`。写 `package.json`，提供 sync、build、check、package 四个命令。写 `.gitattributes`，把 `dist/**` 标为 `linguist-generated`，把 `upstream/**` 标为 `linguist-vendored`。
  验收：四个命令都能运行，未实现的命令以非零退出并说明下一步。
- [x] 1.2 写 `scripts/sync-upstream.mjs` 的下载部分。按固定 commit 下载 codeload tarball，只解出 `pstack/` 到 `upstream/`，逐文件校验 sha256。在 `upstream/README.md` 写明不要手改。
  验收：`upstream/` 与 tarball 解出的内容逐字节一致，多一个字节都算失败。
- [x] 1.3 迁移端口资产。把 `docs/harness/qoder.md` 复制到 `harness/qoder.md`。语义改写移到 `harness/overrides/<skill>/SKILL.md`，每个文件记录对应上游文件的 sha256。agent 的改写按情况放 override 或转换规则。`plugin.json` 和 README 放 `templates/`。
  验收：`upstream/` 里没有手改，所有差异都在 `harness/` 或 `templates/`。

## 阶段 2 生成器

- [x] 2.1 从上游 `scripts/generate-pstack-harness-trees.mjs` 复制出 `scripts/generate-qoder-tree.mjs`。源目录改为 `upstream/`，输出改为 `dist/pstack/`，映射表改为 `harness/qoder.md`。映射表在树里的位置是 `docs/harness/qoder.md`，注入行使用这个相对路径。
- [x] 2.2 保留四个机制：TERMS 扫描、标题后注入 "先读映射表"、覆盖率检查、名称和链接检查。链接规则照抄：树里没有的文件指向 GitHub main，链接指向 `upstream/` 之外就失败。
- [x] 2.3 实现打包转换。生成 `.qoder-plugin/plugin.json`，版本写成 `<upstream>-qoder.<n>`。复制 LICENSE。把 `docs/guide`、README、映射表放进树。删除 Qoder 不接受的 frontmatter 字段，例如 `icon`、`color`、`paths`，以首次构建的报错为准。删除 agent frontmatter 里的 Cursor 模型 slug，保留 Qoder 接受的字段。
- [x] 2.4 实现整文件改写。渲染完成后按清单替换文件，先比对记录的上游 sha256。不一致就失败，输出 `re-merge <file>`。
  验收：改动任一被改写文件的上游内容一个字节，构建失败。
- [x] 2.5 实现 `--check`。内存渲染后与 `dist/` 逐字节比较。连续两次构建结果一致。
  验收：手改 `dist/` 一个字节，`check` 失败。
  进展（2026-12-03）：2.1–2.5 随 3.3 已实现，今日补做负向验证三条，均符合验收：`how` 加入未映射词 `Cursor Project` 构建报覆盖率失败；`make-bot-ui` 上游改动一字节报 `re-merge`；手改 `dist/pstack/README.md` 后 `check` 报不一致。恢复后构建与检查全部通过。

## 阶段 3 第一次构建与 CI

- [x] 3.1 写 `scripts/check.mjs`，汇总六项：upstream hash、覆盖率、名称、链接、改写基线、`dist` 不一致。失败信息写清文件名和下一步动作。
- [x] 3.2 写 `.github/workflows/check.yml`。PR 和 push 触发，paths 覆盖 `upstream/**`、`harness/**`、`scripts/**`、`dist/**`。Node 22。运行 `build --check` 和 `check`。
  验收：加入一个没有映射的 Cursor 词，CI 失败。
  进展（2026-12-03）：工作流已写好，paths 另含 `templates/`、`upstream.pin.json`、`package.json`。首次真实运行成功（run 47049679325）；临时分支加入未映射词 `Cursor Project` 后 CI 如期失败（run 47049793455，报 `Qoder adapter has no row containing Cursor Project, used by how`），临时分支已删除。
- [x] 3.3 在 0.15.50 上做第一次真实构建。重新处理 poteto-help 和打包模板。覆盖率检查会报出缺行，把缺的行补进 `harness/qoder.md`。
  验收：构建通过，`dist/` 能在本地 Qoder 安装，`poteto-help`、`automate-me`、`how` 三个 skill 能触发。
  进展（2026-12-02）：构建与 `npm run check` 通过，连续两次构建树哈希一致；poteto-help 与 06 指南已按 0.15.50 重并，覆盖率缺口已补（`pstack-models.mdc` 字面量、Cursor 应用数据行）。本地已安装 `0.15.50-qoder.1`（Qoder CN 用户级本地插件），`plugins validate` 通过（59 skills + 2 agents）；`/poteto-help`、`/automate-me`、`/how` 经 Qoder CLI 斜杠触发成功。automate-me 与 how 带标准注入行（第 9 行，指向插件内 `docs/harness/qoder.md`，文件与 dist 一致），poteto-help 的适配器引用在重写文案第 46 行、无单独注入行。`typescript-best-practices` 去掉 `paths:` 后触发正常；CLI 1.1.101 的校验器对保留 `paths:` 也放行，剥离仍是保险做法。注意：CLI 打印模式需先 unset 从代理 shell 继承的 `QODER_AGENT_SDK_ENTRYPOINT`，否则报 `sdk_worker_removed`。
- [x] 3.4 确认 `.gitattributes` 生效，GitHub 上 `dist/` 的 diff 默认折叠。
  进展（2026-12-03）：`git check-attr` 确认 `dist/**` 为 linguist-generated、`upstream/**` 为 linguist-vendored；GitHub 提交页已渲染的 dist 文件条目 `isGenerated` 均为 true，diff 默认折叠。

## 阶段 4 GitHub 自动化

- [x] 4.1 完成 `sync-upstream.mjs --latest`。比较固定版本与上游 main。有新提交就更新 `upstream/` 和 `upstream.pin.json`，重新生成，运行检查。无变化时退出 0。
  进展（2026-12-03）：已实现并实测：`43fc4fd` → `ee0b0d8`（16 个提交，均为第三方插件，pstack 本体与版本 0.15.50 未变），pin 与 README 更新，构建与检查通过；再次运行识别无新提交并退出 0。上游版本变化时自动把 `package.json` 重置为 `<version>-qoder.1`。
- [x] 4.2 写 `.github/workflows/sync.yml`。每周一和手动触发。运行 sync 后创建 `upstream-sync` 分支的 PR，正文附上游 commit 范围和检查结果。使用 `GITHUB_TOKEN` 前，在仓库设置里打开 `Allow GitHub Actions to create and approve pull requests`，或者改用细粒度 PAT。
  进展（2026-12-03）：工作流已写好（周一 03:00 UTC + 手动触发；sync 失败但产出改动时仍创建/更新 PR 并让 job 失败，便于在 PR 里修 baseline/映射）。仓库设置 `can_approve_pull_request_reviews` 已开启；手动触发 run 47051155585 成功，无变化路径验证通过（"Upstream unchanged; nothing to do."）。建 PR 路径已由首个真实同步验证（2026-12-05）：run 47530547497 检出上游 a19705b，PR #1 正文自动列出 2 个 re-merge 人工项；在 PR 分支重并改写并更新基线后 check 全绿（run 47530731013/47530735086），squash 合并为 `1fd88e2`。
- [x] 4.3 写 `.github/workflows/release.yml`。推送 `v*` tag 时，从 `dist/` 打包 zip，创建 GitHub Release。版本号 `<upstream>-qoder.<n>`，notes 列出上游版本差和端口改动。
  进展（2026-12-03）：已写好。打包调用 5.1 的 `npm run package`（产物按 `dist/pstack-<version>.zip` 约定）；notes 用上一 tag 的 pin 计算上游版本差与 compare 链接，端口改动取排除 `upstream/`、`dist/` 的提交。首个 tag 前随 5.1/5.4 验证。
- [x] 4.4 写 `CONTRIBUTING.md` 和 issue 模板。说明三种修法：补映射行、重并整文件改写、重跑生成器。issue 分 `mapping wrong` 和 `upstream sync` 两类。
  进展（2026-12-03）：`CONTRIBUTING.md` 与两个 issue form 已写好（含本地命令与提交前要求）；两个标签随首次推送创建。

## 阶段 5 分发

- [x] 5.1 写 `scripts/package.mjs`。生成可复现的 zip，根目录直接含 `.qoder-plugin/plugin.json`，排除 `upstream/`、`harness/`、`scripts/`、`templates/`、`docs/port-inventory.md`。
  验收：解压后能直接在 Qoder 导入。
  进展（2026-12-03）：已实现（内置确定性 ZIP 写入器，固定排序/时间戳/权限位，无外部依赖）。产物 `dist/pstack-0.15.50-qoder.1.zip`：641 个文件，两次打包 sha256 一致（58369a7c…），`unzip -t` 通过，根目录含 `.qoder-plugin/plugin.json`，解压内容与 `dist/pstack` 逐文件一致。Qoder 实际导入验证随 5.3。
- [x] 5.2 写 README。包含项目说明、非官方声明、安装步骤、调用方式、更新方法、映射表位置、许可证和署名、常见问题。
  进展（2026-12-03）：仓库根 README 已重写，覆盖全部要求段落；安装步骤已贴首个 Release 直链并在其后给出 Releases 页入口。
- [x] 5.3 在干净环境安装 release zip。换一个 Qoder 配置目录或另一台机器，运行 `poteto-help`、`automate-me`、`how`。确认触发、路径和注入行。再装一个新版本，确认插件仍处于启用状态。
  验收：三个 skill 都能触发，注入行指向正确路径，升级后插件仍启用。
  进展（2026-12-03）：用 `qoderclicn --config-dir` 建干净配置目录导入 zip 解压目录：`plugins validate` 通过（59 skills + 2 agents），`plugins list` 为 enabled；`how`/`automate-me` 注入行在第 9 行、`poteto-help` 适配器引用在第 46 行、`docs/harness/qoder.md` 路径正确；改版本为 `0.15.50-qoder.2` 重装后仍 enabled。发布后又从 Release 实际下载附件重做一遍（sha256 与本地构建一致）：validate 59+2、安装、enabled。触发测试受干净配置目录未登录限制（登录态在配置根内），三个 skill 的触发沿用 3.3 真实配置验证；剩余：在已登录的干净环境或另一台机器补跑。
  进展（2026-12-05）：已完成。干净配置目录只拷登录态文件（`.auth/user`、`.auth/machine_id`、`.keychain-salt`），插件环境保持空白。验证链：安装 Release 附件 v0.15.50-qoder.1（validate 59+2、enabled）→ 三个技能斜杠触发均激活：`pstack:poteto-help`（回答移植版声明并引用适配层）、`pstack:automate-me`（复述 H1）、`pstack:how`（复述注入行原文「In Qoder, read [the Qoder adapter](../../docs/harness/qoder.md)…」，路径解析正确）→ 升级 v0.15.51-qoder.1 后仍 enabled，新增 `pstack:no-prose` 激活成功。CLI 两个注意点：Git Bash 下运行需 `MSYS_NO_PATHCONV=1`（否则 `/skill` 参数被 MSYS 转成 `C:/Program Files/Git/skill` 路径，斜杠命令静默失效）；本机个人 `~/.agents/skills/how` 会遮蔽插件同名命令，需用 `/pstack:how` 命名空间形式。另照旧需 unset `QODER_AGENT_SDK_ENTRYPOINT`。
- [x] 5.4 发布 `0.15.50-qoder.1`，创建 tag，README 贴 Release 链接。
  进展（2026-12-03）：已发布 https://github.com/Sylnamu/pstack-qodercn/releases/tag/v0.15.50-qoder.1 ；release 工作流 run 47052280913 成功，附件 `pstack-0.15.50-qoder.1.zip` 与本地确定性构建 sha256 一致（58369a7c…），解压内容与 `dist/pstack` 逐文件一致；README 安装步骤已贴直链。

## 阶段 6 运营

- [x] 6.1 每次同步 PR 使用固定正文：上游 commit 范围、人工项清单、验证结果。
  进展（2026-12-03）：sync 日志头已打印上游 commit 范围；PR 正文现含固定「检查结果」「人工项」两节——人工项取日志中 `FAIL ` 行，无则写「无」。首个真实同步 PR 出现前若正文缺字段，按此补。
- [ ] 6.2 每月检查一次：固定版本落后多少、TERMS 是否漏掉新词、是否需要发新 release。

## 完成标准

- 全新克隆后运行 `npm run build`，产物与 `dist/` 逐字节一致。
- `npm run check` 通过。
- 五类错误能让 CI 失败：新 Cursor 词没映射、skill 名与目录不符、链接断、改写基线过期、`dist/` 与生成结果不一致。
- 干净环境安装 release zip，三个 skill 能触发。
- 一次同步的人工项只包含新增词和基线变更的改写。

## 先做这三步

0.1 创建仓库，0.2 写清单，0.3 写固定文件。这三步完成后，后面的任务才有输入。
