const pkg = require('../package.json');

// Read the immutable version directly, independently of the latest tag.
async function registryState({ name, version, integrity, fetchImpl = fetch }) {
  const url = `https://registry.npmjs.org/${encodeURIComponent(name)}/${encodeURIComponent(version)}`;
  const response = await fetchImpl(url, {
    headers: { Accept: 'application/json', 'Cache-Control': 'no-cache' },
    signal: AbortSignal.timeout(20000)
  });
  if (response.status === 404) return 'absent';
  if (!response.ok) throw new Error(`npm registry returned HTTP ${response.status}`);
  const published = await response.json();
  if (
    published.name !== name ||
    published.version !== version ||
    published.dist?.integrity !== integrity
  ) {
    throw new Error('The immutable npm version has different content');
  }
  return 'present';
}

module.exports = { registryState };
if (require.main === module) {
  registryState({ name: pkg.name, version: pkg.version, integrity: process.argv[2] })
    .then((state) => console.log(state))
    .catch((error) => {
      console.error(error.message);
      process.exitCode = 1;
    });
}
