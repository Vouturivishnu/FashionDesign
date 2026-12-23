import AsyncStorage from '@react-native-async-storage/async-storage';
import { LAN_HINT_HOST, getPhpBaseUrl, getServerHost, getVtonBaseUrl, saveServerHost } from '../config';
import {
  ColorAnalysis,
  OrderItem,
  SavedDesign,
  TailorAccount,
  TailorDirectoryItem,
  UserSession,
  VtonBackendStatus,
  VtonItem,
} from '../types/models';

const USER_SESSION_KEY = 'ATELIER_RN_USER_SESSION_V1';
const USER_TOKEN_KEY = 'ATELIER_RN_USER_TOKEN_V1';
const TAILOR_SESSION_KEY = 'ATELIER_RN_TAILOR_SESSION_V1';
const TAILOR_TOKEN_KEY = 'ATELIER_RN_TAILOR_TOKEN_V1';

async function readStorageJSON<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

async function writeStorageJSON(key: string, val: any): Promise<void> {
  try {
    if (val === null || val === undefined) await AsyncStorage.removeItem(key);
    else await AsyncStorage.setItem(key, JSON.stringify(val));
  } catch {
    // ignore storage errors
  }
}

async function phpFetch(path: string, options: RequestInit = {}, authRole: 'user' | 'tailor' = 'user'): Promise<Response> {
  const tokenKey = authRole === 'tailor' ? TAILOR_TOKEN_KEY : USER_TOKEN_KEY;
  const sessKey = authRole === 'tailor' ? TAILOR_SESSION_KEY : USER_SESSION_KEY;
  const [token, sess] = await Promise.all([
    AsyncStorage.getItem(tokenKey),
    readStorageJSON<any>(sessKey, null),
  ]);
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (sess?.uid) headers['X-User-Id'] = sess.uid;
  else if (sess?.email) headers['X-User-Email'] = sess.email;

  try {
    return await fetch(`${getPhpBaseUrl()}${path}`, { ...options, headers });
  } catch (err) {
    if (getServerHost() !== LAN_HINT_HOST) {
      await saveServerHost(LAN_HINT_HOST);
      return fetch(`${getPhpBaseUrl(LAN_HINT_HOST)}${path}`, { ...options, headers });
    }
    throw err;
  }
}

async function vtonFetch(path: string, options: RequestInit = {}): Promise<Response> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  try {
    return await fetch(`${getVtonBaseUrl()}${path}`, { ...options, headers });
  } catch (err) {
    if (getServerHost() !== LAN_HINT_HOST) {
      await saveServerHost(LAN_HINT_HOST);
      return fetch(`${getVtonBaseUrl(LAN_HINT_HOST)}${path}`, { ...options, headers });
    }
    throw err;
  }
}

// ============================================================
// USER SESSION & AUTH (PHP + SQL)
// ============================================================
export async function getUserSession(): Promise<UserSession | null> {
  return readStorageJSON<UserSession | null>(USER_SESSION_KEY, null);
}

export async function signInUser(opts: { email: string; phone?: string; password: string }): Promise<UserSession> {
  const res = await phpFetch('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({
      email: opts.email.trim().toLowerCase(),
      phone: opts.phone || '',
      password: opts.password,
    }),
  });
  const data = await res.json();
  if (!res.ok || !data?.ok || !data?.user) {
    throw new Error(data?.error || 'Sign in failed');
  }
  await writeStorageJSON(USER_SESSION_KEY, data.user);
  if (data.token) await AsyncStorage.setItem(USER_TOKEN_KEY, data.token);
  return data.user;
}

export async function signUpUser(opts: { name: string; email: string; phone?: string; password: string }): Promise<UserSession> {
  const res = await phpFetch('/api/auth/signup', {
    method: 'POST',
    body: JSON.stringify({
      name: opts.name.trim(),
      email: opts.email.trim().toLowerCase(),
      phone: opts.phone || '',
      password: opts.password,
    }),
  });
  const data = await res.json();
  if (!res.ok || !data?.ok || !data?.user) {
    throw new Error(data?.error || 'Signup failed');
  }
  await writeStorageJSON(USER_SESSION_KEY, data.user);
  if (data.token) await AsyncStorage.setItem(USER_TOKEN_KEY, data.token);
  return data.user;
}

export async function signOutUser(): Promise<void> {
  await AsyncStorage.multiRemove([USER_SESSION_KEY, USER_TOKEN_KEY]);
}

// ============================================================
// TAILOR PORTAL AUTH & WORKSHOP (PHP + SQL)
// ============================================================
export async function getTailorSession(): Promise<TailorAccount | null> {
  return readStorageJSON<TailorAccount | null>(TAILOR_SESSION_KEY, null);
}

export async function signInTailor(opts: { email: string; password: string }): Promise<TailorAccount> {
  const res = await phpFetch(
    '/api/tailor/auth/login',
    {
      method: 'POST',
      body: JSON.stringify({ email: opts.email.trim().toLowerCase(), password: opts.password }),
    },
    'tailor'
  );
  const data = await res.json();
  if (!res.ok || !data?.ok || !data?.tailor) {
    throw new Error(data?.error || 'Tailor login failed');
  }
  await writeStorageJSON(TAILOR_SESSION_KEY, data.tailor);
  if (data.token) await AsyncStorage.setItem(TAILOR_TOKEN_KEY, data.token);
  return data.tailor;
}

export async function signUpTailor(opts: {
  name: string;
  shop?: string;
  city?: string;
  phone?: string;
  category?: string;
  email: string;
  password: string;
}): Promise<TailorAccount> {
  const res = await phpFetch(
    '/api/tailor/auth/signup',
    {
      method: 'POST',
      body: JSON.stringify({ ...opts, email: opts.email.trim().toLowerCase() }),
    },
    'tailor'
  );
  const data = await res.json();
  if (!res.ok || !data?.ok || !data?.tailor) {
    throw new Error(data?.error || 'Tailor registration failed');
  }
  await writeStorageJSON(TAILOR_SESSION_KEY, data.tailor);
  if (data.token) await AsyncStorage.setItem(TAILOR_TOKEN_KEY, data.token);
  return data.tailor;
}

export async function signOutTailor(): Promise<void> {
  await AsyncStorage.multiRemove([TAILOR_SESSION_KEY, TAILOR_TOKEN_KEY]);
}

export async function updateTailorProfile(updates: Partial<TailorAccount>): Promise<TailorAccount> {
  const res = await phpFetch('/api/tailor/profile', { method: 'PUT', body: JSON.stringify(updates) }, 'tailor');
  const data = await res.json();
  if (!res.ok || !data?.ok || !data?.tailor) {
    throw new Error(data?.error || 'Profile update failed');
  }
  await writeStorageJSON(TAILOR_SESSION_KEY, data.tailor);
  return data.tailor;
}

export async function fetchTailorOrders(scope: 'assigned' | 'all', tailor: TailorAccount | null): Promise<OrderItem[]> {
  const params = new URLSearchParams({
    scope,
    tailorId: tailor?.tailorId || '',
    tailorName: tailor?.name || '',
  });
  const res = await phpFetch(`/api/tailor/orders?${params.toString()}`, {}, 'tailor');
  const data = await res.json();
  if (!res.ok || !data?.ok) throw new Error(data?.error || 'Failed to load orders');
  return data.orders || [];
}

export async function updateTailorOrderStage(
  orderId: string,
  payload: { status: string; tailorNote?: string; updatedBy?: string }
): Promise<OrderItem> {
  const res = await phpFetch(
    `/api/tailor/orders/${encodeURIComponent(orderId)}/stage`,
    { method: 'PATCH', body: JSON.stringify(payload) },
    'tailor'
  );
  const data = await res.json();
  if (!res.ok || !data?.ok) throw new Error(data?.error || 'Stage update failed');
  return data.order;
}

// ============================================================
// DESIGNS, TAILORS & CUSTOMER ORDERS (PHP + SQL)
// ============================================================
export async function fetchUserDesigns(): Promise<SavedDesign[]> {
  const res = await phpFetch('/api/designs');
  const data = await res.json();
  if (!res.ok || !data?.ok) throw new Error(data?.error || 'Failed to load designs');
  return data.designs || [];
}

export async function saveUserDesign(design: Partial<SavedDesign>): Promise<SavedDesign> {
  const res = await phpFetch('/api/designs', {
    method: 'POST',
    body: JSON.stringify(design),
  });
  const data = await res.json();
  if (!res.ok || !data?.ok || !data?.design) {
    throw new Error(data?.error || 'Failed to save design');
  }
  return data.design;
}

export async function deleteUserDesign(designId: string): Promise<void> {
  const res = await phpFetch(`/api/designs/${encodeURIComponent(designId)}`, { method: 'DELETE' });
  if (!res.ok) throw new Error('Failed to delete design');
}

export async function fetchTailorsDirectory(): Promise<{
  defaultTailors: TailorDirectoryItem[];
  customTailors: TailorDirectoryItem[];
}> {
  const res = await phpFetch('/api/tailors');
  const data = await res.json();
  if (!res.ok || !data?.ok) throw new Error(data?.error || 'Failed to load tailors');
  return {
    defaultTailors: data.defaultTailors || [],
    customTailors: data.customTailors || [],
  };
}

export async function createCustomTailor(tailor: Partial<TailorDirectoryItem>): Promise<TailorDirectoryItem> {
  const res = await phpFetch('/api/tailors', {
    method: 'POST',
    body: JSON.stringify(tailor),
  });
  const data = await res.json();
  if (!res.ok || !data?.ok) throw new Error(data?.error || 'Failed adding tailor');
  return data.tailor;
}

export async function fetchUserOrders(): Promise<OrderItem[]> {
  const res = await phpFetch('/api/orders');
  const data = await res.json();
  if (!res.ok || !data?.ok) throw new Error(data?.error || 'Failed to load orders');
  return data.orders || [];
}

export async function createUserOrder(order: Partial<OrderItem>): Promise<OrderItem> {
  const res = await phpFetch('/api/orders', {
    method: 'POST',
    body: JSON.stringify(order),
  });
  const data = await res.json();
  if (!res.ok || !data?.ok || !data?.order) throw new Error(data?.error || 'Order dispatch failed');
  return data.order;
}

export async function checkPhpHealth(): Promise<{ ok: boolean; db_driver?: string }> {
  const res = await phpFetch('/api/status');
  return res.json();
}

// ============================================================
// FASHN VTON v1.5 INFERENCE & COLOUR ADVISOR (:8766)
// ============================================================
export async function fetchVtonStatusAndData(): Promise<{
  status: VtonBackendStatus;
  examples: VtonItem[];
  uploads: VtonItem[];
  outputs: VtonItem[];
  hiddenCount: number;
  source: 'fashn-vton' | 'php';
}> {
  try {
    const [sRes, dRes] = await Promise.all([
      vtonFetch(`/api/status?t=${Date.now()}`),
      vtonFetch(`/api/data?t=${Date.now()}`),
    ]);
    if (!sRes.ok || !dRes.ok) throw new Error('VTON backend unavailable');
    const status = (await sRes.json()) as VtonBackendStatus;
    const data = await dRes.json();
    return {
      status,
      examples: data.examples || [],
      uploads: data.uploads || [],
      outputs: data.outputs || [],
      hiddenCount: data.hidden_count || 0,
      source: 'fashn-vton',
    };
  } catch {
    const [sRes, dRes] = await Promise.all([
      phpFetch(`/api/status?t=${Date.now()}`),
      phpFetch(`/api/data?t=${Date.now()}`),
    ]);
    const status = (await sRes.json()) as VtonBackendStatus;
    const data = await dRes.json();
    return {
      status,
      examples: data.examples || [],
      uploads: data.uploads || [],
      outputs: data.outputs || [],
      hiddenCount: data.hidden_count || 0,
      source: 'php',
    };
  }
}

export async function deleteVtonImage(id: string): Promise<void> {
  const res = await vtonFetch('/api/delete-image', {
    method: 'POST',
    body: JSON.stringify({ id }),
  });
  const data = await res.json();
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || 'Could not remove photo');
  }
}

export async function restoreVtonPhotos(): Promise<void> {
  await vtonFetch('/api/restore-photos', {
    method: 'POST',
    body: '{}',
  });
}

export async function uploadVtonImage(opts: {
  filename: string;
  dataUrl: string;
  kind: 'person' | 'garment';
}): Promise<VtonItem> {
  const res = await vtonFetch('/api/upload', {
    method: 'POST',
    body: JSON.stringify({
      filename: opts.filename,
      data_url: opts.dataUrl,
      kind: opts.kind,
    }),
  });
  const data = await res.json();
  if (!res.ok || !data?.ok || !data?.item) {
    throw new Error(data?.error || 'Image upload failed');
  }
  return data.item;
}

export async function runVtonPreprocess(opts: {
  personId: string;
  garmentId: string;
  category: string;
}): Promise<{ personPoseUrl: string; raw: any }> {
  const res = await vtonFetch('/api/preprocess', {
    method: 'POST',
    body: JSON.stringify({
      person_id: opts.personId,
      garment_id: opts.garmentId,
      category: opts.category,
    }),
  });
  const data = await res.json();
  if (!res.ok || !data?.ok) throw new Error(data?.error || 'Preprocessing failed');
  return {
    personPoseUrl: data.person_pose || data.person_preprocessed,
    raw: data,
  };
}

export async function startVtonTryOnJob(opts: {
  personId: string;
  garmentId: string;
  bottomGarmentId?: string | null;
  mode: 'instant' | 'fast' | 'quality';
  category: string;
  garmentPhotoType: 'model' | 'flat-lay';
  numTimesteps: number;
  seed: number;
}): Promise<{ jobId: string }> {
  const res = await vtonFetch('/api/tryon', {
    method: 'POST',
    body: JSON.stringify({
      person_id: opts.personId,
      garment_id: opts.garmentId,
      bottom_garment_id: opts.bottomGarmentId || null,
      mode: opts.mode,
      category: opts.category,
      garment_photo_type: opts.garmentPhotoType,
      num_timesteps: opts.numTimesteps,
      guidance_scale: 1.5,
      num_samples: 1,
      seed: opts.seed,
      segmentation_free: true,
    }),
  });
  const data = await res.json();
  if (!res.ok || !data?.ok || !data?.job_id) {
    throw new Error(data?.error || 'Could not start VTON job');
  }
  return { jobId: data.job_id };
}

export async function pollVtonJob(jobId: string): Promise<{
  status: 'running' | 'done' | 'error';
  stage: string;
  step: number;
  total_steps: number;
  elapsed_seconds: number;
  device?: string;
  images?: { url: string; name: string }[];
  error?: string;
}> {
  const res = await vtonFetch(`/api/jobs/${encodeURIComponent(jobId)}?t=${Date.now()}`);
  const data = await res.json();
  if (!res.ok || !data?.ok || !data?.job) {
    throw new Error(data?.error || 'Failed reading VTON job status');
  }
  return data.job;
}

export async function runColorAdvisorAnalysis(opts: {
  dataUrl?: string;
  imageId?: string;
}): Promise<{ analysis: ColorAnalysis; savedItem?: VtonItem }> {
  try {
    const res = await vtonFetch('/api/color-advice', {
      method: 'POST',
      body: JSON.stringify(opts.dataUrl ? { data_url: opts.dataUrl } : { image_id: opts.imageId }),
    });
    const data = await res.json();
    if (!res.ok || !data?.ok || !data?.analysis) throw new Error(data?.error || 'VTON advisor failed');
    // Also persist to PHP/SQL analytics log
    phpFetch('/api/color-advice', {
      method: 'POST',
      body: JSON.stringify({ skin_hex: data.analysis.skin_hex }),
    }).catch(() => {});
    return { analysis: data.analysis, savedItem: data.saved_item };
  } catch {
    const res = await phpFetch('/api/color-advice', {
      method: 'POST',
      body: JSON.stringify({ skin_hex: '#c68b67' }),
    });
    const data = await res.json();
    if (!res.ok || !data?.ok) throw new Error(data?.error || 'Color advice failed');
    return { analysis: data.analysis };
  }
}
