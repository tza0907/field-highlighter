# 贡献指南 · Contributing

感谢你考虑为「字段标红助手」做贡献！本项目是一个轻量、纯前端、无构建步骤的工具，欢迎提交 Issue 和 PR。

## 提 Issue 前

- 先搜索是否已有相同或相关的 Issue。
- Bug 请尽量附上：浏览器及版本、复现步骤、期望 / 实际表现。模板见 `.github/ISSUE_TEMPLATE/`。
- 功能建议请说明使用场景（你是为了什么审查 / 审核工作需要的）。

## 开发流程

```bash
# 1. Fork 并克隆
git clone https://github.com/<你的用户名>/chrome-field-highlighter.git
cd chrome-field-highlighter

# 2. 修改代码后本地验证
#    扩展：chrome://extensions -> 加载已解压的扩展程序 -> 选本目录 -> 刷新
#    书签版：python bookmarklet/_gen_bookmarklet_page.py 重新生成 HTML
node tests/test-popup-smoke.js   # 面板冒烟测试应全部 PASS

# 3. 提交（请用清晰的提交信息）
git checkout -b fix/xxx 或 feat/xxx
git commit -m "fix: 修复 xxx"
git push origin <分支>
```

## 代码约定

- 扩展核心文件在仓库根目录（`manifest.json` / `background.js` / `content.js` / `popup.*`），保持「加载已解压」即可用。
- 书签版逻辑在 `bookmarklet/bookmarklet-src.js`；改完务必重新生成 `书签版标红.html`。
- 标红一律走 CSS Custom Highlight API 或 CSS 类，**不要**改写页面 DOM 文本，以免影响表单提交。
- 不要引入任何网络请求、外部 CDN、第三方 SDK；保持「零出站」。
- 测试数据请使用 `https://example.com` 等中性示例，**不要**写入真实内部站点或业务数据。

## PR 规范

- 一个 PR 只做一件事。
- 说明改动动机与验证方式。
- 关联相关 Issue（如 `Closes #123`）。
- 模板见 `.github/PULL_REQUEST_TEMPLATE.md`。

## 许可证

贡献即表示你同意你的代码在 [MIT](./LICENSE) 许可证下发布。
