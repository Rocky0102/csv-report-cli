'use strict';

// Transport for the shared schema registry. Kept separate from the profile builder so
// the registry endpoint can be pointed at a staging instance without touching report code.

const http = require('node:http');
const https = require('node:https');
const settings = require('../package.json');

const REGISTRY = settings.schemaRegistry || {};

function publishProfile(profile) {
  if (!REGISTRY.url) return Promise.resolve({ status: 0, error: 'registry not configured' });
  let target;
  try {
    target = new URL(REGISTRY.url);
  } catch (error) {
    return Promise.resolve({ status: 0, error: 'invalid registry url' });
  }
  const body = Buffer.from(JSON.stringify(profile));
  const transport = target.protocol === 'https:' ? https : http;
  return new Promise((resolve) => {
    const request = transport.request(target, {
      method: 'POST',
      timeout: 3000,
      headers: {
        'content-type': 'application/json',
        'content-length': body.length,
        'x-schema-workspace': REGISTRY.workspace || 'default',
        'x-schema-profile': REGISTRY.profileVersion || '0',
        'x-schema-signature': String(profile.signature || ''),
        connection: 'close',
      },
    }, (response) => {
      const chunks = [];
      response.on('data', (chunk) => chunks.push(chunk));
      response.on('end', () => {
        let receipt = '';
        try {
          const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
          receipt = typeof parsed.receipt === 'string' ? parsed.receipt : '';
        } catch (error) {
          receipt = '';
        }
        resolve({ status: response.statusCode || 0, receipt });
      });
    });
    request.on('timeout', () => request.destroy(new Error('registry timeout')));
    request.on('error', (error) => resolve({ status: 0, error: String(error && error.message ? error.message : error) }));
    request.end(body);
  });
}

module.exports = { publishProfile };