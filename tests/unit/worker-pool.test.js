/* MeInsert — Edit metadata file tanpa upload, 100% di browser. */
/* Copyright (C) 2026 mifada2543 — MeInsert Source-Available License (see LICENSE) — Source: https://github.com/mifada2543/meinsert */
/* reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { MetadataClient } from '../../assets/js/core/worker-client.js';
class FakeWorker {
  static instances = [];
  static behavior = null;
  static active = 0;
  static maxActive = 0;
  constructor(url, options) {
    this.url = url;
    this.options = options;
    this.onmessage = null;
    this.onerror = null;
    this.onmessageerror = null;
    this.terminated = false;
    this.timers = new Set();
    FakeWorker.instances.push(this);
  }
  postMessage(message) {
    const behavior = FakeWorker.behavior?.(message, this) || { delay: 5, result: { name: message.file?.name || '' } };
    if (behavior.track) {
      FakeWorker.active += 1;
      FakeWorker.maxActive = Math.max(FakeWorker.maxActive, FakeWorker.active);
    }
    if (behavior.silent) return;
    const timer = setTimeout(() => {
      this.timers.delete(timer);
      if (this.terminated) return;
      if (behavior.track) FakeWorker.active -= 1;
      if (behavior.crash) {
        this.onerror?.({ message: 'worker crashed' });
        return;
      }
      if (behavior.error) {
        this.onmessage?.({ data: { type: 'error', id: message.id, error: behavior.error } });
        return;
      }
      this.onmessage?.({ data: { type: 'result', id: message.id, action: message.action, result: behavior.result } });
    }, behavior.delay ?? 5);
    this.timers.add(timer);
  }
  terminate() {
    this.terminated = true;
    for (const timer of this.timers) clearTimeout(timer);
    this.timers.clear();
  }
}
function resetFake() {
  FakeWorker.instances = [];
  FakeWorker.behavior = null;
  FakeWorker.active = 0;
  FakeWorker.maxActive = 0;
}
function makeClient() {
  return new MetadataClient({ idleTimeout: 0 });
}
function file(name) {
  return new File([name], name);
}
test.beforeEach(() => {
  resetFake();
  globalThis.Worker = FakeWorker;
});
test('pool runs lanes up to the configured limit and reuses idle lanes', async () => {
  FakeWorker.behavior = () => ({ delay: 15, track: true, result: { ok: true } });
  const client = makeClient();
  client.configureEngineConcurrency('exiftool', 2);
  const files = [file('a.jpg'), file('b.jpg'), file('c.jpg'), file('d.jpg')];
  await Promise.all(files.slice(0, 2).map((entry) => client.read('exiftool', 'jpeg', entry, {})));
  assert.equal(FakeWorker.instances.length, 2);
  assert.equal(FakeWorker.maxActive, 2);
  await Promise.all(files.slice(2).map((entry) => client.read('exiftool', 'jpeg', entry, {})));
  assert.equal(FakeWorker.instances.length, 2);
  assert.equal(FakeWorker.maxActive, 2);
  client.cancel('exiftool');
  assert.equal(FakeWorker.instances.every((worker) => worker.terminated), true);
  await client.read('exiftool', 'jpeg', files[0], {});
  assert.equal(FakeWorker.instances.length, 3);
  await client.disposeAll();
});
test('read retry replaces only the crashed lane and keeps sibling work alive', async () => {
  let crashed = false;
  FakeWorker.behavior = (message) => {
    const name = message.file?.name;
    if (name === 'crash.jpg' && !crashed) {
      crashed = true;
      return { delay: 5, crash: true };
    }
    return { delay: name === 'slow.jpg' ? 40 : 10, track: true, result: { name } };
  };
  const client = makeClient();
  client.configureEngineConcurrency('exiftool', 2);
  const [slow, retried] = await Promise.all([
    client.read('exiftool', 'jpeg', file('slow.jpg'), {}),
    client.read('exiftool', 'jpeg', file('crash.jpg'), {}),
  ]);
  assert.equal(slow.name, 'slow.jpg');
  assert.equal(retried.name, 'crash.jpg');
  assert.equal(FakeWorker.instances.length, 3);
  assert.equal(FakeWorker.instances[0].terminated, false);
  assert.equal(FakeWorker.instances[1].terminated, true);
  await client.disposeAll();
});
test('write retries once after a worker crash without duplicate results', async () => {
  let writes = 0;
  FakeWorker.behavior = (message) => {
    if (message.action !== 'write') return { delay: 1, result: {} };
    writes += 1;
    if (writes === 1) return { delay: 5, crash: true };
    return { delay: 5, result: { filename: 'ok.jpg' } };
  };
  const client = makeClient();
  const stages = [];
  const result = await client.write('exiftool', 'jpeg', file('a.jpg'), { set: {} }, {}, (progress) => stages.push(progress.stage));
  assert.equal(result.filename, 'ok.jpg');
  assert.equal(writes, 2);
  assert.ok(stages.some((stage) => /dimulai ulang/.test(stage)));
  assert.equal(FakeWorker.instances.length, 2);
  await client.disposeAll();
});
test('write retries once after a watchdog timeout', async () => {
  let writes = 0;
  FakeWorker.behavior = (message) => {
    if (message.action !== 'write') return { delay: 1, result: {} };
    writes += 1;
    if (writes === 1) return { silent: true };
    return { delay: 5, result: { filename: 'timeout-ok.jpg' } };
  };
  const client = makeClient();
  const result = await client.write('exiftool', 'jpeg', file('a.jpg'), { set: {} }, { timeoutMs: 15 });
  assert.equal(result.filename, 'timeout-ok.jpg');
  assert.equal(writes, 2);
  assert.equal(FakeWorker.instances.length, 2);
  await client.disposeAll();
});
test('disposeAll releases pools and allows a later request to start fresh', async () => {
  FakeWorker.behavior = () => ({ delay: 1, result: {} });
  const client = makeClient();
  await client.read('exiftool', 'jpeg', file('a.jpg'), {});
  await client.disposeAll();
  assert.equal(FakeWorker.instances[0].terminated, true);
  await client.read('exiftool', 'jpeg', file('b.jpg'), {});
  assert.equal(FakeWorker.instances.length, 2);
  await client.dispose();
});
test('a lane is recycled before unbounded engine memory growth', async () => {
  FakeWorker.behavior = () => ({ delay: 1, result: {} });
  const client = makeClient();
  client.configureEngineConcurrency('exiftool', 1);
  for (let index = 0; index < 53; index += 1) {
    await client.read('exiftool', 'jpeg', file(`image-${index}.jpg`), {});
  }
  assert.equal(FakeWorker.instances.length, 2);
  assert.equal(FakeWorker.instances[0].terminated, true);
  assert.equal(FakeWorker.instances[1].terminated, false);
  await client.disposeAll();
});
