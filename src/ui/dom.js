// Tiny DOM helpers + accessible modal dialogs.
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const stack = [];
export function modalOpen() { return stack.length > 0; }

/** Open a modal dialog. Returns { el, body, close }. Escape or the close button closes it. */
export function openModal({ title, content, wide = false, className = '', onClose, labelledIcon = '' }) {
  const root = document.getElementById('modal-root');
  const prevFocus = document.activeElement;
  const id = 'm' + Math.random().toString(36).slice(2, 8);
  const body = h('div', { class: 'modal-body' });
  const close = () => {
    const i = stack.indexOf(api); if (i >= 0) stack.splice(i, 1);
    wrap.remove(); document.removeEventListener('keydown', onKey, true);
    if (onClose) onClose();
    if (prevFocus && prevFocus.focus) prevFocus.focus();
  };
  const onKey = (e) => {
    if (e.key === 'Escape' && stack[stack.length - 1] === api) { e.stopPropagation(); close(); }
    if (e.key === 'Tab' && stack[stack.length - 1] === api) {
      const f = [...dlg.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter(x => !x.disabled && x.offsetParent !== null);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
  };
  const closeBtn = h('button', { class: 'icon-btn close', 'aria-label': 'Close', onclick: close }, '✕');
  const dlg = h('div', { class: `modal ${wide ? 'wide' : ''} ${className}`, role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': id },
    h('div', { class: 'modal-head' }, h('h2', { id }, labelledIcon, title), closeBtn), body);
  const wrap = h('div', { class: 'modal-wrap', onmousedown: (e) => { if (e.target === wrap) close(); } }, dlg);
  if (content) body.append(content);
  root.append(wrap);
  document.addEventListener('keydown', onKey, true);
  const api = { el: dlg, body, close };
  stack.push(api);
  setTimeout(() => closeBtn.focus(), 30);
  if (document.pointerLockElement) document.exitPointerLock();
  return api;
}

export function toast(msg, kind = 'info', ms = 4200) {
  const box = document.getElementById('toasts');
  const t = h('div', { class: `toast ${kind}`, role: kind === 'warn' ? 'alert' : 'status' }, h('span', { class: 'toast-msg' }, msg),
    h('button', { class: 'toast-x', 'aria-label': 'Dismiss notification', onclick: () => t.remove() }, '×'));
  box.append(t);
  setTimeout(() => t.classList.add('out'), ms);
  setTimeout(() => t.remove(), ms + 500);
  while (box.children.length > 4) box.firstChild.remove();
}

// ---- autosave for text boxes: short debounce, plus save on blur and when the page is closed or reloaded
const PENDING_SAVES = new Set();
if (typeof window !== 'undefined') window.addEventListener('pagehide', () => [...PENDING_SAVES].forEach(f => f()));
export function autosave(ta, save, ms = 300, onInput = null) {
  let t; const flush = () => { clearTimeout(t); if (PENDING_SAVES.delete(flush)) save(ta.value); };
  ta.addEventListener('input', () => { onInput && onInput(); clearTimeout(t); PENDING_SAVES.add(flush); t = setTimeout(flush, ms); });
  ta.addEventListener('blur', flush);
  return flush;
}
