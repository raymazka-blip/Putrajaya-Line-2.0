import { serializeQrPayload } from '../domain/transitRules';
import type { GateRecord, QrTicketPayload } from '../domain/types';

const ECDSA_KEY_STORAGE = 'pyline_keystore_ecdsa_v1';
const HMAC_KEY_STORAGE = 'pyline_keystore_hmac_v1';

function bytesToHex(bytes: ArrayBuffer | Uint8Array): string {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  return Array.from(arr)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim();
  const out = new Uint8Array(Math.floor(clean.length / 2));
  for (let i = 0; i < out.length; i += 1) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function hasSubtleCrypto(): boolean {
  return typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.subtle !== 'undefined';
}

async function getOrCreateEcdsaKeyPair(): Promise<CryptoKeyPair> {
  const raw = localStorage.getItem(ECDSA_KEY_STORAGE);
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as { publicJwk: JsonWebKey; privateJwk: JsonWebKey };
      const publicKey = await crypto.subtle.importKey(
        'jwk',
        parsed.publicJwk,
        { name: 'ECDSA', namedCurve: 'P-256' },
        true,
        ['verify']
      );
      const privateKey = await crypto.subtle.importKey(
        'jwk',
        parsed.privateJwk,
        { name: 'ECDSA', namedCurve: 'P-256' },
        true,
        ['sign']
      );
      return { publicKey, privateKey };
    } catch {
      // Regenerate below if stored JWK was corrupted
    }
  }

  const pair = await crypto.subtle.generateKey(
    { name: 'ECDSA', namedCurve: 'P-256' },
    true,
    ['sign', 'verify']
  );
  const publicJwk = await crypto.subtle.exportKey('jwk', pair.publicKey);
  const privateJwk = await crypto.subtle.exportKey('jwk', pair.privateKey);
  localStorage.setItem(ECDSA_KEY_STORAGE, JSON.stringify({ publicJwk, privateJwk }));
  return pair;
}

async function getOrCreateHmacKey(): Promise<CryptoKey> {
  const raw = localStorage.getItem(HMAC_KEY_STORAGE);
  if (raw) {
    try {
      const jwk = JSON.parse(raw) as JsonWebKey;
      return await crypto.subtle.importKey(
        'jwk',
        jwk,
        { name: 'HMAC', hash: 'SHA-256' },
        true,
        ['sign', 'verify']
      );
    } catch {
      // Regenerate below if corrupted
    }
  }

  const key = await crypto.subtle.generateKey(
    { name: 'HMAC', hash: 'SHA-256' },
    true,
    ['sign', 'verify']
  );
  const jwk = await crypto.subtle.exportKey('jwk', key);
  localStorage.setItem(HMAC_KEY_STORAGE, JSON.stringify(jwk));
  return key;
}

export async function signQrTicketPayload(payload: QrTicketPayload): Promise<string> {
  const message = new TextEncoder().encode(serializeQrPayload(payload));
  if (!hasSubtleCrypto()) {
    // Non-secure context fallback hash
    return simpleFallbackHex(serializeQrPayload(payload), 'ECDSA-SIM');
  }
  const { privateKey } = await getOrCreateEcdsaKeyPair();
  const signature = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    privateKey,
    message
  );
  return bytesToHex(signature);
}

export async function verifyQrTicketSignature(
  payload: QrTicketPayload,
  signatureHex: string
): Promise<boolean> {
  if (!signatureHex || signatureHex.length < 16) return false;
  if (!hasSubtleCrypto()) {
    return signatureHex === simpleFallbackHex(serializeQrPayload(payload), 'ECDSA-SIM');
  }
  try {
    const { publicKey } = await getOrCreateEcdsaKeyPair();
    const message = new TextEncoder().encode(serializeQrPayload(payload));
    const sigBytes = hexToBytes(signatureHex);
    return await crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      publicKey,
      sigBytes.buffer as ArrayBuffer,
      message
    );
  } catch {
    return false;
  }
}

export function serializeGateRecordForHmac(
  record: Omit<GateRecord, 'hmacHex' | 'synced' | 'syncedAtMs'>
): string {
  return [
    'PYLINE-GATE-V1',
    record.uuid,
    record.stationCode,
    record.direction,
    record.method,
    record.credentialRef,
    record.outcome,
    record.reason,
    String(record.fareSen),
    record.balanceAfterSen === null ? 'null' : String(record.balanceAfterSen),
    record.isOffline ? '1' : '0',
    String(record.createdAtMs),
  ].join('|');
}

export async function computeGateRecordHmac(
  record: Omit<GateRecord, 'hmacHex' | 'synced' | 'syncedAtMs'>
): Promise<string> {
  const canonical = serializeGateRecordForHmac(record);
  if (!hasSubtleCrypto()) {
    return simpleFallbackHex(canonical, 'HMAC-SIM');
  }
  const key = await getOrCreateHmacKey();
  const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(canonical));
  return bytesToHex(mac);
}

export async function verifyGateRecordHmac(record: GateRecord): Promise<boolean> {
  if (!record.hmacHex) return false;
  const canonical = serializeGateRecordForHmac(record);
  if (!hasSubtleCrypto()) {
    return record.hmacHex === simpleFallbackHex(canonical, 'HMAC-SIM');
  }
  try {
    const key = await getOrCreateHmacKey();
    const sigBytes = hexToBytes(record.hmacHex);
    return await crypto.subtle.verify(
      'HMAC',
      key,
      sigBytes.buffer as ArrayBuffer,
      new TextEncoder().encode(canonical)
    );
  } catch {
    return false;
  }
}

export async function hashPin(pin: string): Promise<string> {
  const salted = `pyline-staff-pin-v1::${pin}`;
  if (!hasSubtleCrypto()) {
    return simpleFallbackHex(salted, 'PIN');
  }
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salted));
  return bytesToHex(digest);
}

export function generateUuid(): string {
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function simpleFallbackHex(input: string, salt: string): string {
  let h1 = 0xdeadbeef ^ salt.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}
