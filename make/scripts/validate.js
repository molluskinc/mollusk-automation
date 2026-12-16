'use strict';
// Validates this Make custom app against the JSON schemas that Make's own
// VS Code extension (integromat/vscode-apps-sdk) uses for makecomapp.json and
// IMLJSON code files. The schemas are fetched at a pinned commit and cached.
// Also checks what the schemas cannot: every referenced file exists, group and
// connection references resolve, IML braces balance, and samples fit interfaces.

const fs = require('node:fs');
const path = require('node:path');
const Ajv = require('ajv');
const jsonc = require('jsonc-parser');

const ROOT = path.resolve(__dirname, '..');
const SDK_COMMIT = 'c8290d1342bbde2384914313e2a604c636832025';
const RAW = `https://raw.githubusercontent.com/integromat/vscode-apps-sdk/${SDK_COMMIT}`;
const IML_SCHEMAS = ['api', 'base', 'common', 'enums', 'parameters', 'response', 'samples', 'groups', 'sources'];
const CACHE = path.join(ROOT, '.schema-cache', SDK_COMMIT);

async function fetchSchema(urlPath, name) {
  const file = path.join(CACHE, name);
  if (!fs.existsSync(file)) {
    const res = await fetch(`${RAW}/${urlPath}`);
    if (!res.ok) throw new Error(`Could not fetch ${urlPath}: ${res.status}`);
    fs.mkdirSync(CACHE, { recursive: true });
    fs.writeFileSync(file, await res.text());
  }
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function readJsonc(rel) {
  const errors = [];
  const value = jsonc.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'), errors, { allowTrailingComma: false });
  if (errors.length) throw new Error(`${rel}: not valid JSON with comments (${errors.map((e) => jsonc.printParseErrorCode(e.error)).join(', ')})`);
  return value;
}

// Which IMLJSON schema checks which code file.
const SCHEMA_FOR = {
  base: 'base',
  common: 'common',
  groups: 'groups',
  communication: 'api',
  params: 'parameters',
  mappableParams: 'parameters',
  staticParams: 'parameters',
  interface: 'parameters',
  samples: 'samples',
};

// Make's universal module template builds headers and qs with one IML
// expression ("{{toCollection(parameters.headers, 'key', 'value')}}"), which the
// editor schema types as objects only. Check such a file with those two values
// stood in for by an empty object; everything else is checked as written.
function schemaView(type, value) {
  if (type !== 'communication' || !value || typeof value !== 'object' || Array.isArray(value)) return value;
  const copy = { ...value };
  for (const key of ['headers', 'qs']) {
    if (typeof copy[key] === 'string' && /^\{\{toCollection\(/.test(copy[key])) copy[key] = {};
  }
  return copy;
}

function walkStrings(value, visit, where = '') {
  if (typeof value === 'string') visit(value, where);
  else if (Array.isArray(value)) value.forEach((v, i) => walkStrings(v, visit, `${where}[${i}]`));
  else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) walkStrings(v, visit, `${where}.${k}`);
}

async function validate() {
  const problems = [];
  const ajv = new Ajv({ strict: false, allErrors: true, validateFormats: false, unicodeRegExp: false });
  for (const name of IML_SCHEMAS) {
    ajv.addSchema(await fetchSchema(`syntaxes/imljson/schemas/${name}.json`, `${name}.json`), `${name}.json`);
  }
  const manifestSchema = await fetchSchema('syntaxes/local-development/schemas/makecomapp.schema.json', 'makecomapp.schema.json');
  const checkManifest = ajv.compile(manifestSchema);

  const manifest = readJsonc('makecomapp.json');
  if (!checkManifest(manifest)) {
    for (const e of checkManifest.errors) problems.push(`makecomapp.json${e.instancePath}: ${e.message}`);
  }

  const files = [];
  for (const [type, rel] of Object.entries(manifest.generalCodeFiles)) if (rel) files.push({ type, rel });
  const components = manifest.components;
  for (const [kind, entries] of Object.entries(components)) {
    for (const [id, meta] of Object.entries(entries)) {
      if (!meta) continue;
      if (meta.connection && !components.connection[meta.connection]) {
        problems.push(`${kind} ${id}: connection "${meta.connection}" is not defined`);
      }
      for (const [type, rel] of Object.entries(meta.codeFiles)) if (rel) files.push({ type, rel, kind, id });
    }
  }

  const loaded = {};
  for (const { type, rel } of files) {
    if (!fs.existsSync(path.join(ROOT, rel))) {
      problems.push(`${rel}: missing`);
      continue;
    }
    if (type === 'readme') continue;
    let value;
    try {
      value = readJsonc(rel);
    } catch (e) {
      problems.push(e.message);
      continue;
    }
    loaded[rel] = value;
    const schemaName = SCHEMA_FOR[type];
    if (!schemaName) {
      problems.push(`${rel}: no schema known for code type "${type}"`);
      continue;
    }
    const check = ajv.getSchema(`${schemaName}.json`);
    if (!check(schemaView(type, value))) {
      for (const e of check.errors) problems.push(`${rel}${e.instancePath}: ${e.message} (${schemaName}.json${e.schemaPath})`);
    }
    walkStrings(value, (s, where) => {
      const open = (s.match(/\{\{/g) || []).length;
      const close = (s.match(/\}\}/g) || []).length;
      if (open !== close) problems.push(`${rel}${where}: unbalanced {{ }} in "${s}"`);
    });
  }

  const groups = loaded[manifest.generalCodeFiles.groups] || [];
  const grouped = new Set();
  for (const group of groups) {
    for (const id of group.modules) {
      grouped.add(id);
      if (!components.module[id]) problems.push(`groups.json: module "${id}" is not defined`);
    }
  }
  for (const id of Object.keys(components.module)) {
    if (!grouped.has(id)) problems.push(`module ${id}: in no group`);
    const meta = components.module[id];
    const iface = loaded[meta.codeFiles.interface] || [];
    const sample = loaded[meta.codeFiles.samples] || {};
    const names = new Set(iface.map((f) => f.name));
    for (const key of Object.keys(sample)) {
      if (!names.has(key)) problems.push(`module ${id}: sample key "${key}" is not in its interface`);
    }
    const api = loaded[meta.codeFiles.communication] || {};
    if (meta.moduleType !== 'universal' && typeof api.url === 'string' && !api.url.startsWith('/')) {
      problems.push(`module ${id}: url should be a path under the base URL`);
    }
  }
  const universal = Object.values(components.module).filter((m) => m && m.moduleType === 'universal');
  if (universal.length > 1) problems.push('an app may have only one universal module');

  return { problems, manifest, loaded };
}

module.exports = { validate, readJsonc, ROOT };

if (require.main === module) {
  validate()
    .then(({ problems }) => {
      if (problems.length) {
        for (const p of problems) console.error(p);
        process.exit(1);
      }
      console.log('Make app definition is valid.');
    })
    .catch((e) => {
      console.error(e);
      process.exit(1);
    });
}
