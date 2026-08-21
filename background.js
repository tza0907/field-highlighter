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
chrome.runtime.onMessage.addListener((msg, sender) => {
  if (msg && msg.type === 'badge' && sender.tab && sender.tab.id != null) {
    const text = msg.count > 0 ? String(msg.count > 99 ? '99+' : msg.count) : '';
    chrome.action.setBadgeText({ text: text, tabId: sender.tab.id });
    chrome.action.setBadgeBackgroundColor({ color: '#e53935', tabId: sender.tab.id });
  }
});
