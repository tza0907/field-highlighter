# 安全说明 · Security Policy

本项目的核心设计目标之一是**可在公司内网 / 受控环境放心使用**。下面说明它为什么不会泄露数据，以及如何上报安全问题。

## 数据流向

```
用户浏览器 ──(本机存储)──> chrome.storage.local / localStorage
     │
     └── 没有任何出站网络请求
```

- 标注规则（队列、关键词）和采集结果**只保存在你自己的浏览器**里。
- 不存在后端服务器，没有账号系统，没有遥测（telemetry），没有第三方 SDK。
- 备份 / 恢复文件（JSON）由你自己导出、自己保管；若设置了密码，使用 AES-GCM + PBKDF2 加密。

## 代码层面的保证

- 无任何网络 API：`fetch` / `XMLHttpRequest` / `WebSocket` / `eval` 均未使用。
- 扩展权限最小化：`manifest.json` 仅声明 `storage` / `activeTab` / `sidePanel`，**无 `host_permissions`**。缺少 host 权限时，Chrome 会直接拦截任何试图访问外部地址的请求。
- 标红不污染数据：表单只加 CSS 样式类；文本高亮使用浏览器原生 **CSS Custom Highlight API**（纯渲染层），**不影响提交、复制、另存**。
- 书签版同样零权限、零请求，源码 `bookmarklet/bookmarklet-src.js` 可逐行审查。

## 自检方法（公司电脑能否装扩展）

1. 打开 `chrome://extensions`，看右上角「开发者模式」是否可开启；若显示「由贵单位管理」且灰色，多被策略限制。
2. 打开 `chrome://policy`，查看是否有 `ExtensionInstallBlacklist` / `ExtensionSettings` 等策略。
3. 被禁时改用 `bookmarklet/书签版标红.html`（书签版免安装，企业管控一般不拦截）。

## 已知边界

- `chrome://` 开头的系统页面浏览器禁止注入，不生效。
- 本机存储上限约 10MB，超限时程序会自动裁剪采集数据（不影响队列）。
- 侧边栏、快捷键需较新版本 Chrome / Edge（114+）。

## 上报安全问题

如发现安全漏洞，请**不要公开发 Issue**，而是直接邮件 / 私信联系维护者，或在 GitHub 使用私有安全通告（Security Advisory）。我们会尽快响应并修复。
