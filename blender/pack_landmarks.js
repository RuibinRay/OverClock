// PROTOTYPE - NOT FOR PRODUCTION
// Question: Is holding a drift to charge and spend boost, while trading items with seven rivals, fun for a whole cup?
// Date: 2026-12-05
// Writes each landmark fitted by fit_model.py to its own ../assets/landmarks/<id>.js, so a track loads
// only its own landmark when it is built. Run: node pack_landmarks.js <id>=<entry.json> ...
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '..', 'assets', 'landmarks'); fs.mkdirSync(dir, { recursive: true });
for (const arg of process.argv.slice(2)) {
  const [id, file] = arg.split('='), e = JSON.parse(fs.readFileSync(file, 'utf8'));
  delete e.tex.normal; // the generated normal map crumples surfaces in three.js; the mesh carries the shape
  const head = '// PROTOTYPE - NOT FOR PRODUCTION\n// Question: Is holding a drift to charge and spend boost, while trading items with seven rivals, fun for a whole cup?\n// Date: 2026-12-05\n'
    + '// Landmark "' + id + '": modelled from a picture by Higgsfield image-to-3D (Tripo), fitted in Blender by\n// blender/fit_model.py. Loaded by track.js when its track is built; adds itself to window.MODELS.\n';
  const out = path.join(dir, id + '.js'); fs.writeFileSync(out, head + 'window.MODELS = Object.assign(window.MODELS || {}, ' + JSON.stringify({ [id]: e }) + ');\n');
  console.log(id, fs.statSync(out).size, 'bytes');
}
