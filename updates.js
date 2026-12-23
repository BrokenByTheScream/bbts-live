/* Broken By The Scream LIVE HUB — Updates memo v1.0
 * Put at site root and include <script src="updates.js?v=1"></script> just before </body>.
 * Reads updates.json only. No access to backstage or scheduled events.
 */
(() => {
  'use strict';
  if (window.__bbtsUpdatesMemo) return;
  window.__bbtsUpdatesMemo = true;
  const schedule = document.getElementById('schedule');
  const sectionHead = schedule && schedule.querySelector('.section-head');
  if (!sectionHead) return;

  const style = document.createElement('style');
  style.textContent = `
  .hub-update-memo{margin:-10px 0 20px;border:1px solid rgba(255,255,255,.12);border-radius:5px;background:rgba(255,255,255,.025);color:#c8cad1}
  .hub-update-memo>summary{display:flex;align-items:center;gap:10px;min-height:42px;padding:9px 12px;list-style:none;cursor:pointer;font-size:11px;line-height:1.65}
  .hub-update-memo>summary::-webkit-details-marker{display:none}
  .hub-update-memo>summary:focus-visible{outline:2px solid #ff315f;outline-offset:2px}
  .hub-update-label{font-size:9px;letter-spacing:.13em;font-weight:700;color:#ff8eaa;border:1px solid rgba(255,49,95,.45);border-radius:2px;padding:2px 7px;flex-shrink:0}
  .hub-update-date{font-size:10px;letter-spacing:.04em;color:#989aa4;white-space:nowrap;flex-shrink:0}
  .hub-update-title{flex:1;min-width:0;color:#ececf1;font-size:11px;letter-spacing:.01em}
  .hub-update-toggle{font-size:19px;line-height:1;color:#a4a6ae;transition:transform .15s ease;flex-shrink:0}
  .hub-update-memo[open] .hub-update-toggle{transform:rotate(45deg)}
  .hub-update-details{border-top:1px solid rgba(255,255,255,.09);padding:12px 13px 15px;color:#bec0c9;font-size:11px;line-height:1.75}
  .hub-update-description{margin:0;white-space:pre-wrap}
  .hub-update-history-title{margin:13px 0 5px;font-size:9px;letter-spacing:.14em;color:#9da0a9}
  .hub-update-history-entry{display:flex;gap:12px;padding:7px 0;border-top:1px solid rgba(255,255,255,.06)}
  .hub-update-history-entry time{min-width:80px;white-space:nowrap;color:#a0a2ac;font-size:10px}
  .hub-update-history-entry strong{display:block;font-size:10px;font-weight:500;color:#e9e9ef}
  .hub-update-history-entry p{margin:3px 0 0;font-size:10px;white-space:pre-wrap;color:#b0b2bb}
  @media(max-width:700px){.hub-update-memo{margin:-12px 0 18px}.hub-update-memo>summary{gap:8px;flex-wrap:wrap;padding:9px 10px}.hub-update-title{flex-basis:calc(100% - 162px)}.hub-update-details{padding:10px 11px}}
  `;
  document.head.appendChild(style);

  function make(tag, className, content) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (content != null) el.textContent = content;
    return el;
  }
  function validDate(value) {
    return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
  }
  function dateLabel(s) { return s.replace(/-/g, '.'); }
  function render(items) {
    const visible = items.filter(e => e && e.visible !== false && validDate(e.date) && typeof e.title === 'string' && e.title.trim());
    visible.sort((a, b) => b.date.localeCompare(a.date) || String(b.id || '').localeCompare(String(a.id || '')));
    if (!visible.length) return;
    const latest = visible[0];
    const root = make('details', 'hub-update-memo');
    root.id = 'hubUpdates';
    const summary = make('summary');
    const label = make('span', 'hub-update-label', 'UPDATE');
    const date = make('time', 'hub-update-date', dateLabel(latest.date));
    date.dateTime = latest.date;
    const title = make('span', 'hub-update-title', latest.title);
    const toggle = make('span', 'hub-update-toggle', '+');
    toggle.setAttribute('aria-hidden', 'true');
    summary.append(label, date, title, toggle);
    const details = make('div', 'hub-update-details');
    if (latest.detail) details.appendChild(make('p', 'hub-update-description', latest.detail));
    if (visible.length > 1) {
      details.appendChild(make('div', 'hub-update-history-title', 'UPDATE HISTORY'));
      for (const item of visible.slice(1)) {
        const entry = make('div', 'hub-update-history-entry');
        const when = make('time', '', dateLabel(item.date));
        when.dateTime = item.date;
        const body = make('div');
        body.appendChild(make('strong', '', item.title));
        if (item.detail) body.appendChild(make('p', '', item.detail));
        entry.append(when, body);
        details.appendChild(entry);
      }
    }
    root.append(summary, details);
    sectionHead.insertAdjacentElement('afterend', root);
  }
  async function init() {
    try {
      const res = await fetch(`updates.json?v=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) return; // First setup can be empty.
      const list = await res.json();
      if (Array.isArray(list)) render(list);
    } catch (e) {
      console.warn('BBTS LIVE HUB: Could not load updates memo.', e);
    }
  }
  init();
})();
