// Google Identity Services flow, wired to /api/Auth/google/* per the backend
// contract: the browser owns a random verifier, the server owns the nonce that
// goes into the ID token, and the two are tied together through a challenge.
//
//   verifier  = 32 random bytes, hex (64 chars)
//   binding   = HEX(SHA256(UTF8(verifier)))  — sent to the challenge endpoint
//   challenge = { challengeId, nonce }       — nonce goes to GIS initialize()
//   sign-in   = POST { idToken, challengeId, flowVerifier }
//
// Every flow is single-use: a consumed challenge or registration ticket forces
// a fresh flow, which this module restarts automatically on those errors.

import { httpClient } from '../runtime.js';
import { ServiceError } from '../api/serviceError.js';

const AUTH_GOOGLE = '/api/Auth/google';
const GIS_SCRIPT_SELECTOR = 'script[src*="accounts.google.com/gsi/client"]';

// The Web Client ID is public (it ships in the page bundle either way); it is
// kept in .env so an environment can override it without a code change.
const CLIENT_ID =
  import.meta.env?.VITE_GOOGLE_CLIENT_ID ||
  '140644515810-c8rfnj6tmsfakleg51is3dafo2u9if5n.apps.googleusercontent.com';

// UI error codes (after validationFields aliasing) that mean "this flow is
// dead, start a new one": both carry single-use challenges or tickets.
const FLOW_RESET_CODES = new Set(['googleCredentials', 'googleTicket']);

export const GOOGLE_CLIENT_ID = CLIENT_ID;
// True when the failure means the Google flow has to restart.
export const isFlowResetError = (code) => FLOW_RESET_CODES.has(code);

// Fields that are safe to log with a diagnostic category. Anything else
// (ID tokens, nonces, verifiers, credentials, raw response bodies) is dropped.
const DIAGNOSTIC_FIELDS = ['stage', 'code', 'status', 'category'];

// Writes one safe diagnostic line for a Google sign-in category.
export function googleDiagnostic(category, detail = {}) {
  if (typeof console === 'undefined') return;
  const safe = {};
  for (const key of DIAGNOSTIC_FIELDS) {
    const value = detail?.[key];
    if (['string', 'number', 'boolean'].includes(typeof value)) safe[key] = value;
  }
  console.warn(`[auth.google] ${category}`, safe);
}

// Hex string of a byte buffer, used for the PKCE verifier.
function toHex(buffer) {
  return Array.from(new Uint8Array(buffer))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

// Fresh flow values: a 64-hex verifier and its SHA-256 binding (uppercase hex,
// exactly what the backend's FlowBinding regex accepts).
export async function createFlowValues() {
  const verifier = toHex(crypto.getRandomValues(new Uint8Array(32)));
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(verifier)
  );
  return { verifier, binding: toHex(digest).toUpperCase() };
}

// Requests a server nonce bound to this flow's verifier hash. An optional
// AbortSignal lets a cancelled form stop the pending request.
export async function requestChallenge(flowBinding, { signal } = {}) {
  const body = await httpClient.post(`${AUTH_GOOGLE}/challenge`, {
    data: { flowBinding },
    auth: false,
    ...(signal ? { signal } : {}),
  });
  if (!body?.challengeId || !body?.nonce) throw new ServiceError('invalidResponse');
  return body;
}

// True when the server-issued challenge can no longer be redeemed.
export function isGoogleFlowExpired(flow, now = Date.now()) {
  return Boolean(flow?.expiresAt && now >= flow.expiresAt);
}

// Exchanges the Google ID token for a PhysioGuide session — or a registration
// ticket when the Google account is new here.
export async function signInWithGoogle({ idToken, challengeId, flowVerifier }) {
  return httpClient.post(`${AUTH_GOOGLE}/sign-in`, {
    data: { idToken, challengeId, flowVerifier },
    auth: false,
  });
}

// Finishes patient registration started with Google.
export async function registerGooglePatient({
  registrationTicket,
  flowVerifier,
  phoneNumber,
  fullName,
  gender,
}) {
  return httpClient.post(`${AUTH_GOOGLE}/register/patient`, {
    data: { registrationTicket, flowVerifier, phoneNumber, fullName, gender },
    auth: false,
  });
}

// Finishes center registration started with Google.
export async function registerGoogleCenter({
  registrationTicket,
  flowVerifier,
  phoneNumber,
  centerName,
  city,
  location,
  latitude,
  longitude,
}) {
  return httpClient.post(`${AUTH_GOOGLE}/register/center`, {
    data: {
      registrationTicket,
      flowVerifier,
      phoneNumber,
      centerName,
      city,
      location,
      latitude,
      longitude,
    },
    auth: false,
  });
}

// Resolves once the GIS script has attached its API to the page. Rejects with
// a stable, separate code when the script is missing or blocked
// (googleScriptUnavailable), when the wait times out (googleScriptTimeout), or
// when the caller aborts (cancelled). This keeps GIS load failures separate
// from backend challenge failures.
export function waitForGis(timeoutMs = 12000, { signal } = {}) {
  const apiReady = () => Boolean(globalThis.google?.accounts?.id);
  if (apiReady()) return Promise.resolve(true);
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.reject(new ServiceError('googleScriptUnavailable'));
  }
  if (signal?.aborted) return Promise.reject(new ServiceError('cancelled'));

  return new Promise((resolve, reject) => {
    const script = document.querySelector?.(GIS_SCRIPT_SELECTOR) ?? null;
    let settled = false;
    let timeoutId = null;
    let pollId = null;

    const cleanup = () => {
      if (timeoutId !== null) {
        clearTimeout(timeoutId);
        timeoutId = null;
      }
      if (pollId !== null) {
        clearInterval(pollId);
        pollId = null;
      }
      script?.removeEventListener?.('error', onScriptError);
      script?.removeEventListener?.('load', onScriptLoad);
      signal?.removeEventListener?.('abort', onAbort);
    };
    const settle = (finish, value) => {
      if (settled) return;
      settled = true;
      cleanup();
      finish(value);
    };
    const check = () => {
      if (apiReady()) settle(resolve, true);
    };
    const onScriptLoad = () => check();
    const onScriptError = () =>
      settle(reject, new ServiceError('googleScriptUnavailable'));
    const onAbort = () => settle(reject, new ServiceError('cancelled'));

    if (!script) {
      settle(reject, new ServiceError('googleScriptUnavailable'));
      return;
    }
    // The GIS tag is async/defer. If the page load has finished and the API
    // is still absent, the script has finished without creating it.
    if (document.readyState === 'complete') {
      settle(reject, new ServiceError('googleScriptUnavailable'));
      return;
    }

    script.addEventListener?.('error', onScriptError);
    script.addEventListener?.('load', onScriptLoad);
    signal?.addEventListener?.('abort', onAbort, { once: true });

    timeoutId = setTimeout(
      () => settle(reject, new ServiceError('googleScriptTimeout')),
      timeoutMs
    );
    pollId = setInterval(check, 100);
    check();
  });
}
