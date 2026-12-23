import {
  ORDER_STAGES,
  initTailorAuthListener,
  signUpTailor,
  signInTailor,
  signOutTailor,
  saveTailorWorkshopProfile,
  fetchTailorOrders,
  updateOrderProgress
} from './tailorService.js';

let authMode = 'login';
let activeTailor = null;
let activeScope = 'all';
let activeStageFilter = 'ALL';
let ordersCache = [];

function showToast(msg) {
  const el = document.getElementById('tlr-toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.remove('show'), 2800);
}

function showScreen(isAuthed) {
  document.getElementById('tailor-auth-screen').classList.toggle('active', !isAuthed);
  document.getElementById('tailor-dash-screen').classList.toggle('active', isAuthed);
}

function setAuthMode(mode) {
  authMode = mode;
  document.getElementById('tlr-tab-login').classList.toggle('active', mode === 'login');
  document.getElementById('tlr-tab-signup').classList.toggle('active', mode === 'signup');
  document.getElementById('tlr-signup-fields').style.display = mode === 'signup' ? 'flex' : 'none';
  document.getElementById('tlr-auth-heading').textContent =
    mode === 'signup' ? 'Register Tailor Workshop' : 'Tailor Workshop Sign In';
  document.getElementById('tlr-auth-sub').textContent =
    mode === 'signup'
      ? 'Create your atelier workshop profile to receive custom 3D garment orders.'
      : 'Access your incoming garment orders and stitching pipeline.';
  document.getElementById('tlr-auth-submit').textContent =
    mode === 'signup' ? 'Create Workshop Account →' : 'Sign In to Tailor Workshop →';
  const errBox = document.getElementById('tlr-auth-error');
  errBox.style.display = 'none';
  errBox.textContent = '';
}

function syncTailorHeaderAndProfile(tailor) {
  if (!tailor) return;
  const name = tailor.name || 'Master Tailor';
  const initials = name.split(/\s+/).map(p => p[0]).join('').slice(0, 2).toUpperCase() || 'TL';
  document.getElementById('hdr-tailor-avatar').textContent = initials;
  document.getElementById('hdr-tailor-name').textContent = name;
  document.getElementById('hdr-shop-tag').textContent = `/ ${tailor.shop || 'Workshop'}`;
  document.getElementById('overview-title').textContent = `Welcome, ${name}`;
  document.getElementById('overview-meta').textContent =
    `${tailor.shop || 'Atelier Workshop'} · ${tailor.city || 'Studio'} · Signed in as ${tailor.email}`;

  const availBtn = document.getElementById('btn-toggle-availability');
  const isAvail = tailor.available !== false;
  availBtn.classList.toggle('open', isAvail);
  availBtn.classList.toggle('busy', !isAvail);
  availBtn.textContent = isAvail ? '● Accepting Orders' : '○ Workshop Busy';

  document.getElementById('prof-name').value = tailor.name || '';
  document.getElementById('prof-shop').value = tailor.shop || '';
  document.getElementById('prof-city').value = tailor.city || '';
  document.getElementById('prof-phone').value = tailor.phone || '';
  document.getElementById('prof-category').value = tailor.category || 'Shirts';
  document.getElementById('prof-eta').value = tailor.eta || '4 days';
  document.getElementById('prof-fee').value = tailor.fee || '₹999';
  document.getElementById('prof-specialties').value = (tailor.specialties || []).join(', ');
  document.getElementById('prof-bio').value = tailor.bio || '';
}

function switchTab(tabName) {
  document.querySelectorAll('.nav-btn[data-tab]').forEach(b => {
    b.classList.toggle('active', b.dataset.tab === tabName);
  });
  document.querySelectorAll('.tab-view').forEach(v => {
    v.classList.toggle('active', v.id === `tab-${tabName}`);
  });
}

function printJobSheet(order) {
  const d = order.design || {};
  const m = order.measurements || {};
  const win = window.open('', '_blank', 'width=760,height=900');
  if (!win) {
    showToast('Allow popups to print job sheet');
    return;
  }
  win.document.write(`
    <!doctype html>
    <html>
    <head>
      <title>Tailor Job Sheet #${order.orderId}</title>
      <style>
        body { font-family: Arial, sans-serif; padding: 28px; color: #0f172a; }
        h1 { margin: 0 0 6px; font-size: 20px; }
        .meta { color: #475569; font-size: 13px; margin-bottom: 18px; }
        .grid { display: grid; grid-template-columns: 220px 1fr; gap: 20px; align-items: start; }
        img { width: 220px; height: 220px; object-fit: contain; border: 1px solid #cbd5e1; border-radius: 8px; background: #111827; }
        table { width: 100%; border-collapse: collapse; margin-top: 10px; }
        th, td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: left; font-size: 13px; }
        th { background: #f8fafc; width: 180px; }
      </style>
    </head>
    <body>
      <h1>3D FASHION — TAILOR WORKSHOP JOB SHEET</h1>
      <div class="meta">Order #${order.orderId} · Status: <b>${order.status}</b> · Dispatched: ${order.createdAt || 'Recent'}</div>
      <div class="grid">
        <img src="${d.thumb || ''}" alt="${d.title || 'Garment'}" />
        <table>
          <tr><th>Design Title</th><td>${d.title || 'Custom Garment'}</td></tr>
          <tr><th>Silhouette &amp; Fabric</th><td>${d.garment || '-'} · ${d.fabric || '-'}</td></tr>
          <tr><th>Colour Zones</th><td>Body ${d.colors?.body || '-'} | Sleeves ${d.colors?.sleeves || '-'} | Collar ${d.colors?.collar || '-'} | Trim ${d.colors?.pockets || '-'}</td></tr>
          <tr><th>Tailoring Fit Cut</th><td>${order.fit || 'Regular Classic'}</td></tr>
          <tr><th>Order Pricing (INR)</th><td>${order.pricing?.formattedTotal || order.design?.formattedPrice || '₹1,499'}</td></tr>
          <tr><th>Body Measurements</th><td>Chest: ${m.chest || '-'} cm · Waist: ${m.waist || '-'} cm · Shoulder: ${m.shoulder || '-'} cm · Length: ${m.length || '-'} cm</td></tr>
          <tr><th>Customer Contact</th><td>${order.contact || 'Not provided'}</td></tr>
          <tr><th>Customer Instructions</th><td>${order.notes || 'None'}</td></tr>
          <tr><th>Workshop Note</th><td>${order.tailorNote || 'None'}</td></tr>
        </table>
      </div>
      <script>window.onload = () => window.print();<\/script>
    </body>
    </html>
  `);
  win.document.close();
}

function renderOrderCardHtml(o) {
  const d = o.design || {};
  const m = o.measurements || {};
  const sIdx = Math.max(0, ORDER_STAGES.indexOf(o.status));
  const shortLabels = ['Dispatched', 'Ack\'d', 'Pattern', 'Stitching', 'QC', 'Ready'];
  const pipeHtml = shortLabels.map((lbl, i) => `
    <div class="pipe-step">
      <div class="pipe-fill ${i < sIdx ? 'done' : (i === sIdx ? 'curr' : '')}"></div>
      <span class="pipe-lbl ${i === sIdx ? 'curr' : ''}">${lbl}</span>
    </div>
  `).join('');

  const hist = Array.isArray(o.statusHistory) && o.statusHistory.length
    ? o.statusHistory
    : [{ status: o.status, note: 'Dispatched by customer', by: 'Customer', timestamp: o.createdAt || '' }];
  const histHtml = hist.slice(-3).reverse().map(h => `
    <div class="history-row">
      <span><b>${h.status}</b> · ${h.note || ''} <em style="color:#64748b;">(${h.by || 'System'})</em></span>
      <span class="mono" style="font-size:10px;color:#64748b;white-space:nowrap;">${h.timestamp || ''}</span>
    </div>
  `).join('');

  const isDone = o.status === 'Ready / Dispatched';
  const needsAck = o.status === 'Sent to Tailor';
  return `
    <div class="order-card" data-oid="${o.orderId}">
      <img class="order-thumb" src="${d.thumb || '/garment_polo.jpg'}" alt="${d.title || 'Garment'}" />
      <div>
        <div class="order-title-row">
          <strong>${d.title || 'Custom 3D Garment'}</strong>
          <code>#${o.orderId}</code>
          <span class="stage-badge ${isDone ? 'done' : ''}">${o.status}</span>
          ${o.pricing?.formattedTotal ? `<span class="stage-badge done">${o.pricing.formattedTotal}</span>` : ''}
          <span class="mono" style="font-size:10.5px;color:#94a3b8;">Tailor: ${o.tailor?.name || 'Workshop'}</span>
        </div>
        <div class="spec-chips">
          <span><b>${d.garment || 'Garment'}</b> · ${d.fabric || 'Standard'} · ${o.fit || 'Regular Classic'}</span>
          ${d.colors?.body ? `<span class="swatch-tag"><span class="swatch-dot" style="background:${d.colors.body};"></span>Body ${d.colors.body}</span>` : ''}
          ${d.colors?.collar ? `<span class="swatch-tag"><span class="swatch-dot" style="background:${d.colors.collar};"></span>Collar ${d.colors.collar}</span>` : ''}
          ${d.colors?.pockets ? `<span class="swatch-tag"><span class="swatch-dot" style="background:${d.colors.pockets};"></span>Trim ${d.colors.pockets}</span>` : ''}
        </div>
        <div class="meas-row">
          Chest: ${m.chest || 98}cm · Waist: ${m.waist || 84}cm · Shoulder: ${m.shoulder || 45}cm · Length: ${m.length || 71}cm
          ${o.contact ? ` · Customer: ${o.contact}` : ''}
        </div>
        ${o.notes ? `<div class="notes-line">Customer Spec: ${o.notes}</div>` : ''}
        <div class="tailor-note-box">
          <input class="note-inp" type="text" data-note-for="${o.orderId}" value="${(o.tailorNote || '').replace(/"/g, '&quot;')}" placeholder="Write designing acknowledgement / fitting note for user..." />
          <button type="button" class="mini-chip" data-act="save-note" data-oid="${o.orderId}">Save Note</button>
        </div>
        <div class="pipeline-bar">${pipeHtml}</div>
        <div class="order-history-inline">
          <div class="order-history-inline-title">Designing Status History</div>
          ${histHtml}
        </div>
      </div>
      <div class="order-actions-col">
        ${needsAck ? `<button type="button" class="hdr-btn ack-btn" data-act="ack" data-oid="${o.orderId}" style="justify-content:center;">✓ Acknowledge Design</button>` : ''}
        <select class="stage-select" data-stage-sel="${o.orderId}">
          ${ORDER_STAGES.map(st => `<option value="${st}" ${st === o.status ? 'selected' : ''}>${st}</option>`).join('')}
        </select>
        <button type="button" class="hdr-btn primary" data-act="advance" data-oid="${o.orderId}" style="justify-content:center;">
          ${isDone ? 'Completed ✓' : 'Advance Next Stage →'}
        </button>
        <button type="button" class="hdr-btn" data-act="print" data-oid="${o.orderId}" style="justify-content:center;">
          Print Job Sheet
        </button>
      </div>
    </div>
  `;
}

function bindOrderCardEvents(rootEl) {
  rootEl.querySelectorAll('button[data-act="ack"]').forEach(btn => {
    btn.onclick = async () => {
      const oid = btn.dataset.oid;
      const inp = rootEl.querySelector(`input[data-note-for="${oid}"]`);
      const customNote = inp ? inp.value.trim() : '';
      const ackNote = customNote || `Design acknowledged by ${activeTailor?.name || 'Tailor'} — pattern review started.`;
      await handleStageChange(oid, 'Accepted / Designing Acknowledged', ackNote);
    };
  });

  rootEl.querySelectorAll('button[data-act="advance"]').forEach(btn => {
    btn.onclick = async () => {
      const ord = ordersCache.find(x => x.orderId === btn.dataset.oid);
      if (!ord) return;
      const idx = ORDER_STAGES.indexOf(ord.status);
      const nextStage = ORDER_STAGES[Math.min(ORDER_STAGES.length - 1, idx + 1)];
      if (nextStage === ord.status) return showToast(`Order #${ord.orderId} is already Ready / Dispatched`);
      const inp = rootEl.querySelector(`input[data-note-for="${ord.orderId}"]`);
      const note = inp ? inp.value.trim() : undefined;
      await handleStageChange(ord.orderId, nextStage, note || undefined);
    };
  });

  rootEl.querySelectorAll('select[data-stage-sel]').forEach(sel => {
    sel.onchange = async () => {
      const inp = rootEl.querySelector(`input[data-note-for="${sel.dataset.stageSel}"]`);
      const note = inp ? inp.value.trim() : undefined;
      await handleStageChange(sel.dataset.stageSel, sel.value, note || undefined);
    };
  });

  rootEl.querySelectorAll('button[data-act="save-note"]').forEach(btn => {
    btn.onclick = async () => {
      const oid = btn.dataset.oid;
      const inp = rootEl.querySelector(`input[data-note-for="${oid}"]`);
      const note = inp ? inp.value.trim() : '';
      try {
        const updated = await updateOrderProgress(oid, {
          tailorNote: note,
          updatedBy: activeTailor?.name || 'Tailor'
        });
        const idx = ordersCache.findIndex(x => x.orderId === oid);
        if (idx >= 0) ordersCache[idx] = { ...ordersCache[idx], ...updated };
        renderDashboardViews();
        showToast(`Saved workshop note for #${oid}`);
      } catch (err) {
        showToast(err.message || 'Could not save note');
      }
    };
  });

  rootEl.querySelectorAll('button[data-act="print"]').forEach(btn => {
    btn.onclick = () => {
      const ord = ordersCache.find(x => x.orderId === btn.dataset.oid);
      if (ord) printJobSheet(ord);
    };
  });
}

async function handleStageChange(orderId, status, tailorNote) {
  try {
    const updated = await updateOrderProgress(orderId, {
      status,
      tailorNote,
      updatedBy: activeTailor?.name || 'Tailor'
    });
    const idx = ordersCache.findIndex(x => x.orderId === orderId);
    if (idx >= 0) {
      ordersCache[idx] = { ...ordersCache[idx], ...updated, status };
    }
    renderDashboardViews();
    showToast(`Order #${orderId} → ${status}`);
  } catch (err) {
    showToast(err.message || 'Stage update failed');
  }
}

function renderDashboardViews() {
  document.getElementById('nav-order-count').textContent = ordersCache.length;

  // KPIs
  const pendingCount = ordersCache.filter(o => o.status === 'Sent to Tailor').length;
  const prodCount = ordersCache.filter(o => ['Accepted / Designing Acknowledged', 'Pattern Cutting', 'Stitching in Progress'].includes(o.status)).length;
  const doneCount = ordersCache.filter(o => ['Quality Check', 'Ready / Dispatched'].includes(o.status)).length;

  document.getElementById('kpi-total').textContent = ordersCache.length;
  document.getElementById('kpi-pending').textContent = pendingCount;
  document.getElementById('kpi-production').textContent = prodCount;
  document.getElementById('kpi-done').textContent = doneCount;

  // Overview recent orders
  const recentEl = document.getElementById('overview-recent-list');
  if (!ordersCache.length) {
    recentEl.innerHTML = '<div class="empty-box">No customer orders in queue yet. Orders dispatched from the Customer 3D Studio will appear here automatically.</div>';
  } else {
    recentEl.innerHTML = ordersCache.slice(0, 4).map(renderOrderCardHtml).join('');
    bindOrderCardEvents(recentEl);
  }

  // Order Queue with search & stage filter
  const q = (document.getElementById('orders-search').value || '').toLowerCase().trim();
  const filtered = ordersCache.filter(o => {
    if (activeStageFilter !== 'ALL' && o.status !== activeStageFilter) return false;
    if (!q) return true;
    const hay = [
      o.orderId,
      o.design?.title,
      o.design?.garment,
      o.design?.fabric,
      o.tailor?.name,
      o.contact,
      o.notes,
      o.tailorNote
    ].join(' ').toLowerCase();
    return hay.includes(q);
  });

  const queueEl = document.getElementById('orders-queue-list');
  queueEl.innerHTML = filtered.length
    ? filtered.map(renderOrderCardHtml).join('')
    : '<div class="empty-box">No orders match the current filter.</div>';
  bindOrderCardEvents(queueEl);

  // Kanban Production Board
  const boardEl = document.getElementById('kanban-board');
  boardEl.innerHTML = ORDER_STAGES.map(stage => {
    const colOrders = ordersCache.filter(o => o.status === stage);
    const nextIdx = ORDER_STAGES.indexOf(stage) + 1;
    const nextStage = nextIdx < ORDER_STAGES.length ? ORDER_STAGES[nextIdx] : null;
    return `
      <div class="kanban-col">
        <div class="kanban-head">
          <span>${stage}</span>
          <span class="kanban-count">${colOrders.length}</span>
        </div>
        ${colOrders.length
          ? colOrders.map(o => `
              <div class="kanban-card">
                <div class="kanban-card-top">
                  <img src="${o.design?.thumb || '/garment_polo.jpg'}" alt="${o.design?.title || 'Garment'}" />
                  <div>
                    <div style="font-size:12.5px;font-weight:700;color:#fff;">${o.design?.title || 'Garment'}</div>
                    <code style="font-size:10px;color:#7dd3fc;">#${o.orderId}</code>
                  </div>
                </div>
                <div style="font-size:11px;color:var(--muted);">
                  ${o.design?.garment || ''} · ${o.design?.fabric || ''} · C:${o.measurements?.chest || 98}cm
                </div>
                ${nextStage ? `<button type="button" class="mini-chip" data-kadv="${o.orderId}" data-next="${nextStage}" style="width:100%;">Move to ${nextStage} →</button>` : '<span class="mono" style="font-size:10px;color:#34d399;">● Completed</span>'}
              </div>
            `).join('')
          : '<div style="font-size:11.5px;color:#475569;padding:8px 0;">Empty</div>'}
      </div>
    `;
  }).join('');

  boardEl.querySelectorAll('button[data-kadv]').forEach(btn => {
    btn.onclick = () => handleStageChange(btn.dataset.kadv, btn.dataset.next);
  });

  // Status History Log Tab
  const historyEl = document.getElementById('tailor-history-log');
  if (historyEl) {
    const events = [];
    for (const o of ordersCache) {
      const hist = Array.isArray(o.statusHistory) && o.statusHistory.length
        ? o.statusHistory
        : [{ status: o.status, note: 'Order received', by: 'Customer', timestamp: o.createdAt || '' }];
      for (const h of hist) {
        events.push({
          orderId: o.orderId,
          designTitle: o.design?.title || 'Custom 3D Garment',
          garment: o.design?.garment || '',
          fabric: o.design?.fabric || '',
          status: h.status,
          note: h.note,
          by: h.by || 'System',
          timestamp: h.timestamp || ''
        });
      }
    }
    events.reverse();
    historyEl.innerHTML = events.length
      ? events.map(ev => `
          <div class="history-log-card">
            <div style="display:flex;flex-direction:column;gap:3px;">
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <strong style="font-size:13.5px;color:#fff;">${ev.designTitle}</strong>
                <code>#${ev.orderId}</code>
                <span class="stage-badge ${ev.status === 'Ready / Dispatched' ? 'done' : ''}">${ev.status}</span>
              </div>
              <div style="font-size:12px;color:#cbd5e1;">${ev.note || ''} <span style="color:#64748b;">· by ${ev.by}</span></div>
            </div>
            <span class="mono" style="font-size:11px;color:var(--muted);">${ev.timestamp}</span>
          </div>
        `).join('')
      : '<div class="empty-box">No designing status history recorded yet.</div>';
  }
}

async function refreshOrders() {
  ordersCache = await fetchTailorOrders({ scope: activeScope, tailor: activeTailor });
  renderDashboardViews();
}

// Event bindings
document.getElementById('tlr-tab-login').onclick = () => setAuthMode('login');
document.getElementById('tlr-tab-signup').onclick = () => setAuthMode('signup');
document.getElementById('tlr-toggle-pass').onclick = () => {
  const inp = document.getElementById('tlr-password');
  inp.type = inp.type === 'password' ? 'text' : 'password';
};

document.getElementById('tailor-auth-form').onsubmit = async (e) => {
  e.preventDefault();
  const errBox = document.getElementById('tlr-auth-error');
  const submitBtn = document.getElementById('tlr-auth-submit');
  const showErr = (msg) => { errBox.textContent = msg; errBox.style.display = 'block'; };
  errBox.style.display = 'none';

  const email = document.getElementById('tlr-email').value.trim().toLowerCase();
  const password = document.getElementById('tlr-password').value;
  const name = document.getElementById('tlr-name').value.trim();
  const shop = document.getElementById('tlr-shop').value.trim();
  const city = document.getElementById('tlr-city').value.trim();
  const phone = document.getElementById('tlr-phone').value.trim();
  const category = document.getElementById('tlr-category').value;

  if (!email.includes('@') || !email.includes('.')) return showErr('Please enter a valid workshop email.');
  if (password.length < 6) return showErr('Password must be at least 6 characters.');
  if (authMode === 'signup' && name.length < 2) return showErr('Please enter your tailor name.');

  const prevText = submitBtn.textContent;
  submitBtn.disabled = true;
  submitBtn.textContent = authMode === 'signup' ? 'Registering Workshop...' : 'Signing In...';

  try {
    activeTailor = authMode === 'signup'
      ? await signUpTailor({ name, shop, city, phone, category, email, password })
      : await signInTailor({ email, password });
    syncTailorHeaderAndProfile(activeTailor);
    showScreen(true);
    await refreshOrders();
    showToast(`Welcome, ${activeTailor.name}`);
  } catch (err) {
    showErr(err.message || 'Authentication failed.');
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = prevText;
  }
};

document.getElementById('btn-tailor-signout').onclick = async () => {
  await signOutTailor();
  activeTailor = null;
  document.getElementById('tlr-password').value = '';
  showScreen(false);
  showToast('Signed out of Tailor Workshop');
};

document.querySelectorAll('.nav-btn[data-tab]').forEach(btn => {
  btn.onclick = () => switchTab(btn.dataset.tab);
});
document.getElementById('btn-go-queue').onclick = () => switchTab('orders');
document.getElementById('btn-overview-board').onclick = () => switchTab('pipeline');
document.getElementById('btn-refresh-orders').onclick = async () => {
  await refreshOrders();
  showToast('Orders refreshed');
};

document.querySelectorAll('.scope-btn[data-scope]').forEach(btn => {
  btn.onclick = async () => {
    document.querySelectorAll('.scope-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    activeScope = btn.dataset.scope;
    await refreshOrders();
  };
});

document.getElementById('orders-search').addEventListener('input', renderDashboardViews);
document.querySelectorAll('#orders-stage-filters button').forEach(btn => {
  btn.onclick = () => {
    document.querySelectorAll('#orders-stage-filters button').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    activeStageFilter = btn.dataset.stage;
    renderDashboardViews();
  };
});

document.getElementById('btn-toggle-availability').onclick = async () => {
  if (!activeTailor) return;
  const nextAvail = activeTailor.available === false;
  try {
    activeTailor = await saveTailorWorkshopProfile({ available: nextAvail });
    syncTailorHeaderAndProfile(activeTailor);
    showToast(nextAvail ? 'Workshop set to Accepting Orders' : 'Workshop set to Busy');
  } catch (err) {
    showToast(err.message || 'Could not update availability');
  }
};

document.getElementById('tailor-profile-form').onsubmit = async (e) => {
  e.preventDefault();
  const btn = document.getElementById('btn-save-profile');
  btn.disabled = true;
  try {
    const specs = document.getElementById('prof-specialties').value
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);
    activeTailor = await saveTailorWorkshopProfile({
      name: document.getElementById('prof-name').value.trim(),
      shop: document.getElementById('prof-shop').value.trim(),
      city: document.getElementById('prof-city').value.trim(),
      phone: document.getElementById('prof-phone').value.trim(),
      category: document.getElementById('prof-category').value,
      eta: document.getElementById('prof-eta').value.trim(),
      fee: document.getElementById('prof-fee').value.trim(),
      specialties: specs.length ? specs : ['Custom Fit'],
      bio: document.getElementById('prof-bio').value.trim()
    });
    syncTailorHeaderAndProfile(activeTailor);
    showToast('Workshop profile updated');
  } catch (err) {
    showToast(err.message || 'Failed saving profile');
  } finally {
    btn.disabled = false;
  }
};

// Bootstrap
initTailorAuthListener(async (tailor) => {
  activeTailor = tailor;
  if (tailor) {
    syncTailorHeaderAndProfile(tailor);
    showScreen(true);
    await refreshOrders();
  } else {
    showScreen(false);
  }
});
