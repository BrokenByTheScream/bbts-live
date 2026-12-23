/* BBTS SCHEDULE ADMIN / UPDATES tab v1.0
 * Place at admin/updates-admin.js and load after existing admin script:
 * <script src="updates-admin.js?v=1"></script>
 * Uses existing WORKER URL and ADMIN PASSWORD inputs (never stores password).
 * Calls independent /api/updates endpoint; other editor state is untouched.
 */
(() => {
  'use strict';
  if (window.__bbtsUpdatesAdmin) return;
  const tabs = document.querySelector('.tabs');
  const basePublishButton = document.getElementById('publishWeb');
  const connectionButton = document.getElementById('webConnect');
  if (!tabs || !basePublishButton || !connectionButton) return;
  window.__bbtsUpdatesAdmin = true;

  const css = document.createElement('style');
  css.textContent = `
  #updatesView .updates-toolbar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:8px 0 14px}
  #updatesView .updates-list{display:grid;gap:9px}
  #updatesView .updates-item{padding:12px;border:1px solid rgba(255,255,255,.12);border-radius:5px;background:rgba(255,255,255,.025)}
  #updatesView .updates-item-header{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}
  #updatesView .updates-item-title{display:block;margin:8px 0 2px;color:#fff;font-size:13px;font-weight:700}
  #updatesView .updates-item-desc{white-space:pre-wrap;font-size:11px;color:#bfc0c8;line-height:1.6;margin:5px 0 0}
  #updatesView .updates-mini{font-size:10px;color:#a9abb5}
  #updatesView .updates-tag{font-size:10px;border:1px solid rgba(255,255,255,.23);padding:3px 7px;border-radius:50px}
  #updatesView .updates-tag.off{color:#a9abb5}
  #updatesView .updates-tag.on{color:#7fe1aa;border-color:rgba(127,225,170,.45)}
  #updatesView .updates-actions{display:flex;gap:7px}
  #updatesView .updates-actions button{min-height:35px;padding:0 11px}
  #updatesView .updates-form{border:1px solid rgba(255,49,95,.45);background:rgba(255,49,95,.025);padding:13px;margin:10px 0 14px;border-radius:5px}
  #updatesView .updates-form label{display:block;font-size:10px;color:#c7c9d1;margin-bottom:12px}
  #updatesView .updates-form input,#updatesView .updates-form textarea{display:block;margin-top:5px;width:100%;box-sizing:border-box}
  #updatesView .updates-form textarea{min-height:100px;resize:vertical;line-height:1.55}
  #updatesView .updates-form .updates-checkbox{display:flex;align-items:center;gap:8px}
  #updatesView .updates-form .updates-checkbox input{width:auto;margin:0}
  #updatesView .updates-form-actions{display:flex;gap:7px;flex-wrap:wrap}
  #updatesView .updates-message{margin:8px 0 12px;min-height:20px;white-space:pre-wrap;font-size:11px;color:#b7bac3;line-height:1.6}
  #updatesView .updates-message.error{color:#ff8ca5}
  #updatesView .updates-message.ok{color:#76dfa3}
  #updatesView .updates-message.warn{color:#ffd084}
  @media(max-width:700px){#updatesView .updates-item-header{align-items:start}#updatesView .updates-actions{width:100%}}
  `;
  document.head.appendChild(css);

  const tab = document.createElement('button');
  tab.type = 'button';
  tab.dataset.tab = 'updates';
  tab.textContent = 'UPDATES';
  tabs.appendChild(tab);

  const panel = document.createElement('section');
  panel.className = 'panel view';
  panel.id = 'updatesView';
  panel.innerHTML = `
    <h2 style="margin:4px 0 8px;font-size:17px">LIVE HUB / UPDATE MEMO</h2>
    <div class="notice">LIVE HUBの「ALL SCHEDULE」に表示される小さな更新履歴を管理します。<br>
    変更はこのタブで編集したあと、画面最下部の<b>「Webへ公開」</b>から保存してください。
    公演や予約公開の変更とは独立して保存します。表示OFFの文章も公開JSONには残るため、機密情報は入力しないでください。</div>
    <div class="updates-toolbar">
      <button type="button" class="primary" id="updatesAdd">＋ UPDATE追加</button>
      <button type="button" id="updatesReload">最新を取得</button>
      <span id="updatesDirty" class="updates-mini"></span>
    </div>
    <div id="updatesMessage" class="updates-message" role="status" aria-live="polite">UPDATESを開くと最新版を取得します。</div>
    <form id="updatesForm" class="updates-form" hidden>
      <h3 style="margin:0 0 12px;font-size:14px" id="updatesFormTitle">UPDATES</h3>
      <label>DATE（更新日）<input type="date" id="updatesDate" required></label>
      <label>英語タイトル（1行）<input type="text" maxlength="180" id="updatesTitle" placeholder="e.g. Share individual shows via LINE and X" required></label>
      <label>詳細（英語 / 任意）<textarea id="updatesDetail" maxlength="1200" placeholder="Explain the update briefly."></textarea></label>
      <label class="updates-checkbox"><input type="checkbox" id="updatesVisible" checked>LIVE HUBに表示する</label>
      <div class="updates-form-actions">
        <button type="submit" class="primary">編集内容を確定（まだ公開されません）</button>
        <button type="button" id="updatesCancel">キャンセル</button>
      </div>
    </form>
    <div id="updatesList" class="updates-list"></div>
  `;
  // Insert among standard views, before the footer publication area.
  const publicView = document.getElementById('publicView');
  if (publicView) publicView.insertAdjacentElement('beforebegin', panel);
  else tabs.insertAdjacentElement('afterend', panel);

  const el = id => document.getElementById(id);
  let entries = [];
  let revision = null;
  let snapshot = '[]';
  let loaded = false;
  let busy = false;
  let editingId = null;

  function notify(message, kind) {
    const msg = el('updatesMessage');
    msg.textContent = message;
    msg.className = 'updates-message' + (kind ? ' ' + kind : '');
  }
  function isDirty() { return JSON.stringify(entries) !== snapshot; }
  function updateDirtyIndicator() {
    el('updatesDirty').textContent = isDirty() ? '● 未公開の変更があります' : (loaded ? '保存済み' : '未読込');
  }
  function connection() {
    const base = String(el('webApiBase')?.value || '').trim().replace(/\/+$/, '');
    const password = String(el('webPassword')?.value || '');
    if (!/^https:\/\/[a-z0-9.-]+(?::\d+)?$/i.test(base)) throw new Error('CLOUD CONNECTIONにWorkerのHTTPS URLを入力してください。');
    if (!password) throw new Error('CLOUD CONNECTIONにADMIN PASSWORDを入力してください。');
    return { base, password };
  }
  async function api(path, method = 'GET', body) {
    const { base, password } = connection();
    const response = await fetch(base + path, {
      method,
      headers: { 'Content-Type': 'application/json', 'X-Admin-Password': password },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      cache: 'no-store'
    });
    let data;
    try { data = await response.json(); } catch (_) { throw new Error('WorkerがJSONを返しません。新しいWorkerをDeployしたか確認してください。'); }
    if (!response.ok || !data.ok) throw new Error((data.error || 'API error') + ` (HTTP ${response.status})`);
    return data;
  }
  function safeId() {
    if (window.crypto?.randomUUID) return window.crypto.randomUUID();
    return 'u-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 11);
  }
  function makeButton(text, className, callback) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = text;
    if (className) b.className = className;
    b.onclick = callback;
    return b;
  }
  function make(tag, cls, val) {
    const x = document.createElement(tag);
    if (cls) x.className = cls;
    if (val !== undefined) x.textContent = val;
    return x;
  }
  function render() {
    const root = el('updatesList');
    root.replaceChildren();
    const sorted = entries.slice().sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
    if (!sorted.length) root.appendChild(make('div', 'empty', '更新履歴はまだありません。「＋ UPDATE追加」で作成してください。'));
    sorted.forEach(item => {
      const card = make('article', 'updates-item');
      const header = make('div', 'updates-item-header');
      const left = make('div');
      left.append(make('span', 'updates-mini', item.date), make('span', 'updates-tag ' + (item.visible ? 'on' : 'off'), item.visible ? '表示ON' : '表示OFF'));
      const buttons = make('div', 'updates-actions');
      buttons.append(makeButton('編集', '', () => edit(item.id)), makeButton('削除', 'danger', () => remove(item.id)));
      header.append(left, buttons);
      card.append(header, make('strong', 'updates-item-title', item.title));
      if (item.detail) card.append(make('p', 'updates-item-desc', item.detail));
      root.appendChild(card);
    });
    updateDirtyIndicator();
  }
  async function load(force = false) {
    if (busy || (loaded && !force)) return;
    if (force && isDirty() && !confirm('未公開のUPDATES変更は失われます。再取得しますか？')) return;
    busy = true;
    notify('UPDATESの最新版を取得しています…');
    try {
      const data = await api('/api/updates');
      if (!Array.isArray(data.updates)) throw new Error('WorkerからのUPDATESデータが不正です。');
      entries = data.updates;
      revision = data.sha || null;
      snapshot = JSON.stringify(entries);
      loaded = true;
      el('updatesForm').hidden = true;
      editingId = null;
      render();
      notify('取得完了：' + entries.length + '件。編集後は「Webへ公開」で保存してください。', 'ok');
    } catch (err) {
      notify(err.message, 'error');
    } finally { busy = false; }
  }
  function editor(openId) {
    if (!loaded) { notify('先に最新版を取得してください。', 'warn'); return; }
    editingId = openId || null;
    const item = editingId ? entries.find(e => e.id === editingId) : null;
    if (editingId && !item) return;
    el('updatesFormTitle').textContent = item ? 'UPDATE編集' : 'UPDATE追加';
    el('updatesDate').value = item?.date || new Date().toLocaleDateString('sv-SE');
    el('updatesTitle').value = item?.title || '';
    el('updatesDetail').value = item?.detail || '';
    el('updatesVisible').checked = item ? item.visible !== false : true;
    el('updatesForm').hidden = false;
    el('updatesTitle').focus();
    el('updatesForm').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  function edit(id) { editor(id); }
  function remove(id) {
    const entry = entries.find(x => x.id === id);
    if (!entry || !confirm('「' + entry.title + '」を削除しますか？公開への反映は「Webへ公開」後です。')) return;
    entries = entries.filter(x => x.id !== id);
    el('updatesForm').hidden = true;
    editingId = null;
    render();
    notify('削除を予約しました。「Webへ公開」で反映されます。', 'warn');
  }
  el('updatesForm').onsubmit = ev => {
    ev.preventDefault();
    const date = el('updatesDate').value;
    const title = el('updatesTitle').value.trim();
    const detail = el('updatesDetail').value.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !title || title.length > 180 || detail.length > 1200) {
      notify('日付とタイトルを確認してください。', 'error'); return;
    }
    const item = { id: editingId || safeId(), date, title, detail, visible: el('updatesVisible').checked };
    if (editingId) entries = entries.map(e => e.id === editingId ? item : e);
    else entries.push(item);
    el('updatesForm').hidden = true;
    editingId = null;
    render();
    notify('編集を確定しました。まだ公開されていません。「Webへ公開」で反映してください。', 'warn');
  };
  el('updatesCancel').onclick = () => { el('updatesForm').hidden = true; editingId = null; };
  el('updatesAdd').onclick = () => editor(null);
  el('updatesReload').onclick = () => load(true);

  tab.onclick = () => {
    tabs.querySelectorAll('[data-tab]').forEach(x => x.classList.toggle('active', x === tab));
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    panel.classList.add('active');
    load();
  };

  // Reuse the existing bottom "Webへ公開" button only while this tab is active.
  // For all other tabs, preserve the original handler without modification.
  const originalPublish = basePublishButton.onclick;
  async function publish() {
    if (busy) return;
    if (!loaded) { notify('先に最新版を取得してください。', 'error'); return; }
    if (!el('updatesForm').hidden) { notify('編集フォームを確定またはキャンセルしてください。', 'warn'); return; }
    if (!isDirty()) { notify('公開する変更はありません。', 'ok'); return; }
    if (entries.length > 100) { notify('UPDATESは最大100件です。', 'error'); return; }
    if (!confirm(`UPDATESの変更 ${entries.length}件をGitHubへ公開します。\n\nこの操作はUPDATESだけを保存します。ほかのタブの編集は別途公開が必要です。続けますか？`)) return;
    busy = true;
    basePublishButton.disabled = true;
    connectionButton.disabled = true;
    notify('UPDATESを公開しています…');
    try {
      const data = await api('/api/updates', 'PUT', { updates: entries, expectedSha: revision });
      revision = data.sha || null;
      snapshot = JSON.stringify(entries);
      render();
      notify('UPDATESを公開しました。LIVE HUBへの反映には少し時間がかかる場合があります。', 'ok');
    } catch (err) {
      notify('公開できませんでした：' + err.message + '。409の場合は差分を確認して再取得してください。', 'error');
    } finally {
      busy = false;
      basePublishButton.disabled = false;
      connectionButton.disabled = false;
    }
  }
  basePublishButton.onclick = function (ev) {
    if (panel.classList.contains('active')) return publish();
    if (typeof originalPublish === 'function') return originalPublish.call(this, ev);
  };
  window.addEventListener('beforeunload', event => {
    if (!isDirty()) return;
    event.preventDefault();
    event.returnValue = '';
  });
})();
