import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getAuth, signInAnonymously, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import { getFirestore, doc, setDoc, getDoc, updateDoc, onSnapshot } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

const firebaseConfig = {
  apiKey: 'AIzaSyBh9V-_uVNA7zPm4jblfdbnIyJwcOJpOvs',
  authDomain: 'hot-streak-ac729.firebaseapp.com',
  projectId: 'hot-streak-ac729',
  storageBucket: 'hot-streak-ac729.firebasestorage.app',
  messagingSenderId: '304982298893',
  appId: '1:304982298893:web:83afac9e7626c550b22044'
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

export function initAuth(onReady, onError) {
  let settled = false;

  onAuthStateChanged(
    auth,
    (user) => {
      if (user) {
        settled = true;
        onReady(user);
      }
    },
    (err) => {
      settled = true;
      onError?.(err);
    }
  );

  signInAnonymously(auth).catch((err) => {
    if (!settled) {
      onError?.(err);
    }
  });
}

export async function createRoomDoc(code, hostId, playerName) {
  await setDoc(doc(db, 'rooms', code), {
    roomCode: code,
    hostId,
    phase: 'WAITING',
    players: [{ id: hostId, name: playerName, isBot: false, money: 10, ticket: null, sideBet: null, hand: [], insertedCard: null }]
  });
}

export async function joinRoomDoc(code, uid, playerName) {
  const roomRef = doc(db, 'rooms', code);
  const snap = await getDoc(roomRef);
  if (!snap.exists()) return { ok: false, error: 'ไม่พบรหัสห้องนี้ครับ' };
  const data = snap.data();
  if (data.phase !== 'WAITING') return { ok: false, error: 'ห้องนี้เริ่มเกมไปแล้วครับ' };
  if (data.players.length >= 8) return { ok: false, error: 'ห้องเต็มแล้วครับ' };
  if (!data.players.some(p => p.id === uid)) {
    await updateDoc(roomRef, {
      players: [...data.players, { id: uid, name: playerName, isBot: false, money: 10, ticket: null, sideBet: null, hand: [], insertedCard: null }]
    });
  }
  return { ok: true };
}

export async function updateRoomState(code, nextState) {
  await updateDoc(doc(db, 'rooms', code), nextState);
}

export function subscribeRoom(code, onData) {
  return onSnapshot(doc(db, 'rooms', code), snap => {
    if (snap.exists()) onData(snap.data());
  });
}
