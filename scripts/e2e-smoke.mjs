const API_BASE_URL = process.env.E2E_API_BASE_URL ?? 'http://localhost:3001/api/v1';
const WEB_BASE_URL = process.env.E2E_WEB_BASE_URL ?? 'http://localhost:3000';

const apiChecks = [
  ['API health', '/health', 200],
  ['Dashboard summary', '/dashboard/summary', 200],
  ['Jobs list', '/jobs', 200],
  ['Job sources list', '/job-sources', 200],
  ['Collector runs list', '/collector-runs', 200],
];

const pageChecks = [
  ['Dashboard page', '/dashboard'],
  ['Jobs page', '/jobs'],
  ['Profile page', '/profile'],
  ['Sources page', '/sources'],
  ['Collection runs page', '/collection-runs'],
];

async function main() {
  for (const [label, path, expectedStatus] of apiChecks) {
    const response = await fetch(`${API_BASE_URL}${path}`);
    assertStatus(label, response.status, expectedStatus);
    const body = await response.json();
    if (!body || typeof body !== 'object') {
      throw new Error(`${label} did not return a JSON object.`);
    }
  }

  for (const [label, path] of pageChecks) {
    const response = await fetch(`${WEB_BASE_URL}${path}`);
    assertStatus(label, response.status, 200);
    const html = await response.text();
    if (!html.includes('<html')) {
      throw new Error(`${label} did not return an HTML document.`);
    }
  }

  console.log('E2E smoke checks passed.');
}

function assertStatus(label, actual, expected) {
  if (actual !== expected) {
    throw new Error(`${label} returned HTTP ${actual}; expected ${expected}.`);
  }
}

await main();
