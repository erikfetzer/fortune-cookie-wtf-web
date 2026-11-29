/*
 * Adds a small, faint copy icon after every email link, for browsers that have no
 * mail app set up (where tapping a mailto: link does nothing). The link itself
 * still works as before. After copying, the icon turns into a check for a moment.
 *
 * Options on the <script> tag:
 *   data-select="a[...]"      which links get an icon (default: every mailto link)
 * A link inside [data-no-copy] is skipped. Style it with .copy-email / .copy-email.done.
 * A page may put its own empty <button class="copy-email"> right after a link (for layout);
 * it gets the icon too.
 */
(function () {
  var s = document.currentScript || {};
  var d = s.dataset || {};
  var SVG = '<svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2" ' +
    'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">';
  var ICON = SVG + '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>';
  var CHECK = SVG + '<path d="M20 6 9 17l-5-5"/></svg>';
  var SELECT = d.select || 'a[href^="mailto:"], a[href^="MAILTO:"]';

  var css = document.createElement('style');
  css.textContent =
    ':where(.copy-email){display:inline-flex;align-items:center;justify-content:center;margin:0 0 0 .3em;padding:.15em;' +
    'border:0;border-radius:4px;background:none;color:inherit;font:inherit;line-height:1;opacity:.4;cursor:pointer;' +
    'vertical-align:-.15em;transition:opacity .15s}' +
    ':where(.copy-email) svg{width:.95em;height:.95em;display:block}' +
    ':where(.copy-email):hover,:where(.copy-email):focus-visible,:where(.copy-email.done){opacity:.9}';
  document.head.appendChild(css);

  function address(a) {
    var h = a.getAttribute('href') || '';
    if (!/^mailto:/i.test(h)) return '';
    try { h = decodeURIComponent(h.slice(7).split('?')[0]); } catch (e) { h = h.slice(7).split('?')[0]; }
    return h.indexOf('@') > 0 ? h : '';
  }

  function copy(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).catch(function () { return fallback(text); });
    }
    return fallback(text);
  }

  function fallback(text) {
    return new Promise(function (ok, fail) {
      var t = document.createElement('textarea');
      t.value = text;
      t.setAttribute('readonly', '');
      t.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
      document.body.appendChild(t);
      t.select();
      try { document.execCommand('copy') ? ok() : fail(); } catch (e) { fail(e); }
      document.body.removeChild(t);
    });
  }

  function add(a) {
    if (a.dataset.copyEmail || a.closest('[data-no-copy]')) return;
    var email = address(a);
    if (!email) return;
    a.dataset.copyEmail = '1';
    // A page can place its own <button class="copy-email"> right after the link.
    var b = a.nextElementSibling;
    var own = b && b.tagName === 'BUTTON' && b.classList.contains('copy-email');
    if (!own) {
      b = document.createElement('button');
      b.type = 'button';
      b.className = 'copy-email';
    }
    b.innerHTML = ICON;
    b.title = 'Copy email address';
    b.setAttribute('aria-label', 'Copy email address ' + email);
    b.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      copy(email).then(function () {
        b.innerHTML = CHECK;
        b.title = 'Copied';
        b.classList.add('done');
        clearTimeout(b._t);
        b._t = setTimeout(function () { b.innerHTML = ICON; b.title = 'Copy email address'; b.classList.remove('done'); }, 1600);
      }, function () {
        // Clipboard blocked: show the address so it can be copied by hand.
        b.title = email;
        window.prompt('Email address', email);
      });
    });
    if (!own) a.insertAdjacentElement('afterend', b);
  }

  function scan() {
    document.querySelectorAll(SELECT).forEach(add);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', scan);
  else scan();
  // Pages that build email links later (menus, revealed addresses) get buttons too.
  var queued = false;
  new MutationObserver(function () {
    if (queued) return;
    queued = true;
    requestAnimationFrame(function () { queued = false; scan(); });
  }).observe(document.documentElement, {
    childList: true, subtree: true, attributes: true, attributeFilter: ['href']
  });
})();
