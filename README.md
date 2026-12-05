# pstack-qodercn

[pstack](https://github.com/cursor/plugins/tree/main/pstack) 的 Qoder 移植版（非官方）。

pstack 是 Lauren Tan 的 agent 工作流集合：59 个 skill、2 个 agent、22 个 playbook，主张"写得更少、质量更高"。本仓库把 Cursor 版的工具名、子代理字段、模型角色和路径映射到 Qoder，并随上游自动同步。

- 上游固定快照与逐文件哈希：`upstream/`、`upstream.pin.json`
- 生成产物：`dist/pstack/`，Release 附件 `pstack-<version>.zip`
- Cursor → Qoder 映射表：`harness/qoder.md`，安装后在插件内是 `docs/harness/qoder.md`

本仓库由社区维护，与 Cursor 团队、Qoder 团队均无关。

## 安装

1. 下载 [v0.15.51-qoder.1](https://github.com/Sylnamu/pstack-qodercn/releases/tag/v0.15.51-qoder.1) 的 `pstack-0.15.51-qoder.1.zip`；更早版本见 [Releases](https://github.com/Sylnamu/pstack-qodercn/releases)。
2. 打开 Qoder 的插件视图，导入本地插件（zip 根目录须直接含 `.qoder-plugin/plugin.json`）。
3. 重新加载插件。安装本身不改变任何行为，只有调用 skill 时才生效。

插件结构：

```text
.qoder-plugin/plugin.json   清单，版本为 <upstream>-qoder.<n>
skills/                     59 个 skill
agents/                     poteto-agent、comment-sicko
docs/harness/qoder.md       Cursor 名词在 Qoder 下的映射
automations/                自动化示例
```

## 调用

- `/poteto-help`：先看这个，了解 pstack 全貌和推荐入口。
- `/automate-me`：给任务加上自动化与验证闭环。
- `/how`：解释某个 pstack 机制怎么运作。
- 子代理 `pstack:poteto-agent`、`pstack:comment-sicko` 随插件提供。

验收用这三个 skill：`poteto-help`、`automate-me`、`how`。用到 Cursor 名词的 skill 会在标题后提示先读映射表。

## 更新

- 自动：仓库每周一运行 `sync-upstream` 工作流，检测上游变化后创建 PR；检查通过、合并后发新 Release。
- 手动升级：下载新 zip 重新导入即可覆盖旧版本，导入后确认插件仍处于启用状态。
- 本地构建：`npm run sync`（按固定 commit 重建快照）、`npm run sync -- --latest`（跟上游 main）、`npm run build`、`npm run check`、`npm run package`。

## 映射表

差异只有三种：映射行、整文件改写、打包规则。需要看某条适配时，查 `harness/qoder.md`；插件内同一份文件位于 `docs/harness/qoder.md`。覆盖率检查要求每个被用到的 Cursor 词在表里有行，缺行会让 CI 失败。

## 参与

三种修法（补映射行、重并整文件改写、重跑生成器）见 [CONTRIBUTING.md](CONTRIBUTING.md)。issue 模板分 `mapping wrong` 和 `upstream sync` 两类。`upstream/` 与 `dist/` 是生成物，请勿手改。

## 许可证与署名

MIT，见 [LICENSE](LICENSE)。上游 pstack 版权归 Lauren Tan 所有（2026），本移植版同样以 MIT 发布。

## 常见问题

**装完看不到 skill？** 确认 zip 根目录直接含 `.qoder-plugin/plugin.json`，然后重载插件；本地安装时选插件目录或 zip，而不是解压后的外层文件夹。

**为什么模型名和上游不一样？** Cursor 的模型 slug 在 Qoder 不可用，映射表按角色分配 Qoder 可用模型；agent frontmatter 里的 Cursor 专属字段会在打包时剔除。

**行为和上游有出入？** 文字差异集中在 `harness/overrides/`，可与 `upstream/pstack/` 对照；运行时差异优先查映射表。

**上游更新了怎么办？** 等每周同步 PR，或在本地运行 `npm run sync -- --latest` 后按 CI 提示处理。

**支持 Bugbot、Custom Mode 这类 Cursor 专属功能吗？** 不支持，映射表里标注了替代路径或跳过方式。
