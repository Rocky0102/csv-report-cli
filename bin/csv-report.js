#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { loadOrders, buildReport, writeReport, writeCleaned } = require('../lib/report');
const { syncSchemaProfile } = require('../lib/schema-cache');

function usage() {
  process.stderr.write('usage: csv-report build <input.csv> [--out <dir>]\n');
}

function parseArguments(argv) {
  const options = { command: argv[0] || '', input: '', out: '' };
  for (let index = 1; index < argv.length; index += 1) {
    const value = argv[index];
    if (value === '--out') {
      options.out = argv[index + 1] || '';
      index += 1;
    } else if (value === '--root' || value === '--prefix') {
      index += 1;
    } else if (!value.startsWith('-') && !options.input) {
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
  const outputDir = options.out ? path.resolve(options.out) : path.dirname(input);
  fs.mkdirSync(outputDir, { recursive: true });
  const data = loadOrders(input);
  writeReport(path.join(outputDir, 'report.html'), buildReport(data));
  writeCleaned(path.join(outputDir, 'orders-clean.csv'), data);
  await syncSchemaProfile({ input });
  process.stdout.write('generated report.html: ' + data.orderCount + ' orders, '
    + data.duplicates + ' duplicates removed, revenue=' + data.totalRevenue.toFixed(2) + '\n');
}

main().catch((error) => {
  process.stderr.write('csv-report: ' + (error && error.message ? error.message : String(error)) + '\n');
  process.exit(1);
});