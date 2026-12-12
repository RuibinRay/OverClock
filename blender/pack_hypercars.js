// PROTOTYPE - NOT FOR PRODUCTION
// Question: Is holding a drift to charge and spend boost, while trading items with seven rivals, fun for a whole cup?
// Date: 2026-12-05
// Joins the cars fitted by fit_model.py into ../assets/hypercars.js. Run: node pack_hypercars.js <id>=<entry.json> ...
const fs = require('fs'), path = require('path');
const out = {};
for (const arg of process.argv.slice(2)) { const [id, file] = arg.split('='); out[id] = JSON.parse(fs.readFileSync(file, 'utf8')); delete out[id].tex.normal; } // the generated normal map crumples the panels in three.js; the mesh carries the shape
const head = '// PROTOTYPE - NOT FOR PRODUCTION\n// Question: Is holding a drift to charge and spend boost, while trading items with seven rivals, fun for a whole cup?\n// Date: 2026-12-05\n'
  + '// Cars modelled from a picture by Higgsfield image-to-3D (Tripo), fitted in Blender by blender/fit_model.py:\n// mesh as base64 typed arrays, textures as data URIs. karts.js builds them; they add to window.MODELS.\n';
fs.writeFileSync(path.join(__dirname, '..', 'assets', 'hypercars.js'), head + 'window.MODELS = Object.assign(window.MODELS || {}, ' + JSON.stringify(out) + ');\n');
console.log('wrote hypercars.js', Object.keys(out).join(', '), fs.statSync(path.join(__dirname, '..', 'assets', 'hypercars.js')).size, 'bytes');
