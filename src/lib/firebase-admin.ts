import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { loadFirebaseProjectId } from './firebase-config.ts';

const adminApp = getApps().length
  ? getApp()
  : initializeApp({
      projectId: loadFirebaseProjectId(process.env),
    });

export const adminAuth = getAuth(adminApp);
