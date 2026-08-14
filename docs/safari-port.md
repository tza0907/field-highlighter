# Safari 适配指南（safari-web-extension 转换）

> 字段标红助手支撑到 Safari 的完整流程。
> 重要前提：**Safari 扩展只能在 macOS 上用 Xcode 构建**（Windows 无法完成真转换）。本文档给出可在 Mac 上照做的完整步骤；当前仓库已把「可复用的核心标红逻辑」隔离好，迁移成本可控。

---

## 1. 为什么 Safari 不是「直接能用」

| 形态 | 能否直接用 | 原因 |
|---|---|---|
| Mac + Chrome / Edge | ✅ 直接加载 | Chromium MV3，无需改动 |
| Mac + Safari | ⚠️ 需转换 | Safari 用 `safari-web-extension` 桥接 MV3，部分 API 差异 |
| iOS / iPadOS Safari | ⚠️ 需转换 + 上架 App Store | 同上，且需应用壳 |

Safari 通过 Xcode 的 **Safari Web Extension** 模板，把 MV3 工程包进一个原生应用壳（macOS App + Extension target）。

---

## 2. 前置条件

- ✅ 一台 **Mac**（Apple Silicon 或 Intel 均可）
- ✅ **Xcode**（App Store 免费安装，最新版）
- ✅ 免费 Apple ID（开发/本地运行即可）；若要**上架** Mac App Store / iOS，需 **$99/年** 的 Apple Developer 会员
- ✅ 本仓库代码（标红核心逻辑 `content.js` 几乎可整段复用）

---

## 3. 转换步骤（在 Mac 上）

### 3.1 生成 Safari Web Extension 工程

```bash
# Xcode → File → New → Project → 选 macOS → Safari Web Extension
# 填 Product Name = FieldHighlighter，语言 Swift（壳用得到即可）
# 会生成：FieldHighlighter.xcodeproj + SafariWebExtension 文件夹
```

生成后工程里有 `Info.plist`、`SafariWebExtensionHandler.swift` 等——这些是桥接层，**不用改逻辑**。

### 3.2 把我们的代码搬进去

把仓库里这些文件复制进 `SafariWebExtension/` 目录，**覆盖** Xcode 生成的同名占位文件：

```
manifest.json        → 替换（见 3.3 适配）
content.js           → 直接复用（核心标红逻辑不变）
background.js        → 直接复用（需加 browser 兼容，见 3.4）
popup.html / popup.css / popup.js → 直接复用
icons/icon-*.png     → 复制到 Assets 或扩展 Resources
```

> 书签版（`bookmarklet/`）Safari 同样可用，但无需打包进扩展，作为独立备选即可。

### 3.3 manifest 适配（关键差异）

Safari 不支持 `side_panel` 与 `commands` 两个 manifest key，需**删除或条件化**：

```jsonc
{
  "manifest_version": 3,
  "name": "字段标红助手",
  "version": "1.2.0",
  "permissions": ["storage", "activeTab"],   // 去掉 sidePanel
  "background": { "service_worker": "background.js" },
  // 删除 "commands" 块（Safari 不支持扩展快捷键）
  // 删除 "side_panel" 块
  "action": {
    "default_popup": "popup.html",           // 总开关改由点击工具栏图标 → 弹窗控制（已有）
    "default_title": "字段标红助手"
  },
  "content_scripts": [ { "matches":["http://*/*","https://*/*"], "js":["content.js"], "all_frames":true, "run_at":"document_idle" } ]
}
```

- **总开关触发**：原来靠 `Ctrl+Shift+H` 快捷键；Safari 下去掉命令后，用户点工具栏图标打开 popup，里边的「总开关」复选框即可切换。功能等价。
- 若想要 Safari 里也能「一键切换」，可在 popup 加一个常驻按钮，或在页面注入一个小菜单（进阶，非必需）。

### 3.4 JS API 兼容层

Safari 偏好 `browser.*` 命名空间。在 `background.js` / `popup.js` 顶部加一行兼容垫片（content.js 已是纯 DOM + CSS Highlight，无需改）：

```js
const ext = (typeof browser !== 'undefined' && browser) ? browser : chrome;
// 之后用 ext.storage / ext.runtime 替代 chrome.storage / chrome.runtime
```

> 当前代码统一用 `chrome.`，Safari 的 web extension 桥接**通常**提供 `chrome` 别名；为稳妥加上面垫片最保险。

### 3.5 CSS Custom Highlight API（核心依赖）

我们的标红核心用的是 **CSS Custom Highlight API**（`CSS.highlights`）。兼容性：

- Safari **16.4+** 原生支持 ✅
- 更早的 Safari：需回退到 `span` 包裹方案——`content.js` 已有特性检测与回退逻辑，**无需额外改动**。

```js
const SUPPORTS_HL = ('highlights' in CSS) && window.Highlight;
// 不支持时走 span 包裹（content.js 已实现）
```

### 3.6 签名与运行

- **本地运行（免费）**：Xcode 选自己的 Apple ID 签名 → 运行宿主 App → 打开 Safari → 设置 → 扩展 → 启用 FieldHighlighter。
- **上架**：Apple Developer 会员 → Archive → 上传 Mac App Store（或 iOS TestFlight）。审核周期 1–3 天。

---

## 4. 工作量评估

| 工作项 | 成本 | 说明 |
|---|---|---|
| Xcode 工程生成 + 代码拷贝 | 低（30 分钟） | 复制粘贴 |
| manifest 去 side_panel/commands | 低 | 删除两块 |
| browser 兼容垫片 | 低 | 加一行 |
| 签名 / 本地运行 | 低 | 免费 Apple ID |
| 上架 App Store | 中 | $99/年 + 审核 |
| 真机验证标红效果 | 低 | 需 Mac |

**结论**：核心标红逻辑零重写，Safari 适配主要是「打包 + 删两个 manifest 项 + 加兼容垫片」，半天内能跑起来。

---

## 5. 逐项 Checklist（Mac 上照勾）

- [ ] 在 Mac 装好 Xcode
- [ ] 新建 Safari Web Extension 工程
- [ ] 拷贝 content/background/popup + icons
- [ ] manifest 删除 `side_panel` 与 `commands`
- [ ] 加 `browser/chrome` 兼容垫片
- [ ] 用免费 Apple ID 签名本地运行验证
- [ ] （可选）上架 Mac App Store
