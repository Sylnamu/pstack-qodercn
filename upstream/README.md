# upstream 快照，请勿手改

本目录由 `npm run sync` 从上游 tarball 生成：

- 来源：`cursor/plugins` commit `43fc4fd50d73f4f32cca95cf8563a4c7b24b80c9`（版本 0.15.50）
- 校验：tarball 整体 sha256 与每个文件 sha256 均已比对通过
- `pstack/` 与 tarball 解出的内容逐字节一致，下一次同步会整体重建此目录

要改变 Qoder 端口的行为，改 `harness/` 或 `templates/`；要升级上游，更新 `upstream.pin.json` 后重新运行 `npm run sync`。
