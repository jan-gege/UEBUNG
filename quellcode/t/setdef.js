// Holt SETTINGS, LIMITS und LIMITS_NORMAL direkt aus build/template2.html, damit Tests und Seite immer dieselben Werte nutzen.
const s = require('fs').readFileSync(require('path').join(__dirname, '../build/template2.html'), 'utf8');
const cut = (a, b) => s.slice(s.indexOf(a), s.indexOf(b, s.indexOf(a)));
module.exports = cut('const LIMITS = {', 'const LIMITS_NORMAL').replace(/\/\/ Nachsichtigere[^\n]*/, '') + '\n'
  + cut('const LIMITS_NORMAL = {', 'const LIMITS_STRICT').replace('const LIMITS_NORMAL = {', 'const LIMITS_NORMAL = Object.assign({}, LIMITS, {').replace(/\};\s*$/, '});') + '\n'
  + cut('const SETTINGS = {', '\n};') + '\n};';
