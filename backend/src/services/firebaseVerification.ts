import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';
import { sendCustomerEmailVerificationLink } from './email.js';

interface FirebaseServiceAccount {
  project_id?: string;
  client_email?: string;
  private_key?: string;
}

function getFirebaseAuth(): Auth {
  const encodedCredentials = process.env.FIREBASE_SERVICE_ACCOUNT_JSON_BASE64?.trim();
  if (!encodedCredentials) {
    throw new Error('Firebase email verification is not configured.');
  }

  let credentials: FirebaseServiceAccount;
  try {
    credentials = JSON.parse(Buffer.from(encodedCredentials, 'base64').toString('utf8')) as FirebaseServiceAccount;
  } catch {
    throw new Error('Firebase service account configuration is invalid.');
  }

  if (!credentials.project_id || !credentials.client_email || !credentials.private_key) {
    throw new Error('Firebase service account configuration is incomplete.');
  }

  const appName = 'rj-print-hub-email-verification';
  const app = getApps().find((existing) => existing.name === appName) ?? initializeApp({
    credential: cert({
      projectId: credentials.project_id,
      clientEmail: credentials.client_email,
      privateKey: credentials.private_key.replace(/\\n/g, '\n'),
    }),
    projectId: credentials.project_id,
  }, appName);

  return getAuth(app);
}

export async function isFirebaseCustomerEmailVerified(email: string): Promise<boolean> {
  const auth = getFirebaseAuth();
  try {
    const user = await auth.getUserByEmail(email);
    return user.emailVerified;
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'auth/user-not-found') {
      return false;
    }
    throw error;
  }
}

function getVerificationContinueUrl(returnTo?: string): string {
  const configuredUrl = process.env.FIREBASE_CONTINUE_URL?.trim()
    || `${process.env.PUBLIC_ORIGIN?.trim() || 'https://rj-print-hub-customer.vercel.app'}/login?verification=complete`;
  const continueUrl = new URL(configuredUrl);
  continueUrl.searchParams.set('verification', 'complete');
  if (returnTo && returnTo.startsWith('/') && !returnTo.startsWith('//') && !returnTo.startsWith('/login')) {
    continueUrl.searchParams.set('returnTo', returnTo);
  }
  return continueUrl.toString();
}

export async function sendFirebaseCustomerVerificationEmail(
  email: string,
  fullName: string,
  returnTo?: string,
): Promise<boolean> {
  const auth = getFirebaseAuth();
  let user;
  try {
    user = await auth.getUserByEmail(email);
  } catch (error) {
    if (typeof error !== 'object' || error === null || !('code' in error) || error.code !== 'auth/user-not-found') {
      throw error;
    }
    user = await auth.createUser({ email, displayName: fullName });
  }

  if (user.emailVerified) return false;

  const verificationLink = await auth.generateEmailVerificationLink(email, {
    url: getVerificationContinueUrl(returnTo),
    handleCodeInApp: false,
  });
  await sendCustomerEmailVerificationLink(email, verificationLink);
  return true;
}
