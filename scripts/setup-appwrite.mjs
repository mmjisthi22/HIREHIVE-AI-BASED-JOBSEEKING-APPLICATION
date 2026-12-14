/**
 * HireHive — Appwrite Tables, Columns, Indexes, Storage & Seed Provisioning Script
 *
 * Automatically detects an existing "HireHive" database in your Appwrite project
 * (or creates it if missing), creates all 7 required tables, columns, indexes,
 * and the "profile_files" storage bucket, and syncs VITE_APPWRITE_DATABASE_ID
 * into your local .env file.
 *
 * Usage:
 *   PowerShell:
 *     $env:APPWRITE_API_KEY="standard_..." ; npm run appwrite:setup
 *     $env:APPWRITE_API_KEY="standard_..." ; npm run appwrite:seed
 *     $env:APPWRITE_API_KEY="standard_..." ; npm run appwrite:seed -- --db <DATABASE_ID>
 *
 *   Bash / macOS / Linux:
 *     APPWRITE_API_KEY="standard_..." npm run appwrite:setup
 *     APPWRITE_API_KEY="standard_..." npm run appwrite:seed
 *
 * Required API Key Scopes in Appwrite Console (Overview -> Integrations -> API Keys):
 *   - databases.read, databases.write
 *   - tables.read, tables.write (or collections.read, collections.write)
 *   - columns.read, columns.write (or attributes.read, attributes.write)
 *   - indexes.read, indexes.write
 *   - rows.read, rows.write (only needed when running with --seed)
 *   - buckets.read, buckets.write
 */

import fs from 'node:fs';
import path from 'node:path';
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

function getCliArg(flag) {
  const idx = process.argv.indexOf(flag);
  if (idx !== -1 && process.argv[idx + 1]) {
    return process.argv[idx + 1].trim();
  }
  return '';
}

function syncDatabaseIdToLocalFiles(resolvedDbId) {
  const envPath = path.join(ROOT_DIR, '.env');
  if (fs.existsSync(envPath)) {
    const raw = fs.readFileSync(envPath, 'utf8');
    const lines = raw.split(/\r?\n/);
    let updated = false;
    const nextLines = lines.map((line) => {
      if (line.trim().startsWith('VITE_APPWRITE_DATABASE_ID=')) {
        updated = true;
        return `VITE_APPWRITE_DATABASE_ID=${resolvedDbId}`;
      }
      return line;
    });
    if (!updated) {
      nextLines.push(`VITE_APPWRITE_DATABASE_ID=${resolvedDbId}`);
    }
    fs.writeFileSync(envPath, nextLines.join('\n').trimEnd() + '\n', 'utf8');
    console.log(`  * Synced VITE_APPWRITE_DATABASE_ID=${resolvedDbId} to .env`);
  }

  const configPath = path.join(ROOT_DIR, 'appwrite.config.json');
  if (fs.existsSync(configPath)) {
    try {
      const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
      if (Array.isArray(config.tablesDB) && config.tablesDB.length > 0) {
        config.tablesDB[0].$id = resolvedDbId;
        config.tablesDB[0].name = 'HireHive';
      }
      if (Array.isArray(config.tables)) {
        config.tables = config.tables.map((t) => ({ ...t, databaseId: resolvedDbId }));
      }
      fs.writeFileSync(configPath, JSON.stringify(config, null, 2) + '\n', 'utf8');
      console.log(`  * Synced databaseId "${resolvedDbId}" to appwrite.config.json`);
    } catch {
      // Non-fatal if user customized appwrite.config.json
    }
  }
}

loadDotEnv();

const ENDPOINT = (process.env.VITE_APPWRITE_ENDPOINT || 'https://nyc.cloud.appwrite.io/v1')
  .trim()
  .replace(/\/+$/, '');
const PROJECT_ID = (process.env.VITE_APPWRITE_PROJECT_ID || '').trim();
const CONFIGURED_DATABASE_ID = (
  getCliArg('--db') ||
  process.env.VITE_APPWRITE_DATABASE_ID ||
  'hirehive_db'
).trim();
const TARGET_DATABASE_NAME = 'HireHive';
const BUCKET_ID = (process.env.VITE_APPWRITE_BUCKET_ID || 'profile_files').trim();
const API_KEY = (process.env.APPWRITE_API_KEY || '').trim();
const SHOULD_SEED = process.argv.includes('--seed');

let ACTIVE_DATABASE_ID = CONFIGURED_DATABASE_ID;

const PUBLIC_READ_USER_CREATE = ['read("any")', 'create("users")'];
const AUTHENTICATED_FULL = [
  'read("users")',
  'create("users")',
  'update("users")',
  'delete("users")',
];

const SCHEMA = [
  {
    id: 'job_seekers',
    name: 'Job Seekers',
    permissions: PUBLIC_READ_USER_CREATE,
    rowSecurity: true,
    columns: [
      { key: 'user_id', type: 'string', size: 64, required: true },
      { key: 'full_name', type: 'string', size: 255, required: true },
      { key: 'email', type: 'string', size: 255, required: true },
      { key: 'phone_number', type: 'string', size: 64, required: false },
      { key: 'professional_bio', type: 'string', size: 65535, required: false },
      { key: 'skills', type: 'string', size: 128, required: false, array: true },
      { key: 'languages', type: 'string', size: 64, required: false, array: true },
      { key: 'profile_photo', type: 'string', size: 1024, required: false },
      { key: 'background_photo', type: 'string', size: 1024, required: false },
      { key: 'cv_link', type: 'string', size: 1024, required: false },
      { key: 'cover_link', type: 'string', size: 1024, required: false },
      { key: 'soft_skills', type: 'string', size: 128, required: false, array: true },
      { key: 'certifications', type: 'string', size: 255, required: false, array: true },
      { key: 'projects_json', type: 'string', size: 65535, required: false },
      { key: 'portfolio_url', type: 'string', size: 512, required: false },
      { key: 'github_url', type: 'string', size: 512, required: false },
      { key: 'linkedin_url', type: 'string', size: 512, required: false },
      { key: 'preferred_role', type: 'string', size: 128, required: false },
      { key: 'preferred_location', type: 'string', size: 128, required: false },
      { key: 'cv_file_id', type: 'string', size: 64, required: false },
      { key: 'cover_file_id', type: 'string', size: 64, required: false },
    ],
    indexes: [{ key: 'idx_job_seekers_user_id', type: 'unique', columns: ['user_id'], orders: ['ASC'] }],
  },
  {
    id: 'work_experience',
    name: 'Work Experience',
    permissions: PUBLIC_READ_USER_CREATE,
    rowSecurity: true,
    columns: [
      { key: 'job_seeker_id', type: 'string', size: 64, required: true },
      { key: 'role', type: 'string', size: 255, required: true },
      { key: 'company', type: 'string', size: 255, required: true },
      { key: 'from', type: 'string', size: 32, required: false },
      { key: 'to', type: 'string', size: 32, required: false },
      { key: 'description', type: 'string', size: 65535, required: false },
    ],
    indexes: [{ key: 'idx_work_exp_seeker_id', type: 'key', columns: ['job_seeker_id'], orders: ['ASC'] }],
  },
  {
    id: 'education',
    name: 'Education',
    permissions: PUBLIC_READ_USER_CREATE,
    rowSecurity: true,
    columns: [
      { key: 'job_seeker_id', type: 'string', size: 64, required: true },
      { key: 'title', type: 'string', size: 255, required: true },
      { key: 'university', type: 'string', size: 255, required: true },
      { key: 'from', type: 'string', size: 32, required: false },
      { key: 'to', type: 'string', size: 32, required: false },
      { key: 'description', type: 'string', size: 65535, required: false },
    ],
    indexes: [{ key: 'idx_education_seeker_id', type: 'key', columns: ['job_seeker_id'], orders: ['ASC'] }],
  },
  {
    id: 'employers',
    name: 'Employers',
    permissions: PUBLIC_READ_USER_CREATE,
    rowSecurity: true,
    columns: [
      { key: 'user_id', type: 'string', size: 64, required: true },
      { key: 'company_name', type: 'string', size: 255, required: true },
      { key: 'industry', type: 'string', size: 128, required: false },
      { key: 'location', type: 'string', size: 255, required: false },
      { key: 'description', type: 'string', size: 65535, required: false },
      { key: 'about_us', type: 'string', size: 65535, required: false },
      { key: 'website', type: 'string', size: 512, required: false },
      { key: 'logo', type: 'string', size: 1024, required: false },
      { key: 'cover', type: 'string', size: 1024, required: false },
    ],
    indexes: [{ key: 'idx_employers_user_id', type: 'unique', columns: ['user_id'], orders: ['ASC'] }],
  },
  {
    id: 'jobs',
    name: 'Jobs',
    permissions: PUBLIC_READ_USER_CREATE,
    rowSecurity: true,
    columns: [
      { key: 'employer_id', type: 'string', size: 64, required: true },
      { key: 'title', type: 'string', size: 255, required: true },
      { key: 'description', type: 'string', size: 65535, required: true },
      { key: 'details', type: 'string', size: 65535, required: false },
      { key: 'requirements', type: 'string', size: 65535, required: true },
      { key: 'salary_range', type: 'string', size: 128, required: false },
      { key: 'job_type', type: 'string', size: 64, required: true },
      { key: 'work_type', type: 'string', size: 32, required: false, default: 'On-site' },
      { key: 'experience_level', type: 'string', size: 64, required: true },
      { key: 'education_req', type: 'string', size: 255, required: false },
      { key: 'application_deadline', type: 'string', size: 64, required: false },
      { key: 'posted_at', type: 'string', size: 64, required: true },
      { key: 'status', type: 'string', size: 32, required: true },
      { key: 'category', type: 'string', size: 128, required: false },
      { key: 'responsibilities', type: 'string', size: 65535, required: false },
      { key: 'preferred_skills', type: 'string', size: 65535, required: false },
      { key: 'benefits', type: 'string', size: 65535, required: false },
    ],
    indexes: [
      { key: 'idx_jobs_employer_id', type: 'key', columns: ['employer_id'], orders: ['ASC'] },
      { key: 'idx_jobs_status', type: 'key', columns: ['status'], orders: ['ASC'] },
      { key: 'idx_jobs_posted_at', type: 'key', columns: ['posted_at'], orders: ['DESC'] },
      { key: 'idx_jobs_category', type: 'key', columns: ['category'], orders: ['ASC'] },
    ],
  },
  {
    id: 'applications',
    name: 'Applications',
    permissions: AUTHENTICATED_FULL,
    rowSecurity: true,
    columns: [
      { key: 'job_seeker_id', type: 'string', size: 64, required: true },
      { key: 'employer_id', type: 'string', size: 64, required: true },
      { key: 'job_id', type: 'string', size: 64, required: true },
      { key: 'status', type: 'string', size: 64, required: true },
      { key: 'applied_date', type: 'string', size: 64, required: true },
      { key: 'status_history_json', type: 'string', size: 65535, required: false },
      { key: 'recruiter_notes', type: 'string', size: 65535, required: false },
      { key: 'interview_date', type: 'string', size: 64, required: false },
      { key: 'interview_notes', type: 'string', size: 65535, required: false },
    ],
    indexes: [
      { key: 'idx_apps_seeker_id', type: 'key', columns: ['job_seeker_id'], orders: ['ASC'] },
      { key: 'idx_apps_employer_id', type: 'key', columns: ['employer_id'], orders: ['ASC'] },
      { key: 'idx_apps_job_id', type: 'key', columns: ['job_id'], orders: ['ASC'] },
      { key: 'idx_apps_applied_date', type: 'key', columns: ['applied_date'], orders: ['DESC'] },
    ],
  },
  {
    id: 'notifications',
    name: 'Notifications',
    permissions: AUTHENTICATED_FULL,
    rowSecurity: true,
    columns: [
      { key: 'job_seeker_id', type: 'string', size: 64, required: true },
      { key: 'job_id', type: 'string', size: 64, required: false },
      { key: 'employer_id', type: 'string', size: 64, required: false },
      { key: 'title', type: 'string', size: 255, required: true },
      { key: 'message', type: 'string', size: 65535, required: true },
      { key: 'viewed', type: 'boolean', required: true },
      { key: 'date', type: 'string', size: 64, required: true },
      { key: 'recipient_user_id', type: 'string', size: 64, required: false },
      { key: 'recipient_role', type: 'string', size: 32, required: false },
      { key: 'action_url', type: 'string', size: 255, required: false },
    ],
    indexes: [
      { key: 'idx_notifs_seeker_id', type: 'key', columns: ['job_seeker_id'], orders: ['ASC'] },
      { key: 'idx_notifs_recipient_uid', type: 'key', columns: ['recipient_user_id'], orders: ['ASC'] },
      { key: 'idx_notifs_viewed', type: 'key', columns: ['viewed'], orders: ['ASC'] },
      { key: 'idx_notifs_date', type: 'key', columns: ['date'], orders: ['DESC'] },
    ],
  },
  {
    id: 'saved_jobs',
    name: 'Saved Jobs',
    permissions: ['create("users")'],
    rowSecurity: true,
    columns: [
      { key: 'user_id', type: 'string', size: 64, required: true },
      { key: 'job_id', type: 'string', size: 64, required: true },
      { key: 'saved_at', type: 'string', size: 64, required: true },
    ],
    indexes: [
      { key: 'idx_saved_jobs_user_id', type: 'key', columns: ['user_id'], orders: ['ASC'] },
      { key: 'idx_saved_jobs_job_id', type: 'key', columns: ['job_id'], orders: ['ASC'] },
      { key: 'idx_saved_jobs_saved_at', type: 'key', columns: ['saved_at'], orders: ['DESC'] },
    ],
  },
];

const SEED_EMPLOYERS = [
  {
    rowId: 'emp_seed_novatech',
    data: {
      user_id: 'seed_user_novatech',
      company_name: 'NovaTech Labs',
      industry: 'Software & AI',
      location: 'Colombo, Sri Lanka',
      description: 'Building next-generation AI developer tools and cloud-native SaaS applications.',
      about_us:
        'NovaTech Labs is a product engineering studio focused on modern web platforms, developer experience, and applied AI across APAC and Europe.',
      website: 'https://novatechlabs.example.com',
      logo: '',
      cover: '',
    },
  },
  {
    rowId: 'emp_seed_verve',
    data: {
      user_id: 'seed_user_verve',
      company_name: 'Verve Design Studio',
      industry: 'Product Design',
      location: 'Remote (Global)',
      description: 'Human-centered UI/UX design systems and digital brand experiences.',
      about_us:
        'Verve Design Studio partners with high-growth startups to craft intuitive web and mobile interfaces backed by user research.',
      website: 'https://vervedesign.example.com',
      logo: '',
      cover: '',
    },
  },
  {
    rowId: 'emp_seed_finpulse',
    data: {
      user_id: 'seed_user_finpulse',
      company_name: 'FinPulse Technologies',
      industry: 'FinTech',
      location: 'Singapore (Hybrid)',
      description: 'Real-time payment analytics and treasury automation for modern businesses.',
      about_us:
        'FinPulse empowers finance teams across Southeast Asia with real-time cashflow forecasting, instant reconciliations, and compliant payment rails.',
      website: 'https://finpulse.example.com',
      logo: '',
      cover: '',
    },
  },
];

function buildSeedJobs() {
  const now = Date.now();
  const in30Days = new Date(now + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
  const in45Days = new Date(now + 45 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

  return [
    {
      rowId: 'job_seed_uiux_designer',
      data: {
        employer_id: 'emp_seed_verve',
        title: 'UI/UX Product Designer',
        description:
          'Create and iterate end-to-end design concepts for web and mobile products in close collaboration with engineering and product teams.',
        details:
          '<ul><li>Design clean, accessible interfaces and maintain our shared Figma design system.</li><li>Conduct usability interviews, synthesize insights, and ship measurable UX improvements.</li><li>Partner closely with frontend engineers during implementation and QA reviews.</li></ul>',
        requirements: 'Figma, UI Design, UX Research, Design Systems, Prototyping, Responsive Design',
        salary_range: 'Rs. 220,000 - Rs. 340,000',
        job_type: 'Full-Time',
        work_type: 'Hybrid',
        experience_level: '3 Years',
        education_req: "Bachelor's Degree in Design, HCI, or equivalent practical portfolio",
        application_deadline: in30Days,
        posted_at: new Date(now - 2 * 60 * 60 * 1000).toISOString(),
        status: 'Active',
      },
    },
    {
      rowId: 'job_seed_frontend_react',
      data: {
        employer_id: 'emp_seed_novatech',
        title: 'Senior Frontend Engineer (React)',
        description:
          'Architect responsive React applications with Tailwind CSS, clean state management, and high-performance browser rendering.',
        details:
          '<ul><li>Own core frontend features in React 19, Vite, and Tailwind CSS.</li><li>Integrate REST, Appwrite, and AI inference endpoints with resilient error handling.</li><li>Mentor junior engineers through thoughtful PR reviews and clear documentation.</li></ul>',
        requirements: 'React, JavaScript, Tailwind CSS, Vite, REST APIs, Git, Responsive Design',
        salary_range: 'Rs. 320,000 - Rs. 480,000',
        job_type: 'Full-Time',
        work_type: 'Remote',
        experience_level: '4 Years',
        education_req: 'BSc in Computer Science, Software Engineering, or equivalent experience',
        application_deadline: in45Days,
        posted_at: new Date(now - 5 * 60 * 60 * 1000).toISOString(),
        status: 'Active',
      },
    },
    {
      rowId: 'job_seed_fullstack_js',
      data: {
        employer_id: 'emp_seed_finpulse',
        title: 'Full-Stack JavaScript Developer',
        description:
          'Build secure fintech dashboards, API integrations, and real-time notification workflows serving thousands of business users.',
        details:
          '<ul><li>Develop end-to-end features across React frontend and Node.js / Appwrite backend services.</li><li>Write reliable automated tests and enforce role-based access control across APIs.</li><li>Optimize database queries and data visualizations for sub-second dashboard loads.</li></ul>',
        requirements: 'JavaScript, React, Node.js, Appwrite, SQL, REST APIs, Security',
        salary_range: 'Rs. 280,000 - Rs. 420,000',
        job_type: 'Full-Time',
        work_type: 'Hybrid',
        experience_level: '3 Years',
        education_req: "Bachelor's Degree in Computer Science or Software Engineering",
        application_deadline: in45Days,
        posted_at: new Date(now - 14 * 60 * 60 * 1000).toISOString(),
        status: 'Active',
      },
    },
    {
      rowId: 'job_seed_ai_ml_intern',
      data: {
        employer_id: 'emp_seed_novatech',
        title: 'AI & Applied ML Engineering Intern',
        description:
          'Work alongside our applied AI team to build candidate-matching pipelines, prompt evaluations, and lightweight NLP utilities.',
        details:
          '<ul><li>Assist in evaluating LLM outputs for skill extraction and job-fit recommendations.</li><li>Build evaluation scripts in Python and JavaScript to track precision and latency.</li><li>Collaborate with product engineers to ship real user-facing AI capabilities.</li></ul>',
        requirements: 'Python, JavaScript, Machine Learning, NLP, Prompt Engineering, Git',
        salary_range: 'Rs. 75,000 - Rs. 110,000',
        job_type: 'Intern',
        work_type: 'On-site',
        experience_level: '1 Year',
        education_req: 'Undergraduate pursuing Computer Science, AI, or Data Science',
        application_deadline: in30Days,
        posted_at: new Date(now - 26 * 60 * 60 * 1000).toISOString(),
        status: 'Active',
      },
    },
    {
      rowId: 'job_seed_product_analyst',
      data: {
        employer_id: 'emp_seed_finpulse',
        title: 'Product Data Analyst',
        description:
          'Transform recruitment and fintech telemetry into clear dashboards, funnel diagnostics, and actionable product recommendations.',
        details:
          '<ul><li>Build executive KPI dashboards and cohort retention analyses.</li><li>Partner with engineering and product leads to define clean event schemas.</li><li>Communicate insights concisely to technical and non-technical stakeholders.</li></ul>',
        requirements: 'SQL, Data Analytics, Python, Charting, Excel, Communication, Product Metrics',
        salary_range: 'Rs. 200,000 - Rs. 310,000',
        job_type: 'Contract',
        work_type: 'Remote',
        experience_level: '2 Years',
        education_req: "Bachelor's Degree in Statistics, Economics, Data Science, or related field",
        application_deadline: in30Days,
        posted_at: new Date(now - 48 * 60 * 60 * 1000).toISOString(),
        status: 'Active',
      },
    },
  ];
}

async function appwriteRequest(method, apiPath, body = null) {
  const url = `${ENDPOINT}${apiPath}`;
  const res = await fetch(url, {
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
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text };
  }

  return { ok: res.ok, status: res.status, data: json };
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function resolveOrCreateDatabase() {
  console.log(`\n[1/4] Locating "${TARGET_DATABASE_NAME}" database...`);

  // Check existing databases first so we attach to the user's "HireHive" database automatically
  const listRes = await appwriteRequest('GET', '/tablesdb');
  if (listRes.ok && Array.isArray(listRes.data?.databases)) {
    const databases = listRes.data.databases;

    // 1. Prefer explicit --db flag match
    const explicitCliDb = getCliArg('--db');
    if (explicitCliDb) {
      const cliMatch = databases.find((db) => db.$id === explicitCliDb);
      if (cliMatch) {
        ACTIVE_DATABASE_ID = cliMatch.$id;
        console.log(`  = Using specified database "${cliMatch.name}" (ID: ${ACTIVE_DATABASE_ID})`);
        syncDatabaseIdToLocalFiles(ACTIVE_DATABASE_ID);
        return;
      }
    }

    // 2. Match existing database named "HireHive" (case-insensitive)
    const namedMatch = databases.find(
      (db) =>
        db.name?.trim().toLowerCase() === TARGET_DATABASE_NAME.toLowerCase() ||
        db.$id?.trim().toLowerCase() === TARGET_DATABASE_NAME.toLowerCase()
    );
    if (namedMatch) {
      ACTIVE_DATABASE_ID = namedMatch.$id;
      console.log(`  = Found existing database "${namedMatch.name}" (ID: ${ACTIVE_DATABASE_ID})`);
      syncDatabaseIdToLocalFiles(ACTIVE_DATABASE_ID);
      return;
    }

    // 3. Match configured VITE_APPWRITE_DATABASE_ID
    const idMatch = databases.find((db) => db.$id === CONFIGURED_DATABASE_ID);
    if (idMatch) {
      ACTIVE_DATABASE_ID = idMatch.$id;
      console.log(`  = Found configured database "${idMatch.name}" (ID: ${ACTIVE_DATABASE_ID})`);
      syncDatabaseIdToLocalFiles(ACTIVE_DATABASE_ID);
      return;
    }
  }

  // Otherwise create the HireHive database
  const res = await appwriteRequest('POST', '/tablesdb', {
    databaseId: ACTIVE_DATABASE_ID,
    name: TARGET_DATABASE_NAME,
    enabled: true,
  });

  if (res.ok) {
    ACTIVE_DATABASE_ID = res.data?.$id || ACTIVE_DATABASE_ID;
    console.log(`  + Created database "${TARGET_DATABASE_NAME}" (ID: ${ACTIVE_DATABASE_ID})`);
    syncDatabaseIdToLocalFiles(ACTIVE_DATABASE_ID);
    return;
  }
  if (res.status === 409) {
    console.log(`  = Database "${ACTIVE_DATABASE_ID}" already exists`);
    syncDatabaseIdToLocalFiles(ACTIVE_DATABASE_ID);
    return;
  }
  throw new Error(
    `Failed to resolve or create database "${ACTIVE_DATABASE_ID}" (HTTP ${res.status}): ${res.data?.message || JSON.stringify(res.data)}`
  );
}

async function waitForColumnsAvailable(tableId, requiredKeys) {
  if (requiredKeys.length === 0) return;

  const maxAttempts = 60;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const res = await appwriteRequest('GET', `/tablesdb/${ACTIVE_DATABASE_ID}/tables/${tableId}`);
    if (res.ok) {
      const cols = res.data?.columns || res.data?.attributes || [];
      const statusMap = new Map(cols.map((c) => [c.key, c.status]));
      const pending = requiredKeys.filter((k) => statusMap.get(k) !== 'available');
      const failed = requiredKeys.filter((k) => statusMap.get(k) === 'failed');

      if (failed.length > 0) {
        throw new Error(`Columns failed on table "${tableId}": ${failed.join(', ')}`);
      }
      if (pending.length === 0) return;
    }
    await sleep(500);
  }
  throw new Error(`Timed out waiting for columns on table "${tableId}" to become available.`);
}

async function ensureTables() {
  console.log(
    `\n[2/4] Ensuring ${SCHEMA.length} tables, columns, and indexes in database "${ACTIVE_DATABASE_ID}"...`
  );

  for (const table of SCHEMA) {
    const createTableRes = await appwriteRequest(
      'POST',
      `/tablesdb/${ACTIVE_DATABASE_ID}/tables`,
      {
        tableId: table.id,
        name: table.name,
        permissions: table.permissions,
        rowSecurity: table.rowSecurity,
        enabled: true,
      }
    );

    if (createTableRes.ok) {
      console.log(`  + Created table "${table.id}"`);
    } else if (createTableRes.status === 409) {
      console.log(`  = Table "${table.id}" already exists`);
    } else {
      throw new Error(
        `Failed to create table "${table.id}" (HTTP ${createTableRes.status}): ${createTableRes.data?.message || JSON.stringify(createTableRes.data)}`
      );
    }

    for (const col of table.columns) {
      const colPath = `/tablesdb/${ACTIVE_DATABASE_ID}/tables/${table.id}/columns/${col.type}`;
      const payload = {
        key: col.key,
        required: Boolean(col.required),
        array: Boolean(col.array),
      };

      if (col.type === 'string') {
        payload.size = col.size;
      }
      if (col.default !== undefined && !col.required && !col.array) {
        payload.default = col.default;
      }

      const colRes = await appwriteRequest('POST', colPath, payload);
      if (colRes.ok) {
        console.log(`    + Column ${table.id}.${col.key} (${col.type})`);
      } else if (colRes.status === 409) {
        console.log(`    = Column ${table.id}.${col.key} already exists`);
      } else {
        throw new Error(
          `Failed to create column ${table.id}.${col.key} (HTTP ${colRes.status}): ${colRes.data?.message || JSON.stringify(colRes.data)}`
        );
      }
    }

    const indexedColumns = [...new Set(table.indexes.flatMap((idx) => idx.columns))];
    await waitForColumnsAvailable(table.id, indexedColumns);

    for (const idx of table.indexes) {
      const idxRes = await appwriteRequest(
        'POST',
        `/tablesdb/${ACTIVE_DATABASE_ID}/tables/${table.id}/indexes`,
        {
          key: idx.key,
          type: idx.type,
          columns: idx.columns,
          orders: idx.orders,
        }
      );

      if (idxRes.ok) {
        console.log(`    + Index ${table.id}.${idx.key} (${idx.type})`);
      } else if (idxRes.status === 409) {
        console.log(`    = Index ${table.id}.${idx.key} already exists`);
      } else {
        throw new Error(
          `Failed to create index ${table.id}.${idx.key} (HTTP ${idxRes.status}): ${idxRes.data?.message || JSON.stringify(idxRes.data)}`
        );
      }
    }
  }
}

async function ensureStorageBucket() {
  console.log(`\n[3/4] Ensuring storage bucket "${BUCKET_ID}"...`);

  // Check existence first (avoids Free Plan 403 limit error on POST when bucket already exists)
  const existing = await appwriteRequest('GET', `/storage/buckets/${BUCKET_ID}`);
  if (existing.ok) {
    console.log(`  = Storage bucket "${BUCKET_ID}" already exists`);
    return;
  }

  const res = await appwriteRequest('POST', '/storage/buckets', {
    bucketId: BUCKET_ID,
    name: 'Profile Files & Documents',
    permissions: [
      'read("any")',
      'create("users")',
      'update("users")',
      'delete("users")',
    ],
    fileSecurity: true,
    enabled: true,
    maximumFileSize: 10485760,
    allowedFileExtensions: ['jpg', 'jpeg', 'png', 'webp', 'pdf', 'doc', 'docx'],
    compression: 'none',
    encryption: true,
    antivirus: true,
  });

  if (res.ok) {
    console.log(`  + Created storage bucket "${BUCKET_ID}"`);
    return;
  }
  if (res.status === 409) {
    console.log(`  = Storage bucket "${BUCKET_ID}" already exists`);
    return;
  }
  throw new Error(
    `Failed to create storage bucket "${BUCKET_ID}" (HTTP ${res.status}): ${res.data?.message || JSON.stringify(res.data)}`
  );
}

async function seedSampleData() {
  console.log('\n[4/4] Seeding sample employers and active job listings...');

  const empCols = SCHEMA.find((t) => t.id === 'employers').columns.map((c) => c.key);
  const jobCols = SCHEMA.find((t) => t.id === 'jobs').columns.map((c) => c.key);
  await waitForColumnsAvailable('employers', empCols);
  await waitForColumnsAvailable('jobs', jobCols);

  for (const emp of SEED_EMPLOYERS) {
    const res = await appwriteRequest(
      'POST',
      `/tablesdb/${ACTIVE_DATABASE_ID}/tables/employers/rows`,
      {
        rowId: emp.rowId,
        data: emp.data,
        permissions: ['read("any")'],
      }
    );

    if (res.ok) {
      console.log(`  + Seeded employer "${emp.data.company_name}" (${emp.rowId})`);
    } else if (res.status === 409) {
      console.log(`  = Employer "${emp.data.company_name}" already seeded`);
    } else {
      throw new Error(
        `Failed to seed employer "${emp.rowId}" (HTTP ${res.status}): ${res.data?.message || JSON.stringify(res.data)}`
      );
    }
  }

  for (const job of buildSeedJobs()) {
    const res = await appwriteRequest(
      'POST',
      `/tablesdb/${ACTIVE_DATABASE_ID}/tables/jobs/rows`,
      {
        rowId: job.rowId,
        data: job.data,
        permissions: ['read("any")'],
      }
    );

    if (res.ok) {
      console.log(`  + Seeded job "${job.data.title}" (${job.rowId})`);
    } else if (res.status === 409) {
      console.log(`  = Job "${job.data.title}" already seeded`);
    } else {
      throw new Error(
        `Failed to seed job "${job.rowId}" (HTTP ${res.status}): ${res.data?.message || JSON.stringify(res.data)}`
      );
    }
  }
}

async function main() {
  console.log('===============================================');
  console.log(' HireHive — Appwrite Resource Provisioning');
  console.log('===============================================');
  console.log(`Endpoint   : ${ENDPOINT}`);
  console.log(`Project ID : ${PROJECT_ID || '(missing)'}`);
  console.log(`Target DB  : ${TARGET_DATABASE_NAME} (fallback ID: ${CONFIGURED_DATABASE_ID})`);
  console.log(`Bucket ID  : ${BUCKET_ID}`);
  console.log(`Seed Data  : ${SHOULD_SEED ? 'Yes (--seed)' : 'No'}`);

  if (!PROJECT_ID) {
    console.error('\nERROR: VITE_APPWRITE_PROJECT_ID is not set in .env or environment.');
    process.exit(1);
  }

  if (!API_KEY) {
    console.error('\nERROR: APPWRITE_API_KEY is required to provision tables in your "HireHive" database.');
    console.error('Never expose APPWRITE_API_KEY with a VITE_ prefix in frontend code.\n');
    console.error('Steps to create all 7 HireHive tables inside your "HireHive" database:');
    console.error('  1. Open Appwrite Console -> HireHive -> Overview -> Integrations -> API Keys.');
    console.error('  2. Create a Server API Key with Databases, Tables, Columns, Indexes, Rows, and Storage scopes.');
    console.error('  3. Run in PowerShell:');
    console.error('       $env:APPWRITE_API_KEY="standard_your_key_here"; npm run appwrite:seed');
    console.error('     Or in Bash:');
    console.error('       APPWRITE_API_KEY="standard_your_key_here" npm run appwrite:seed\n');
    console.error('  Note: This script automatically detects your "HireHive" database ID and updates .env!');
    process.exit(1);
  }

  await resolveOrCreateDatabase();
  await ensureTables();
  await ensureStorageBucket();

  if (SHOULD_SEED) {
    await seedSampleData();
  } else {
    console.log('\n[4/4] Skipping sample data seeding (run "npm run appwrite:seed" to insert demo jobs).');
  }

  console.log(`\nAll ${SCHEMA.length} tables and storage bucket are ready inside database "${ACTIVE_DATABASE_ID}"!`);
  console.log('Next step: In Appwrite Console -> Overview -> Platforms, add a Web App for "localhost".');
}

main().catch((err) => {
  console.error('\nProvisioning failed:', err.message);
  process.exit(1);
});
