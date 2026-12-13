import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLocationAccess } from '../src/location.ts';

const fine = 'android.permission.ACCESS_FINE_LOCATION';
const coarse = 'android.permission.ACCESS_COARSE_LOCATION';
const yes = 'granted', no = 'denied', never = 'never_ask_again';

function fake(allowed = [], reply = {}) {
  const checks = [], prompts = [];
  const api = {
    async check(key) {
      checks.push(key);
      return allowed.includes(key);
    },
    async requestMultiple(keys) {
      prompts.push(keys);
      return reply;
    },
  };
  return { api, checks, prompts };
}

for (const [name, granted, expected] of [
  ['fresh install', [], 'ungranted'],
  ['coarse only', [coarse], 'approximate'],
  ['fine and coarse', [fine, coarse], 'precise'],
  ['fine only', [fine], 'precise'],
]) {
  test('passive check / ' + name, async () => {
    const { api, checks, prompts } = fake(granted);
    const access = createLocationAccess(api);
    assert.equal(await access.check(), expected);
    assert.deepEqual(checks.sort(), [fine, coarse].sort());
    if (granted.length) assert.equal(await access.request(), expected);
    assert.equal(prompts.length, 0);
  });
}

for (const [f, c, expected] of [
  [yes, yes, 'precise'], [yes, no, 'precise'], [yes, never, 'precise'],
  [no, yes, 'approximate'], [no, no, 'denied'], [no, never, 'denied'],
  [never, yes, 'approximate'], [never, no, 'denied'], [never, never, 'blocked'],
  [undefined, never, 'ungranted'], [never, undefined, 'ungranted'],
  [undefined, undefined, 'ungranted'],
]) {
  test('request / fine=' + f + ', coarse=' + c, async () => {
    const { api, prompts } = fake([], { [fine]: f, [coarse]: c });
    assert.equal(await createLocationAccess(api).request(), expected);
    assert.deepEqual(prompts, [[fine, coarse]]);
  });
}

test('reads fresh state after Settings, including revocation', async () => {
  const grants = [];
  const { api, prompts } = fake(grants, { [fine]: never, [coarse]: never });
  const access = createLocationAccess(api);
  assert.equal(await access.request(), 'blocked');
  grants.push(coarse);
  assert.equal(await access.check(), 'approximate');
  grants.length = 0;
  assert.equal(await access.check(), 'ungranted');
  assert.equal(prompts.length, 1);
});

test('a flurry of taps shares one preflight and one native decision', async () => {
  const { api, checks } = fake();
  const response = Promise.withResolvers();
  let requests = 0;
  api.requestMultiple = () => { requests++; return response.promise; };
  const access = createLocationAccess(api);
  const calls = Array.from({ length: 100 }, () => access.request());
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(requests, 1);
  assert.equal(checks.length, 2);
  assert.strictEqual(access.request(), calls[0]);
  response.resolve({ [coarse]: yes });
  assert.deepEqual(await Promise.all(calls), Array(100).fill('approximate'));
});

test('the screen can cancel a prompt while the preflight is pending', async () => {
  const { api, prompts } = fake();
  let visible = true;
  const access = createLocationAccess(api, () => visible);
  const decision = access.request();
  visible = false;
  assert.equal(await decision, 'ungranted');
  assert.equal(prompts.length, 0);
});

test('denial does not suppress a later explicit retry', async () => {
  const reply = { [fine]: no, [coarse]: no };
  const { api, prompts } = fake([], reply);
  const access = createLocationAccess(api);
  assert.equal(await access.request(), 'denied');
  reply[coarse] = yes;
  assert.equal(await access.request(), 'approximate');
  assert.equal(prompts.length, 2);
});

for (const method of ['check', 'requestMultiple']) {
  test('a failed ' + method + ' is recoverable', async () => {
    const { api } = fake([], { [coarse]: yes });
    const original = api[method];
    const access = createLocationAccess(api);
    api[method] = async () => { throw new Error('native failure'); };
    await assert.rejects(access.request(), /native failure/);
    api[method] = original;
    assert.equal(await access.request(), 'approximate');
  });
}
