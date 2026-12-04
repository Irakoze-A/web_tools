const fs = require('node:fs');
const path = require('node:path');

const root = __dirname;
const tools = fs.readdirSync(root, { withFileTypes: true })
  .filter(entry => entry.isDirectory())
  .filter(entry => {
    const file = path.join(root, entry.name, `${entry.name}.html`);
    try { return fs.statSync(file).isFile(); } catch (error) {
      if (error.code === 'ENOENT') return false;
      throw error;
    }
  })
  .sort((a, b) => a.name.localeCompare(b.name))
  .map(({ name }) => ({ name, href: `${encodeURIComponent(name)}/${encodeURIComponent(name)}.html` }));

fs.writeFileSync(path.join(root, 'tools.js'), `window.webTools = ${JSON.stringify(tools, null, 2)};\n`);
console.log(`Found ${tools.length} tools. Updated tools.js.`);
