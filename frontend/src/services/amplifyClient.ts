import { Amplify } from 'aws-amplify';
import { generateClient } from 'aws-amplify/data';

let amplifyActive = false;
let amplifyOutputsCache: any = null;
let dataClientCache: any = null;

export async function initAmplifyIfPresent(): Promise<boolean> {
  if (import.meta.env.VITE_BACKEND_MODE === 'local') {
    amplifyActive = false;
    return false;
  }

  try {
    const res = await fetch('/amplify_outputs.json', { cache: 'no-store' });
    if (!res.ok) {
      amplifyActive = false;
      return false;
    }
    const outputs = await res.json();
    if (outputs && (outputs.auth?.user_pool_id || outputs.data?.url)) {
      Amplify.configure(outputs);
      amplifyOutputsCache = outputs;
      amplifyActive = true;
      return true;
    }
  } catch {
    amplifyActive = false;
  }
  return false;
}

export function isAmplifyEnabled(): boolean {
  return amplifyActive;
}

export function getAmplifyOutputs() {
  return amplifyOutputsCache;
}

export function getAmplifyDataClient(): any {
  if (!amplifyActive) return null;
  if (!dataClientCache) {
    dataClientCache = generateClient();
  }
  return dataClientCache;
}
