// Ad profile reader. Opens the user's own Google My Ad Center or Meta ad preferences page
// in a background tab, using the session they're already signed into, reads the visible
// list off the page, then closes the tab. The result is saved only in chrome.storage.local.

self.AD_SOURCES = {
  google: { name: 'Google', url: 'https://myadcenter.google.com/customize', origins: ['https://myadcenter.google.com/*'] },
  meta: { name: 'Meta', url: 'https://accountscenter.facebook.com/ad_preferences', origins: ['https://accountscenter.facebook.com/*'] }
};

// Runs inside the ad page. Must be self-contained: it is serialized and injected.
self.scrapeAdPage = async function () {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const loggedOut = () => /login|signin|ServiceLogin|checkpoint/i.test(location.href) || !!document.querySelector('input[type=password]');
  // These pages render with JavaScript, so wait for the text to stop changing.
  let last = -1, still = 0;
  for (let i = 0; i < 40 && still < 4; i++) {
    await sleep(400);
    const n = (document.body && document.body.innerText || '').length;
    still = n === last && n > 200 ? still + 1 : 0;
    last = n;
  }
  if (loggedOut()) return { loggedOut: true };
  const NOISE = /^(my ad center|customi[sz]e ads|manage privacy|privacy|ad preferences|ad topics|brands|topics|your recent ad topics|your recent brands|recent ad activity|advertisers you've seen|advertisers|accounts cent(er|re)|settings|home|help|menu|search|see all|see more|see less|show less|show more|hide|hide ads|block|unblock|remove|learn more|more|back|next|close|done|on|off|edit|manage info|personalized ads|sensitive|sensitive topics|limit|allow|no preference|google|meta|facebook|instagram|terms|about|sign out|account|profile|ad settings|ads|why am i seeing this ad\??|activity from other businesses|your information and permissions|password and security|personal details|connected experiences|.*\d+ (interactions?|ads?|days?|weeks?|months?) ago.*|\d+.*)$/i;
  const root = document.querySelector('main,[role=main]') || document.body;
  const lines = (root.innerText || '').split(/\n+/).map((s) => s.trim());
  const seen = new Set(), out = [];
  for (const s of lines) {
    if (s.length < 2 || s.length > 50) continue;
    if (s.split(/\s+/).length > 6 || /[.?!:]$/.test(s) || /https?:|@|©|·/.test(s) || NOISE.test(s)) continue;
    const k = s.toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k); out.push(s);
  }
  return { items: out.slice(0, 200), url: location.href };
};

self.readAdProfile = async function (key) {
  const src = self.AD_SOURCES[key];
  const tab = await chrome.tabs.create({ url: src.url, active: false });
  try {
    await new Promise((resolve) => {
      const done = (id, info) => { if (id === tab.id && info.status === 'complete') { chrome.tabs.onUpdated.removeListener(done); resolve(); } };
      chrome.tabs.onUpdated.addListener(done);
      setTimeout(() => { chrome.tabs.onUpdated.removeListener(done); resolve(); }, 20000);
    });
    const [res] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: self.scrapeAdPage });
    const r = (res && res.result) || { items: [] };
    const saved = { source: key, name: src.name, at: Date.now(), loggedOut: !!r.loggedOut, items: r.items || [] };
    await chrome.storage.local.set({ ['ads:' + key]: saved });
    return saved;
  } finally {
    chrome.tabs.remove(tab.id).catch(() => {});
  }
};
