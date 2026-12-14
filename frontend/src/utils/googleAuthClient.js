import { Capacitor } from '@capacitor/core';
import { GoogleAuth } from '@codetrix-studio/capacitor-google-auth';
import { signInWithPopup } from 'firebase/auth';
import { auth, googleProvider } from './firebase';

export const GOOGLE_WEB_CLIENT_ID =
  import.meta.env.VITE_GOOGLE_CLIENT_ID ||
  '278306945289-r9lhjks5u61i6706vf4lgv7vq7mvl923.apps.googleusercontent.com';

let nativeInitialized = false;

export const isCapacitorNative = () => {
  try {
    if (Capacitor?.isNativePlatform?.()) return true;
  } catch (_) {}
  if (typeof window === 'undefined') return false;
  return (
    window.location.origin.startsWith('capacitor:') ||
    (window.location.origin.includes('://localhost') && !window.location.port)
  );
};

const ensureNativeGoogleAuthInit = () => {
  if (nativeInitialized) return;
  GoogleAuth.initialize({
    clientId: GOOGLE_WEB_CLIENT_ID,
    scopes: ['profile', 'email'],
    grantOfflineAccess: true
  });
  nativeInitialized = true;
};

const signInWithGoogleIdentityServices = () =>
  new Promise((resolve, reject) => {
    const oauth2 = window?.google?.accounts?.oauth2;
    if (!oauth2?.initTokenClient) {
      reject(new Error('Google Identity Services script is not loaded yet.'));
      return;
    }

    const tokenClient = oauth2.initTokenClient({
      client_id: GOOGLE_WEB_CLIENT_ID,
      scope: 'openid profile email',
      prompt: 'select_account',
      callback: (response) => {
        if (response?.error) {
          reject(new Error(response.error_description || response.error));
          return;
        }
        if (!response?.access_token) {
          reject(new Error('No access token returned by Google.'));
          return;
        }
        resolve({
          idToken: null,
          accessToken: response.access_token
        });
      },
      error_callback: (err) => {
        reject(new Error(err?.message || 'Google Sign-In popup failed or was closed.'));
      }
    });

    tokenClient.requestAccessToken();
  });

/**
 * Unified Google OAuth sign-in for both Capacitor Android/iOS apps and Web browsers.
 * Returns `{ idToken, accessToken }` suitable for `POST /api/auth/google`.
 */
export const signInWithGoogleUnified = async () => {
  if (isCapacitorNative()) {
    ensureNativeGoogleAuthInit();
    const googleUser = await GoogleAuth.signIn();
    const idToken = googleUser?.authentication?.idToken || googleUser?.idToken || null;
    const accessToken = googleUser?.authentication?.accessToken || null;
    if (!idToken && !accessToken) {
      throw new Error('Google Sign-In returned empty credentials.');
    }
    return { idToken, accessToken, googleUser };
  }

  // Web Browser: try Firebase Google Popup first, then fall back to GIS TokenClient if domain is unauthorized
  try {
    const result = await signInWithPopup(auth, googleProvider);
    if (result?.user) {
      const idToken = await result.user.getIdToken();
      return { idToken, accessToken: null, firebaseUser: result.user };
    }
  } catch (fbErr) {
    if (
      fbErr?.code === 'auth/unauthorized-domain' ||
      fbErr?.code === 'auth/operation-not-allowed'
    ) {
      return await signInWithGoogleIdentityServices();
    }
    throw fbErr;
  }

  throw new Error('Google Sign-In did not return a user.');
};

export const signOutGoogleUnified = async () => {
  try {
    if (isCapacitorNative()) {
      ensureNativeGoogleAuthInit();
      await GoogleAuth.signOut();
    }
  } catch (_) {}
  try {
    await auth.signOut();
  } catch (_) {}
};
