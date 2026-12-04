/**
 * Browser-native randomness helpers. Web Crypto is required for password
 * hashing, so the same guard reports a clear configuration error when the app
 * is served from an insecure context where `crypto.subtle` is unavailable.
 */

import { AppError, ERROR_CODES } from './errors.js';
import { bytesToBase64Url } from './encoding.js';

export function getCryptoApi() {
  const cryptoApi = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;
  if (!cryptoApi || !cryptoApi.subtle || typeof cryptoApi.getRandomValues !== 'function') {
    throw new AppError(
      ERROR_CODES.CRYPTO_UNAVAILABLE,
      'Password hashing is unavailable. Open the app over localhost or HTTPS.',
    );
  }
  return cryptoApi;
}

export function randomBytes(length) {
  if (!Number.isInteger(length) || length <= 0) {
    throw new AppError(ERROR_CODES.INTERNAL_ERROR, 'Random byte length must be a positive integer.');
  }
  const bytes = new Uint8Array(length);
  getCryptoApi().getRandomValues(bytes);
  return bytes;
}

export function randomBase64Url(byteLength = 32) {
  return bytesToBase64Url(randomBytes(byteLength));
}
