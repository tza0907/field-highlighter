// 字段标红助手 - 弹出面板逻辑（v1.1）
// 数据全部保存在 chrome.storage.local（本机），无任何网络请求。

function setStatus(text) {
  const el = document.getElementById('status');
  if (el) el.textContent = text;
}

// 兼容包装：不依赖 MV3 Promise API，老版本 Chrome 也能用
function tabsQuery(q) {
  return new Promise((res) => chrome.tabs.query(q, res));
}
function storageSet(obj) {
  return new Promise((res) => chrome.storage.local.set(obj, res));
}

// ---------- 简易 CSV 解析 ----------
function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  let i = 0;
  while (i < text.length) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 2;
          continue;
        }
        inQuotes = false;
        i++;
        continue;
      }
      field += c;
      i++;
      continue;
    }
    if (c === '"') {
      inQuotes = true;
      i++;
      continue;
    }
    if (c === ',') {
      row.push(field);
      field = '';
      i++;
      continue;
    }
    if (c === '\r') {
      i++;
      continue;
    }
    if (c === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
      i++;
      continue;
    }
    field += c;
    i++;
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

function csvCell(v) {
  v = String(v == null ? '' : v);
  if (/[",\r\n]/.test(v)) return '"' + v.replace(/"/g, '""') + '"';
  return v;
}

function downloadBlob(content, filename, mime) {
  const blob = new Blob(['﻿' + content], { type: mime || 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

// ---------- 备份加密（AES-GCM + PBKDF2，可选密码） ----------
function b64encode(u8) {
  let s = '';
  for (let i = 0; i < u8.length; i += 0x8000) {
    s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
  }
  return btoa(s);
}
function b64decode(s) {
  const bin = atob(s);
  const u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return u8;
}
async function deriveKey(password, salt) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, [
    'deriveKey',
  ]);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: salt, iterations: 100000, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}
async function encryptJson(obj, password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(password, salt);
  const cipher = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv },
    key,
    new TextEncoder().encode(JSON.stringify(obj))
  );
  return { enc: true, v: 1, salt: b64encode(salt), iv: b64encode(iv), data: b64encode(new Uint8Array(cipher)) };
}
async function decryptJson(payload, password) {
  const key = await deriveKey(password, b64decode(payload.salt));
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: b64decode(payload.iv) },
    key,
    b64decode(payload.data)
  );
  return JSON.parse(new TextDecoder().decode(plain));
}

// ---------- 存储（带容量保护） ----------
function safeSet(obj, cb) {
  chrome.storage.local.set(obj, () => {
    if (chrome.runtime.lastError) {
      loadCaptured((list) => {
        chrome.storage.local.set({ captured: list.slice(-200) }, () => {
          renderCaptured();
          setStatus('存储空间不足，已自动裁剪采集数据（保留最近 200 条）。');
          cb && cb();
        });
      });
      return;
    }
    cb && cb();
  });
}

// ---------- 字段定义队列 ----------
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

let currentOrigin = '';

// 列表分页：每次只渲染一页，避免上万条队列一次性建 DOM 导致面板打开卡顿
const PAGE_SIZE = 50;
let currentPage = 0;

// 关键词显示：一条队列默认最多展示 KW_COLLAPSE_LIMIT 个关键词，
// 超出折叠成「+N」按钮，点一下才展开，避免几十个关键词把面板撑爆。
const KW_COLLAPSE_LIMIT = 6;
const expandedRows = new Set();

// 取队列项的关键词数组（兼容旧的单值 keyword 字段）
function getKeywords(item) {
  return Array.isArray(item.keywords)
    ? item.keywords
    : item.keyword != null
    ? [String(item.keyword)]
    : [];
}

// #rrggbb -> rgba(r,g,b,a)，用于关键词 chip 的淡底色（与队列颜色呼应）
function hexToRgba(hex, a) {
  const h = normalizeColor(hex).replace('#', '');
  const s = h.length === 3 ? h.split('').map((c) => c + c).join('') : h.slice(0, 6);
  const n = parseInt(s, 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

function loadQueue(cb) {
  chrome.storage.local.get(['queue'], (r) => {
    cb(Array.isArray(r.queue) ? r.queue : []);
  });
}

function saveQueue(q, cb) {
  safeSet({ queue: q }, cb);
}

// ---------- 颜色 ----------
const DEFAULT_COLOR = '#e53935';
function normalizeColor(c) {
  return typeof c === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(c) ? c : DEFAULT_COLOR;
}
// 生成一个随机的十六进制颜色（用于“随机颜色”按钮）
function randomColor() {
  const h = Math.floor(Math.random() * 0xffffff);
  return '#' + h.toString(16).padStart(6, '0');
}
// 当前站点生效的队列项（带颜色），每个条目展开为 {keywords:[...], color}
function queueItems(cb) {
  loadQueue((q) => {
    const list = q
      .filter((x) => !x.site || x.site === currentOrigin)
      .map((x) => {
        const kws = Array.isArray(x.keywords)
          ? x.keywords
          : x.keyword != null
          ? [x.keyword]
          : [];
        return {
          keywords: kws.map((s) => String(s).trim()).filter(Boolean),
          color: normalizeColor(x.color),
        };
      })
      .filter((x) => x.keywords.length);
    cb(list);
  });
}
function flatKeywords(items) {
  return items.reduce((a, it) => a.concat(it.keywords), []).filter(Boolean);
}

// 从 CSV 提取队列：识别「关键词/keyword/字段」列与「类型/备注/type」列。
// 同一「类型」的多行会自动合并为多个关键词（keywords 数组）。
function csvToQueue(text) {
  const rows = parseCsv(text);
  if (!rows.length) return [];
  const header = rows[0].map((h) => String(h).trim().toLowerCase());
  let kwIdx = header.findIndex((h) => ['关键词', 'keyword', '字段', 'field'].includes(h));
  const typeIdx = header.findIndex((h) => ['类型', '备注', 'type', 'category'].includes(h));
  const colorIdx = header.findIndex((h) => ['颜色', '配色', 'color', 'colour'].includes(h));
  const hasHeader = kwIdx >= 0;
  const data = hasHeader ? rows.slice(1) : rows;
  if (kwIdx < 0) kwIdx = 0;
  const groups = new Map(); // key: type + "@@@" + site -> 聚合项
  data.forEach((r) => {
    const kw = (r[kwIdx] || '').trim();
    if (!kw) return;
    const type = typeIdx >= 0 ? (r[typeIdx] || '').trim() : '';
    const rowColor = colorIdx >= 0 ? (r[colorIdx] || '').trim() : '';
    const key = type + '@@@' + '';
    if (!groups.has(key)) groups.set(key, { id: uid(), type: type, keywords: [], site: '', color: '' });
    const g = groups.get(key);
    if (rowColor) g.color = normalizeColor(rowColor);
    if (!g.keywords.includes(kw)) g.keywords.push(kw);
  });
  return [...groups.values()].map((g) => Object.assign({}, g, { color: g.color || DEFAULT_COLOR }));
}

// 当前站点生效的队列项（带颜色）由 queueItems 提供；flatKeywords 可展开为关键词列表。

// 单个关键词 chip：
// - 命中搜索时给 chip 加 .hit，并把匹配片段用 <mark> 高亮
// - 底色/描边取队列颜色的淡色版，视觉上与标红颜色对应
// - 删除按“关键词内容”定位（而不是下标），搜索态下也不会删错
function makeKwChip(item, kwText) {
  const k = document.createElement('span');
  k.className = 'qdef-kw';
  k.title = String(kwText);
  const raw = String(kwText);
  const needle = item._kw ? String(item._kw).toLowerCase() : '';
  const idx = needle ? raw.toLowerCase().indexOf(needle) : -1;
  const col = normalizeColor(item.color);
  k.style.background = hexToRgba(col, 0.1);
  k.style.borderColor = hexToRgba(col, 0.45);
  if (idx >= 0) {
    k.className += ' hit';
    if (idx > 0) k.appendChild(document.createTextNode(raw.slice(0, idx)));
    const m = document.createElement('mark');
    m.textContent = raw.slice(idx, idx + needle.length);
    k.appendChild(m);
    if (idx + needle.length < raw.length) {
      k.appendChild(document.createTextNode(raw.slice(idx + needle.length)));
    }
  } else {
    k.appendChild(document.createTextNode(raw));
  }
  const kx = document.createElement('button');
  kx.type = 'button';
  kx.className = 'qkw-del';
  kx.textContent = '×';
  kx.title = '删除该关键词';
  kx.addEventListener('click', (ev) => {
    ev.stopPropagation();
    loadQueue((arr) =>
      saveQueue(
        arr.map((x) => {
          if (x.id !== item.id) return x;
          const cur = getKeywords(x).slice();
          const at = cur.indexOf(kwText);
          if (at >= 0) cur.splice(at, 1);
          return Object.assign({}, x, { keywords: cur });
        }),
        () => {
          renderQueueList();
          syncApply();
        }
      )
    );
  });
  k.appendChild(kx);
  return k;
}

function renderQueueList() {
  const filter = (document.getElementById('siteFilter') || {}).value || 'all';
  const kwEl = document.getElementById('kwSearch');
  const kw = String((kwEl && kwEl.value) || '').trim().toLowerCase();
  loadQueue((q) => {
    const box = document.getElementById('queueList');
    box.innerHTML = '';
    let shown = filter === 'current' ? q.filter((x) => !x.site || x.site === currentOrigin) : q;
    // 搜索：命中类型名或关键词；命中关键词时只展示命中的那几个并高亮匹配片段
    if (kw) {
      shown = shown
        .map((item) => {
          const kws = getKeywords(item);
          const hitKws = kws.filter((k) => String(k).toLowerCase().includes(kw));
          const typeHit = String(item.type || '').toLowerCase().includes(kw);
          if (!hitKws.length && !typeHit) return null;
          return Object.assign({}, item, { _kw: kw, _hitKws: hitKws.length ? hitKws : kws });
        })
        .filter(Boolean);
    }
    if (!shown.length) {
      const e = document.createElement('div');
      e.className = 'empty';
      e.textContent = kw
        ? `没有匹配「${String((kwEl && kwEl.value) || '').trim()}」的关键词或类型。`
        : '队列还是空的，先添加一条「类型 + 关键词」。';
      box.appendChild(e);
      renderPager(0, 0, !!kw);
      return;
    }
    // 分页：每页只渲染 PAGE_SIZE 条，避免上万条队列一次性建 DOM 卡顿
    const totalPages = Math.max(1, Math.ceil(shown.length / PAGE_SIZE));
    if (currentPage >= totalPages) currentPage = totalPages - 1;
    if (currentPage < 0) currentPage = 0;
    const start = currentPage * PAGE_SIZE;
    const pageItems = shown.slice(start, start + PAGE_SIZE);
    pageItems.forEach((item) => {
      const div = document.createElement('div');
      div.className = 'qdef';
      const left = document.createElement('span');
      left.className = 'qdef-text';
      // 轻量色块：仅渲染一个 <span>，避免每条队列都实例化原生取色器（打开面板卡顿的根源）。
      // 点色块才临时创建一个 input[type=color] 并打开取色器，用完自动还原。
      const sw = document.createElement('span');
      sw.className = 'qcolor';
      const col0 = normalizeColor(item.color);
      sw.dataset.color = col0;
      sw.style.background = col0;
      sw.title = '点击修改队列颜色';
      sw.addEventListener('click', () => {
        const ci = document.createElement('input');
        ci.type = 'color';
        ci.className = 'qcolor';
        ci.value = normalizeColor(item.color);
        ci.addEventListener('input', () => {
          const c = ci.value;
          sw.dataset.color = c;
          sw.style.background = c;
          loadQueue((arr) => {
            const it = arr.find((x) => x.id === item.id);
            if (!it) return;
            it.color = c;
            saveQueue(arr, () => syncApply());
          });
        });
        ci.addEventListener('change', () => {
          if (ci.parentNode) ci.parentNode.removeChild(ci);
        });
        if (sw.parentNode) sw.parentNode.insertBefore(ci, sw);
        ci.click();
      });
      left.appendChild(sw);
      const t = document.createElement('b');
      t.textContent = item.type || '(未分类)';
      left.append(t, document.createTextNode('：'));
      const allKws = getKeywords(item);
      // 搜索状态下只展示命中的关键词，其余不占面板空间
      const kws = item._hitKws || allKws;
      if (!kws.length) {
        const none = document.createElement('span');
        none.className = 'qdef-kw qdef-kw-empty';
        none.textContent = '(无关键词)';
        left.appendChild(none);
      } else {
        const expanded = expandedRows.has(item.id);
        const visible = expanded || kws.length <= KW_COLLAPSE_LIMIT ? kws : kws.slice(0, KW_COLLAPSE_LIMIT);
        visible.forEach((kwText) => left.appendChild(makeKwChip(item, kwText)));
        if (kws.length > visible.length) {
          const more = document.createElement('button');
          more.type = 'button';
          more.className = 'kwmore';
          more.textContent = `+${kws.length - visible.length}`;
          more.title = `展开剩余 ${kws.length - visible.length} 个关键词`;
          more.addEventListener('click', (ev) => {
            ev.stopPropagation();
            expandedRows.add(item.id);
            renderQueueList();
          });
          left.appendChild(more);
        } else if (expanded && kws.length > KW_COLLAPSE_LIMIT) {
          const less = document.createElement('button');
          less.type = 'button';
          less.className = 'kwmore';
          less.textContent = '收起';
          less.title = '折叠关键词';
          less.addEventListener('click', (ev) => {
            ev.stopPropagation();
            expandedRows.delete(item.id);
            renderQueueList();
          });
          left.appendChild(less);
        }
      }
      if (item.site) {
        const st = document.createElement('span');
        st.className = 'qsite';
        st.textContent = item.site === currentOrigin ? '本站' : item.site;
        left.appendChild(st);
      }
      const edit = document.createElement('button');
      edit.className = 'qedit';
      edit.textContent = '✎';
      edit.title = '编辑这条';
      edit.addEventListener('click', () => renderEditRow(div, item));
      const del = document.createElement('button');
      del.className = 'qdel';
      del.textContent = '×';
      del.title = '删除这条';
      del.addEventListener('click', () => {
        loadQueue((arr) =>
          saveQueue(
            arr.filter((x) => x.id !== item.id),
            () => {
              renderQueueList();
              syncApply();
            }
          )
        );
      });
      const right = document.createElement('span');
      right.append(edit, del);
      div.append(left, right);
      box.appendChild(div);
    });
    renderPager(shown.length, totalPages, !!kw);
  });
}

// 渲染底部分页器（独立 #pager 元素，避免影响队列行的子节点计数）
function renderPager(total, totalPages, filtered) {
  const pager = document.getElementById('pager');
  if (!pager) return;
  pager.innerHTML = '';
  if (total === 0) return;

  const mkBtn = (label, page, disabled) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'pbtn';
    b.textContent = label;
    b.disabled = !!disabled;
    if (!disabled) {
      b.addEventListener('click', () => {
        currentPage = page;
        renderQueueList();
      });
    }
    return b;
  };

  pager.appendChild(mkBtn('« 首页', 0, currentPage <= 0));
  pager.appendChild(mkBtn('‹ 上一页', currentPage - 1, currentPage <= 0));
  const info = document.createElement('span');
  info.className = 'pinfo';
  info.textContent = `第 ${currentPage + 1} / ${totalPages} 页 · 共 ${total} 条${filtered ? '（已筛选）' : ''}`;
  pager.appendChild(info);
  pager.appendChild(mkBtn('下一页 ›', currentPage + 1, currentPage >= totalPages - 1));
  pager.appendChild(mkBtn('末页 »', totalPages - 1, currentPage >= totalPages - 1));

  // 跳页输入框：上万条时也能快速定位到指定页
  const jump = document.createElement('input');
  jump.type = 'number';
  jump.className = 'pjump';
  jump.min = '1';
  jump.max = String(totalPages);
  jump.value = String(currentPage + 1);
  jump.title = '跳转到指定页';
  const go = document.createElement('button');
  go.type = 'button';
  go.className = 'pbtn';
  go.textContent = '跳转';
  go.addEventListener('click', () => {
    let p = parseInt(jump.value, 10);
    if (isNaN(p)) return;
    p = Math.max(1, Math.min(totalPages, p));
    currentPage = p - 1;
    renderQueueList();
  });
  pager.append(jump, go);
}

// 行内编辑类型名：点 ✎ 后当前行变成输入框，✓ 保存、× 取消
function renderEditRow(div, item) {
  div.innerHTML = '';
  const t = document.createElement('input');
  t.className = 'qedit-input';
  t.value = item.type || '';
  t.placeholder = '类型';
  const k = document.createElement('input');
  k.className = 'qedit-input';
  k.value = (Array.isArray(item.keywords)
    ? item.keywords
    : item.keyword != null
    ? [String(item.keyword)]
    : []
  ).join('，');
  k.placeholder = '关键词（多个用逗号 / 顿号分隔）';
  const c = document.createElement('input');
  c.type = 'color';
  c.className = 'qedit-color';
  c.value = normalizeColor(item.color);
  c.title = '队列颜色';
  const rc = document.createElement('button');
  rc.type = 'button';
  rc.className = 'qdel';
  rc.textContent = '🎲';
  rc.title = '随机颜色';
  rc.addEventListener('click', () => {
    c.value = randomColor();
  });
  const save = document.createElement('button');
  save.className = 'qedit';
  save.textContent = '✓';
  save.title = '保存';
  const cancel = document.createElement('button');
  cancel.className = 'qdel';
  cancel.textContent = '×';
  cancel.title = '取消';
  function doSave() {
    const nt = t.value.trim();
    const kws = k.value
      .split(/[,\n，、;；]/)
      .map((s) => s.trim())
      .filter(Boolean);
    const col = normalizeColor(c.value);
    loadQueue((arr) => {
      const it = arr.find((x) => x.id === item.id);
      if (!it) return;
      it.type = nt;
      it.keywords = kws;
      it.color = col;
      saveQueue(arr, () => {
        renderQueueList();
        syncApply();
        setStatus(`已保存：${nt || '(未分类)'}：${kws.join('、')}`);
      });
    });
  }
  save.addEventListener('click', doSave);
  cancel.addEventListener('click', renderQueueList);
  t.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') doSave();
  });
  k.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') doSave();
  });
  div.append(t, k, c, rc, save, cancel);
  t.focus();
}

// ---------- 本页匹配字段展示 ----------
function renderFields(list) {
  const box = document.getElementById('fieldList');
  if (!box) return;
  box.innerHTML = '';
  if (!list || !list.length) {
    const e = document.createElement('div');
    e.className = 'empty';
    e.textContent = '本页没有匹配到字段。';
    box.appendChild(e);
    return;
  }
  list.forEach((f) => {
    const div = document.createElement('div');
    div.className = 'fitem';
    const name = document.createElement('span');
    name.className = 'fname';
    name.textContent = f.key;
    const kind = document.createElement('span');
    kind.className = 'fkind';
    kind.textContent = f.kind;
    const kw = document.createElement('span');
    kw.className = 'fkw';
    kw.textContent = '命中：' + f.keyword;
    div.append(name, kind, kw);
    box.appendChild(div);
  });
}

// ---------- 采集结果队列 ----------
function loadCaptured(cb) {
  chrome.storage.local.get(['captured'], (r) => {
    cb(Array.isArray(r.captured) ? r.captured : []);
  });
}

function renderCaptured() {
  loadCaptured((list) => {
    const box = document.getElementById('queue');
    box.innerHTML = '';
    if (!list.length) {
      const e = document.createElement('div');
      e.className = 'empty';
      e.textContent = '暂无采集数据，点“提取字段值”试试。';
      box.appendChild(e);
      return;
    }
    list.forEach((item, i) => {
      const div = document.createElement('div');
      div.className = 'qitem';
      const idx = document.createElement('span');
      idx.className = 'qidx';
      idx.textContent = String(i + 1);
      const k = document.createElement('span');
      k.className = 'qkey';
      k.textContent = item.key + '：';
      const v = document.createElement('span');
      v.className = 'qval';
      v.textContent = item.value === '' ? '（空）' : item.value;
      const del = document.createElement('button');
      del.className = 'qdel';
      del.textContent = '×';
      del.title = '删除这条';
      del.addEventListener('click', () => {
        loadCaptured((arr) => {
          arr.splice(i, 1);
          safeSet({ captured: arr }, renderCaptured);
        });
      });
      div.append(idx, k, v, del);
      box.appendChild(div);
    });
  });
}

// 合并采集结果：同名字段更新为最新值；总量封顶 500
function mergeCaptured(prev, added) {
  const map = new Map();
  prev.forEach((x) => map.set(x.key, x));
  added.forEach((x) => map.set(x.key, { key: x.key, value: x.value }));
  const out = [...map.values()];
  return out.length > 500 ? out.slice(-500) : out;
}

// ---------- 与当前标签页通信 ----------
async function sendToActiveTab(payload) {
  const [tab] = await tabsQuery({ active: true, currentWindow: true });
  if (!tab || !tab.id || (tab.url || '').startsWith('chrome://')) {
    setStatus('当前页面不支持（chrome:// 页面受限）。');
    return null;
  }
  return new Promise((resolve) => {
    chrome.tabs.sendMessage(tab.id, payload, (resp) => {
      if (chrome.runtime.lastError) {
        setStatus('请刷新页面后再试一次。');
        resolve(null);
        return;
      }
      resolve(resp);
    });
  });
}

function getMode() {
  const r = document.querySelector('input[name="mode"]:checked');
  return r ? r.value : 'both';
}
function getMatchMode() {
  const r = document.querySelector('input[name="matchMode"]:checked');
  return r ? r.value : 'fuzzy';
}

// 队列变动后自动同步刷新页面标红（尊重总开关）
async function syncApply() {
  chrome.storage.local.get(['enabled'], (r) => {
    queueItems(async (items) => {
      const list = flatKeywords(items);
      const mode = getMode();
      const matchMode = getMatchMode();
      const on = !!r.enabled && list.length > 0;
      await storageSet({ applyItems: items, keywords: list, mode: mode, matchMode: matchMode, enabled: !!r.enabled });
      const resp = await sendToActiveTab({ type: 'apply', enabled: on, mode: mode, items: items, matchMode: matchMode });
      if (resp && resp.fields) renderFields(resp.fields);
      if (resp && !on) renderFields([]);
    });
  });
}

// ---------- 事件绑定 ----------
document.addEventListener('DOMContentLoaded', () => {
  const typeInput = document.getElementById('typeInput');
  const kwInput = document.getElementById('kwInput');
  const addBtn = document.getElementById('addBtn');
  const masterSwitch = document.getElementById('masterSwitch');

  // 第一步：先把已存储的队列/采集渲染出来，
  // 即使后续异步初始化异常，已存字段也一定可见。
  renderQueueList();
  renderCaptured();

  // 第二步：异步初始化（独立 try，出错不影响上面的渲染）
  (async () => {
    try {
      const [tab] = await tabsQuery({ active: true, currentWindow: true });
      if (tab && tab.url && /^https?:/.test(tab.url)) {
        currentOrigin = new URL(tab.url).origin;
        renderQueueList(); // 拿到站点后重绘，让“本站”标签正确显示
      }
    } catch (e) {}
    // 回填配置
    chrome.storage.local.get(['mode', 'matchMode', 'enabled'], (r) => {
      if (r.mode) {
        const radio = document.querySelector(`input[name="mode"][value="${r.mode}"]`);
        if (radio) radio.checked = true;
      }
      if (r.matchMode) {
        const radio = document.querySelector(`input[name="matchMode"][value="${r.matchMode}"]`);
        if (radio) radio.checked = true;
      }
      masterSwitch.checked = r.enabled !== false;
    });
    // 打开时自动扫描本页字段
    queueItems(async (items) => {
      const list = flatKeywords(items);
      if (!list.length) return;
      const resp = await sendToActiveTab({ type: 'scan', keywords: list, mode: getMode(), matchMode: getMatchMode() });
      if (resp && resp.fields) renderFields(resp.fields);
    });
  })();

  // 总开关
  masterSwitch.addEventListener('change', () => {
    chrome.storage.local.set({ enabled: masterSwitch.checked }, () => {
      syncApply();
      setStatus(masterSwitch.checked ? '已启用标红。' : '已停用标红（页面标记已清除）。');
    });
  });

  // 搜索关键词 / 类型：输入即筛选（150ms 防抖，上万条也不卡）
  const kwSearch = document.getElementById('kwSearch');
  const kwSearchClear = document.getElementById('kwSearchClear');
  if (kwSearch) {
    let kwTimer = null;
    kwSearch.addEventListener('input', () => {
      if (kwTimer) clearTimeout(kwTimer);
      kwTimer = setTimeout(() => {
        currentPage = 0;
        renderQueueList();
      }, 150);
    });
  }
  if (kwSearchClear) {
    kwSearchClear.addEventListener('click', () => {
      if (kwSearch) kwSearch.value = '';
      currentPage = 0;
      expandedRows.clear();
      renderQueueList();
      if (kwSearch) kwSearch.focus();
    });
  }

  // 站点筛选显示（切换筛选时回到第一页）
  document.getElementById('siteFilter').addEventListener('change', () => {
    currentPage = 0;
    renderQueueList();
  });

  // 添加：同一「类型 + 站点」会自动合并为多个关键词
  function addEntry() {
    const type = typeInput.value.trim();
    const raw = kwInput.value.trim();
    const parts = raw
      .split(/[,\n，、;；]/)
      .map((s) => s.trim())
      .filter(Boolean);
    const site = document.getElementById('siteOnly').checked ? currentOrigin : '';
    const color = normalizeColor(document.getElementById('colorInput').value);
    if (!parts.length) {
      setStatus('请先输入关键词（多个可用逗号、顿号或分号分隔）。');
      return;
    }
    loadQueue((q) => {
      const groupKey = type + '@@@' + site;
      const group = q.find((x) => (x.type || '') + '@@@' + (x.site || '') === groupKey);
      if (group) {
        group.keywords = Array.isArray(group.keywords)
          ? group.keywords
          : group.keyword != null
          ? [group.keyword]
          : [];
        parts.forEach((kw) => {
          if (group.keywords.includes(kw)) return;
          group.keywords.push(kw);
        });
      } else {
        q.push({ id: uid(), type: type, keywords: parts.slice(), site: site, color: color });
      }
      saveQueue(q, () => {
        typeInput.value = '';
        kwInput.value = '';
        // 新条目追加在队尾，跳到末页让用户看到刚添加的内容
        currentPage = Math.max(0, Math.ceil(q.length / PAGE_SIZE) - 1);
        renderQueueList();
        setStatus(`已保存：${type || '(未分类)'}：${parts.join('、')}` + (group ? '（已加入该类型）' : ''));
        syncApply();
      });
    });
  }
  addBtn.addEventListener('click', addEntry);
  kwInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') addEntry();
  });

  // 随机颜色：给“添加框”的队列颜色随机赋一个值
  const randomColorBtn = document.getElementById('randomColor');
  if (randomColorBtn) {
    randomColorBtn.addEventListener('click', () => {
      const ci = document.getElementById('colorInput');
      if (ci) ci.value = randomColor();
    });
  }

  // 扫描字段（只看不标）
  document.getElementById('scan').addEventListener('click', () => {
    queueItems(async (items) => {
      const list = flatKeywords(items);
      if (!list.length) {
        setStatus('请先在队列里添加关键词。');
        return;
      }
      const resp = await sendToActiveTab({ type: 'scan', keywords: list, mode: getMode(), matchMode: getMatchMode() });
      if (resp && resp.fields) {
        renderFields(resp.fields);
        setStatus(`本页匹配到 ${resp.fields.length} 个字段。`);
      }
    });
  });

  // 标红
  document.getElementById('apply').addEventListener('click', () => {
    queueItems(async (items) => {
      const list = flatKeywords(items);
      if (!list.length) {
        setStatus('请先在队列里添加关键词。');
        return;
      }
      const mode = getMode();
      const matchMode = getMatchMode();
      await storageSet({ applyItems: items, keywords: list, mode: mode, matchMode: matchMode, enabled: true });
      masterSwitch.checked = true;
      const resp = await sendToActiveTab({ type: 'apply', enabled: true, mode: mode, items: items, matchMode: matchMode });
      if (resp) {
        if (resp.fields) renderFields(resp.fields);
        setStatus(`已对 ${list.length} 个关键词标红（仅视觉标记，不影响提交）。`);
      }
    });
  });

  // 清除
  document.getElementById('clear').addEventListener('click', async () => {
    const resp = await sendToActiveTab({ type: 'apply', enabled: false, mode: 'both', keywords: [], matchMode: 'fuzzy' });
    if (resp) {
      renderFields([]);
      setStatus('已清除高亮。');
    }
  });

  // 下载模板
  document.getElementById('download').addEventListener('click', () => {
    const csv = '关键词,类型,颜色\r\n手机号,身份类,#e53935\r\n驻外,外派类,#fb8c00\r\n劳动法,合规类,#1e88e5\r\n';
    downloadBlob(csv, '字段标红-模板.csv');
    setStatus('模板已下载：字段标红-模板.csv');
  });

  // 导入表格 → 合并进定义队列（自动刷新）
  const fileEl = document.getElementById('file');
  document.getElementById('import').addEventListener('click', () => fileEl.click());
  fileEl.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    let text = '';
    try {
      text = await file.text();
    } catch (err) {
      setStatus('读取文件失败。');
      fileEl.value = '';
      return;
    }
    const imported = csvToQueue(text);
    if (!imported.length) {
      setStatus('表格里没有可用的关键词（请使用“关键词”列）。');
      fileEl.value = '';
      return;
    }
    loadQueue((q) => {
      const byKey = new Map();
      q.forEach((x) => {
        const key = (x.type || '') + '' + (x.site || '');
        if (!byKey.has(key)) byKey.set(key, x);
      });
      imported.forEach((it) => {
        const key = (it.type || '') + '' + (it.site || '');
        const existing = byKey.get(key);
        if (existing) {
          const merged = Array.isArray(existing.keywords)
            ? existing.keywords.slice()
            : existing.keyword != null
            ? [String(existing.keyword)]
            : [];
          it.keywords.forEach((kw) => {
            if (!merged.includes(kw)) merged.push(kw);
          });
          existing.keywords = merged;
          if (it.color) existing.color = it.color;
        } else {
          byKey.set(key, it);
          q.push(it);
        }
      });
      saveQueue(q, () => {
        // 导入的条目追加在队尾，跳到末页让用户看到刚导入的内容
        currentPage = Math.max(0, Math.ceil(q.length / PAGE_SIZE) - 1);
        renderQueueList();
        setStatus(`已导入 ${imported.length} 组，队列共 ${q.length} 组，已自动刷新标红。`);
        syncApply();
      });
    });
    fileEl.value = '';
  });

  // 备份配置（可选密码加密）
  document.getElementById('backup').addEventListener('click', () => {
    chrome.storage.local.get(null, async (all) => {
      const data = {
        app: '字段标红助手',
        version: 2,
        exportedAt: new Date().toISOString(),
        queue: Array.isArray(all.queue) ? all.queue : [],
        captured: Array.isArray(all.captured) ? all.captured : [],
        mode: all.mode || 'both',
        matchMode: all.matchMode || 'fuzzy',
        enabled: !!all.enabled,
        keywords: Array.isArray(all.keywords) ? all.keywords : [],
      };
      const pwd = document.getElementById('backupPwd').value;
      try {
        const payload = pwd ? await encryptJson(data, pwd) : data;
        downloadBlob(JSON.stringify(payload), '字段标红助手-配置备份.json', 'application/json;charset=utf-8;');
        setStatus(pwd ? '配置已加密导出。' : '配置已导出（未加密）。');
      } catch (e) {
        setStatus('备份失败。');
      }
    });
  });

  // 恢复配置（自动识别加密备份）
  const jsonEl = document.getElementById('jsonFile');
  document.getElementById('restore').addEventListener('click', () => jsonEl.click());
  jsonEl.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      let data = JSON.parse(text);
      if (data && data.enc) {
        const pwd = document.getElementById('backupPwd').value || prompt('该备份已加密，请输入备份密码：');
        if (!pwd) {
          setStatus('已取消恢复。');
          jsonEl.value = '';
          return;
        }
        data = await decryptJson(data, pwd);
      }
      if (!data || !Array.isArray(data.queue)) throw new Error('invalid');
      const queue = data.queue
        .map((x) => {
          let kws = Array.isArray(x.keywords)
            ? x.keywords
            : x.keyword != null
            ? [String(x.keyword)]
            : [];
          kws = kws.map((s) => String(s).trim()).filter(Boolean);
          return {
            id: x.id || uid(),
            type: x.type || '',
            keywords: kws,
            site: x.site || '',
            color: normalizeColor(x.color),
          };
        })
        .filter((x) => x.keywords.length);
      const mode = data.mode || 'both';
      const matchMode = data.matchMode || 'fuzzy';
      await storageSet({
        queue: queue,
        captured: Array.isArray(data.captured) ? data.captured : [],
        mode: mode,
        matchMode: matchMode,
        keywords: queue.filter((x) => !x.site || x.site === currentOrigin).flatMap((x) => x.keywords || []),
        enabled: data.enabled !== false,
      });
      const modeRadio = document.querySelector(`input[name="mode"][value="${mode}"]`);
      if (modeRadio) modeRadio.checked = true;
      const mmRadio = document.querySelector(`input[name="matchMode"][value="${matchMode}"]`);
      if (mmRadio) mmRadio.checked = true;
      masterSwitch.checked = data.enabled !== false;
      currentPage = 0;
      renderQueueList();
      renderCaptured();
      await syncApply();
      setStatus(`配置已恢复：队列 ${queue.length} 条，已自动刷新标红。`);
    } catch (err) {
      setStatus('恢复失败：文件无效或密码错误。');
    }
    jsonEl.value = '';
  });

  // 提取字段值 → 采集队列（同名更新最新值）
  document.getElementById('extract').addEventListener('click', () => {
    queueItems(async (items) => {
      const list = flatKeywords(items);
      if (!list.length) {
        setStatus('请先在队列里添加关键词。');
        return;
      }
      const resp = await sendToActiveTab({ type: 'extract', keywords: list, mode: getMode(), matchMode: getMatchMode() });
      if (!resp || !resp.data) return;
      loadCaptured((prev) => {
        const merged = mergeCaptured(prev, resp.data);
        safeSet({ captured: merged }, () => {
          renderCaptured();
          setStatus(`已提取 ${resp.data.length} 条，采集队列共 ${merged.length} 条。`);
        });
      });
    });
  });

  // 导出采集结果 CSV
  document.getElementById('export').addEventListener('click', () => {
    loadCaptured((list) => {
      if (!list.length) {
        setStatus('采集队列为空，无可导出数据。');
        return;
      }
      const rows = [['字段', '值']].concat(list.map((x) => [x.key, x.value || '']));
      const csv = rows.map((r) => r.map(csvCell).join(',')).join('\r\n');
      downloadBlob(csv, '字段采集-队列.csv');
      setStatus('已导出：字段采集-队列.csv');
    });
  });

  // 清空采集队列
  document.getElementById('clearCap').addEventListener('click', () => {
    chrome.storage.local.set({ captured: [] }, () => {
      renderCaptured();
      setStatus('已清空采集队列。');
    });
  });
});
