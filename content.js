// 字段标红助手 - 内容脚本（v1.1）
// 特性：Shadow DOM / iframe（all_frames）支持、ARIA 控件与 contenteditable 识别、
//       模糊/整词/正则匹配、CSS Custom Highlight（零 DOM 修改）、增量扫描、角标上报。
// 纯本机运行，无任何网络请求。

const MARK_CLASS = 'fh-marked';
const STYLE_ID = 'fh-style';
const WRAP_TAG = 'fh-red';
const DEFAULT_COLOR = '#e53935';
const HL_BASE = 'fh-text';
const FIELD_SEL =
  'input,textarea,select,' +
  '[contenteditable]:not([contenteditable="false"]),' +
  '[role="textbox"],[role="combobox"],[role="searchbox"],[role="checkbox"],' +
  '[role="radio"],[role="switch"],[role="spinbutton"],[role="listbox"]';

let currentConfig = { enabled: false, mode: 'both', keywords: [], matchMode: 'fuzzy' };
let currentMatchers = [];
let lastMatchedFields = [];
let lastTextHits = 0;
let applying = false;
let scheduleTimer = null;
let incrementalRuns = 0;
let persistentHL = null;
let colorGroups = [];
let hlStyleEl = null;

// ---------- 样式 ----------
function ensureStyle() {
  if (!document.getElementById(STYLE_ID)) {
    const s = document.createElement('style');
    s.id = STYLE_ID;
    s.textContent =
      `.${MARK_CLASS}{` +
      `outline:2px solid var(--fh-color, ${DEFAULT_COLOR}) !important;` +
      `background-color:var(--fh-bg, rgba(229,57,53,0.10)) !important;` +
      `color:var(--fh-color, ${DEFAULT_COLOR}) !important;` +
      `border-radius:2px;` +
      `}` +
      `${WRAP_TAG}.${MARK_CLASS}{display:inline;font-weight:600;padding:0 1px;}`;
    (document.head || document.documentElement).appendChild(s);
  }
  if (!hlStyleEl) {
    hlStyleEl = document.createElement('style');
    hlStyleEl.id = 'fh-hl-style';
    (document.head || document.documentElement).appendChild(hlStyleEl);
  }
}

// ---------- 颜色工具 ----------
function hexToRgba(hex, alpha) {
  let h = (hex || DEFAULT_COLOR).replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  if (h.length !== 6) h = 'e53935';
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

// 将配置归一化为 [{keywords:[], color}]（兼容旧的扁平 keywords 写法）
function normalizeItems(config) {
  if (config && Array.isArray(config.items)) {
    return config.items
      .map((it) => ({
        keywords: (Array.isArray(it.keywords) ? it.keywords : parseKeywords(it.keywords || ''))
          .map((s) => String(s).trim())
          .filter(Boolean),
        color: (it && it.color) || DEFAULT_COLOR,
      }))
      .filter((it) => it.keywords.length);
  }
  if (config && config.keywords) {
    const kws = parseKeywords(config.keywords);
    return kws.length ? [{ keywords: kws, color: DEFAULT_COLOR }] : [];
  }
  return [];
}

// 按颜色分组：每个颜色对应一个 Highlight 对象 + 一条 ::highlight 规则
function setupColorGroups(items, matchMode) {
  if (window.CSS && CSS.highlights) {
    colorGroups.forEach((g) => {
      try {
        CSS.highlights.delete(g.name);
      } catch (e) {}
    });
  }
  colorGroups = [];
  if (hlStyleEl) hlStyleEl.textContent = '';
  const byColor = new Map();
  items.forEach((it) => {
    const color = (it && it.color) || DEFAULT_COLOR;
    if (!byColor.has(color)) byColor.set(color, []);
    (it.keywords || []).forEach((kw) => {
      const s = String(kw).trim();
      if (s && !byColor.get(color).includes(s)) byColor.get(color).push(s);
    });
  });
  const useHL = window.Highlight && window.CSS && CSS.highlights;
  let idx = 0;
  byColor.forEach((kws, color) => {
    const name = HL_BASE + '-' + idx++;
    const matchers = buildMatchers(kws, matchMode);
    matchers.forEach((m) => (m.color = color));
    const group = { name: name, color: color, matchers: matchers, highlight: null };
    if (useHL) {
      try {
        group.highlight = new Highlight();
        CSS.highlights.set(name, group.highlight);
        if (hlStyleEl) {
          hlStyleEl.textContent +=
            `::highlight(${name}){color:${color};background-color:${hexToRgba(color, 0.22)};text-decoration:underline;}`;
        }
      } catch (e) {}
    }
    colorGroups.push(group);
  });
  currentMatchers = colorGroups.reduce((acc, g) => acc.concat(g.matchers), []);
}

function countByKw(matchers, text) {
  const byKw = {};
  matchers.forEach((m) => {
    m.re.lastIndex = 0;
    let r, c = 0;
    while ((r = m.re.exec(text))) {
      c++;
      if (r[0].length === 0) m.re.lastIndex++;
    }
    if (c) byKw[m.kw] = c;
  });
  return byKw;
}

// 带颜色信息的高亮区间（文本高亮按颜色分组落到不同的 Highlight）
function collectColoredRanges(text, matchers) {
  const ranges = [];
  matchers.forEach((m) => {
    m.re.lastIndex = 0;
    let r;
    while ((r = m.re.exec(text))) {
      ranges.push({ start: r.index, end: r.index + r[0].length, color: m.color || DEFAULT_COLOR });
      if (r[0].length === 0) m.re.lastIndex++;
    }
  });
  ranges.sort((a, b) => a.start - b.start);
  return ranges;
}

// ---------- 匹配器：模糊 / 整词 / 正则 ----------
function escapeRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildMatchers(keywords, matchMode) {
  return keywords.map((kw) => {
    try {
      if (matchMode === 'regex') return { kw: kw, re: new RegExp(kw, 'gi') };
      if (matchMode === 'word')
        return { kw: kw, re: new RegExp('(?<![\\w\\u4e00-\\u9fa5])' + escapeRe(kw) + '(?![\\w\\u4e00-\\u9fa5])', 'gi') };
      return { kw: kw, re: new RegExp(escapeRe(kw), 'gi') };
    } catch (e) {
      // 非法正则等异常情况回退为模糊匹配
      return { kw: kw, re: new RegExp(escapeRe(kw), 'gi') };
    }
  });
}

function firstHitMatcher(texts, matchers) {
  for (const m of matchers) {
    for (const t of texts) {
      if (!t) continue;
      m.re.lastIndex = 0;
      if (m.re.test(t)) return m;
    }
  }
  return null;
}

function findRanges(text, matchers) {
  const out = [];
  matchers.forEach((m) => {
    m.re.lastIndex = 0;
    let r;
    while ((r = m.re.exec(text))) {
      out.push([r.index, r.index + r[0].length]);
      if (r[0].length === 0) m.re.lastIndex++;
    }
  });
  out.sort((a, b) => a[0] - b[0]);
  return out;
}

function mergeIntervals(ranges) {
  const out = [];
  ranges.forEach((r) => {
    const last = out[out.length - 1];
    if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
    else out.push([r[0], r[1]]);
  });
  return out;
}

// ---------- Shadow DOM 遍历 ----------
function collectRoots(root, acc) {
  acc = acc || [];
  acc.push(root);
  try {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);
    let n;
    while ((n = walker.nextNode())) {
      if (n.shadowRoot) collectRoots(n.shadowRoot, acc);
    }
  } catch (e) {}
  return acc;
}

function fieldsIn(root) {
  const out = [];
  try {
    if (root.matches && root.matches(FIELD_SEL)) out.push(root);
    if (root.querySelectorAll) out.push(...root.querySelectorAll(FIELD_SEL));
  } catch (e) {}
  return out;
}

// ---------- 标签识别（多策略） ----------
function getLabelFor(el) {
  try {
    // 1. aria-labelledby
    const lb = el.getAttribute && el.getAttribute('aria-labelledby');
    if (lb) {
      const root = el.getRootNode ? el.getRootNode() : document;
      const t = lb
        .split(/\s+/)
        .map((id) => {
          const n = root.getElementById ? root.getElementById(id) : document.getElementById(id);
          return n ? n.textContent : '';
        })
        .join(' ')
        .trim();
      if (t) return t;
    }
    // 2. label[for]
    if (el.id) {
      const l = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
      if (l) return (l.textContent || '').trim();
    }
    // 3. 包裹的 label
    const p = el.closest && el.closest('label');
    if (p) return (p.textContent || '').trim();
    // 4. aria-label
    const al = el.getAttribute && el.getAttribute('aria-label');
    if (al) return al.trim();
    // 5. 前一个兄弟元素文本（常见“标签+控件”结构）
    const prev = el.previousElementSibling;
    if (prev) {
      const t = (prev.textContent || '').trim();
      if (t && t.length <= 30) return t;
    }
    // 6. 父容器的前一个兄弟（常见 form-item 结构：label div + control div）
    const pp = el.parentElement && el.parentElement.previousElementSibling;
    if (pp) {
      const t = (pp.textContent || '').trim();
      if (t && t.length <= 30) return t;
    }
  } catch (e) {}
  return '';
}

function fieldKind(el) {
  const t = el.tagName;
  if (t === 'SELECT') return '下拉选择';
  if (t === 'TEXTAREA') return '多行文本';
  if (el.isContentEditable) return '可编辑区域';
  const role = el.getAttribute && el.getAttribute('role');
  if (role) {
    const map = {
      textbox: '文本框(ARIA)',
      combobox: '组合框(ARIA)',
      searchbox: '搜索框(ARIA)',
      checkbox: '复选(ARIA)',
      radio: '单选(ARIA)',
      switch: '开关(ARIA)',
      spinbutton: '数字(ARIA)',
      listbox: '列表框(ARIA)',
    };
    return map[role] || 'ARIA控件';
  }
  const type = (el.type || '').toLowerCase();
  if (type === 'checkbox') return '复选框';
  if (type === 'radio') return '单选框';
  if (type === 'password') return '密码框';
  return '输入框';
}

function fieldValue(el) {
  if (el.tagName === 'SELECT') {
    if (el.multiple) return [...el.selectedOptions].map((o) => o.text || o.value).filter(Boolean).join('、');
    const opt = el.selectedOptions[0];
    return opt ? opt.text || opt.value : el.value || '';
  }
  const type = (el.type || '').toLowerCase();
  if (type === 'checkbox' || type === 'radio') return el.checked ? el.value || '已选' : '';
  if (el.isContentEditable || (el.getAttribute && el.getAttribute('role'))) return (el.textContent || '').trim();
  return el.value || '';
}

// ---------- 字段匹配（mark=true 时标红并返回清单） ----------
function scanFields(matchers, mark, roots) {
  const matched = [];
  const list = roots || collectRoots(document);
  list.forEach((root) => {
    fieldsIn(root).forEach((el) => {
      const label = getLabelFor(el);
      const hay = [
        el.id,
        el.name,
        el.placeholder,
        el.getAttribute && el.getAttribute('aria-label'),
        el.getAttribute && el.getAttribute('title'),
        label,
      ].filter(Boolean);
      const hitM = firstHitMatcher(hay, matchers);
      if (hitM) {
        if (mark && el.style) {
          const c = hitM.color || DEFAULT_COLOR;
          el.style.setProperty('--fh-color', c);
          el.style.setProperty('--fh-bg', hexToRgba(c, 0.12));
        }
        if (mark && el.classList) el.classList.add(MARK_CLASS);
        matched.push({
          key: label || el.name || el.id || el.placeholder || '(未命名字段)',
          kind: fieldKind(el),
          keyword: hitM.kw,
          el: el,
        });
      }
    });
  });
  return matched;
}

// ---------- 文本高亮 ----------
function textNodesIn(root, matchers) {
  const arr = [];
  try {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        const p = node.parentNode;
        if (p && (p.tagName === 'SCRIPT' || p.tagName === 'STYLE' || p.tagName === WRAP_TAG.toUpperCase()))
          return NodeFilter.FILTER_REJECT;
        const m = firstHitMatcher([node.nodeValue], matchers);
        return m ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      },
    });
    let n;
    while ((n = walker.nextNode())) arr.push(n);
  } catch (e) {}
  return arr;
}

function wrapTextNodeColored(node, ranges) {
  const text = node.nodeValue;
  const frag = document.createDocumentFragment();
  let cursor = 0;
  ranges.forEach(({ start, end, color }) => {
    if (start > cursor) frag.appendChild(document.createTextNode(text.slice(cursor, start)));
    const span = document.createElement(WRAP_TAG);
    span.className = MARK_CLASS;
    span.style.setProperty('--fh-color', color);
    span.style.setProperty('--fh-bg', hexToRgba(color, 0.12));
    span.textContent = text.slice(start, end);
    frag.appendChild(span);
    cursor = end;
  });
  if (cursor < text.length) frag.appendChild(document.createTextNode(text.slice(cursor)));
  node.parentNode.replaceChild(frag, node);
}

function highlightTextNode(node, matchers) {
  const text = node.nodeValue;
  const ranges = collectColoredRanges(text, matchers);
  if (!ranges.length) return { hits: 0, byKw: {} };
  const byKw = countByKw(matchers, text);
  const useHL = window.Highlight && window.CSS && CSS.highlights;
  if (useHL) {
    ranges.forEach(({ start, end, color }) => {
      const g = colorGroups.find((x) => x.color === color);
      if (!g || !g.highlight) return;
      try {
        const r = new Range();
        r.setStart(node, start);
        r.setEnd(node, end);
        g.highlight.add(r);
      } catch (err) {}
    });
  } else {
    wrapTextNodeColored(node, ranges); // 老浏览器回退（“清除”可还原）
  }
  return { hits: ranges.length, byKw: byKw };
}

function markText(matchers, roots) {
  const list = roots || collectRoots(document);
  let hits = 0;
  const byKw = {};
  list.forEach((root) => {
    textNodesIn(root, matchers).forEach((node) => {
      const r = highlightTextNode(node, matchers);
      hits += r.hits;
      Object.keys(r.byKw).forEach((k) => {
        byKw[k] = (byKw[k] || 0) + r.byKw[k];
      });
    });
  });
  return { total: hits, byKw: byKw };
}

// ---------- 清除 ----------
function clearMarks() {
  document.querySelectorAll('.' + MARK_CLASS).forEach((el) => el.classList.remove(MARK_CLASS));
  document.querySelectorAll(WRAP_TAG).forEach((span) => {
    const parent = span.parentNode;
    if (!parent) return;
    parent.replaceChild(document.createTextNode(span.textContent), span);
    parent.normalize();
  });
  if (window.CSS && CSS.highlights) {
    colorGroups.forEach((g) => {
      try {
        CSS.highlights.delete(g.name);
      } catch (e) {}
    });
  }
  colorGroups = [];
  if (hlStyleEl) hlStyleEl.textContent = '';
  persistentHL = null;
}

// ---------- 角标上报（仅顶层 frame） ----------
function sendBadge() {
  try {
    if (window.top !== window) return;
    chrome.runtime.sendMessage({ type: 'badge', count: lastMatchedFields.length + lastTextHits });
  } catch (e) {}
}

// ---------- 每日统计（顶层 frame、去重、节流） ----------
let lastTextByKw = {};
let lastStatSig = '';
let lastStatTime = 0;

function maybeRecordStats() {
  try {
    if (window.top !== window) return; // iframe 不重复统计
    const byKw = {};
    lastMatchedFields.forEach((f) => {
      byKw[f.keyword] = (byKw[f.keyword] || 0) + 1;
    });
    Object.keys(lastTextByKw).forEach((k) => {
      byKw[k] = (byKw[k] || 0) + lastTextByKw[k];
    });
    const total = lastMatchedFields.length + lastTextHits;
    if (!total) return;
    const sig = JSON.stringify(byKw);
    const now = Date.now();
    if (sig === lastStatSig) return; // 内容没变（如计时器刷新）不重复记
    if (now - lastStatTime < 1000) return; // 节流
    lastStatSig = sig;
    lastStatTime = now;
    chrome.runtime.sendMessage({
      type: 'stat',
      byKw: byKw,
      fields: lastMatchedFields.length,
      texts: lastTextHits,
    });
  } catch (e) {}
}

// ---------- 统一入口 ----------
function apply(config) {
  currentConfig = {
    enabled: !!(config && config.enabled),
    mode: (config && config.mode) || 'both',
    matchMode: (config && config.matchMode) || 'fuzzy',
    items: normalizeItems(config),
  };
  currentMatchers = [];
  if (!currentConfig.enabled || !currentConfig.items.length) {
    clearMarks();
    lastMatchedFields = [];
    lastTextHits = 0;
    lastTextByKw = {};
    sendBadge();
    return;
  }
  applying = true;
  ensureStyle();
  clearMarks();
  setupColorGroups(currentConfig.items, currentConfig.matchMode);
  if (currentConfig.mode === 'field' || currentConfig.mode === 'both') {
    lastMatchedFields = scanFields(currentMatchers, true).map((f) => ({
      key: f.key,
      kind: f.kind,
      keyword: f.keyword,
    }));
  } else {
    lastMatchedFields = [];
  }
  if (currentConfig.mode === 'text' || currentConfig.mode === 'both') {
    const ts = markText(currentMatchers);
    lastTextHits = ts.total;
    lastTextByKw = ts.byKw;
  } else {
    lastTextHits = 0;
    lastTextByKw = {};
  }
  sendBadge();
  maybeRecordStats();
  setTimeout(() => {
    applying = false;
  }, 0);
}

// ---------- 增量扫描：只处理新增节点，定期全量重建 ----------
function incrementalApply(mutations) {
  if (!currentConfig.enabled || !currentConfig.items.length) return;
  incrementalRuns++;
  if (incrementalRuns >= 40) {
    incrementalRuns = 0;
    apply(currentConfig);
    return;
  }
  applying = true;
  const fieldMode = currentConfig.mode !== 'text';
  const textMode = currentConfig.mode !== 'field';
  const added = [];
  mutations.forEach((mu) => {
    if (!mu.addedNodes) return;
    mu.addedNodes.forEach((node) => {
      if (node.nodeType !== 1) return;
      const roots = collectRoots(node);
      if (fieldMode) {
        roots.forEach((root) => {
          scanFields(currentMatchers, true, [root]).forEach((f) => added.push(f));
        });
      }
      if (textMode) {
        roots.forEach((root) => {
          textNodesIn(root, currentMatchers).forEach((n2) => {
            const r = highlightTextNode(n2, currentMatchers);
            lastTextHits += r.hits;
            Object.keys(r.byKw).forEach((k) => {
              lastTextByKw[k] = (lastTextByKw[k] || 0) + r.byKw[k];
            });
          });
        });
      }
    });
  });
  if (added.length) {
    lastMatchedFields = lastMatchedFields.concat(
      added.map((f) => ({ key: f.key, kind: f.kind, keyword: f.keyword }))
    );
  }
  sendBadge();
  maybeRecordStats();
  setTimeout(() => {
    applying = false;
  }, 0);
}

function setupObserver() {
  if (typeof MutationObserver === 'undefined') return;
  const obs = new MutationObserver((mutations) => {
    if (applying) return;
    if (!currentConfig.enabled || !currentConfig.items.length) return;
    if (scheduleTimer) return;
    // 关键：有些系统更新内容时只替换文本（characterData），不增删节点，
    // 例如审核页点“同意”后原地换下一条。这类变化直接全量重建，确保新内容被标红。
    const hasCharData = mutations.some((m) => m.type === 'characterData');
    scheduleTimer = setTimeout(() => {
      scheduleTimer = null;
      if (hasCharData) {
        incrementalRuns = 0;
        apply(currentConfig);
      } else {
        incrementalApply(mutations);
      }
    }, 300);
  });
  try {
    obs.observe(document.documentElement, { childList: true, subtree: true, characterData: true });
  } catch (e) {}
}

// ---------- 采集：抽取匹配字段的「标签：值」 ----------
function extractAll(config) {
  const matchers = buildMatchers((config.keywords || []).filter(Boolean), config.matchMode || 'fuzzy');
  const mode = config.mode || 'both';
  const out = [];
  if (mode === 'field' || mode === 'both') {
    scanFields(matchers, false).forEach((f) => {
      out.push({ key: f.key, value: fieldValue(f.el) });
    });
  }
  if (mode === 'text' || mode === 'both') {
    const seenKw = new Set();
    collectRoots(document).forEach((root) => {
      textNodesIn(root, matchers).forEach((node) => {
        const ranges = mergeIntervals(findRanges(node.nodeValue, matchers));
        const texts = ranges.map(([s, e]) => node.nodeValue.slice(s, e));
        matchers.forEach((m) => {
          m.re.lastIndex = 0;
          if (m.re.test(node.nodeValue) && !seenKw.has(m.kw)) {
            seenKw.add(m.kw);
            out.push({ key: m.kw, value: texts.join('、') });
          }
        });
      });
    });
  }
  return out;
}

// ---------- 关键词解析（保留原样，大小写交给正则 i 标志） ----------
function parseKeywords(raw) {
  if (Array.isArray(raw)) return raw.map((s) => String(s).trim()).filter(Boolean);
  return String(raw)
    .split(/[\n,，]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

// ---------- 消息 ----------
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg && msg.type === 'apply') {
    apply({
      enabled: msg.enabled,
      mode: msg.mode,
      items: msg.items,
      keywords: msg.keywords,
      matchMode: msg.matchMode || 'fuzzy',
    });
    sendResponse({ ok: true, fields: lastMatchedFields });
  } else if (msg && msg.type === 'scan') {
    const kws = parseKeywords(msg.keywords);
    const matchers = buildMatchers(kws, msg.matchMode || 'fuzzy');
    const fields =
      msg.mode === 'text'
        ? []
        : scanFields(matchers, false).map((f) => ({ key: f.key, kind: f.kind, keyword: f.keyword }));
    sendResponse({ fields: fields });
  } else if (msg && msg.type === 'extract') {
    const data = extractAll({
      mode: msg.mode,
      keywords: parseKeywords(msg.keywords),
      matchMode: msg.matchMode || 'fuzzy',
    });
    sendResponse({ data: data });
  }
  return true;
});

// ---------- 页面加载：若已开启则自动应用，并启动动态监听 ----------
chrome.storage.local.get(['enabled', 'applyItems', 'keywords', 'mode', 'matchMode'], (r) => {
  if (r && r.enabled) {
    apply({
      enabled: true,
      mode: r.mode || 'both',
      items: r.applyItems || undefined,
      keywords: r.keywords || [],
      matchMode: r.matchMode || 'fuzzy',
    });
  }
  setupObserver();
});
