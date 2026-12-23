import AsyncStorage from '@react-native-async-storage/async-storage';
import { NativeModules, Platform } from 'react-native';

const HOST_STORAGE_KEY = 'ATELIER_SERVER_HOST_V1';

function detectMetroHost(): string | null {
  try {
    const candidates = [
      NativeModules.SourceCode?.scriptURL,
      NativeModules.PlatformConstants?.ServerHost,
    ];
    for (const raw of candidates) {
      if (!raw || typeof raw !== 'string') continue;
      const m = raw.match(/^(?:https?:\/\/)?([^/:]+)(?::\d+)?/i);
      const h = m?.[1];
      if (h && h !== 'localhost' && h !== '127.0.0.1' && h !== '10.0.2.2') {
        return h;
      }
    }
  } catch {
    // ignore
  }
  return null;
}

// Physical devices running via Expo Go auto-detect the PC LAN IP; Emulators use 10.0.2.2
export const LAN_HINT_HOST = detectMetroHost() || '192.168.1.5';
export const DEFAULT_SERVER_HOST =
  detectMetroHost() || (Platform.OS === 'android' ? '10.0.2.2' : '127.0.0.1');

export interface BackendHosts {
  host: string;
  phpPort: number;
  vtonPort: number;
  webPort: number;
}

let cachedHost = DEFAULT_SERVER_HOST;

async function isPhpReachable(host: string, timeoutMs = 1500): Promise<boolean> {
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
  try {
    const res = await fetch(`http://${host}:8765/api/status`, ctrl ? { signal: ctrl.signal } : {});
    return res.ok;
  } catch {
    return false;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function probeBestServerHost(): Promise<string> {
  if (await isPhpReachable(cachedHost, 1200)) {
    return cachedHost;
  }
  if (cachedHost !== LAN_HINT_HOST && (await isPhpReachable(LAN_HINT_HOST, 1800))) {
    return saveServerHost(LAN_HINT_HOST);
  }
  return cachedHost;
}

export async function loadSavedServerHost(): Promise<string> {
  try {
    const val = await AsyncStorage.getItem(HOST_STORAGE_KEY);
    if (val && val.trim()) {
      cachedHost = val.trim();
    }
  } catch {
    // ignore storage errors
  }
  if (Platform.OS === 'android' && cachedHost === '10.0.2.2') {
    await probeBestServerHost();
  }
  return cachedHost;
}

export async function saveServerHost(nextHost: string): Promise<string> {
  const clean = nextHost
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/[:/].*$/, '') || DEFAULT_SERVER_HOST;
  cachedHost = clean;
  try {
    await AsyncStorage.setItem(HOST_STORAGE_KEY, clean);
  } catch {
    // ignore
  }
  return clean;
}

export function getServerHost(): string {
  return cachedHost;
}

export function getPhpBaseUrl(host = cachedHost): string {
  return `http://${host}:8765`;
}

export function getVtonBaseUrl(host = cachedHost): string {
  return `http://${host}:8766`;
}

export function getStudioWebUrl(host = cachedHost): string {
  return `http://${host}:8000/?embed3d=1`;
}

/**
 * Resolve relative image URLs (/uploads/..., /examples/data/..., /outputs/..., /garment_polo.jpg)
 * against either the FASHN VTON backend (:8766) or PHP + SQL backend (:8765).
 */
export function resolveMediaUrl(url: string | undefined | null, source: 'php' | 'vton' = 'php'): string {
  if (!url) return '';
  if (url.startsWith('data:') || url.startsWith('http://') || url.startsWith('https://') || url.startsWith('file://')) {
    return url;
  }
  const clean = url.startsWith('/') ? url : `/${url}`;
  if (
    clean.startsWith('/examples/data/') ||
    clean.startsWith('/outputs/') ||
    (source === 'vton' && clean.startsWith('/uploads/'))
  ) {
    return `${getVtonBaseUrl()}${clean}`;
  }
  return `${getPhpBaseUrl()}${clean}`;
}
