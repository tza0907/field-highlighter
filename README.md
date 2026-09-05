# 字段标红助手 · Field Highlighter

> 一个用于**资料审查 / 内容审核 / 合规检查**的浏览器标注工具：把页面里你关心的字段（表单字段或文本）标红，方便逐条核对。
> **纯本机运行，零网络请求，数据只存在你自己的浏览器里。**

> A browser extension (and a bookmarklet) that highlights specified page fields/labels in red for document review, content moderation, and compliance checks. **Fully local — no network requests, no tracking, no backend.**

<p align="center">
  <b>语言 / Language：</b>
  <a href="#zh">🇨🇳 中文</a> &nbsp;·&nbsp; <a href="#en">🇬🇧 English</a>
</p>

> 💡 GitHub 的 README 渲染会剥离 `<script>` 与 `<style>`，无法做 JS/CSS 隐藏式切换。因此两种语言都**完整展开**，上方链接用于在中文 / 英文之间**跳转**；点每块标题左侧的三角可随时收起/展开任意一块。
>
> 🌐 想要**真正的中英文一键切换**（隐藏另一种语言）？看在线版（GitHub Pages 托管，可跑 JS）：**https://tza0907.github.io/field-highlighter/**

---

<a id="zh"></a>

<details open>
<summary><b>🇨🇳 中文文档</b></summary>

## ✨ 功能特性

- **字段识别范围全**：原生表单（`input/textarea/select`）、ARIA 角色控件（`combobox/searchbox/switch/spinbutton…`）、`contenteditable`、`iframe` 内字段、Shadow DOM 内的字段，都能识别并标红。
- **队列化词库**：按「类型 + 关键词」添加，一条类型可挂多个关键词（同类型自动合并，支持逗号、顿号、分号批量输入），每个关键词可单独删除。支持行内编辑、CSV 批量导入导出。
- **每个队列自定义颜色**：为每个类型设置专属颜色，标红时不同队列用不同颜色区分（表单描边 + 文本高亮按色分组），便于一眼分辨命中来源。队列列表左侧色板点选即改，立即生效；添加框与行内编辑均带「🎲 随机颜色」按钮，一键随机配色。
- **三档匹配**：模糊（包含）/ 整词（带 CJK 边界，避免「卡」命中「卡车」）/ 正则（高级）。
- **零 DOM 修改**：表单只加一个 CSS 样式类；文本高亮用浏览器原生 **CSS Custom Highlight API**（纯渲染层），**不影响提交、复制、另存**。
- **动态内容**：基于 `MutationObserver` 增量扫描，页面刷新、点「同意」后换下一条内容都会自动重新标红。
- **搜索关键词**：队列区顶部搜索框输入即筛选（可搜关键词或类型名），命中片段黄色高亮，旁边「×」一键清空。配合分页，上万条词库也能秒定位。
- **关键词显示优化**：一条队列默认最多显示 6 个关键词，超出折叠为「+N」，点击展开全部 / 收起；关键词 chip 的底色与描边取所属队列颜色的淡色版，与页面标红颜色一一对应。
- **超大词库也不卡**：队列列表分页渲染（每页 50 条），即使词库达到上万条，点击插件图标打开面板也只渲染当前页的 DOM，配合「轻量色块 + 点选才弹取色器」的设计，面板打开瞬时完成。底部带分页器（首页 / 上一页 / 下一页 / 末页 + 跳页），快速定位任意条目。
- **按站点作用域**：队列可限定「仅当前站点生效」，并支持按站点筛选显示。
- **备份 / 恢复**：整体导出 / 导入 JSON 配置（队列 + 采集结果 + 匹配设置），可选密码加密（AES-GCM）。换电脑免重导字段。
- **总开关 / 快捷键 / 角标**：Windows `Ctrl+Shift+H`、Mac `⌘+Shift+H` 一键切换；扩展图标显示本页匹配数量。
- **书签版（免安装）**：公司电脑装不了扩展时，用一段 `javascript:` 书签即可，零权限、跨浏览器。

---

## 🔒 安全模型（为什么可以放心用 / 开源）

- **无网络请求**：代码里没有任何 `fetch` / `XMLHttpRequest` / `WebSocket` / `eval`。
- **无外部权限**：`manifest.json` 仅声明 `storage` / `activeTab` / `sidePanel`，**没有 `host_permissions`**，Chrome 会直接拦截任何外联请求。
- **数据不出本机**：所有队列、采集结果都保存在 `chrome.storage.local`（扩展版）或 `localStorage`（书签版），上限约 10MB，超限自动裁剪。
- **词库与代码分离**：标注规则是「数据」，存在用户浏览器；工具本身是「通用引擎」，可公开审计。
- 详见 [SECURITY.md](./SECURITY.md)。

---

## 🚀 快速开始

### 方式一：浏览器扩展（推荐，功能最全）

适用于 Chrome / Edge / 任意 Chromium 内核浏览器。

1. 下载本仓库（或发行包）并解压，得到 `chrome-field-highlighter` 文件夹。
2. 打开浏览器扩展页：Chrome 访问 `chrome://extensions`，Edge 访问 `edge://extensions`。
3. 打开右上角「开发者模式」。
4. 点击「加载已解压的扩展程序」，选择该文件夹。
5. 工具栏出现「字段标红助手」图标即成功。
6. （可选）右键图标 →「在侧边栏中打开」，让面板常驻。

> 改了代码后，回到扩展页点卡片上的「刷新」即可重新加载。

### 方式二：书签版（免安装，跨浏览器）

公司电脑装不了扩展、或想用 Firefox / Safari 时：

1. 打开 `bookmarklet/书签版标红.html`（双击即可）。
2. 按 `Ctrl+Shift+B` 显示书签栏，把红色「字段标红」按钮拖到书签栏。
3. 在审核页点一下该书签，页面右上角弹出悬浮面板，添加队列 / 导入 CSV 即可标红。
4. 零安装、零权限，企业管控一般不拦截书签；队列按网站分别记住，数据不出本机。

> 书签版为精简版；多站点队列、备份加密等完整功能请用扩展版。
> 源码 `bookmarklet/bookmarklet-src.js` 可直接审查，无任何网络请求。

更详细的使用说明见 [docs/usage.md](./docs/usage.md)。

---

## 📁 项目结构

```
chrome-field-highlighter/
├── manifest.json            # MV3 扩展清单（仓库根目录即「加载已解压」入口）
├── background.js            # Service Worker：快捷键、角标计数
├── content.js               # 内容脚本：字段采集、标红、增量扫描
├── popup.html / .css / .js  # 弹出面板 / 侧边栏 UI
├── icons/                   # 扩展图标（icon-16/48/128.png，由 _gen_icons.py 生成）
├── bookmarklet/             # 书签版：源码 + 生成脚本 + 已生成的 HTML
│   ├── bookmarklet-src.js
│   ├── _gen_bookmarklet_page.py
│   └── 书签版标红.html
├── tests/
│   └── test-popup-smoke.js  # Node 模拟环境冒烟测试（node tests/test-popup-smoke.js）
├── docs/
│   └── usage.md             # 详细使用说明（中文）
├── .github/                 # Issue / PR 模板
├── README.md
├── LICENSE                  # MIT
├── SECURITY.md
├── CONTRIBUTING.md
└── CHANGELOG.md
```

---

## 🛠 开发指南

```bash
# 重新生成书签版 HTML（改了 bookmarklet-src.js 后）
python bookmarklet/_gen_bookmarklet_page.py

# 重新生成图标（一般不需要）
python icons/_gen_icons.py

# 跑面板冒烟测试（验证队列渲染 / 行内编辑 / 随机颜色 / 列表分页 / 搜索与折叠）
node tests/test-popup-smoke.js
```

扩展无需构建步骤，改完代码在扩展页点「刷新」即可。

---

## 🌐 浏览器兼容性

| 环境 | 扩展版 | 书签版 |
|---|---|---|
| Chrome / Edge / Chromium | ✅ 直接加载 | ✅ |
| Firefox | ⚠️ 需小幅适配（MV3 支持有限） | ✅ |
| Safari (macOS/iOS) | ⚠️ 需经 Xcode `safari-web-extension` 转换 | ✅ |
| 公司管控禁止装扩展 | ❌ | ✅ 书签版可用 |

侧边栏、快捷键需要较新版本 Chrome / Edge（114+）。`chrome://` 系统页面浏览器禁止注入，不生效。

---

## 🗺 路线图

- [x] 扩展版 + 书签版（跨浏览器免安装方案）
- [x] 队列、按站点作用域、备份加密
- [x] **Edge Add-ons 上架指南** — 代码同源近乎零改动；[上架步骤](./docs/edge-publish.md) 与 [隐私声明](./docs/privacy-policy.md) 已就绪（实际上架需你的 Microsoft 账号）
- [ ] **Safari 适配** — [转换指南](./docs/safari-port.md)（需 macOS + Xcode，核心标红逻辑可复用）
- [ ] 云同步词库 / 团队协作（商业化高级功能候选；[验证方法](./docs/commercial-validation.md)）

欢迎通过 Issue 提需求或报 bug，参见 [CONTRIBUTING.md](./CONTRIBUTING.md)。

---

## 📄 许可证

[MIT](./LICENSE) © 2026 字段标红助手项目作者。可自由用于个人与公司内部；如需闭源分发或商业产品化，请先阅读许可证并保留版权声明。

</details>

---

<a id="en"></a>

<details open>
<summary><b>🇬🇧 English</b></summary>

## ✨ Features

- **Wide field coverage**: native form controls (`input/textarea/select`), ARIA role widgets (`combobox/searchbox/switch/spinbutton…`), `contenteditable`, fields inside `iframe`s, and fields inside Shadow DOM — all recognized and highlighted.
- **Queue-based keyword library**: add entries by "type + keyword"; one type can hold multiple keywords (same type auto-merges, comma/、/； separated batch input supported), and each keyword can be removed individually. Inline edit and CSV bulk import/export.
- **Per-queue custom color**: give each type its own color; matching hits are tinted by queue color (form outline + text highlight grouped by color) so you can tell sources apart at a glance. Pick the color from the swatch next to each queue row — it applies instantly. The add box and the inline editor both have a "🎲 random color" button for one-click color picking.
- **Three matching modes**: fuzzy (contains) / whole-word (with CJK boundaries, so "卡" won't match "卡车") / regex (advanced).
- **Zero DOM mutation**: forms only receive a CSS class; text highlighting uses the native **CSS Custom Highlight API** (render-layer only) — does **not** affect submit, copy, or save.
- **Dynamic content**: incremental scanning via `MutationObserver`; page refresh or clicking "Approve" to load the next item re-highlights automatically.
- **Per-site scope**: queue can be limited to "current site only", with site filtering in the panel.
- **Backup / restore**: export/import the whole JSON config (queue + captured results + match settings), optional password encryption (AES-GCM). Move to another PC without re-importing fields.
- **Master switch / shortcut / badge**: `Ctrl+Shift+H` toggles in one key; the toolbar icon shows the match count on the current page.
- **Bookmarklet (no install)**: when the managed PC can't install extensions, a `javascript:` bookmark works with zero permissions, cross-browser.

---

## 🔒 Security model (why it's safe / open-source friendly)

- **No network requests**: no `fetch` / `XMLHttpRequest` / `WebSocket` / `eval` anywhere in the code.
- **No external permissions**: `manifest.json` only declares `storage` / `activeTab` / `sidePanel`, with **no `host_permissions`**, so Chrome blocks any outbound request.
- **Data stays on your machine**: all queues, captured results are kept in `chrome.storage.local` (extension) or `localStorage` (bookmarklet), ~10 MB cap with auto-trim.
- **Keyword library separated from code**: rules are "data" stored in the user's browser; the tool itself is a generic, auditable engine.
- See [SECURITY.md](./SECURITY.md).

---

## 🚀 Quick start

### Option 1: Browser extension (recommended, most complete)

For Chrome / Edge / any Chromium browser.

1. Download/clone this repo (or the release zip) and unzip to get `chrome-field-highlighter`.
2. Open the extensions page: `chrome://extensions` (Chrome) or `edge://extensions` (Edge).
3. Enable "Developer mode" (top-right).
4. Click "Load unpacked" and select the folder.
5. The "字段标红助手" icon appears in the toolbar.
6. (Optional) Right-click the icon → "Open in side panel" to keep the panel docked.

> After editing code, go back to the extensions page and click the refresh icon on the card to reload.

### Option 2: Bookmarklet (no install, cross-browser)

For managed PCs that block extensions, or Firefox / Safari:

1. Open `bookmarklet/书签版标红.html` (double-click).
2. Press `Ctrl+Shift+B` to show the bookmarks bar, drag the red "字段标红" button onto it.
3. On the review page, click the bookmark; a floating panel appears top-right — add queues / import CSV to highlight.
4. Zero install, zero permissions; corporate policies rarely block bookmarks; queues are remembered per site, data stays local.

> The bookmarklet is the lite version; full features (multi-site queues, encrypted backup) require the extension.
> Source `bookmarklet/bookmarklet-src.js` is fully auditable, with no network requests.

See [docs/usage.md](./docs/usage.md) for details.

---

## 📁 Project structure

```
chrome-field-highlighter/
├── manifest.json            # MV3 extension manifest (repo root = "Load unpacked" entry)
├── background.js            # Service Worker: shortcut, badge count
├── content.js               # Content script: field collection, highlight, incremental scan
├── popup.html / .css / .js  # Popup / side-panel UI
├── icons/                   # Extension icons (icon-16/48/128.png, generated by _gen_icons.py)
├── bookmarklet/             # Bookmarklet: source + generator + generated HTML
│   ├── bookmarklet-src.js
│   ├── _gen_bookmarklet_page.py
│   └── 书签版标红.html
├── tests/
│   └── test-popup-smoke.js  # Node smoke test (node tests/test-popup-smoke.js)
├── docs/
│   └── usage.md             # Detailed usage guide (Chinese)
├── .github/                 # Issue / PR templates
├── README.md
├── LICENSE                  # MIT
├── SECURITY.md
├── CONTRIBUTING.md
└── CHANGELOG.md
```

---

## 🛠 Development

```bash
# Regenerate the bookmarklet HTML (after editing bookmarklet-src.js)
python bookmarklet/_gen_bookmarklet_page.py

# Regenerate icons (usually not needed)
python icons/_gen_icons.py

# Run the popup smoke test (queue render / inline edit / random color / color swatch)
node tests/test-popup-smoke.js
```

No build step for the extension — edit code and click "refresh" on the extensions page.

---

## 🌐 Browser compatibility

| Environment | Extension | Bookmarklet |
|---|---|---|
| Chrome / Edge / Chromium | ✅ Load directly | ✅ |
| Firefox | ⚠️ Minor adaptation needed (limited MV3 support) | ✅ |
| Safari (macOS/iOS) | ⚠️ Needs Xcode `safari-web-extension` conversion | ✅ |
| Corporate policy blocks extensions | ❌ | ✅ Bookmarklet works |

The side panel and shortcuts need a recent Chrome / Edge (114+). `chrome://` system pages block injection and won't be highlighted.

---

## 🗺 Roadmap

- [x] Extension + bookmarklet (cross-browser, no-install option)
- [x] Queue, per-site scope, encrypted backup
- [x] **Edge Add-ons publish guide** — same codebase, near-zero changes; [steps](./docs/edge-publish.md) & [privacy policy](./docs/privacy-policy.md) ready (actual publish needs your Microsoft account)
- [ ] **Safari support** — [conversion guide](./docs/safari-port.md) (needs macOS + Xcode; core highlight logic reusable)
- [ ] Cloud-synced keyword library / team collaboration (commercial candidate; [validation plan](./docs/commercial-validation.md))

Issues and feature requests are welcome; see [CONTRIBUTING.md](./CONTRIBUTING.md).

---

## 📄 License

[MIT](./LICENSE) © 2026 Field Highlighter authors. Free for personal and internal company use; for closed-source distribution or commercial products, read the license and keep the copyright notice.

</details>
