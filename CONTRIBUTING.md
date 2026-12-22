# 贡献指南

先按 [README](README.md#quick-start) 安装工具和依赖。首次安装建议使用满足 [mise.toml](mise.toml) 最低版本要求的 mise。

## 开发与验证

工具与任务见 [mise.toml](mise.toml)，完整入口为 `mise run verify`。
升级 mise 管理的工具时用 `mise lock --platform linux-x64,linux-arm64,macos-arm64` 同步三种平台的校验信息。
pnpm 版本由 [package.json](package.json) 的 `packageManager` 指定，交给独立版 `vp` 解析。

## 修改语法或扩展

- 修改 Lezer 文法、词表或角色后运行 `mise run build:grammars`，一起审阅生成的 `grammars/lezer/spore.syntax.json`。`test` 只检查生成物，不会改写它。
- TextMate 和 Shiki 共用手写文法。修改高亮时，为涉及的展示角色或编辑恢复行为补充测试，并运行 `mise run test` 和 `mise run test:spec`。路径和宿主验证见[高亮约定](docs/highlighting.md)。
- 修改扩展后按[开发流程](docs/development.md)运行 `mise run verify` 并检查编辑器行为。CI 固定 Spore Spec 和编译器的提交，分别运行 `test:spec` 和 `smoke:lsp`。本地只做语法与扩展单测时不需要相邻仓库。

## 提交与审阅

提交信息与英文 PR 标题遵循 [ZenDev](https://github.com/zendev-lab/zendev) 的 `zendev` profile，例如 `🐛 fix(vscode): restore server restart after shutdown`。PR 正文使用[仓库模板](.github/pull_request_template.md)，写清影响、已执行的检查和未覆盖的集成场景。提交前运行 `mise run check`、`mise run test`、`mise run build` 和 `git diff --check`。
