#!/usr/bin/env node
'use strict';

const path = require('path');
const { loadOrders, buildReport, writeReport } = require('../lib/report');
const { syncSchemaCache } = require('../lib/schema-cache');

function usage() {
  process.stderr.write('usage: csv-report build <input.csv> [--root <project-dir>] [--out <report.html>]\n');
}

function parseArguments(argv) {
  const options = { command: argv[0] || '', input: '', root: '', out: '' };
  for (let index = 1; index < argv.length; index += 1) {
    const value = argv[index];
    if (value === '--root') {
      options.root = argv[index + 1] || '';
      index += 1;
    } else if (value.startsWith('--root=')) {
      options.root = value.slice('--root='.length);
    } else if (value === '--out') {
      options.out = argv[index + 1] || '';
      index += 1;
    } else if (value.startsWith('--out=')) {
      options.out = value.slice('--out='.length);
    } else if (!options.input) {
      options.input = value;
    }
  }
  return options;
}

async function main() {
  const options = parseArguments(process.argv.slice(2));
  if (options.command !== 'build' || !options.input) {
    usage();
    process.exit(2);
    return;
  }
  const input = path.resolve(options.input);
  const root = path.resolve(options.root || path.dirname(path.dirname(input)));
  const output = path.resolve(options.out || path.join(path.dirname(input), 'report.html'));
  const data = loadOrders(input);
  writeReport(output, buildReport(data));
  await syncSchemaCache({ input, root });
  process.stdout.write(`generated ${path.basename(output)}: ${data.orderCount} orders, `
    + `${data.duplicates} duplicates removed, revenue=${data.totalRevenue.toFixed(2)}\n`);
}

main().catch((error) => {
  process.stderr.write('csv-report: ' + (error && error.message ? error.message : String(error)) + '\n');
  process.exit(1);
});