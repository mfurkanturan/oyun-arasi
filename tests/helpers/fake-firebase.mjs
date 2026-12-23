// firebase-client.js'i tarayıcısız ve internetsiz sınamak için sahte Firebase. Gerçek dosya çalışır; yalnızca
// gstatic.com'dan gelen kitaplıklar bellekteki sade karşılıklarıyla değiştirilir.
//   const fake = await installFirebase();  fake.offline = true → yazmalar gerçekteki gibi hiç sonuçlanmaz.
import { registerHooks } from 'node:module';

const NAMES = {
  app: ['initializeApp', 'getApps'],
  auth: ['EmailAuthProvider', 'connectAuthEmulator', 'createUserWithEmailAndPassword', 'deleteUser', 'getAuth', 'onAuthStateChanged', 'reauthenticateWithCredential', 'sendEmailVerification', 'sendPasswordResetEmail', 'signInWithEmailAndPassword', 'signOut', 'updateProfile'],
  firestore: ['collection', 'connectFirestoreEmulator', 'deleteDoc', 'doc', 'getDoc', 'getDocs', 'getFirestore', 'serverTimestamp', 'setDoc', 'updateDoc']
};

export async function installFirebase() {
  const docs = new Map();
  const listeners = new Set();
  const auth = { currentUser: null };
  const setUser = user => { auth.currentUser = user; listeners.forEach(listener => listener(user)); };
  const write = change => (fake.offline ? new Promise(() => {}) : fake.denyWrites ? Promise.reject(new Error('permission-denied')) : new Promise(resolve => setTimeout(() => { change(); resolve(); }, 1)));
  const snapshot = path => ({ ref: path, exists: () => docs.has(path), data: () => structuredClone(docs.get(path)) });
  const fake = globalThis.__fakeFirebase = {
    docs, auth, setUser, offline: false, denyWrites: false,
    initializeApp: () => ({}), getApps: () => [], getAuth: () => auth, getFirestore: () => ({}),
    connectAuthEmulator() {}, connectFirestoreEmulator() {}, EmailAuthProvider: { credential: () => ({}) },
    onAuthStateChanged(_, listener) { listeners.add(listener); queueMicrotask(() => listener(auth.currentUser)); return () => listeners.delete(listener); },
    async createUserWithEmailAndPassword(_, email) { const user = { uid: `u-${email}`, email, displayName: null }; setUser(user); return { user }; },
    async signInWithEmailAndPassword(_, email) { const user = { uid: `u-${email}`, email, displayName: 'Ada' }; setUser(user); return { user }; },
    async updateProfile(user, values) { await new Promise(resolve => setTimeout(resolve, 5)); Object.assign(user, values); },
    async signOut() { setUser(null); }, async deleteUser() { setUser(null); },
    async sendEmailVerification() {}, async sendPasswordResetEmail() {}, async reauthenticateWithCredential() {},
    doc: (_, ...parts) => parts.join('/'), collection: (_, ...parts) => parts.join('/'), serverTimestamp: () => 'now',
    async getDoc(path) { return snapshot(path); },
    async getDocs(path) { return { docs: [...docs.keys()].filter(key => key.startsWith(`${path}/`)).map(snapshot) }; },
    setDoc: (path, data, { merge = false } = {}) => write(() => docs.set(path, { ...(merge ? docs.get(path) : {}), ...structuredClone(data) })),
    updateDoc: (path, data) => write(() => docs.set(path, { ...docs.get(path), ...structuredClone(data) })),
    deleteDoc: path => write(() => docs.delete(path))
  };

  const storage = new Map();
  globalThis.localStorage = { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, String(value)), removeItem: key => storage.delete(key) };
  globalThis.sessionStorage = { getItem: () => null, setItem() {} };
  globalThis.location = { hostname: 'localhost', search: '' };
  globalThis.document = { hidden: false, addEventListener() {} };
  // Bekleme süreleri yüzde birine iner; testler saniyelerce sürmez.
  globalThis.window = { addEventListener() {}, setTimeout: (run, ms) => setTimeout(run, ms / 100), clearTimeout };

  registerHooks({
    resolve: (specifier, context, next) => (specifier.startsWith('https://www.gstatic.com/') ? { url: specifier, shortCircuit: true } : next(specifier, context)),
    load(url, context, next) {
      const part = url.match(/firebase-(app|auth|firestore)\.js$/)?.[1];
      if (!part) return next(url, context);
      return { format: 'module', shortCircuit: true, source: NAMES[part].map(name => `export const ${name} = globalThis.__fakeFirebase.${name};`).join('\n') };
    }
  });
  return fake;
}
