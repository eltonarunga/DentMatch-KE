import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  loadFirebaseClientConfig,
  loadFirebaseProjectId,
} from '../src/lib/firebase-config.ts';

describe('Firebase environment configuration', () => {
  it('loads client config from VITE_FIREBASE_* variables', () => {
    const config = loadFirebaseClientConfig({
      VITE_FIREBASE_API_KEY: 'test-browser-key',
      VITE_FIREBASE_AUTH_DOMAIN: 'example.firebaseapp.com',
      VITE_FIREBASE_PROJECT_ID: 'example-project',
      VITE_FIREBASE_STORAGE_BUCKET: 'example.appspot.com',
      VITE_FIREBASE_MESSAGING_SENDER_ID: '1234567890',
      VITE_FIREBASE_APP_ID: '1:1234567890:web:abcdef',
    });

    assert.equal(config.projectId, 'example-project');
    assert.equal(config.apiKey, 'test-browser-key');
    assert.equal(config.measurementId, undefined);
  });

  it('rejects missing client configuration', () => {
    assert.throws(
      () => loadFirebaseClientConfig({}),
      /Missing VITE_FIREBASE_API_KEY/
    );
  });

  it('loads the admin project id from FIREBASE_PROJECT_ID or the Vite fallback', () => {
    assert.equal(
      loadFirebaseProjectId({ FIREBASE_PROJECT_ID: 'admin-project' }),
      'admin-project'
    );
    assert.equal(
      loadFirebaseProjectId({ VITE_FIREBASE_PROJECT_ID: 'vite-project' }),
      'vite-project'
    );
  });
});
