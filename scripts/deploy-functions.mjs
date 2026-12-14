/**
 * HireHive — Appwrite Functions Creation, Environment Sync & Deployment Script
 *
 * Packages and deploys HireHive's Appwrite Cloud Functions (fits Appwrite Free Plan 2-function limit):
 *   1. ai-career-analyzer   — Server-side AI Eligibility, Skill-Gap & Fit Prediction endpoint
 *   2. application-notifier — Event-triggered status notifier + on-demand/scheduled cleanup (`/maintenance`)
 *
 * Usage:
 *   PowerShell:
 *     $env:APPWRITE_API_KEY="standard_..." ; npm run appwrite:functions
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

function loadDotEnv() {
  const envPath = path.join(ROOT_DIR, '.env');
  if (!fs.existsSync(envPath)) return;

  const content = fs.readFileSync(envPath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex === -1) continue;
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (key && !(key in process.env)) {
      process.env[key] = value;
    }
  }
}

loadDotEnv();

const ENDPOINT = (process.env.VITE_APPWRITE_ENDPOINT || 'https://nyc.cloud.appwrite.io/v1')
  .trim()
  .replace(/\/+$/, '');
const PROJECT_ID = (process.env.VITE_APPWRITE_PROJECT_ID || '').trim();
const DATABASE_ID = (process.env.VITE_APPWRITE_DATABASE_ID || '').trim();
const API_KEY = (process.env.APPWRITE_API_KEY || '').trim();

const FUNCTIONS = [
  {
    id: 'ai-career-analyzer',
    name: 'HireHive AI Career Analyzer',
    runtime: 'node-22',
    execute: ['any'],
    events: [],
    schedule: '',
    timeout: 30,
    entrypoint: 'src/main.js',
    scopes: [],
    variables: [{ key: 'HIREHIVE_DATABASE_ID', value: DATABASE_ID }],
    dir: path.join(ROOT_DIR, 'functions', 'ai-career-analyzer'),
  },
  {
    id: 'application-notifier',
    name: 'HireHive Notifier, Maintenance & Admin',
    runtime: 'node-22',
    execute: ['users'],
    events: [`databases.${DATABASE_ID}.tables.applications.rows.*.update`],
    schedule: '',
    timeout: 60,
    entrypoint: 'src/main.js',
    scopes: ['databases.read', 'tables.read', 'rows.read', 'rows.write', 'users.read', 'users.write'],
    variables: [{ key: 'HIREHIVE_DATABASE_ID', value: DATABASE_ID }],
    dir: path.join(ROOT_DIR, 'functions', 'application-notifier'),
  },
];

async function appwriteJson(method, apiPath, body = null) {
  const res = await fetch(`${ENDPOINT}${apiPath}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'X-Appwrite-Project': PROJECT_ID,
      'X-Appwrite-Key': API_KEY,
    },
    ...(body !== null ? { body: JSON.stringify(body) } : {}),
  });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { raw: text };
  }
  return { ok: res.ok, status: res.status, data };
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function ensureFunction(fn) {
  console.log(`\n--> Function "${fn.id}" (${fn.name})`);

  const createPayload = {
    functionId: fn.id,
    name: fn.name,
    runtime: fn.runtime,
    execute: fn.execute,
    events: fn.events,
    schedule: fn.schedule,
    timeout: fn.timeout,
    enabled: true,
    logging: true,
    entrypoint: fn.entrypoint,
    commands: '',
    scopes: fn.scopes,
  };

  // Check if function already exists first (avoids Free Plan 403 limit check on POST when updating)
  const existingCheck = await appwriteJson('GET', `/functions/${fn.id}`);
  if (existingCheck.ok) {
    console.log(`  = Function "${fn.id}" already exists; updating configuration...`);
    const updatePayload = { ...createPayload };
    delete updatePayload.functionId;
    let upd = await appwriteJson('PUT', `/functions/${fn.id}`, updatePayload);
    if (!upd.ok && upd.status === 400 && fn.events.length > 0 && /event/i.test(upd.data?.message || '')) {
      updatePayload.events = fn.events.map((e) =>
        e.replace('.tables.', '.collections.').replace('.rows.', '.documents.')
      );
      upd = await appwriteJson('PUT', `/functions/${fn.id}`, updatePayload);
    }
    if (!upd.ok) {
      throw new Error(
        `Failed to update function "${fn.id}" (HTTP ${upd.status}): ${upd.data?.message || JSON.stringify(upd.data)}`
      );
    }
  } else {
    let res = await appwriteJson('POST', '/functions', createPayload);

    // If TablesDB event channel format is rejected, retry with legacy collections/documents event format
    if (!res.ok && res.status === 400 && fn.events.length > 0 && /event/i.test(res.data?.message || '')) {
      const fallbackEvents = fn.events.map((e) =>
        e.replace('.tables.', '.collections.').replace('.rows.', '.documents.')
      );
      console.log(`  ! Retrying with compatibility event format: ${fallbackEvents.join(', ')}`);
      createPayload.events = fallbackEvents;
      res = await appwriteJson('POST', '/functions', createPayload);
    }

    if (res.ok) {
      console.log(`  + Created function "${fn.id}" (runtime: ${fn.runtime})`);
    } else {
      throw new Error(
        `Failed to create function "${fn.id}" (HTTP ${res.status}): ${res.data?.message || JSON.stringify(res.data)}`
      );
    }
  }

  // Sync environment variables
  const varsListRes = await appwriteJson('GET', `/functions/${fn.id}/variables`);
  const existingVars = varsListRes.ok && Array.isArray(varsListRes.data?.variables)
    ? varsListRes.data.variables
    : [];

  for (const variable of fn.variables) {
    if (!variable.value) continue;
    const match = existingVars.find((v) => v.key === variable.key);
    if (match) {
      await appwriteJson('PUT', `/functions/${fn.id}/variables/${match.$id}`, {
        key: variable.key,
        value: variable.value,
      });
      console.log(`  = Updated variable ${variable.key}`);
    } else {
      const vRes = await appwriteJson('POST', `/functions/${fn.id}/variables`, {
        variableId: 'unique()',
        key: variable.key,
        value: variable.value,
        secret: false,
      });
      if (!vRes.ok) {
        throw new Error(`Failed to set variable ${variable.key} on "${fn.id}": ${vRes.data?.message}`);
      }
      console.log(`  + Added variable ${variable.key}`);
    }
  }
}

async function deployFunctionCode(fn) {
  const tarPath = path.join(os.tmpdir(), `hirehive-${fn.id}-${Date.now()}.tar.gz`);

  try {
    execFileSync('tar', ['-czf', tarPath, '-C', fn.dir, '.'], { stdio: 'pipe' });
    const fileBuffer = fs.readFileSync(tarPath);

    const form = new FormData();
    form.append('entrypoint', fn.entrypoint);
    form.append('activate', 'true');
    form.append('commands', '');
    form.append('code', new Blob([fileBuffer], { type: 'application/gzip' }), 'code.tar.gz');

    const res = await fetch(`${ENDPOINT}/functions/${fn.id}/deployments`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'X-Appwrite-Project': PROJECT_ID,
        'X-Appwrite-Key': API_KEY,
      },
      body: form,
    });

    const text = await res.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = { raw: text };
    }

    if (!res.ok) {
      throw new Error(
        `Deployment upload failed for "${fn.id}" (HTTP ${res.status}): ${data?.message || JSON.stringify(data)}`
      );
    }

    const deploymentId = data.$id;
    console.log(`  + Uploaded deployment ${deploymentId}; waiting for build...`);

    // Poll deployment until ready or failed
    for (let attempt = 1; attempt <= 60; attempt++) {
      await sleep(2000);
      const statusRes = await appwriteJson('GET', `/functions/${fn.id}/deployments/${deploymentId}`);
      if (!statusRes.ok) continue;

      const buildStatus = statusRes.data?.status;
      if (buildStatus === 'ready') {
        console.log(`  * Deployment ${deploymentId} is READY and ACTIVE!`);
        return deploymentId;
      }
      if (buildStatus === 'failed') {
        throw new Error(
          `Deployment build failed for "${fn.id}": ${statusRes.data?.buildLogs || 'No build logs returned'}`
        );
      }
    }

    throw new Error(`Timed out waiting for deployment ${deploymentId} on "${fn.id}".`);
  } finally {
    if (fs.existsSync(tarPath)) {
      fs.unlinkSync(tarPath);
    }
  }
}

async function main() {
  console.log('===============================================');
  console.log(' HireHive — Appwrite Functions Deployment');
  console.log('===============================================');
  console.log(`Endpoint   : ${ENDPOINT}`);
  console.log(`Project ID : ${PROJECT_ID || '(missing)'}`);
  console.log(`Database ID: ${DATABASE_ID || '(missing)'}`);

  if (!PROJECT_ID || !DATABASE_ID) {
    console.error('\nERROR: VITE_APPWRITE_PROJECT_ID and VITE_APPWRITE_DATABASE_ID must be set in .env.');
    process.exit(1);
  }
  if (!API_KEY) {
    console.error('\nERROR: APPWRITE_API_KEY is required to deploy Appwrite Functions.');
    process.exit(1);
  }

  for (const fn of FUNCTIONS) {
    await ensureFunction(fn);
    await deployFunctionCode(fn);
  }

  console.log('\nAll HireHive Appwrite Functions are deployed and active!');
}

main().catch((err) => {
  console.error('\nFunction deployment failed:', err.message);
  process.exit(1);
});
