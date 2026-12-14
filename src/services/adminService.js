import {
  functions,
  ExecutionMethod,
  APPWRITE_CONFIG,
  isAppwriteConfigured,
  appwriteConfigError,
} from '../lib/appwrite';

async function executeAdminAction(payload) {
  if (!isAppwriteConfigured) {
    throw new Error(appwriteConfigError || 'Appwrite is not configured.');
  }

  const execution = await functions.createExecution({
    functionId: APPWRITE_CONFIG.functions.applicationNotifier,
    xpath: '/admin',
    method: ExecutionMethod.POST,
    body: JSON.stringify({ ...payload, scope: 'admin' }),
    async: false,
  });

  let parsed = null;
  try {
    parsed = execution?.responseBody ? JSON.parse(execution.responseBody) : null;
  } catch {
    parsed = null;
  }

  if (execution?.responseStatusCode >= 400 || parsed?.ok === false) {
    throw new Error(
      parsed?.error || `Admin request failed (HTTP ${execution?.responseStatusCode || 500}).`
    );
  }

  if (!parsed) {
    throw new Error('Unexpected empty response from admin service.');
  }

  return parsed;
}

export const adminService = {
  getOverview: () => executeAdminAction({ action: 'overview' }),
  toggleUserStatus: (targetUserId, status) =>
    executeAdminAction({ action: 'toggle-user-status', targetUserId, status }),
  updateJobStatus: (jobId, status) =>
    executeAdminAction({ action: 'update-job-status', jobId, status }),
  deleteJob: (jobId) => executeAdminAction({ action: 'delete-job', jobId }),
  runMaintenance: () => executeAdminAction({ action: 'run-maintenance' }),
};

