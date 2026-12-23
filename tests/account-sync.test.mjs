// Hesap ve bulut kaydı: firebase-client.js'in gerçek kodu, sahte Firebase üzerinde.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { installFirebase } from './helpers/fake-firebase.mjs';

const fake = await installFirebase();
const client = await import('../firebase-client.js');
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
// Sonucu bekler (en çok 3 sn); makine yavaşken sabit bekleme süresi testi yanlış yere düşürmesin.
const until = async check => { for (let i = 0; i < 300 && !check(); i += 1) await wait(10); assert.ok(check(), String(check)); };
const within = (promise, ms) => Promise.race([promise.then(() => 'bitti'), wait(ms).then(() => 'takıldı')]);

beforeEach(async () => {
  Object.assign(fake, { offline: false, denyWrites: false });
  fake.setUser(null);
  await wait(10);
  fake.docs.clear();
});

const startGame = state => {
  const box = { state };
  const sync = client.syncGameOnAccountChange('2048', {
    read: () => box.state, write: next => { box.state = next; }, isValid: value => Number.isFinite(value?.best),
    merge: (a, b) => ({ ...b, best: Math.max(a.best, b.best) }), getStats: value => ({ bestScore: value.best })
  });
  return { box, sync };
};

test('internet yokken çıkış yapmak takılmaz', async () => {
  const { box, sync } = startGame({ best: 10 });
  await client.signIn('a@example.com', 'x');
  await wait(20);
  fake.offline = true;
  box.state = { best: 20 };
  sync.save(box.state);
  assert.equal(await within(client.signOutUser(), 1000), 'bitti');
  assert.equal(fake.auth.currentUser, null);
  sync.destroy();
});

test('yeni üyenin adı profile yazılır (giriş dinleyicisi önce davransa da)', async () => {
  const stop = client.listenToAuth(() => {});
  await client.signUp('yeni@example.com', 'x', 'Ada');
  await until(() => fake.docs.get('users/u-yeni@example.com')?.displayName === 'Ada');
  stop();
});

test('hesap açıldıysa profil yazılamasa da kayıt ve giriş başarılı sayılır', async () => {
  fake.denyWrites = true;
  await assert.doesNotReject(client.signUp('b@example.com', 'x', 'Ada'));
  await assert.doesNotReject(client.signIn('b@example.com', 'x'));
});

test('oyun kaydı hesaba yazılır, başka cihazdaki daha iyi rekor korunur', async () => {
  fake.docs.set('users/u-c@example.com/games/2048', { state: { best: 90 }, stats: {}, clientUpdatedAt: 5 });
  const { box, sync } = startGame({ best: 40 });
  await client.signIn('c@example.com', 'x');
  await until(() => box.state.best === 90);
  box.state = { best: 120 };
  sync.save(box.state);
  await until(() => fake.docs.get('users/u-c@example.com/games/2048').state.best === 120);
  sync.destroy();
});

test('hesap silinince profil ve oyun kayıtları buluttan silinir', async () => {
  const { sync } = startGame({ best: 7 });
  await client.signIn('d@example.com', 'x');
  await until(() => fake.docs.has('users/u-d@example.com/games/2048') && fake.docs.get('users/u-d@example.com')?.['gameStats.2048']);
  await client.deleteAccount('x');
  await until(() => fake.docs.size === 0);
  sync.destroy();
});
