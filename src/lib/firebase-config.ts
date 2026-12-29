export interface FirebaseClientConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  measurementId?: string;
}

function requiredEnv(name: string, value: string | undefined): string {
  const trimmed = value?.trim();
  if (!trimmed) {
    throw new Error(
      `Missing ${name}. Copy .env.example to .env and set Firebase client configuration from environment variables.`
    );
  }
  return trimmed;
}

export function loadFirebaseClientConfig(
  env: Record<string, string | undefined>
): FirebaseClientConfig {
  const measurementId = env['VITE_FIREBASE_MEASUREMENT_ID']?.trim();
  return {
    apiKey: requiredEnv('VITE_FIREBASE_API_KEY', env['VITE_FIREBASE_API_KEY']),
    authDomain: requiredEnv('VITE_FIREBASE_AUTH_DOMAIN', env['VITE_FIREBASE_AUTH_DOMAIN']),
    projectId: requiredEnv('VITE_FIREBASE_PROJECT_ID', env['VITE_FIREBASE_PROJECT_ID']),
    storageBucket: requiredEnv(
      'VITE_FIREBASE_STORAGE_BUCKET',
      env['VITE_FIREBASE_STORAGE_BUCKET']
    ),
    messagingSenderId: requiredEnv(
      'VITE_FIREBASE_MESSAGING_SENDER_ID',
      env['VITE_FIREBASE_MESSAGING_SENDER_ID']
    ),
    appId: requiredEnv('VITE_FIREBASE_APP_ID', env['VITE_FIREBASE_APP_ID']),
    ...(measurementId ? { measurementId } : {}),
  };
}

export function loadFirebaseProjectId(
  env: Record<string, string | undefined>
): string {
  return requiredEnv(
    'FIREBASE_PROJECT_ID',
    env['FIREBASE_PROJECT_ID'] || env['VITE_FIREBASE_PROJECT_ID']
  );
}
