# 更新日志 · Changelog

所有重要变更记录在此文件。格式参考 [Keep a Changelog](https://keepachangelog.com/)，版本遵循 [语义化版本](https://semver.org/lang/zh-CN/)。

## [1.2.0] - 2026-08-10

> 注：此前代码内部已迭代到约 v1.2 功能集，但 manifest 仍为 1.1.0；本次统一版本号并整理为开源仓库结构。

### 新增
- 书签版（免安装、跨浏览器）：`bookmarklet/`，支持队列、CSV 导入导出。
- 每日统计：按天记录标红次数与关键词命中次数，可导出 CSV。
- 备份 / 恢复配置（JSON），可选 AES-GCM + PBKDF2 密码加密。
- 按站点作用域：队列可限定仅当前站点生效，并按站点筛选显示。
- 总开关、快捷键 `Ctrl+Shift+H`、图标匹配数量角标。
- 侧边栏（`side_panel`）常驻面板。
- 扩展图标（16/48/128）。

### 改进
- 字段识别扩展至 iframe（`all_frames`）、Shadow DOM、ARIA 角色控件、`contenteditable`。
- 匹配方式支持模糊 / 整词（CJK 边界）/ 正则三档。
- 增量扫描：MutationObserver 监听 `childList + subtree + characterData`，纯文本替换（如点「同意」换条）也能自动重新标红。
- 文本标红改用 CSS Custom Highlight API，零 DOM 修改，不影响表单提交。
- 存储保护：`safeSet` 容量超限自动裁剪。

### 仓库整理（开源准备）
- 拆分为 `icons/`、`bookmarklet/`、`tests/`、`docs/`、`.github/` 目录。
- 新增 `README.md` / `LICENSE`(MIT) / `SECURITY.md` / `CONTRIBUTING.md` / `.gitignore`。
- 测试 fixtures 中的内部站点 URL 脱敏为 `example.com`。

## [1.1.0] - 2026-08-09

### 新增
- 基础字段识别与红色标红（表单字段 + 文本）。
- 队列管理（类型 + 关键词）、CSV 模板下载与导入。
- 面板显示本页匹配字段、增量扫描、采集字段值导出 CSV。
- 纯本机存储（`chrome.storage.local`），无网络请求。
