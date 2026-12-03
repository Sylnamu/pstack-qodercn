# 参与维护

`upstream/` 和 `dist/` 都是生成物，请勿手改。所有差异都放在 `harness/` 或 `templates/`。

## 三种修法

1. 补映射行：CI 的覆盖率检查报某个 Cursor 词没有映射时，在 `harness/qoder.md` 补一行，覆盖该词在 Qoder 下的对应说法。报错会列出缺行的词和用到它的 skill。
2. 重并整文件改写：同步 PR 报 `re-merge <file>` 时，说明上游改了被整文件改写的文件。对比 `upstream/pstack/<file>` 与 `harness/overrides/<file>`，把上游变化并进 override，再更新 `harness/overrides/manifest.json` 中该文件的 `baseSha256`（对该上游文件取 sha256）。
3. 重跑生成器：改完 `harness/` 或 `templates/` 后运行 `npm run build`，把 `dist/` 的变化一起提交。

## 本地命令

- `npm run check`：上游哈希、覆盖率、名称、链接、改写基线、`dist` 一致性，六项汇总。
- `npm run sync`：按 `upstream.pin.json` 的固定 commit 重建快照。
- `npm run sync -- --latest`：比较上游 main，有新提交就更新快照、pin、`dist/` 并跑检查。
- `npm run build -- --check`：只比较不写盘，CI 与本地含义一致。

## 提交前

运行 `npm run check`，全部通过再提交。`upstream/`、`harness/overrides/`、`dist/` 的任何改动都应有对应的来源：前者来自 sync，override 要有基线哈希更新，`dist/` 来自构建。
