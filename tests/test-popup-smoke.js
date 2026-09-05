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
    style: {},
    dataset: {},
    parentNode: null,
    _text: '',
    _listeners: {},
    appendChild(c) {
      c.parentNode = this;
      this.children.push(c);
      return c;
    },
    insertBefore(newNode, ref) {
      newNode.parentNode = this;
      const i = this.children.indexOf(ref);
      if (i < 0) this.children.push(newNode);
      else this.children.splice(i, 0, newNode);
      return newNode;
    },
    removeChild(c) {
      const i = this.children.indexOf(c);
      if (i >= 0) this.children.splice(i, 1);
      return c;
    },
    append(...cs) {
      cs.forEach((c) => {
        c.parentNode = this;
        this.children.push(c);
      });
    },
    addEventListener(ev, cb) {
      (this._listeners[ev] = this._listeners[ev] || []).push(cb);
    },
    click() {
      const ev = { target: this, stopPropagation() {}, preventDefault() {} };
      (this._listeners.click || []).forEach((cb) => cb(ev));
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
  'colorInput', 'queueList', 'fieldList', 'queue', 'status', 'backupPwd', 'file', 'jsonFile',
  'scan', 'apply', 'clear', 'download', 'import', 'backup', 'restore',
  'extract', 'export', 'clearCap', 'randomColor', 'pager',
  'kwSearch', 'kwSearchClear',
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
    { id: 'a', type: '外派类', keyword: '驻外', site: '', color: '#e53935' },
    { id: 'b', type: '合规类', keyword: '劳动法', site: 'https://example.com', color: '#1e88e5' },
    { id: 'c', type: '福利类', keywords: ['住房补贴', '餐补', '交通补贴'], site: '', color: '#fb8c00' },
  ],
  captured: [{ key: '劳动法', value: '35' }],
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
  const pass = q.children.length === 3 && byId.queue.children.length === 1;
  console.log(pass ? 'PASS: 存储的字段已显示' : 'FAIL: 存储的字段没有显示');

  // --- 随机颜色按钮：点击 #randomColor 应把 colorInput 设为合法 hex ---
  const rc = byId.randomColor;
  let randPass = false;
  const beforeColor = byId.colorInput.value;
  if (rc && rc._listeners && rc._listeners.click) {
    rc._listeners.click.forEach((cb) => cb({ target: rc }));
    const after = byId.colorInput.value;
    randPass = typeof after === 'string' && /^#[0-9a-fA-F]{6}$/.test(after) && after !== beforeColor;
  }
  console.log('--- 随机颜色按钮 ---');
  console.log('点击前:', beforeColor, '| 点击后:', byId.colorInput.value);
  console.log(randPass ? 'PASS: 随机颜色按钮已生成合法随机色' : 'FAIL: 随机颜色按钮未生效');

  // --- 多关键词渲染：福利类应展开 3 个关键词 chip ---
  const welfareRow = q.children.find((row) => row.textContent.includes('福利类'));
  const kws = ['住房补贴', '餐补', '交通补贴'];
  const multiPass = !!welfareRow && kws.every((kw) => welfareRow.textContent.includes(kw));
  console.log('--- 多关键词渲染 ---');
  console.log('福利类行文本:', welfareRow && welfareRow.textContent);
  console.log(multiPass ? 'PASS: 一条类型可展开多个关键词' : 'FAIL: 多关键词未展开');

  // --- 自定义颜色：队列应渲染轻量色块（dataset.color 与存储一致）；点色块弹取色器改色写入存储 ---
  let colorPass = false;
  let colorChangePass = false;
  if (welfareRow) {
    const left = welfareRow.children[0];
    const swatch = left.children.find((c) => c.className === 'qcolor');
    colorPass = !!swatch && swatch.dataset.color === '#fb8c00';
    console.log('--- 自定义颜色（轻量色块） ---');
    console.log('福利类色块颜色:', swatch && swatch.dataset.color);
    // 模拟点击色块 -> 临时生成 input[type=color] -> 改值 -> input 事件写入存储
    if (swatch && swatch._listeners && swatch._listeners.click) {
      swatch._listeners.click.forEach((cb) => cb({ target: swatch }));
      const ci = left.children.find((c) => c.tagName === 'INPUT' && c.type === 'color');
      if (ci && ci._listeners && ci._listeners.input) {
        ci.value = '#00aa00';
        ci._listeners.input[0]({ target: ci });
        const rec = store.queue.find((x) => x.id === 'c');
        colorChangePass = rec && rec.color === '#00aa00';
      }
    }
    console.log(colorPass ? 'PASS: 队列渲染颜色色块且值正确' : 'FAIL: 颜色色块渲染异常');
    console.log(colorChangePass ? 'PASS: 点色块改色已写入存储' : 'FAIL: 改色未写入存储');
  }

  // --- 单关键词删除：点福利类第一个 chip 的 × 删除一个关键词 ---
  let delPass = false;
  let chip, delBtn;
  if (welfareRow) {
    chip = welfareRow.children[0].children.find((c) => c.className === 'qdef-kw');
    delBtn = chip && chip.children.find((c) => c.className === 'qkw-del');
  }
  if (delBtn) {
    delBtn.click();
    setTimeout(() => {
      const rec = store.queue.find((x) => x.id === 'c');
      delPass = rec && rec.keywords.length === 2;
      console.log('--- 单关键词删除 ---');
      console.log('删除后 keywords:', JSON.stringify(rec && rec.keywords));
      console.log(delPass ? 'PASS: 单关键词删除生效' : 'FAIL: 单关键词删除未生效');
      runEditTest(pass, multiPass, delPass, colorPass, colorChangePass, randPass);
    }, 120);
  } else {
    console.log('FAIL: 未找到单关键词删除按钮');
    runEditTest(pass, multiPass, false, colorPass, colorChangePass, false);
  }

  function runEditTest(p, m, d, c, c2, r) {
    // --- 行内编辑测试：点第一行的 ✎ → 改类型/关键词/颜色 → ✓ 保存 ---
    const q2 = byId.queueList;
    const row0 = q2.children[0];
    const rightSpan = row0.children[1];
    const editBtn = rightSpan.children.find((c) => c.textContent === '✎');
    editBtn.click();
    // 编辑态：children = [类型input, 关键词input, 颜色input, ✓, ×]
    const typeInput = row0.children[0];
    const kwInput = row0.children[1];
    const colorInput = row0.children[2];
    typeInput.value = '外派类（已改）';
    kwInput.value = '驻外，出差';
    colorInput.value = '#00aa00';
    const saveBtn = row0.children.find((el) => el.textContent === '✓');
    saveBtn.click();
    setTimeout(() => {
      const updated = store.queue.find((x) => x.id === 'a');
      const editPass =
        updated &&
        updated.type === '外派类（已改）' &&
        updated.keywords.join(',') === '驻外,出差' &&
        updated.color === '#00aa00';
      console.log('--- 行内编辑（类型+关键词+颜色） ---');
      console.log('  类型:', updated && updated.type, '| 关键词:', updated && JSON.stringify(updated.keywords), '| 颜色:', updated && updated.color);
      console.log(editPass ? 'PASS: 行内修改（类型/关键词/颜色）已写入存储' : 'FAIL: 行内修改未生效');
      runPagerTest(p, m, d, c, c2, r, editPass);
    }, 100);
  }

  // --- 分页/性能测试：上万条队列只渲染一页，避免面板卡顿 ---
  function runPagerTest(p, m, d, c, c2, r, editPass) {
    // 构造 130 条队列（模拟“上万条”的采样），PAGE_SIZE=50 → 3 页
    store.queue = Array.from({ length: 130 }, (_, i) => ({
      id: 'p' + i,
      type: 'T' + i,
      keywords: ['k' + i],
      site: '',
      color: '#e53935',
    }));
    // 通过已注册的“站点筛选 change”句柄触发重绘（会重置到第 1 页并重新渲染）
    if (byId.siteFilter._listeners && byId.siteFilter._listeners.change) {
      byId.siteFilter._listeners.change.forEach((cb) => cb());
    }

    const ql = byId.queueList;
    const pageRows = ql.children.length;
    const onlyPageOne = pageRows === 50;
    console.log('--- 列表分页（性能） ---');
    console.log('队列总数 130，每页应渲染:', 50, '| 实际渲染行数:', pageRows);

    // 分页器信息应显示“第 1 / 3 页 · 共 130 条”
    const pager = byId.pager;
    const pinfo = pager.children.find((c) => c.className === 'pinfo');
    const pagerText = pinfo ? pinfo.textContent : '';
    const infoPass = /第\s*1\s*\/\s*3\s*页/.test(pagerText) && /共\s*130\s*条/.test(pagerText);
    console.log('分页器信息:', pagerText);

    // 点“下一页 ›”应切到第 2 页（k50..k99）
    const nextBtn = pager.children.find((c) => c.textContent === '下一页 ›');
    let nextPass = false;
    if (nextBtn) {
      nextBtn.click();
      const firstRow = byId.queueList.children[0];
      nextPass = !!firstRow && firstRow.textContent.includes('k50');
      console.log('点击“下一页”后首行文本:', firstRow && firstRow.textContent);
    }

    console.log(onlyPageOne ? 'PASS: 列表只渲染一页（50 行），面板不会因上万条卡顿' : 'FAIL: 列表未分页，全量渲染');
    console.log(infoPass ? 'PASS: 分页器显示正确的页码与总数' : 'FAIL: 分页器信息异常');
    console.log(nextPass ? 'PASS: “下一页”可正常翻页' : 'FAIL: 翻页未生效');

    const allPass = p && m && d && c && c2 && editPass && r && onlyPageOne && infoPass && nextPass;
    runSearchTest(allPass, p, m, d, c, c2, r, editPass);
  }

  // --- 关键词折叠显示 + 搜索过滤高亮 ---
  function runSearchTest(prev, p, m, d, c, c2, r, editPass) {
    // s1 放 9 个关键词（超过上限 6）→ 应只渲染 6 个并折叠成「+3」
    store.queue = [
      {
        id: 's1',
        type: '薪酬类',
        keywords: ['基本工资', '绩效工资', '年终奖', '加班费', '津贴', '补贴', '股票期权', '五险一金', '商业保险'],
        site: '',
        color: '#e53935',
      },
      { id: 's2', type: '合规类', keywords: ['劳动法', '竞业限制'], site: '', color: '#1e88e5' },
    ];
    byId.kwSearch.value = '';
    byId.siteFilter._listeners.change.forEach((cb) => cb());

    const row1 = byId.queueList.children[0];
    const isKwChip = (el) => String(el.className).indexOf('qdef-kw') === 0;
    const chips1 = row1.children[0].children.filter(isKwChip);
    const moreBtn = row1.children[0].children.find((c) => c.className === 'kwmore');
    const collapsePass = chips1.length === 6 && !!moreBtn && moreBtn.textContent === '+3';
    console.log('--- 关键词折叠显示 ---');
    console.log('默认渲染 chip 数:', chips1.length, '| 折叠按钮:', moreBtn && moreBtn.textContent);
    console.log(collapsePass ? 'PASS: 关键词超过 6 个自动折叠为「+N」' : 'FAIL: 关键词未折叠');

    // 点「+3」展开 → 应渲染全部 9 个 chip
    let expandPass = false;
    if (moreBtn) {
      moreBtn.click();
      const chipsAll = byId.queueList.children[0].children[0].children.filter(isKwChip);
      expandPass = chipsAll.length === 9;
      console.log('展开后 chip 数:', chipsAll.length);
    }
    console.log(expandPass ? 'PASS: 点「+N」可展开全部关键词' : 'FAIL: 展开未生效');

    // 搜索「保险」：只保留薪酬类，且命中 chip 带 .hit 且内部含 <mark>
    byId.kwSearch.value = '保险';
    byId.kwSearch._listeners.input.forEach((cb) => cb({ target: byId.kwSearch }));
    setTimeout(() => {
      const rows = byId.queueList.children;
      const onlyMatch = rows.length === 1 && rows[0].textContent.includes('薪酬类');
      const hitChip = rows[0] && rows[0].children[0].children.find((c) => String(c.className).indexOf('hit') >= 0);
      const hasMark = !!hitChip && hitChip.children.some((c) => c.tagName === 'MARK');
      console.log('--- 搜索关键词 ---');
      console.log('搜索「保险」命中行数:', rows.length, '| 首行:', rows[0] && rows[0].textContent);
      console.log('命中 chip:', hitChip && hitChip.textContent, '| 含高亮 mark:', hasMark);
      const searchPass = onlyMatch;
      const hitPass = !!hitChip && hasMark;
      console.log(searchPass ? 'PASS: 搜索只显示命中的队列' : 'FAIL: 搜索过滤未生效');
      console.log(hitPass ? 'PASS: 命中的关键词已高亮' : 'FAIL: 命中关键词未高亮');

      // 搜索「合规」：按类型名命中
      byId.kwSearch.value = '合规';
      byId.kwSearch._listeners.input.forEach((cb) => cb({ target: byId.kwSearch }));
      setTimeout(() => {
        const rows2 = byId.queueList.children;
        const typePass = rows2.length === 1 && rows2[0].textContent.includes('合规类');
        console.log('搜索「合规」（按类型名）命中行数:', rows2.length);
        console.log(typePass ? 'PASS: 支持按类型名搜索' : 'FAIL: 类型名搜索未生效');

        // 搜索无结果 → 显示空态提示
        byId.kwSearch.value = 'zzz不存在';
        byId.kwSearch._listeners.input.forEach((cb) => cb({ target: byId.kwSearch }));
        setTimeout(() => {
          const emptyEl = byId.queueList.children[0];
          const emptyPass = !!emptyEl && emptyEl.className === 'empty';
          console.log('无结果提示:', emptyEl && emptyEl.textContent);
          console.log(emptyPass ? 'PASS: 无匹配时显示空态提示' : 'FAIL: 无匹配空态异常');

          // 点清空按钮 → 恢复全部
          byId.kwSearchClear._listeners.click.forEach((cb) => cb({}));
          const restored = byId.queueList.children.length === 2;
          console.log('清空后行数:', byId.queueList.children.length);
          console.log(restored ? 'PASS: 清空搜索后恢复全部' : 'FAIL: 清空搜索未恢复');

          const allPass =
            prev && p && m && d && c && c2 && r && editPass &&
            collapsePass && expandPass && searchPass && hitPass && typePass && emptyPass && restored;
          process.exit(allPass ? 0 : 1);
        }, 220);
      }, 220);
    }, 220);
  }
}, 200);
