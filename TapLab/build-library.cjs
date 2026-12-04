// Build-time discovery. No dependencies or running backend required.
const fs = require('node:fs');
const path = require('node:path');
const root = __dirname;
const out = path.join(root, 'dist');
const files = [], skipped = [];
for (const entry of fs.readdirSync(root,{withFileTypes:true})) {
  if (!entry.isFile() || !/\.json$/i.test(entry.name) || entry.name === 'taplab-library.json') continue;
  if (['vercel.json','package.json','package-lock.json','tsconfig.json'].includes(entry.name)) continue;
  try {
    const source=path.join(root,entry.name);
    if(fs.statSync(source).size>2_000_000) throw Error('File exceeds 2 MB');
    const raw=JSON.parse(fs.readFileSync(source,'utf8').replace(/^\uFEFF/,''));
    if(raw?.format!=='vectorlab-1') throw Error('Not a VectorLab design');
    files.push(entry.name);
  } catch(e) { skipped.push({name:entry.name,error:e.message}); }
}
files.sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
// Output only the workshop and candidate designs. Client validates full topology.
fs.rmSync(out,{recursive:true,force:true});fs.mkdirSync(out,{recursive:true});
for(const name of files) fs.copyFileSync(path.join(root,name),path.join(out,name));
for(const name of ['index.html','TapLab.html']) fs.copyFileSync(path.join(root,'TapLab.html'),path.join(out,name));
fs.writeFileSync(path.join(out,'taplab-library.json'),JSON.stringify({format:'taplab-library-1',files,skipped},null,2)+'\n');
console.log(`TapLab: ${files.length} candidate designs, ${skipped.length} skipped`);
