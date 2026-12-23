const TAILOR_SESSION_KEY = 'STITCH3D_TAILOR_SESSION_V1';
const TAILOR_TOKEN_KEY = 'STITCH3D_TAILOR_TOKEN_V1';
const TAILOR_ACCOUNTS_KEY = 'STITCH3D_TAILOR_ACCOUNTS_V1';
const REGISTERED_TAILORS_KEY = 'STITCH3D_REGISTERED_TAILORS_V1';
const LOCAL_ORDERS_KEY = 'STITCH3D_TAILOR_ORDERS_V1';

function syncWorkshopToDirectoryCache(tailor) {
  if (!tailor) return;
  const entry = {
    id: tailor.tailorId || tailor.id || ('tlr_ws_' + Date.now()),
    name: tailor.name || 'Master Tailor',
    shop: tailor.shop || 'Atelier Workshop',
    city: tailor.city || 'Studio',
    phone: tailor.phone || '',
    rating: tailor.rating || '5.0',
    reviews: tailor.reviews || 0,
    category: tailor.category || 'Shirts',
    specialties: Array.isArray(tailor.specialties) && tailor.specialties.length ? tailor.specialties : ['Custom Fit', 'Bespoke Tailoring'],
    eta: tailor.eta || '4 days',
    fee: tailor.fee || '₹999',
    bio: tailor.bio || `Bespoke atelier led by ${tailor.name || 'Master Tailor'}`,
    available: tailor.available !== false,
    isDefault: false,
    isCustom: false
  };
  const list = readJSON(REGISTERED_TAILORS_KEY, []);
  const idx = list.findIndex(x => x.id === entry.id || (entry.name && x.name === entry.name && x.shop === entry.shop));
  if (idx >= 0) list[idx] = { ...list[idx], ...entry };
  else list.unshift(entry);
  writeJSON(REGISTERED_TAILORS_KEY, list);
}

export const ORDER_STAGES = [
  'Sent to Tailor',
  'Accepted / Designing Acknowledged',
  'Pattern Cutting',
  'Stitching in Progress',
  'Quality Check',
  'Ready / Dispatched'
];

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch { /* ignore */ }
}

function readSession() {
  return readJSON(TAILOR_SESSION_KEY, null);
}

function writeSession(tailor) {
  if (tailor) writeJSON(TAILOR_SESSION_KEY, tailor);
  else localStorage.removeItem(TAILOR_SESSION_KEY);
}

function getToken() {
  try {
    return localStorage.getItem(TAILOR_TOKEN_KEY) || null;
  } catch {
    return null;
  }
}

function setToken(token) {
  try {
    if (token) localStorage.setItem(TAILOR_TOKEN_KEY, token);
    else localStorage.removeItem(TAILOR_TOKEN_KEY);
  } catch { /* ignore */ }
}

async function tailorApiFetch(path, options = {}) {
  const token = getToken();
  const sess = readSession();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (sess?.uid) headers['X-User-Id'] = sess.uid;
  return fetch(path, { ...options, headers });
}

async function tryApiJson(path, options = {}) {
  try {
    const res = await tailorApiFetch(path, options);
    const text = await res.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      return { online: false, status: res.status, json: null };
    }
    if (res.status >= 500 && !json?.error) {
      return { online: false, status: res.status, json: null };
    }
    return { online: true, ok: res.ok, status: res.status, json };
  } catch {
    return { online: false, status: 0, json: null };
  }
}

export function getTailorSession() {
  return readSession();
}

export function initTailorAuthListener(onResolved) {
  onResolved(readSession());
  return () => {};
}

export async function signUpTailor({ name, shop, city, phone, category, email, password }) {
  const cleanEmail = email.trim().toLowerCase();
  const api = await tryApiJson('/api/tailor/auth/signup', {
    method: 'POST',
    body: JSON.stringify({ name, shop, city, phone, category, email: cleanEmail, password })
  });

  if (api.online) {
    if (!api.ok || !api.json?.ok) {
      throw new Error(api.json?.error || 'Tailor registration failed.');
    }
    writeSession(api.json.tailor);
    syncWorkshopToDirectoryCache(api.json.tailor);
    if (api.json.token) setToken(api.json.token);
    return api.json.tailor;
  }

  // Local fallback when PHP server is offline
  const accounts = readJSON(TAILOR_ACCOUNTS_KEY, []);
  if (accounts.some(a => a.email === cleanEmail)) {
    throw new Error('A tailor account with this email already exists. Please Sign In.');
  }
  const ts = Date.now();
  const account = {
    uid: 'tlr_acc_' + ts,
    tailorId: 'tlr_ws_' + ts,
    name,
    shop: shop || `${name} Atelier`,
    city: city || 'Mumbai',
    phone: phone || '',
    category: category || 'Shirts',
    specialties: [category || 'Custom Fit', 'Bespoke Tailoring'],
    eta: '4 days',
    fee: '₹999',
    bio: `Bespoke atelier led by ${name}`,
    available: true,
    email: cleanEmail,
    password
  };
  accounts.push(account);
  writeJSON(TAILOR_ACCOUNTS_KEY, accounts);
  const { password: _pw, ...safeProfile } = account;
  writeSession(safeProfile);
  syncWorkshopToDirectoryCache(safeProfile);
  return safeProfile;
}

export async function signInTailor({ email, password }) {
  const cleanEmail = email.trim().toLowerCase();
  const api = await tryApiJson('/api/tailor/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: cleanEmail, password })
  });

  if (api.online) {
    if (!api.ok || !api.json?.ok) {
      throw new Error(api.json?.error || 'Tailor sign-in failed.');
    }
    writeSession(api.json.tailor);
    syncWorkshopToDirectoryCache(api.json.tailor);
    if (api.json.token) setToken(api.json.token);
    return api.json.tailor;
  }

  // Local fallback when PHP server is offline
  const accounts = readJSON(TAILOR_ACCOUNTS_KEY, []);
  const existing = accounts.find(a => a.email === cleanEmail);
  if (!existing) {
    throw new Error('No tailor account found for this email. Switch to Register Workshop.');
  }
  if (existing.password !== password) {
    throw new Error('Incorrect password for this tailor account.');
  }
  const { password: _pw, ...safeProfile } = existing;
  writeSession(safeProfile);
  syncWorkshopToDirectoryCache(safeProfile);
  return safeProfile;
}

export async function signInTailorWithGoogle() {
  throw new Error('Google Sign-In requires VITE_GOOGLE_CLIENT_ID in web_frontend/.env and GOOGLE_CLIENT_ID in backend/.env. Use Workshop Email & Password to sign in.');
}

export async function signOutTailor() {
  setToken(null);
  writeSession(null);
}

export async function saveTailorWorkshopProfile(updates) {
  const sess = readSession() || {};
  const merged = { ...sess, ...updates };
  const api = await tryApiJson('/api/tailor/profile', {
    method: 'PUT',
    body: JSON.stringify(updates)
  });

  if (api.online) {
    if (!api.ok || !api.json?.ok) {
      throw new Error(api.json?.error || 'Failed updating profile.');
    }
    const next = { ...merged, ...api.json.tailor };
    writeSession(next);
    syncWorkshopToDirectoryCache(next);
    return next;
  }

  const accounts = readJSON(TAILOR_ACCOUNTS_KEY, []);
  const idx = accounts.findIndex(a => a.uid === merged.uid || a.email === merged.email);
  if (idx >= 0) {
    accounts[idx] = { ...accounts[idx], ...updates };
    writeJSON(TAILOR_ACCOUNTS_KEY, accounts);
  }
  writeSession(merged);
  syncWorkshopToDirectoryCache(merged);
  return merged;
}

export async function fetchTailorOrders({ scope = 'all', tailor } = {}) {
  const params = new URLSearchParams({
    scope,
    tailorId: tailor?.tailorId || '',
    tailorName: tailor?.name || ''
  });
  const api = await tryApiJson(`/api/tailor/orders?${params.toString()}`);
  const localAll = readJSON(LOCAL_ORDERS_KEY, []);

  let merged = localAll;
  if (api.online && api.ok && Array.isArray(api.json?.orders)) {
    const byId = new Map();
    for (const o of api.json.orders) byId.set(o.orderId, o);
    for (const o of localAll) {
      if (!byId.has(o.orderId)) byId.set(o.orderId, o);
    }
    merged = Array.from(byId.values()).sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
  }

  if (scope === 'assigned' && tailor) {
    return merged.filter(o =>
      (tailor.tailorId && o.tailor?.id === tailor.tailorId) ||
      (tailor.name && o.tailor?.name?.toLowerCase() === tailor.name.toLowerCase())
    );
  }
  return merged;
}

export async function updateOrderProgress(orderId, { status, tailorNote, updatedBy }) {
  const api = await tryApiJson(`/api/tailor/orders/${encodeURIComponent(orderId)}/stage`, {
    method: 'PATCH',
    body: JSON.stringify({ status, tailorNote, updatedBy })
  });

  if (api.online && (!api.ok || !api.json?.ok)) {
    throw new Error(api.json?.error || 'Failed updating order stage.');
  }

  const local = readJSON(LOCAL_ORDERS_KEY, []);
  const idx = local.findIndex(o => o.orderId === orderId);
  if (idx >= 0) {
    const nextStatus = status || local[idx].status;
    if (status) local[idx].status = status;
    if (tailorNote !== undefined) local[idx].tailorNote = tailorNote;
    const hist = Array.isArray(local[idx].statusHistory) ? local[idx].statusHistory : [];
    hist.push({
      status: nextStatus,
      note: tailorNote && tailorNote.trim() ? tailorNote.trim() : `Status updated to ${nextStatus}`,
      by: updatedBy || 'Tailor',
      timestamp: new Date().toLocaleString()
    });
    local[idx].statusHistory = hist;
    localStorage.setItem(LOCAL_ORDERS_KEY, JSON.stringify(local));
  }

  return api.online ? api.json.order : (local[idx] || { orderId, status, tailorNote });
}
