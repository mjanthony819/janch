// Google sign-in and saved items, through Firebase. Loaded only after someone
// asks to save or to see what they saved.
import { firebaseConfig, savingOn, SDK } from './config.js';

export const available = () => Boolean(firebaseConfig) && savingOn;

let ready;
export function load() {
  ready ??= (async () => {
    const [{ initializeApp }, auth, db] = await Promise.all(['app', 'auth', 'firestore-lite'].map((m) => import(`${SDK}/firebase-${m}.js`)));
    const app = initializeApp(firebaseConfig);
    // Signed in for this tab only, so a shared phone or computer does not stay open.
    const session = auth.initializeAuth(app, { persistence: auth.browserSessionPersistence, popupRedirectResolver: auth.browserPopupRedirectResolver });
    await session.authStateReady();
    return { auth, db, session, store: db.getFirestore(app) };
  })();
  ready.catch(() => { ready = undefined; }); // a failed load can be tried again
  return ready;
}

const mine = ({ db, session, store }) => db.collection(store, 'users', session.currentUser.uid, 'saved');

export const user = async () => (await load()).session.currentUser;

export async function signIn() {
  const { auth, session } = await load();
  if (session.currentUser) return session.currentUser;
  const google = new auth.GoogleAuthProvider();
  google.setCustomParameters({ prompt: 'select_account' });
  return (await auth.signInWithPopup(session, google)).user;
}

export async function signOut() {
  const { auth, session } = await load();
  await auth.signOut(session);
}

export async function save(item) {
  const c = await load();
  return (await c.db.addDoc(mine(c), { ...item, savedAt: c.db.serverTimestamp() })).id;
}

export async function list() {
  const c = await load();
  const found = await c.db.getDocs(c.db.query(mine(c), c.db.orderBy('savedAt', 'desc'), c.db.limit(100)));
  return found.docs.map((d) => { const v = d.data(); return { id: d.id, ...v, savedAt: v.savedAt.toDate() }; });
}

export async function remove(id) {
  const c = await load();
  await c.db.deleteDoc(c.db.doc(mine(c), id));
}

/** Deletes every saved item, then the account itself. */
export async function removeAccount() {
  const c = await load();
  // Google is asked again first. If that is cancelled, nothing has been deleted.
  await c.auth.reauthenticateWithPopup(c.session.currentUser, new c.auth.GoogleAuthProvider());
  for (;;) {
    const { docs } = await c.db.getDocs(c.db.query(mine(c), c.db.limit(100)));
    if (!docs.length) break;
    await Promise.all(docs.map((d) => c.db.deleteDoc(d.ref)));
  }
  await c.auth.deleteUser(c.session.currentUser);
}

/** Plain words for the errors people will actually meet. */
export function explain(err) {
  const code = String(err?.code ?? '');
  if (/popup-closed|cancelled-popup|user-cancelled/.test(code)) return 'Sign-in was closed, so nothing changed.';
  if (/popup-blocked/.test(code)) return 'Your browser blocked the Google window. Allow pop-ups for this page, then try again.';
  if (/user-mismatch/.test(code)) return 'That is a different Google account, so nothing was deleted.';
  if (/network|unavailable/.test(code) || err instanceof TypeError) return 'Google could not be reached. Check your connection, then try again.';
  if (/permission-denied/.test(code)) return 'This could not be saved. Sign out, sign in again, then try once more.';
  return 'Something went wrong, so this did not finish. Please try again.';
}
