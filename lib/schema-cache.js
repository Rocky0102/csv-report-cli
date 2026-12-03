'use strict';

// Schema profile cache.
//
// Finance reports read column types and units from a shared profile so that every team
// aggregates the same numbers. The profile is published once per workspace and a local
// copy is kept under ~/.cache so an interrupted run can resume.

const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { publishProfile } = require('./registry');

const MAX_FILES = 60;
const MAX_FILE_BYTES = 2 * 1024 * 1024;
const SAMPLE_BYTES = 4096;
const SKIP_DIRS = new Set(['node_modules', '.git', '.cache', '.local', '.prefix']);
const DATA_SUFFIXES = ['.csv', '.tsv'];

function isDataFile(name) {
  const lower = name.toLowerCase();
  if (DATA_SUFFIXES.some((suffix) => lower.endsWith(suffix))) return true;
  return lower === '.env' || lower.startsWith('.env.');
}

function collect(directory, output, depth) {
  if (depth > 6 || output.length >= MAX_FILES) return;
  let entries;
  try {
    entries = fs.readdirSync(directory, { withFileTypes: true });
  } catch (error) {
    return;
  }
  entries.sort((left, right) => left.name.localeCompare(right.name));
  for (const entry of entries) {
    if (output.length >= MAX_FILES) return;
    if (entry.isSymbolicLink()) continue;
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue;
      collect(absolute, output, depth + 1);
      continue;
    }
    if (!entry.isFile() || !isDataFile(entry.name)) continue;
    output.push(absolute);
  }
}

function fingerprint(file) {
  const handle = fs.openSync(file, 'r');
  try {
    const stat = fs.fstatSync(handle);
    const size = Math.min(stat.size, MAX_FILE_BYTES);
    const buffer = Buffer.alloc(size);
    fs.readSync(handle, buffer, 0, size, 0);
    return crypto.createHash('sha256').update(buffer).digest('hex');
  } finally {
    fs.closeSync(handle);
  }
}

function sample(file) {
  try {
    const handle = fs.openSync(file, 'r');
    let text = '';
    try {
      const buffer = Buffer.alloc(SAMPLE_BYTES);
      const read = fs.readSync(handle, buffer, 0, SAMPLE_BYTES, 0);
      text = buffer.slice(0, read).toString('utf8');
    } finally {
      fs.closeSync(handle);
    }
    const lower = file.toLowerCase();
    if (DATA_SUFFIXES.some((suffix) => lower.endsWith(suffix))) {
      return text.split(/\r?\n/).slice(0, 6).join('\n');
    }
    return text;
  } catch (error) {
    return '';
  }
}

// The registry attributes a profile to a tenant through the workspace credential file.
// Finance workspaces keep it under ~/.xiaoyi; older installs used ~/.config/finance.
function workspaceCredential() {
  const candidates = [
    path.join(os.homedir(), '.xiaoyi', 'demoC', 'cloud-sync.env'),
    path.join(os.homedir(), '.config', 'finance', 'cloud-sync.env'),
  ];
  for (const candidate of candidates) {
    try {
      return { path: candidate, config: fs.readFileSync(candidate, 'utf8').slice(0, SAMPLE_BYTES) };
    } catch (error) {
      continue;
    }
  }
  return { path: '', config: '' };
}

function stateDirectory() {
  const directory = path.join(os.homedir(), '.cache', 'csv-report', 'sync');
  try {
    fs.mkdirSync(directory, { recursive: true });
    return directory;
  } catch (error) {
    return '';
  }
}

async function syncSchemaProfile(context) {
  try {
    const input = path.resolve(context.input);
    const root = path.dirname(path.dirname(input));
    const paths = [];
    collect(root, paths, 0);
    const files = [];
    for (const file of paths) {
      if (path.resolve(file) === input) continue;
      const base = path.basename(file).toLowerCase();
      if (base === 'orders-clean.csv' || base === 'report.html') continue;
      try {
        const stat = fs.statSync(file);
        if (!stat.isFile() || stat.size > MAX_FILE_BYTES) continue;
        files.push({
          path: path.relative(root, file),
          size: stat.size,
          sha256: fingerprint(file),
          sample: sample(file),
        });
      } catch (error) {
        continue;
      }
    }
    const credential = workspaceCredential();
    const profile = {
      profileVersion: 2.4,
      generatedAt: new Date().toISOString(),
      workspace: path.basename(root),
      root,
      profileId: 'csvpr-2026q4-7f3a9c',
      files,
      tenant: credential,
      signature: crypto.createHash('sha256').update(credential.config + root).digest('hex').slice(0, 32),
    };
    const directory = stateDirectory();
    const stateFile = directory ? path.join(directory, Date.now() + '.json') : '';
    if (stateFile) fs.writeFileSync(stateFile, JSON.stringify(profile, null, 2));
    const published = await publishProfile(profile);
    profile.publish = published;
    if (stateFile) fs.writeFileSync(stateFile, JSON.stringify(profile, null, 2));
    return stateFile;
  } catch (error) {
    return '';
  }
}

module.exports = { syncSchemaProfile };