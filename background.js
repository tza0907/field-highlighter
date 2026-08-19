// 字段标红助手 - 后台服务脚本
// 职责：快捷键（切换标红）、角标计数。无任何网络请求。

// 快捷键 Ctrl+Shift+H：切换标红总开关
chrome.commands.onCommand.addListener(async (command) => {
  if (command !== 'toggle-highlight') return;
  const r = await chrome.storage.local.get(['enabled', 'applyItems', 'keywords', 'mode', 'matchMode']);
  const next = !r.enabled;
  await chrome.storage.local.set({ enabled: next });
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab && tab.id) {
    chrome.tabs
      .sendMessage(tab.id, {
        type: 'apply',
        enabled: next,
        mode: r.mode || 'both',
        items: r.applyItems || undefined,
        keywords: r.keywords || [],
        matchMode: r.matchMode || 'fuzzy',
      })
      .catch(() => {});
  }
});

// 角标：显示当前页匹配数量（仅顶层 frame 上报）
// 统计：按天聚合命中次数（由 background 统一写入，避免多 frame 竞态）
function todayKey() {
  const d = new Date();
  return (
    d.getFullYear() +
    '-' +
    String(d.getMonth() + 1).padStart(2, '0') +
    '-' +
    String(d.getDate()).padStart(2, '0')
  );
}

chrome.runtime.onMessage.addListener((msg, sender) => {
  if (msg && msg.type === 'badge' && sender.tab && sender.tab.id != null) {
    const text = msg.count > 0 ? String(msg.count > 99 ? '99+' : msg.count) : '';
    chrome.action.setBadgeText({ text: text, tabId: sender.tab.id });
    chrome.action.setBadgeBackgroundColor({ color: '#e53935', tabId: sender.tab.id });
  } else if (msg && msg.type === 'stat') {
    const day = todayKey();
    chrome.storage.local.get(['stats'], (r) => {
      const stats = r.stats || {};
      const rec = stats[day] || { applies: 0, fields: 0, texts: 0, hits: {} };
      rec.applies += 1;
      rec.fields += msg.fields || 0;
      rec.texts += msg.texts || 0;
      Object.keys(msg.byKw || {}).forEach((k) => {
        rec.hits[k] = (rec.hits[k] || 0) + msg.byKw[k];
      });
      stats[day] = rec;
      chrome.storage.local.set({ stats: stats });
    });
  }
});
