const SESSION_KEY = 'STITCH3D_SESSION_V1';
const TOKEN_KEY = 'STITCH3D_AUTH_TOKEN_V1';
const USERS_KEY = 'STITCH3D_USERS_V1';
const DESIGNS_KEY = 'STITCH3D_SAVED_DESIGNS_V1';
const TAILORS_KEY = 'STITCH3D_CUSTOM_TAILORS_V1';
const ORDERS_KEY = 'STITCH3D_TAILOR_ORDERS_V1';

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
  } catch (err) {
    console.warn('[LocalCache] Write skipped:', err.message);
  }
}

export function isFirebaseConfigured() {
  return false;
}

export function getAuthToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || null;
  } catch {
    return null;
  }
}

function setAuthToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch { /* ignore */ }
}

export async function apiFetch(path, options = {}) {
  const token = getAuthToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const session = readJSON(SESSION_KEY, null);
  if (session?.uid) {
    headers['X-User-Id'] = session.uid;
  } else if (session?.email) {
    headers['X-User-Email'] = session.email;
  }
  return fetch(path, { ...options, headers });
}

// ============================================================
// AUTHENTICATION SERVICE (PHP + SQL API + LOCAL FALLBACK)
// ============================================================
export function initAuthListener(onAuthResolved) {
  const sess = readJSON(SESSION_KEY, null);
  if (onAuthResolved) onAuthResolved(sess);
  return () => {};
}

async function tryAuthApi(path, body) {
  try {
    const res = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    const text = await res.text();
    let data = null;
    try {
      data = JSON.parse(text);
    } catch {
      return { online: false, data: null };
    }
    if (res.status >= 500 && !data?.error) {
      return { online: false, data: null };
    }
    return { online: true, ok: res.ok, data };
  } catch {
    return { online: false, data: null };
  }
}

export async function signUpAccount({ name, email, phone, password }) {
  const cleanEmail = email.trim().toLowerCase();

  const api = await tryAuthApi('/api/auth/signup', { name, email: cleanEmail, phone, password });
  if (api.online) {
    if (!api.ok || !api.data?.ok || !api.data?.user) {
      throw new Error(api.data?.error || 'Signup failed');
    }
    writeJSON(SESSION_KEY, api.data.user);
    if (api.data.token) setAuthToken(api.data.token);
    return { user: api.data.user, provider: 'php-sql' };
  }

  const users = readJSON(USERS_KEY, []);
  if (users.some(u => u.email === cleanEmail)) {
    throw new Error('An account with this email already exists. Switch to Sign In.');
  }
  const newUser = { uid: 'usr_' + Date.now(), name, email: cleanEmail, phone, password };
  users.push(newUser);
  writeJSON(USERS_KEY, users);
  const session = { uid: newUser.uid, name: newUser.name, email: newUser.email, phone: newUser.phone };
  writeJSON(SESSION_KEY, session);
  return { user: session, provider: 'local' };
}

export async function signInAccount({ email, phone, password }) {
  const cleanEmail = email.trim().toLowerCase();

  const api = await tryAuthApi('/api/auth/login', { email: cleanEmail, phone, password });
  if (api.online) {
    if (!api.ok || !api.data?.ok || !api.data?.user) {
      throw new Error(api.data?.error || 'Sign in failed');
    }
    writeJSON(SESSION_KEY, api.data.user);
    if (api.data.token) setAuthToken(api.data.token);
    return { user: api.data.user, provider: 'php-sql' };
  }

  const users = readJSON(USERS_KEY, []);
  const existing = users.find(u => u.email === cleanEmail);
  if (existing) {
    if (existing.password !== password) {
      throw new Error('Incorrect password for this account.');
    }
    existing.phone = phone;
    writeJSON(USERS_KEY, users);
    const session = { uid: existing.uid || 'usr_' + cleanEmail, name: existing.name, email: existing.email, phone: existing.phone };
    writeJSON(SESSION_KEY, session);
    return { user: session, provider: 'local' };
  }

  const fallbackName = cleanEmail.split('@')[0].replace(/[._-]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  const newUser = { uid: 'usr_' + Date.now(), name: fallbackName, email: cleanEmail, phone, password };
  users.push(newUser);
  writeJSON(USERS_KEY, users);
  const session = { uid: newUser.uid, name: newUser.name, email: newUser.email, phone: newUser.phone };
  writeJSON(SESSION_KEY, session);
  return { user: session, provider: 'local' };
}

export async function signInWithGoogle() {
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';
  if (!clientId) {
    throw new Error('Google Sign-In requires VITE_GOOGLE_CLIENT_ID in web_frontend/.env and GOOGLE_CLIENT_ID in backend/.env.');
  }

  if (!window.google?.accounts?.id) {
    await new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client';
      s.async = true;
      s.onload = resolve;
      s.onerror = () => reject(new Error('Failed to load Google Identity Services.'));
      document.head.appendChild(s);
    });
  }

  const credential = await new Promise((resolve, reject) => {
    window.google.accounts.id.initialize({
      client_id: clientId,
      callback: (resp) => {
        if (resp?.credential) resolve(resp.credential);
        else reject(new Error('Google Sign-In was cancelled.'));
      }
    });
    window.google.accounts.id.prompt((notification) => {
      if (notification.isNotDisplayed() || notification.isSkippedMoment()) {
        reject(new Error('Google Sign-In prompt could not be displayed. Check browser popup settings or client ID origins.'));
      }
    });
  });

  const res = await fetch('/api/auth/google', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ credential })
  });
  const data = await res.json();
  if (!res.ok || !data.ok || !data.user) {
    throw new Error(data.error || 'Google authentication failed on PHP backend.');
  }
  writeJSON(SESSION_KEY, data.user);
  if (data.token) setAuthToken(data.token);
  return { user: data.user, provider: 'php-sql-google' };
}

export async function signOutAccount() {
  setAuthToken(null);
  localStorage.removeItem(SESSION_KEY);
}

// ============================================================
// DESIGNS SQL SYNC
// ============================================================
export async function syncDesignsFromCloud() {
  try {
    const res = await apiFetch('/api/designs');
    if (res.ok) {
      const data = await res.json();
      if (data.ok && Array.isArray(data.designs)) {
        writeJSON(DESIGNS_KEY, data.designs);
        return data.designs;
      }
    }
  } catch { /* offline */ }
  return readJSON(DESIGNS_KEY, []);
}

export async function saveDesignToCloud(uid, entry) {
  const cleanEntry = { ...entry, userId: uid || 'local', updatedAtMs: Date.now() };
  try {
    const res = await apiFetch('/api/designs', {
      method: 'POST',
      body: JSON.stringify(cleanEntry)
    });
    if (res.ok) {
      const data = await res.json();
      if (data.ok && data.design) return data.design;
    }
  } catch { /* offline */ }
  return cleanEntry;
}

export async function renameDesignInCloud(_uid, designId, newTitle) {
  try {
    await apiFetch(`/api/designs/${encodeURIComponent(designId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ title: newTitle })
    });
  } catch { /* offline */ }
}

export async function deleteDesignFromCloud(_uid, designId) {
  try {
    await apiFetch(`/api/designs/${encodeURIComponent(designId)}`, { method: 'DELETE' });
  } catch { /* offline */ }
}

// ============================================================
// TAILORS & ORDERS SQL SYNC
// ============================================================
export async function syncCustomTailorsFromCloud() {
  try {
    const res = await apiFetch('/api/tailors');
    if (res.ok) {
      const data = await res.json();
      if (data.ok) {
        const workshops = Array.isArray(data.defaultTailors)
          ? data.defaultTailors.filter(t => !t.isDefault)
          : [];
        const custom = Array.isArray(data.customTailors) ? data.customTailors : [];
        const combined = [...workshops, ...custom];
        writeJSON(TAILORS_KEY, combined);
        return combined;
      }
    }
  } catch { /* offline */ }
  return readJSON(TAILORS_KEY, []);
}

export async function saveCustomTailorToCloud(_uid, tailor) {
  try {
    await apiFetch('/api/tailors', {
      method: 'POST',
      body: JSON.stringify(tailor)
    });
  } catch { /* offline */ }
}

export async function syncOrdersFromCloud() {
  try {
    const res = await apiFetch('/api/orders');
    if (res.ok) {
      const data = await res.json();
      if (data.ok && Array.isArray(data.orders)) {
        writeJSON(ORDERS_KEY, data.orders);
        return data.orders;
      }
    }
  } catch { /* offline */ }
  return readJSON(ORDERS_KEY, []);
}

export async function createOrderInCloud(uid, order) {
  const payload = { ...order, userId: uid || 'local', createdAtMs: Date.now() };
  try {
    const res = await apiFetch('/api/orders', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    if (res.ok) {
      const data = await res.json();
      if (data.ok && data.order) return data.order;
    }
  } catch { /* offline */ }
  return payload;
}

export async function updateOrderStageInCloud(_uid, orderId, status) {
  try {
    await apiFetch(`/api/orders/${encodeURIComponent(orderId)}/stage`, {
      method: 'PATCH',
      body: JSON.stringify({ status })
    });
  } catch { /* offline */ }
}

export async function deleteOrderFromCloud(_uid, orderId) {
  try {
    await apiFetch(`/api/orders/${encodeURIComponent(orderId)}`, { method: 'DELETE' });
  } catch { /* offline */ }
}

export async function saveColorAnalysisToCloud(_uid, analysis) {
  try {
    await apiFetch('/api/color-advice', {
      method: 'POST',
      body: JSON.stringify({ skin_hex: analysis?.skin_hex || '#c68b67' })
    });
  } catch { /* offline */ }
}
