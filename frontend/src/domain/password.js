/**
 * PBKDF2-SHA-256 password hashing using the Web Crypto API.
 *
 * Stored format:
 *   pbkdf2-sha256$<iterations>$<saltBase64>$<hashBase64>
 *
 * The iteration count is stored per hash so it can be raised in the future
 * without invalidating existing accounts. Each password gets a fresh random
 * salt; the plaintext password is never written anywhere.
 */

import { AppError, ERROR_CODES } from './errors.js';
import { base64ToBytes, bytesToBase64 } from './encoding.js';
import { getCryptoApi, randomBytes } from './random.js';

export const PASSWORD_HASH_PREFIX = 'pbkdf2-sha256';
export const PBKDF2_ALGORITHM = 'PBKDF2';
export const PBKDF2_HASH = 'SHA-256';
export const PBKDF2_ITERATIONS = 210_000;
export const PASSWORD_SALT_BYTES = 16;
export const PASSWORD_KEY_BYTES = 32;

const MAX_ITERATIONS = 10_000_000;
const encoder = new TextEncoder();

async function deriveBits(password, salt, iterations, keyBytes) {
  const cryptoApi = getCryptoApi();
  const keyMaterial = await cryptoApi.subtle.importKey(
    'raw',
    encoder.encode(password),
    PBKDF2_ALGORITHM,
    false,
    ['deriveBits'],
  );
  const derived = await cryptoApi.subtle.deriveBits(
    {
      name: PBKDF2_ALGORITHM,
      salt,
      iterations,
      hash: PBKDF2_HASH,
    },
    keyMaterial,
    keyBytes * 8,
  );
  return new Uint8Array(derived);
}

function equalBytes(left, right) {
  if (left.length !== right.length) {
    return false;
  }
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left[index] ^ right[index];
  }
  return difference === 0;
}

/** Derives and encodes a new password hash. */
export async function hashPassword(password) {
  if (typeof password !== 'string' || password.length === 0) {
    throw new AppError(ERROR_CODES.VALIDATION_ERROR, 'Password is required');
  }
  const salt = randomBytes(PASSWORD_SALT_BYTES);
  const hash = await deriveBits(
    password,
    salt,
    PBKDF2_ITERATIONS,
    PASSWORD_KEY_BYTES,
  );
  return `${PASSWORD_HASH_PREFIX}$${PBKDF2_ITERATIONS}$${bytesToBase64(salt)}$${bytesToBase64(hash)}`;
}

/** Parses a stored hash, returning null when the format is not understood. */
export function parsePasswordHash(encoded) {
  if (typeof encoded !== 'string') {
    return null;
  }
  const parts = encoded.split('$');
  if (parts.length !== 4 || parts[0] !== PASSWORD_HASH_PREFIX) {
    return null;
  }
  const iterations = Number(parts[1]);
  if (
    !Number.isInteger(iterations)
    || iterations < 1
    || iterations > MAX_ITERATIONS
  ) {
    return null;
  }
  try {
    const salt = base64ToBytes(parts[2]);
    const hash = base64ToBytes(parts[3]);
    if (salt.length < 8 || hash.length < 16) {
      return null;
    }
    return { iterations, salt, hash };
  } catch {
    return null;
  }
}

export function isPasswordHash(value) {
  return parsePasswordHash(value) !== null;
}

/**
 * Verifies a password against a stored hash. Returns false for malformed
 * hashes or a mismatch. Throws only when Web Crypto itself is unavailable.
 */
export async function verifyPassword(password, encoded) {
  if (typeof password !== 'string' || password.length === 0) {
    return false;
  }
  const parsed = parsePasswordHash(encoded);
  if (!parsed) {
    return false;
  }
  // Ensure crypto availability errors are surfaced instead of looking like a
  // simple password mismatch.
  getCryptoApi();
  try {
    const derived = await deriveBits(
      password,
      parsed.salt,
      parsed.iterations,
      parsed.hash.length,
    );
    return equalBytes(derived, parsed.hash);
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    return false;
  }
}
