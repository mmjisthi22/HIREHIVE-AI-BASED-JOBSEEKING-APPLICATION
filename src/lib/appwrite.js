import {
  Client,
  Account,
  TablesDB,
  Storage,
  Realtime,
  Functions,
  ExecutionMethod,
  ID,
  Query,
  Channel,
  Permission,
  Role,
} from 'appwrite';

const endpoint = import.meta.env.VITE_APPWRITE_ENDPOINT?.trim();
const projectId = import.meta.env.VITE_APPWRITE_PROJECT_ID?.trim();
const databaseId = import.meta.env.VITE_APPWRITE_DATABASE_ID?.trim() || 'hirehive_db';
const bucketId = import.meta.env.VITE_APPWRITE_BUCKET_ID?.trim() || 'profile_files';

const missingVars = [];
if (!endpoint) missingVars.push('VITE_APPWRITE_ENDPOINT');
if (!projectId) missingVars.push('VITE_APPWRITE_PROJECT_ID');

export const isAppwriteConfigured = missingVars.length === 0;
export const appwriteConfigError = isAppwriteConfigured
  ? null
  : `Missing required environment variable${missingVars.length > 1 ? 's' : ''}: ${missingVars.join(', ')}. Copy .env.example to .env and configure your Appwrite credentials.`;

if (!isAppwriteConfigured) {
  console.error(`[HireHive Appwrite Config] ${appwriteConfigError}`);
}

export const APPWRITE_CONFIG = {
  endpoint: endpoint || '',
  projectId: projectId || '',
  databaseId,
  bucketId,
  tables: {
    jobSeekers: 'job_seekers',
    workExperience: 'work_experience',
    education: 'education',
    employers: 'employers',
    jobs: 'jobs',
    applications: 'applications',
    notifications: 'notifications',
    savedJobs: 'saved_jobs',
  },
  functions: {
    aiCareerAnalyzer:
      import.meta.env.VITE_APPWRITE_AI_FUNCTION_ID?.trim() || 'ai-career-analyzer',
    applicationNotifier: 'application-notifier',
  },
};

const client = new Client();

if (isAppwriteConfigured) {
  client.setEndpoint(endpoint).setProject(projectId);
}

const account = new Account(client);
const tablesDB = new TablesDB(client);
const storage = new Storage(client);
const realtime = new Realtime(client);
const functions = new Functions(client);

export {
  client,
  account,
  tablesDB,
  storage,
  realtime,
  functions,
  ExecutionMethod,
  ID,
  Query,
  Channel,
  Permission,
  Role,
};
