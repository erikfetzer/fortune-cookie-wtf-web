// Cookie Jar popup. Reads only from this browser; sends nothing anywhere.
(() => {
  const $ = (id) => document.getElementById(id);
  const ALL = { origins: ['<all_urls>'] };
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };

  let cleanable = [];
  let armed = false;

  function row(name, category, value) {
    const r = el('div', 'row');
    const left = el('span');
    left.append(el('span', 'co', name), document.createTextNode(' '), el('span', 'cat ' + category, self.CATEGORY[category] || category));
    r.append(left, el('span', 'num', value));
    return r;
  }

  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : (many || one + 's')); }

  async function showPage() {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const url = tab && tab.url ? tab.url : '';
    const list = $('pageList');
    list.textContent = '';
    if (!/^https?:/.test(url)) {
      $('pageTitle').textContent = 'On this page';
      $('fortune').textContent = 'Nothing to read on this page.';
      $('fortuneSub').textContent = 'Open a news site and try again. That’s where the cookies are.';
      return;
    }
    const host = new URL(url).hostname.replace(/^www\./, '');
    $('pageTitle').textContent = 'On ' + host;
    let t = await chrome.runtime.sendMessage({ type: 'tabData', tabId: tab.id }).catch(() => null);
    if (!t) {
      const got = await chrome.storage.session.get('tab:' + tab.id).catch(() => ({}));
      t = got['tab:' + tab.id];
    }
    if (!t) {
      $('fortune').textContent = 'I wasn’t watching when this page loaded.';
      $('fortuneSub').textContent = 'Reload the page, then open the jar again.';
      return;
    }
    const cos = Object.entries(t.trackers).sort((a, b) => b[1].count - a[1].count);
    const others = Object.keys(t.others || {}).length;
    for (const [name, c] of cos.slice(0, 12)) list.append(row(name, c.category, plural(c.count, 'request')));
    const more = [];
    if (cos.length > 12) more.push(`+${cos.length - 12} more tracking companies`);
    if (others) more.push(`${plural(others, 'other outside domain')} (CDNs, fonts, widgets, unknowns)`);
    $('pageMore').textContent = more.join('. ');
    if (!cos.length && navigator.brave) {
      // Brave's Shields block known trackers before extensions ever see the request.
      $('fortune').textContent = 'Brave got here first.';
      $('fortuneSub').textContent = `Shields blocked the trackers before I could count them${others ? `. ${plural(others, 'outside domain')} still loaded` : ''}. Try a browser without blockers to see what you're missing.`;
    } else if (!cos.length) {
      $('fortune').textContent = 'This page is keeping to itself. Rare. Enjoy it.';
      $('fortuneSub').textContent = others ? `It still called ${plural(others, 'outside domain')}, but none I know as trackers.` : 'No outside requests at all.';
    } else {
      $('fortune').textContent = `This page just introduced you to ${plural(cos.length, 'company', 'companies')}.`;
      const quip = cos.map(([n]) => self.QUIPS[n]).find(Boolean);
      $('fortuneSub').textContent = quip || `${cos[0][0]} is here. They knew you were coming.`;
      if (t.partial) $('fortuneSub').textContent += ' Reload for the full count.';
    }
  }

  async function showJar() {
    const cookies = await chrome.cookies.getAll({});
    const sites = new Set();
    const cos = {};
    let longest = null;
    cleanable = [];
    for (const c of cookies) {
      const site = self.siteOf(c.domain);
      sites.add(site);
      const hit = self.lookupTracker(c.domain);
      if (!hit) continue;
      const k = cos[hit.company] || (cos[hit.company] = { category: hit.category, count: 0 });
      k.count++;
      if (c.expirationDate && (!longest || c.expirationDate > longest.exp)) longest = { exp: c.expirationDate, company: hit.company };
      if (!self.NO_CLEAN.has(hit.domain) && !self.NO_CLEAN.has(site)) cleanable.push(c);
    }
    $('sTotal').textContent = cookies.length.toLocaleString();
    $('sSites').textContent = sites.size.toLocaleString();
    $('sCos').textContent = Object.keys(cos).length.toLocaleString();
    const list = $('jarList');
    list.textContent = '';
    const top = Object.entries(cos).sort((a, b) => b[1].count - a[1].count);
    for (const [name, c] of top.slice(0, 8)) list.append(row(name, c.category, plural(c.count, 'cookie')));
    if (top.length > 8) list.append(el('div', 'more', `+${top.length - 8} more companies`));
    if (longest) {
      const yr = new Date(longest.exp * 1000).getFullYear();
      $('longest').textContent = `The longest-lasting tracker cookie is from ${longest.company}. It's set to stick around until ${yr}.`;
    } else $('longest').textContent = navigator.brave ? 'No tracker cookies. Brave keeps most of them from being set at all.' : '';
    const btn = $('clean');
    armed = false;
    btn.disabled = !cleanable.length;
    btn.textContent = cleanable.length ? `Throw out ${plural(cleanable.length, 'tracker cookie')}` : 'No tracker cookies to throw out';
  }

  async function clean() {
    const btn = $('clean');
    if (!armed) {
      armed = true;
      btn.textContent = `Sure? Throw out ${plural(cleanable.length, 'cookie')}`;
      $('cleanNote').textContent = 'Tap again to confirm. They’ll start coming back the next time you browse.';
      return;
    }
    btn.disabled = true;
    btn.textContent = 'Throwing them out…';
    let n = 0;
    for (const c of cleanable) {
      const url = (c.secure ? 'https://' : 'http://') + c.domain.replace(/^\./, '') + c.path;
      const details = { url, name: c.name, storeId: c.storeId };
      if (c.partitionKey) details.partitionKey = c.partitionKey;
      try { if (await chrome.cookies.remove(details)) n++; } catch (e) {}
    }
    $('cleanNote').textContent = `Threw out ${plural(n, 'cookie')}. They’ll be back. They always come back.`;
    await showJar();
  }


  const ROASTS = [
    (x) => `Somebody paid money to show you an ad because of “${x}.”`,
    (x) => `“${x}.” They're guessing, and they're guessing with confidence.`,
    (x) => `You lingered near “${x}” for two seconds once. It's on your file now.`,
    (x) => `If you've never cared about “${x},” congratulations, you're still a mystery to them.`
  ];

  function showAds(saved) {
    const out = $('adsOut');
    out.textContent = '';
    const all = Object.values(saved).filter(Boolean).sort((a, b) => b.at - a.at);
    for (const s of all) {
      if (s.loggedOut) { out.append(el('p', 'muted', `You're not signed in to ${s.name} in this browser. Sign in, then try again.`)); continue; }
      if (!s.items.length) { out.append(el('p', 'muted', `${s.name}'s page didn't list anything I could read. It may have changed its layout, or your ad personalization is off.`)); continue; }
      out.append(el('p', 'roast', `${s.name} thinks you're into ${plural(s.items.length, 'thing')}.`));
      const chips = el('div', 'chips');
      for (const i of s.items.slice(0, 24)) chips.append(el('span', '', i));
      if (s.items.length > 24) chips.append(el('span', '', `+${s.items.length - 24} more`));
      out.append(chips);
      const pick = s.items[Math.floor(Math.random() * s.items.length)];
      out.append(el('p', 'roast', ROASTS[Math.floor(Math.random() * ROASTS.length)](pick)));
    }
  }

  async function loadAds() {
    const got = await chrome.storage.local.get(['ads:google', 'ads:meta']).catch(() => ({}));
    showAds({ google: got['ads:google'], meta: got['ads:meta'] });
  }

  async function readAds(key, btn) {
    const src = self.AD_SOURCES[key];
    // Ask only for the one site we're about to read, unless the jar already has all sites.
    const ok = (await chrome.permissions.contains(ALL)) || (await chrome.permissions.request({ origins: src.origins }).catch(() => false));
    if (!ok) return;
    const label = btn.textContent;
    btn.disabled = true;
    btn.textContent = 'Reading…';
    const res = await chrome.runtime.sendMessage({ type: 'readAds', source: key }).catch((e) => ({ error: String(e) }));
    btn.disabled = false;
    btn.textContent = label;
    if (res && res.error) { $('adsOut').textContent = ''; $('adsOut').append(el('p', 'muted', `Couldn't read ${src.name}'s page: ${res.error}`)); return; }
    loadAds();
  }

  // Google & Meta mode. Off means a plain cookie viewer: the ad reader is hidden and refused.
  const SCRIPTING = { permissions: ['scripting'] };

  async function setMode(on, fromUser) {
    if (on && fromUser) {
      // The browser asks for the extra permission only now, when the user turns the mode on.
      const ok = await chrome.permissions.request(SCRIPTING).catch(() => false);
      if (!ok) { $('modeSub').textContent = 'Off: your browser said no, so it stays a plain cookie viewer.'; return; }
    }
    $('mode').setAttribute('aria-checked', String(on));
    $('adsBody').hidden = !on;
    $('modeSub').textContent = on ? 'On: also reads your Google and Meta ad profiles when you ask.' : 'Off: plain cookie viewer.';
    if (!fromUser) return;
    await chrome.storage.local.set({ mode: on ? 'plus' : 'plain' });
    if (!on) {
      // Going back to plain: erase saved profiles and give back the two ad-page permissions.
      await chrome.storage.local.remove(['ads:google', 'ads:meta']);
      const origins = Object.values(self.AD_SOURCES).flatMap((s) => s.origins);
      await chrome.permissions.remove({ origins }).catch(() => {});
      await chrome.permissions.remove(SCRIPTING).catch(() => {});
      loadAds();
    }
  }

  async function start() {
    const { mode } = await chrome.storage.local.get('mode').catch(() => ({}));
    // If the permission was taken away in browser settings, fall back to plain.
    setMode(mode === 'plus' && (await chrome.permissions.contains(SCRIPTING)), false);
    const has = await chrome.permissions.contains(ALL);
    $('intro').hidden = has;
    $('main').hidden = !has;
    loadAds();
    if (!has) return;
    await Promise.all([showPage(), showJar()]).catch((e) => { $('fortuneSub').textContent = String(e && e.message || e); });
  }

  const bname = /Firefox\//.test(navigator.userAgent) ? 'Firefox' : /Edg\//.test(navigator.userAgent) ? 'Edge' : 'Chrome';
  document.querySelectorAll('.bname').forEach((n) => { n.textContent = bname; });

  $('grant').addEventListener('click', async () => {
    try { if (await chrome.permissions.request(ALL)) start(); } catch (e) {}
  });
  $('clean').addEventListener('click', clean);
  $('mode').addEventListener('click', (e) => { e.preventDefault(); setMode($('mode').getAttribute('aria-checked') !== 'true', true); });
  $('adsGoogle').addEventListener('click', (e) => readAds('google', e.currentTarget));
  $('adsMeta').addEventListener('click', (e) => readAds('meta', e.currentTarget));
  $('adsClear').addEventListener('click', async (e) => { e.preventDefault(); await chrome.storage.local.remove(['ads:google', 'ads:meta']); loadAds(); });
  start();
})();
