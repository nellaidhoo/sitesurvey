import type { ComponentCategory } from '@siteplan/domain';
import type { ComponentSpecLookupResult } from './types';

const CACHE_KEY = 'siteplan.ai-spec-lookup-cache.v1';
const SUCCESS_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const PARTIAL_TTL_MS = 24 * 60 * 60 * 1000;

type CacheShape = Record<string, { storedAt: number; result: ComponentSpecLookupResult }>;

function readCache(): CacheShape {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as CacheShape) : {};
  } catch {
    return {};
  }
}

function writeCache(cache: CacheShape): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
  } catch {
    // Ignore storage quota errors - cache is best-effort.
  }
}

export function normalizeLookupPart(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function buildLookupCacheKey(input: {
  manufacturer: string;
  model: string;
  category: ComponentCategory;
  modelId: string;
  promptVersion: string;
}): string {
  return [
    normalizeLookupPart(input.manufacturer),
    normalizeLookupPart(input.model),
    input.category,
    normalizeLookupPart(input.modelId),
    input.promptVersion,
  ].join('::');
}

export function getCachedLookup(key: string): ComponentSpecLookupResult | null {
  const cache = readCache();
  const entry = cache[key];
  if (!entry) return null;

  const ttl = entry.result.status === 'found' ? SUCCESS_TTL_MS : PARTIAL_TTL_MS;
  if (Date.now() - entry.storedAt > ttl) {
    delete cache[key];
    writeCache(cache);
    return null;
  }

  return {
    ...entry.result,
    cacheHit: true,
    specProvenance: {
      ...entry.result.specProvenance,
      cacheHit: true,
    },
  };
}

export function setCachedLookup(key: string, result: ComponentSpecLookupResult): void {
  const cache = readCache();
  cache[key] = { storedAt: Date.now(), result: { ...result, cacheHit: false } };
  writeCache(cache);
}

export function clearCachedLookup(key: string): void {
  const cache = readCache();
  if (cache[key]) {
    delete cache[key];
    writeCache(cache);
  }
}