// 冒烟测试：用 Node 模拟浏览器环境跑 popup.js，验证存储的队列能否渲染
// 运行: node test-popup-smoke.js

function makeEl(tag) {
  const el = {
    tagName: (tag || 'div').toUpperCase(),
    children: [],
    className: '',
    value: '',
    checked: false,
    title: '',
    id: '',
    _text: '',
    _listeners: {},
    appendChild(c) {
      this.children.push(c);
      return c;
    },
    append(...cs) {
      cs.forEach((c) => this.children.push(c));
    },
    addEventListener(ev, cb) {
      (this._listeners[ev] = this._listeners[ev] || []).push(cb);
    },
    click() {
      (this._listeners.click || []).forEach((cb) => cb({ target: this }));
    },
    setAttribute() {},
    focus() {},
  };
  Object.defineProperty(el, 'textContent', {
    get() {
      return el._text + el.children.map((c) => c.textContent || '').join('');
    },
    set(v) {
      el._text = v;
      el.children = [];
    },
  });
  Object.defineProperty(el, 'innerHTML', {
    get() {
      return '';
    },
    set(v) {
      if (v === '') el.children = [];
    },
  });
  return el;
}

const byId = {};
[
  'typeInput', 'kwInput', 'addBtn', 'masterSwitch', 'siteFilter', 'siteOnly',
  'queueList', 'fieldList', 'queue', 'status', 'backupPwd', 'file', 'jsonFile',
  'scan', 'apply', 'clear', 'download', 'import', 'backup', 'restore',
  'extract', 'export', 'clearCap', 'statsBox', 'exportStats', 'clearStats',
].forEach((id) => {
  byId[id] = makeEl('input');
  byId[id].id = id;
});
byId.siteFilter.value = 'all';

global.document = {
  getElementById: (id) => byId[id] || null,
  createElement: (t) => makeEl(t),
  createTextNode: (t) => {
    const n = makeEl('#text');
    n._text = t;
    return n;
  },
  querySelector: (sel) => {
    if (sel.includes('[name="mode"]')) {
      const e = makeEl('input');
      e.value = 'both';
      return e;
    }
    if (sel.includes('[name="matchMode"]')) {
      const e = makeEl('input');
      e.value = 'fuzzy';
      return e;
    }
    return null;
  },
  querySelectorAll: () => [],
  addEventListener: (ev, cb) => {
    if (ev === 'DOMContentLoaded') cb();
  },
};

const store = {
  queue: [
    { id: 'a', type: '外派类', keyword: '驻外', site: '' },
    { id: 'b', type: '合规类', keyword: '劳动法', site: 'https://example.com' },
  ],
  captured: [{ key: '劳动法', value: '35' }],
  stats: {
    '2026-08-09': { applies: 3, fields: 2, texts: 5, hits: { 劳动法: 4, 驻外: 3 } },
  },
  mode: 'both',
  matchMode: 'fuzzy',
  enabled: true,
};

global.chrome = {
  storage: {
    local: {
      get(keys, cb) {
        const r = {};
        if (keys === null) Object.assign(r, store);
        else if (Array.isArray(keys)) keys.forEach((k) => (r[k] = store[k]));
        cb(r);
      },
      set(obj, cb) {
        Object.assign(store, obj);
        if (cb) cb();
        else return Promise.resolve();
      },
    },
  },
  tabs: {
    query(q, cb) {
      const tabs = [{ id: 1, url: 'https://example.com/html/check' }];
      if (cb) return cb(tabs);
      return Promise.resolve(tabs);
    },
    sendMessage(id, msg, cb) {
      if (cb) cb({ fields: [], data: [] });
      else return Promise.resolve({ fields: [] });
    },
  },
  runtime: { lastError: null },
};

global.window = {};
global.URL = global.URL || {};
global.prompt = () => '';

require('../popup.js');

setTimeout(() => {
  const q = byId.queueList;
  console.log('--- 队列渲染结果 ---');
  console.log('queueList 子节点数:', q.children.length);
  q.children.forEach((row, i) => {
    console.log(`  行${i + 1}:`, row.textContent);
  });
  console.log('--- 采集队列渲染 ---');
  console.log('captured 子节点数:', byId.queue.children.length);
  byId.queue.children.forEach((row, i) => console.log(`  行${i + 1}:`, row.textContent));
  console.log('--- 状态栏 ---');
  console.log('status:', byId.status.textContent || '(空)');
  const pass = q.children.length === 2 && byId.queue.children.length === 1;
  console.log(pass ? 'PASS: 存储的字段已显示' : 'FAIL: 存储的字段没有显示');

  // --- 每日统计渲染 ---
  const sb = byId.statsBox;
  console.log('--- 每日统计渲染 ---');
  sb.children.forEach((row, i) => console.log(`  行${i + 1}:`, row.textContent));
  const statsPass = sb.children.length === 1 && sb.children[0].textContent.includes('2026-08-09');
  console.log(statsPass ? 'PASS: 每日统计已显示' : 'FAIL: 每日统计未显示');

  // --- 行内编辑测试：点第一行的 ✎ → 改关键词 → ✓ 保存 ---
  const row0 = q.children[0];
  const rightSpan = row0.children[1];
  const editBtn = rightSpan.children.find((c) => c.textContent === '✎');
  editBtn.click();
  // 编辑态：children = [类型input, 关键词input, ✓, ×]
  const kwInput = row0.children[1];
  kwInput.value = '驻外（已改）';
  const saveBtn = row0.children[2];
  saveBtn.click();
  setTimeout(() => {
    const updated = store.queue.find((x) => x.id === 'a');
    const editPass = updated && updated.keyword === '驻外（已改）';
    console.log('--- 行内编辑 ---');
    console.log('编辑后存储的关键词:', updated && updated.keyword);
    console.log(editPass ? 'PASS: 行内修改已写入存储' : 'FAIL: 行内修改未生效');
    process.exit(pass && editPass && statsPass ? 0 : 1);
  }, 100);
}, 200);
