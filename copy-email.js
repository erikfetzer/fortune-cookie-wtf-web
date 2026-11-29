/*
 * Adds a small "Copy" button after every email link, for browsers that have no
 * mail app set up (where tapping a mailto: link does nothing). The link itself
 * still works as before.
 *
 * Options on the <script> tag:
 *   data-label="Copy"         button text after a link that shows the address
 *   data-label-email="Copy email"  button text after a link that doesn't (e.g. "Contact")
 *   data-done="Copied"        text shown for a moment after copying
 *   data-select="a[...]"      which links get a button (default: every mailto link)
 * A link inside [data-no-copy] is skipped. Style it with .copy-email / .copy-email.done.
 * A page may put its own <button class="copy-email"> right after a link; it is used as is.
 */
(function () {
  var s = document.currentScript || {};
  var d = s.dataset || {};
  var LABEL = d.label || 'Copy';
  var LABEL_EMAIL = d.labelEmail || 'Copy email';
  var DONE = d.done || 'Copied';
  var SELECT = d.select || 'a[href^="mailto:"], a[href^="MAILTO:"]';

  var css = document.createElement('style');
  css.textContent =
    ':where(.copy-email){font:inherit;font-size:.72em;line-height:1.3;letter-spacing:.02em;' +
    'margin:0 0 0 .5em;padding:.15em .6em;border:1px solid currentColor;border-radius:999px;' +
    'background:transparent;color:inherit;opacity:.7;cursor:pointer;vertical-align:middle;white-space:nowrap}' +
    ':where(.copy-email):hover,:where(.copy-email):focus-visible{opacity:1}' +
    ':where(.copy-email.done){opacity:1}';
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
      b.textContent = a.textContent.indexOf('@') >= 0 ? LABEL : LABEL_EMAIL;
    }
    var label = b.textContent;
    b.title = 'Copy ' + email;
    b.setAttribute('aria-label', 'Copy email address ' + email);
    b.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      copy(email).then(function () {
        b.textContent = DONE;
        b.classList.add('done');
      }, function () {
        b.textContent = email;
      }).then(function () {
        clearTimeout(b._t);
        b._t = setTimeout(function () { b.textContent = label; b.classList.remove('done'); }, 1800);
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
