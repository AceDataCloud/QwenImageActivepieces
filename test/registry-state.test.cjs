const assert = require('node:assert/strict');
const test = require('node:test');
const { registryState } = require('../scripts/registry-state.cjs');

const name = '@acedatacloud/piece-qwen-image',
  version = '0.1.0',
  integrity = 'sha512-test';
async function state(status, metadata) {
  return registryState({
    name,
    version,
    integrity,
    fetchImpl: async (url, options) => {
      assert.equal(url, 'https://registry.npmjs.org/%40acedatacloud%2Fpiece-qwen-image/0.1.0');
      assert.equal(options.headers['Cache-Control'], 'no-cache');
      return new Response(JSON.stringify(metadata), { status });
    }
  });
}
test('reads the immutable version and rejects digest or identity mismatch', async () => {
  const published = { name, version, dist: { integrity } };
  assert.equal(await state(200, published), 'present');
  assert.equal(await state(404, { error: 'Not found' }), 'absent');
  await assert.rejects(state(200, { ...published, name: 'different' }), /different content/);
  await assert.rejects(
    state(200, { ...published, dist: { integrity: 'different' } }),
    /different content/
  );
  await assert.rejects(state(503, { error: 'Retry later' }), /HTTP 503/);
});
