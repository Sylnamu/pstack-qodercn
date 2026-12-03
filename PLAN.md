# pstack Qoder 版方案

## 目标

这个仓库是 pstack 的公开 Qoder 移植版。用户下载 release zip，在 Qoder 里安装就能使用。上游更新时，维护者运行一条同步命令，创建一个 PR，人工只处理新增的 Cursor 术语和少数整文件改写。

## 现状

- 上游 `cursor/plugins` 的 pstack 版本是 0.15.50，commit `43fc4fd`。
- 现有端口是 0.15.48 的快照，不是 git 仓库。实测 48 个文件有改动，共 524 行增删（+275/−249），另有 4 项新增；明细见 `docs/port-inventory.md`。
- 端口有映射表 `docs/harness/qoder.md`。提示模型读映射表的句子只出现在 2 个 skill 里。
- statechart 已经落后。上游在 2026-11-29 加入 Lean 4 支持，现有端口仍然只处理 TLA+。
- 上游许可证是 MIT，版权行是 Lauren Tan 2026。移植版保留许可证和署名。

## 上游的维护方式

作者不维护第二份文本。Claude Code 版是生成出来的目录树，源文件保持 Cursor 写法。生成器做五件事：

1. 复制 skills、agents、`docs/guide`、README 和映射表，内容不变。
2. 在每个用到 Cursor 词的 `SKILL.md` 标题后注入一行，让模型先读映射表。
3. 树里没有的文件，把相对链接改成 GitHub 地址。
4. 校验覆盖率、skill 名和链接。任何一项失败就不写树。
5. 输出 `harness/pstack/claude-code/`。

树提交进仓库。CI 在 PR 上运行 `node scripts/generate-pstack-harness-trees.mjs --check`。它重新渲染一遍，与提交的树逐字节比较，不一致就失败。

两项检查各管一件事。覆盖率检查要求每个被用到的 Cursor 词在映射表里有行，映射表不会落后。`--check` 要求树与生成结果一致，树不会落后。脚本不判断映射行写得对不对，这部分靠人审和实际运行。

## 五个方案

| 方案 | 差异放在哪 | 自动化 | 效果 | 代价 |
|---|---|---|---|---|
| A 上游共建 | 上游仓库 | 5/5 | 5/5 | 等评审，Cursor 团队未必收竞品平台的目录树 |
| B 纯映射 | 映射表的行 | 4.5/5 | 4/5 | 语义改写要么放弃，要么另存整文件改写 |
| C 生成树 | 映射行、整文件改写、打包规则 | 4.5/5 | 4.5/5 | 一次性搭生成器，整文件改写被上游改到时人工重并 |
| D Git 分叉 | 提交记录 | 3/5 | 5/5 | 上游整篇重写时冲突多 |
| E 快照 | 只在本地副本 | 1/5 | 5/5，直到过期 | 每次手工比对 15 个文件，过期没有提示 |

选 C。它是 B 的完整版本。B 只有运行时映射，C 增加了构建时生成、整文件改写和打包。作者的 Claude Code 版已经验证了这套方法。现有端口的 524 行改动里，300 行语义改写收进 13 个整文件改写，其余 148 行是机械替换，收进映射行。整文件改写的清单已在 `docs/port-inventory.md` 确认。

D 不适合。上游经常整篇改写。9 月的提交一次动了 65 个文件的标点，11 月 16 日的提交又把 14 个 principle 的正文换短。保留 15 个文件的逐行差异，每次同步都要解决冲突。C 把差异缩小到映射行和整文件改写，冲突更少。

A 不作为主线。Qoder 是 Cursor 的竞品，上游不一定会收 Qoder 目录树。可以顺手提 PR，但不依赖它。

E 已经落后。statechart 缺 Lean 4 支持就是证据。

## 三个决定

1. 单独建仓库，不做 fork。仓库名 `pstack-qodercn`，内容只有端口、生成器和发布物。
2. 起点固定在 0.15.50，commit `43fc4fd`。第一次发布就是 0.15.50 端口，不再维护 0.15.48 的差异。
3. `dist/` 和 release zip 都提交。安装者不用构建，`--check` 也能比对。

## 选定架构

输入有三份：

- `upstream/`：固定的上游快照，逐字复制，不手改。
- `harness/qoder.md`：Cursor 到 Qoder 的映射表。
- `harness/overrides/`：整文件改写，每个文件记录它对应的上游文件 sha256。

生成器 `scripts/generate-qoder-tree.mjs` 读取这三份输入，输出 `dist/pstack/`。输出是完整的 Qoder 插件树，根目录含 `.qoder-plugin/plugin.json`。

```mermaid
flowchart LR
  U["upstream/ 快照"] --> G["生成器"]
  M["harness/qoder.md"] --> G
  O["harness/overrides/"] --> G
  G --> D["dist/pstack/ 插件树"]
```

仓库结构：

```
upstream/              固定的上游快照
harness/qoder.md       Cursor 到 Qoder 映射表
harness/overrides/     整文件改写，附上游 base hash
templates/             plugin.json、README、agent 转换
scripts/               sync、generate、check、package
dist/pstack/           生成的 Qoder 插件树
.github/workflows/     check、sync、release
```

生成器的检查项：

- 覆盖率：每个被用到的 Cursor 词在 `harness/qoder.md` 里有行。
- 名称：frontmatter 的 `name` 等于目录名。
- 链接：树里的相对链接都能解析，树外的指向 GitHub。
- 改写基线：每个 override 记录的上游 sha256 与当前快照一致。
- 产物一致：`--check` 重新渲染的结果与 `dist/` 逐字节一致。

## 机制来源

架构里有两层是作者的官方做法，两层是移植版自己的扩展。作者的生成器在 `43fc4fd` 没有按文件替换正文的动作，override 不在上游机制里。

| 机制 | 来源 |
|---|---|
| `upstream/` 快照、生成树、映射表注入行 | 作者官方做法，`scripts/generate-pstack-harness-trees.mjs` |
| 覆盖率、名称、链接、`--check` 闸门 | 作者官方做法 |
| `harness/overrides/` 整文件替换 | 移植版扩展 |
| override 的 base sha256 校验 | 移植版扩展，借 git merge base 的思路 |
| 打包转换：`.qoder-plugin/plugin.json`、删 Cursor 专属 frontmatter、版本号 `-qoder.<n>` | 移植版扩展，Qoder 特有 |

作者只处理词级差异：复制原文、注入一行、改写链接。需要整段换写法的文件，上游没有对应机制，由移植版自己维护。

## 版本与发布

插件版本写成 `<upstream>-qoder.<n>`，例如 `0.15.50-qoder.1`。如果 Qoder 不接受版本后缀，`plugin.json` 里退回 `0.15.50`，端口修订号只放在 git tag 和 release 标题里。

发布时，同步 PR 合并后创建 tag，CI 从 `dist/` 打包 zip，zip 根目录含 `.qoder-plugin/plugin.json`，附到 GitHub Release。

## 维护循环

1. 每周一或手动触发 `sync.yml`。它下载上游最新 tarball，更新 `upstream/` 和固定文件，重新生成，运行检查，创建 PR。
2. PR 正文列出上游 commit 范围和检查结果。
3. 维护者处理失败项：补映射行，或重并整文件改写。
4. 合并，创建 tag，发布 zip。

人工项只有两类：新 Cursor 词没有映射行，整文件改写的上游基线变了。出现第三类，说明生成器缺规则。

## 验收标准

- 全新克隆后运行构建，产物与仓库里的 `dist/` 逐字节一致。
- 五类错误都能让 CI 失败：新 Cursor 词没映射、skill 名与目录不符、链接断、override 基线过期、`dist/` 与生成结果不一致。
- 在干净的 Qoder 环境安装 release zip，`poteto-help`、`automate-me`、`how` 三个 skill 能触发并读到映射表。
- 一次上游同步的人工项只包含新增词和基线变更的 override。

## 不做的事

- 不手改 `upstream/` 和 `dist/`。
- 不做 `cursor/plugins` 的 fork。
- 不用 skills CLI 管理这个插件。
- 不在 `plugins/cache/` 里改文件。
