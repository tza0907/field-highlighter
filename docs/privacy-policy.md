# 隐私声明 / Privacy Policy

> 适用产品：**字段标红助手（Field Highlighter）** — Chrome / Edge MV3 扩展 + 书签版
> 版本：v1.2.0 ｜ 最后更新：2026-08-15

## 一句话总结

本扩展 **不收集、不上传、不共享任何用户数据**。它完全在本机运行，没有任何网络请求。你配置的「审查词库 / 队列」只保存在你自己的浏览器里。

---

## 1. 我们收集什么？

**什么都不收集。**

- 我们不收集姓名、邮箱、电话、IP、设备信息、浏览历史。
- 我们不内置任何分析 SDK、广告 SDK、崩溃上报（Crashlytics 等第三方跟踪器）。
- 我们不向任何服务器发送数据。

---

## 2. 数据存哪里？

| 数据类型 | 存储位置 | 是否离开本机 |
|---|---|---|
| 审查队列（类型 + 关键词） | 浏览器本地 `chrome.storage.local`（扩展版）/ `localStorage`（书签版） | **否** |
| 页面已匹配字段采集结果 | 浏览器本地存储 | **否** |
| 每日标红统计 | 浏览器本地存储 | **否** |
| 备份文件（导出的 JSON） | 由用户主动导出到本机磁盘 | **否**（除非用户自己外发） |

以上全部位于用户当前设备，**不会**被传输到开发者、第三方或任何云端。

---

## 3. 网络活动

我们对代码做了审计（grep 全仓库）：

- ❌ 无任何 `fetch()` / `XMLHttpRequest` / `WebSocket`
- ❌ 无 `eval()`，无远程代码加载
- ❌ 无 `host_permissions`，扩展无法访问任何特定站点之外的数据
- ❌ 无第三方 CDN、无统计 / 广告域名

浏览器本身会在「网络」面板显示扩展 0 个请求 —— 你可以自行验证。

---

## 4. 权限说明（为什么需要这些）

| 权限 | 用途 | 是否涉及数据外传 |
|---|---|---|
| `storage` | 保存审查队列、配置、统计到本机 | 否 |
| `activeTab` | 仅在你点击工具栏图标时，对**当前激活标签页**执行标红 | 否 |
| `sidePanel` | 提供侧边栏面板（与弹窗功能相同，可选入口） | 否 |

我们没有申请 `host_permissions`、`<all_urls>` 持久访问、或任何可读取你账号信息的敏感权限。

---

## 5. 你的数据控制权

- **导出 / 备份**：可一键导出配置（含队列）为本地 JSON 文件，用于跨设备迁移。
- **清除**：卸载扩展即删除全部本地数据；或卸载前在面板内「清空」即可。
- **书签版**：清空浏览器站点数据（localStorage）即删除全部队列。

---

## 6. 第三方共享

**无。** 我们不与任何公司、组织或个人共享数据，因为根本没有数据离开你的设备。

---

## 7. 儿童隐私

本工具为生产力 / 资料审查用途，不面向儿童，也不收集任何年龄层的个人信息。

---

## 8. 联系

如对本隐私声明有疑问，可在项目仓库提出 Issue：
https://github.com/tza0907/field-highlighter/issues

---

<details>
<summary>English</summary>

## Privacy Policy (English)

**In one sentence:** This extension collects, uploads, and shares **nothing**. It runs entirely on your device with zero network requests. Your keyword queue is stored only in your own browser.

- **Data collected:** None (no PII, no analytics, no trackers).
- **Storage:** `chrome.storage.local` / `localStorage` on your device only.
- **Network:** No `fetch` / `XHR` / `WebSocket`; no `eval`; no `host_permissions`; no third-party SDKs.
- **Permissions:** `storage` (local config), `activeTab` (highlight the tab you click), `sidePanel` (optional sidebar). None transmit data.
- **Your control:** Export config to local JSON; uninstalling removes all local data.
- **Third parties:** None.
- **Contact:** Open an issue at https://github.com/tza0907/field-highlighter/issues

</details>
