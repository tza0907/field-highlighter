# Edge Add-ons 上架指南

> 字段标红助手（Field Highlighter）上线 Microsoft Edge Add-ons 的完整步骤。
> 结论先行：**代码同源，几乎零改动**即可上架。真正的工作在「账号 + 商店素材 + 提交审核」。

---

## 0. 为什么 Edge 这么省事？

Edge 是 Chromium 内核，Manifest V3 扩展在两端的兼容度极高。我们对仓库里的 `manifest.json` 逐条核对：

| Manifest 字段 | Chrome | Edge | 说明 |
|---|---|---|---|
| `manifest_version: 3` | ✅ | ✅ | 两边都是 MV3 |
| `permissions: storage/activeTab/sidePanel` | ✅ | ✅ | 标准权限 |
| `background.service_worker` | ✅ | ✅ | MV3 标准 |
| `commands`（Ctrl+Shift+H 快捷键） | ✅ | ✅ | Edge 支持自定义快捷键 |
| `side_panel` | ✅ | ✅ | Edge 110+ 支持（老版本降级为弹窗，不报错） |
| `content_scripts.all_frames` | ✅ | ✅ | 标准 |
| `icons` | ✅ | ✅ | 已生成 16/48/128 |

**唯一需验证的小点**：`side_panel` 在较老的 Edge 上可能不可用 —— 这是功能降级而非报错（弹窗版仍可用），不阻断上架。

---

## 1. 准备上架素材清单

上架前你需要准备这些（仓库**已经**提供带 ✅ 的项）：

- ✅ **扩展包 ZIP**：见仓库根 `chrome-field-highlighter.zip`（已去除 `.git`）。如要重打，见第 3 节。
- ✅ **图标**：`icons/icon-16.png` `icon-48.png` `icon-128.png`（128×128 必需）。
- ✅ **隐私声明**：[docs/privacy-policy.md](./privacy-policy.md)（Edge **强制要求**隐私声明 URL）。
- ⬜ **商店截图**：至少 1 张，建议 1280×800 或 640×400，展示「面板 + 某页面标红效果」。
- ⬜ **推广图（可选）**：300×300 图标、促销图等。
- ⬜ **详细的商店描述**（中英，见文末模板）。

> 截图需你在本机用 Edge 加载扩展后自行截取（我无法在此环境运行带 GUI 的浏览器）。

---

## 2. 注册 Microsoft 合作伙伴中心（一次性）

1. 打开 https://partner.microsoft.com/dashboard 并用 **Microsoft 账号** 登录。
2. 进入 **Microsoft Edge** → **扩展（Extensions）** 面板。
3. 若首次发布，需完成 **开发者 / 发布者验证**（要填公司或个人身份、可能需Phone/SMS 或信用卡验证，约 1–3 天）。
4. 同意《Microsoft Edge 扩展开发者协议》。

---

## 3. 打包扩展（去除 .git，保持轻量）

仓库本身已是标准扩展结构（根目录含 `manifest.json` + 脚本）。打包命令（在仓库根执行）：

```bash
cd chrome-field-highlighter
# 生成干净的发布包（排除 .git / node_modules / 临时文件）
zip -r ../chrome-field-highlighter.zip . -x "*.git*" "node_modules/*" "readme_check.html" ".DS_Store"
```

> 仓库已附带一份打好包的 `chrome-field-highlighter.zip`，可直接用于上传（已排除 `.git`）。

---

## 4. 上传与提交审核

1. 在合作伙伴中心 **「新建扩展」**，上传上面的 ZIP。
2. 系统自动解析 `manifest.json`，回填名称 / 版本 / 描述。
3. 填写商店元数据：
   - **简述**：`识别并标红网页指定字段（表单/文本），用于资料审查。纯本机、零网络请求。`（或英文）
   - **详细描述**：粘贴文末模板。
   - **隐私声明 URL**：`https://github.com/tza0907/field-highlighter/blob/main/docs/privacy-policy.md`
   - **类别**：`生产力 / Productivity` 或 `开发者工具`。
   - **语言**：中文（zh-CN）+ 英文（en）。
4. 上传截图（第 1 节 ⬜ 项）。
5. 勾选合规声明（本扩展无不当内容、无隐藏收费、隐私声明真实）。
6. 提交 → 进入 **人工审核**（通常 1–7 个工作日）。

---

## 5. 审核注意事项

- **权限最小化**：我们只有 `storage/activeTab/sidePanel`，没有 `host_permissions`，审核阻力小。
- **无网络**：声明「无任何网络请求」并如实填写隐私声明，避免被要求补充数据流向说明。
- **书签版**：商店上架的是**扩展版**；书签版（`bookmarklet/`）作为仓库内备选用例，不单独上架。

---

## 6. 上架后

- Edge 与 Chrome 网上应用店可**同源双发**，同一份代码维护。
- 版本更新：改 `manifest.json` 的 `version` → 重新打包 → 合作伙伴中心「上传新包」→ 提交。

---

## 7. 逐项 Checklist（你照着勾）

- [ ] 注册 Microsoft 合作伙伴中心并完成发布者验证
- [ ] 准备 1–3 张商店截图（Edge 加载后截取）
- [ ] 准备好 `chrome-field-highlighter.zip`（仓库已带，或第 3 节重打）
- [ ] 隐私声明 URL 已填（指向本仓库 privacy-policy.md）
- [ ] 商店中英描述已填（见模板）
- [ ] 上传包 + 截图 + 提交审核
- [ ] 等待审核通过，记录上架 URL

---

## 附：商店描述模板（可直接复制）

**中文简述**
> 识别并标红网页中的指定字段（表单/文本），用于资料审查、内容审核、合规检查。支持队列化关键词、按站点配置、增量扫描、备份恢复。纯本机运行，无任何网络请求，数据不出浏览器。

**英文简述**
> Highlight & redline specified page fields (forms/text) for content review. Chrome/Edge MV3 extension + bookmarklet, fully local, zero network requests, no data leaves your browser.

**中文详述**
> 字段标红助手帮助你在浏览网页（招聘页、合同、表单、内容后台）时，把关注的敏感/指定字段批量标红，避免漏看。
> - 队列化管理审查关键词（类型 + 关键词），可逐条增删改；
> - 支持模糊 / 整词 / 正则三种匹配；
> - 自动适配动态页面（MutationObserver 增量扫描），刷新/换条也持续标红；
> - 按站点分别保存队列，互不干扰；
> - 备份/恢复配置（可选密码加密），方便跨设备迁移；
> - 每个队列可自定义颜色，标红时按颜色区分不同来源。
> 全部数据仅存于本机，无任何网络请求，适合对隐私/合规要求高的内部审查场景。

**英文详述**
> Field Highlighter helps you batch-highlight the sensitive or specified fields you care about while browsing (recruiting pages, contracts, forms, content back-ends) so nothing gets missed.
> - Queue-based keyword management (type + keyword), editable inline;
> - Fuzzy / whole-word / regex matching;
> - Auto-adapts to dynamic pages (MutationObserver incremental scan), keeps highlighting after refresh or content swap;
> - Per-site queues, isolated from each other;
> - Backup/restore config (optional password encryption) for cross-device migration;
> - Per-queue custom color, so highlights are tinted by source.
> All data stays on your device with zero network requests — ideal for privacy/compliance-sensitive review workflows.
