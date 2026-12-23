/* BBTS LIVE HUB / Per-show sharing v1.0
   Add <script src="share.js?v=1"></script> AFTER the original site script.
   Works without modifying events.json, the schedule editor, or Cloudflare Worker.
*/
(() => {
  'use strict';
  if (window.__bbtsLiveHubSharingInstalled) return;

  const detailDialog = document.getElementById('detailDialog');
  const modalHead = detailDialog && detailDialog.querySelector('.modal-head');
  const closeButton = document.getElementById('closeBtn');
  if (!detailDialog || !modalHead || !closeButton || typeof window.openEvent !== 'function') {
    console.warn('BBTS SHARE: detail window was not found. Load share.js after the main script.');
    return;
  }
  window.__bbtsLiveHubSharingInstalled = true;

  // Hash a show's existing date/city/venue/title into a compact link key.
  // Future records may use an explicit `shareId` for a permanent, editable identifier.
  function showKey(event) {
    const persistent = String(event.shareId || '').trim();
    if (/^[A-Za-z0-9_-]{3,100}$/.test(persistent)) return persistent;
    const data = [event.date, event.city, event.venue, event.title]
      .map(value => String(value || '').trim().normalize('NFKC').toUpperCase())
      .join('\u001f');
    let hash = 2166136261;
    for (let i = 0; i < data.length; i++) {
      hash ^= data.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const datePart = String(event.date || 'show').replace(/[^0-9a-z]/gi, '').slice(0, 18);
    return datePart + '-' + (hash >>> 0).toString(36);
  }

  function showURL(event) {
    const base = window.location.origin === 'null'
      ? 'https://brokenbythescream.github.io'
      : window.location.origin;
    const path = window.location.origin === 'null' ? '/bbts-live/' : window.location.pathname;
    const url = new URL(path, base);
    url.searchParams.set('show', showKey(event));
    return url.href;
  }

  function showText(event) {
    const date = String(event.date || '').replace(/-/g, '.');
    return [
      'Broken By The Scream',
      [date, event.city].filter(Boolean).join(' / '),
      event.title || '',
      event.venue || '',
      showURL(event)
    ].filter(Boolean).join('\n');
  }

  function xText(event) {
    const date = String(event.date || '').replace(/-/g, '.');
    const title = String(event.title || '').slice(0, 110);
    return [
      'Broken By The Scream',
      [date, event.city].filter(Boolean).join(' / '),
      title,
      event.venue || '',
      '#BBTS #BrokenByTheScream'
    ].filter(Boolean).join('\n');
  }

  const style = document.createElement('style');
  style.id = 'bbts-share-style';
  style.textContent = `
    .bbts-share-head-actions{display:flex;align-items:center;gap:8px;flex-shrink:0}
    .bbts-share-icon{display:flex;align-items:center;justify-content:center;width:38px;height:38px;padding:0;
      border:1px solid rgba(255,255,255,.24);border-radius:50%;background:transparent;color:#fff;cursor:pointer}
    .bbts-share-icon:hover,.bbts-share-icon:focus-visible{background:rgba(255,49,95,.13);border-color:#ff315f}
    .bbts-share-icon svg{width:17px;height:17px;pointer-events:none}
    #detailDialog .modal-head>div:first-child{min-width:0;flex:1}
    #bbtsShareDialog{box-sizing:border-box;width:min(425px,calc(100vw - 24px));max-width:none;
      max-height:calc(100dvh - 24px);padding:22px;border:1px solid #363943;border-radius:16px;
      background:#101116;color:#fff;box-shadow:0 18px 60px rgba(0,0,0,.75);overflow:auto}
    #bbtsShareDialog::backdrop{background:rgba(0,0,0,.68)}
    #bbtsShareDialog .bbts-share-top{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:8px}
    #bbtsShareDialog .bbts-share-title{font-size:13px;letter-spacing:.12em;font-weight:800}
    #bbtsShareDialog .bbts-share-close{width:30px;height:30px;border:1px solid #3b3e48;
      border-radius:50%;background:transparent;color:#fff;font-size:18px;cursor:pointer}
    #bbtsShareDialog .bbts-share-event{margin:0 0 18px;color:#a7aab4;font-size:12px;line-height:1.6;overflow-wrap:anywhere}
    #bbtsShareDialog .bbts-share-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:7px}
    #bbtsShareDialog .bbts-share-option{display:flex;flex-direction:column;align-items:center;gap:10px;
      min-width:0;min-height:89px;padding:12px 4px;border:1px solid #363943;border-radius:9px;
      background:#191b23;color:#fff;text-decoration:none;cursor:pointer;font:700 11px/1.4 system-ui,sans-serif}
    #bbtsShareDialog .bbts-share-option:hover,#bbtsShareDialog .bbts-share-option:focus-visible{
      border-color:#ff315f;background:#22212a}
    #bbtsShareDialog .bbts-share-symbol{display:flex;align-items:center;justify-content:center;
      width:29px;height:29px;border-radius:50%;font-size:17px;font-weight:800}
    #bbtsShareDialog .bbts-share-line{background:#06c755;color:#fff;font-size:10px}
    #bbtsShareDialog .bbts-share-status{min-height:17px;margin-top:12px;color:#9ce7ba;font-size:11px;text-align:center}
    @media(max-width:700px){
      #detailDialog .modal-head{gap:10px}
      #detailDialog .modal-head h2{font-size:clamp(22px,6.3vw,36px);overflow-wrap:anywhere}
      #bbtsShareDialog{margin:auto 0 0;width:100%;max-height:min(75dvh,480px);
        border-radius:18px 18px 0 0;border-bottom:0;padding:20px 15px max(22px,env(safe-area-inset-bottom))}
    }
  `;
  document.head.appendChild(style);

  // One compact icon in the existing header; no additional block in the event details.
  const controls = document.createElement('div');
  controls.className = 'bbts-share-head-actions';
  const shareIcon = document.createElement('button');
  shareIcon.type = 'button';
  shareIcon.className = 'bbts-share-icon';
  shareIcon.setAttribute('aria-label', 'この公演を共有');
  shareIcon.setAttribute('title', 'SHARE THIS SHOW');
  shareIcon.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.7 10.7 6.6-4.4M8.7 13.3l6.6 4.4"/></svg>`;
  modalHead.insertBefore(controls, closeButton);
  controls.append(shareIcon, closeButton);

  const menu = document.createElement('dialog');
  menu.id = 'bbtsShareDialog';
  menu.setAttribute('aria-label', 'Share this show');
  menu.innerHTML = `
    <div class="bbts-share-top"><strong class="bbts-share-title">SHARE THIS SHOW</strong>
      <button class="bbts-share-close" type="button" aria-label="閉じる">×</button></div>
    <p class="bbts-share-event" id="bbtsShareEventName"></p>
    <div class="bbts-share-grid">
      <a class="bbts-share-option" id="bbtsShareLine" target="_blank" rel="noopener noreferrer" href="#">
        <span class="bbts-share-symbol bbts-share-line">LINE</span><span>LINE</span></a>
      <a class="bbts-share-option" id="bbtsShareX" target="_blank" rel="noopener noreferrer" href="#">
        <span class="bbts-share-symbol">𝕏</span><span>POST TO X</span></a>
      <button type="button" class="bbts-share-option" id="bbtsShareNative">
        <span class="bbts-share-symbol">↗</span><span>SHARE</span></button>
      <button type="button" class="bbts-share-option" id="bbtsShareCopy">
        <span class="bbts-share-symbol">🔗</span><span>COPY LINK</span></button>
    </div>
    <div id="bbtsShareStatus" class="bbts-share-status" role="status" aria-live="polite"></div>`;
  document.body.appendChild(menu);

  const lineLink = document.getElementById('bbtsShareLine');
  const xLink = document.getElementById('bbtsShareX');
  const status = document.getElementById('bbtsShareStatus');
  let currentEvent = null;

  function prepareMenu(event) {
    currentEvent = event;
    document.getElementById('bbtsShareEventName').textContent =
      [event.date, event.city, event.title].filter(Boolean).join(' / ');
    lineLink.href = 'https://line.me/R/share?text=' + encodeURIComponent(showText(event));
    xLink.href = 'https://twitter.com/intent/tweet?' +
      new URLSearchParams({ text: xText(event), url: showURL(event) }).toString();
    status.textContent = '';
  }

  shareIcon.addEventListener('click', () => {
    if (!currentEvent) return;
    prepareMenu(currentEvent);
    if (!menu.open) menu.showModal();
  });
  menu.querySelector('.bbts-share-close').addEventListener('click', () => menu.close());
  menu.addEventListener('click', event => { if (event.target === menu) menu.close(); });

  async function copyLink() {
    if (!currentEvent) return;
    const link = showURL(currentEvent);
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(link);
      } else {
        const field = document.createElement('textarea');
        field.value = link;
        field.style.cssText = 'position:fixed;left:-9999px;top:0;';
        document.body.appendChild(field);
        field.select();
        const ok = document.execCommand('copy');
        field.remove();
        if (!ok) throw new Error('copy failed');
      }
      status.textContent = '公演専用URLをコピーしました';
    } catch (_) {
      status.textContent = 'コピーできませんでした。ブラウザの共有機能をお試しください。';
    }
  }
  document.getElementById('bbtsShareCopy').addEventListener('click', copyLink);
  document.getElementById('bbtsShareNative').addEventListener('click', async () => {
    if (!currentEvent) return;
    if (typeof navigator.share !== 'function') { await copyLink(); return; }
    try {
      await navigator.share({
        title: 'Broken By The Scream — ' + String(currentEvent.title || 'LIVE'),
        text: [currentEvent.date, currentEvent.city, currentEvent.venue].filter(Boolean).join(' / '),
        url: showURL(currentEvent)
      });
      if (menu.open) menu.close();
    } catch (error) {
      if (!error || error.name !== 'AbortError') status.textContent = '共有できませんでした。COPY LINKをご利用ください。';
    }
  });

  // Hook into all current entry points (schedule, special shows, next show, past shows).
  const originalOpenEvent = window.openEvent;
  window.openEvent = function shareAwareOpenEvent(event) {
    currentEvent = event;
    return originalOpenEvent.apply(this, arguments);
  };

  // Visiting a shared link opens ONLY an event that the public site considers visible.
  const requestedShow = new URLSearchParams(window.location.search).get('show');
  if (requestedShow) {
    let checks = 0;
    const timer = window.setInterval(() => {
      checks++;
      if (typeof events === 'undefined' || !Array.isArray(events) || !events.length) {
        if (checks >= 120) clearInterval(timer);
        return;
      }
      clearInterval(timer);
      const allowed = (typeof publicEvents === 'function') ? publicEvents() : [];
      const match = allowed.find(event => showKey(event) === requestedShow);
      if (match && !detailDialog.open) window.openEvent(match);
    }, 150);
  }
})();
