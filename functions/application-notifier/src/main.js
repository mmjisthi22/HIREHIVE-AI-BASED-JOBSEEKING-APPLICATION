/**
 * HireHive — Notifications, Maintenance & Server-Verified Admin Worker (Appwrite Function)
 *
 * Consolidated trusted backend service optimized for Appwrite Cloud:
 *   1. Event trigger (`databases.<dbId>.tables.applications.rows.*.update`) or HTTP POST `/`:
 *      Creates deduplicated status notifications for job seekers and employers.
 *   2. HTTP POST `/maintenance` (or scheduled trigger):
 *      Marks Active jobs past `application_deadline` as "Ended" and deletes old read notifications.
 *   3. HTTP POST `/admin` (STRICT SERVER-SIDE ADMIN RBAC):
 *      Verifies `x-appwrite-user-id` against the Appwrite Users API and confirms the user
 *      has `labels.includes('admin')` OR `prefs.role === 'admin'` before executing any
 *      administrative read/moderation/user-status action.
 */

const STATUS_MESSAGES = {
  Applied: (title, company) => ({
    title: 'Application Submitted',
    message: `You have successfully applied for ${title} at ${company}.`,
  }),
  'Under Review': (title, company) => ({
    title: 'Application Under Review',
    message: `${company} is currently reviewing your application for ${title}.`,
  }),
  'Short Listed': (title, company) => ({
    title: 'Application Short Listed!',
    message: `Great news! ${company} has shortlisted your application for ${title}.`,
  }),
  'Selected for Interview': (title, company) => ({
    title: 'Selected for Interview!',
    message: `Congratulations! ${company} has selected you for an interview for ${title}.`,
  }),
  Offered: (title, company) => ({
    title: 'Job Offer Extended!',
    message: `Congratulations! ${company} has extended an offer for ${title}.`,
  }),
  Rejected: (title, company) => ({
    title: 'Application Status Update',
    message: `Thank you for applying for ${title} at ${company}. After careful review, the employer decided not to proceed at this time.`,
  }),
  Withdrawn: (title, company) => ({
    title: 'Application Withdrawn',
    message: `Your application for ${title} at ${company} has been marked as withdrawn.`,
  }),
};

async function appwriteFetch(endpoint, projectId, apiKey, method, apiPath, body = null) {
  const res = await fetch(`${endpoint}${apiPath}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'X-Appwrite-Project': projectId,
      'X-Appwrite-Key': apiKey,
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

async function verifyAdminCaller({ endpoint, projectId, apiKey, userId }) {
  if (!userId) {
    return { authorized: false, status: 401, error: 'Authentication required for admin actions.' };
  }
  const userRes = await appwriteFetch(
    endpoint,
    projectId,
    apiKey,
    'GET',
    `/users/${encodeURIComponent(userId)}`
  );
  if (!userRes.ok || !userRes.data) {
    return { authorized: false, status: 401, error: 'Unable to verify caller identity.' };
  }
  const labels = Array.isArray(userRes.data.labels) ? userRes.data.labels : [];
  const prefRole = userRes.data.prefs?.role;
  const isAdmin = labels.includes('admin') || prefRole === 'admin';
  if (!isAdmin) {
    return { authorized: false, status: 403, error: 'Forbidden: Administrator role verified server-side is required.' };
  }
  return { authorized: true, adminUser: userRes.data };
}

async function runMaintenance({ endpoint, projectId, databaseId, apiKey, log }) {
  let expiredJobsClosed = 0;
  let staleNotificationsDeleted = 0;

  const jobParams = new URLSearchParams();
  jobParams.append('queries[]', JSON.stringify({ method: 'equal', attribute: 'status', values: ['Active'] }));
  jobParams.append('queries[]', JSON.stringify({ method: 'limit', values: [100] }));

  const jobsRes = await appwriteFetch(
    endpoint,
    projectId,
    apiKey,
    'GET',
    `/tablesdb/${databaseId}/tables/jobs/rows?${jobParams.toString()}`
  );

  const todayStr = new Date().toISOString().split('T')[0];
  if (jobsRes.ok && Array.isArray(jobsRes.data?.rows)) {
    for (const job of jobsRes.data.rows) {
      const deadline = (job.application_deadline || '').split('T')[0];
      if (deadline && /^\d{4}-\d{2}-\d{2}$/.test(deadline) && deadline < todayStr) {
        const upd = await appwriteFetch(
          endpoint,
          projectId,
          apiKey,
          'PATCH',
          `/tablesdb/${databaseId}/tables/jobs/rows/${encodeURIComponent(job.$id)}`,
          { data: { status: 'Ended' } }
        );
        if (upd.ok) expiredJobsClosed++;
      }
    }
  }

  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - 14);

  const notifParams = new URLSearchParams();
  notifParams.append('queries[]', JSON.stringify({ method: 'equal', attribute: 'viewed', values: [true] }));
  notifParams.append('queries[]', JSON.stringify({ method: 'lessThan', attribute: 'date', values: [cutoff.toISOString()] }));
  notifParams.append('queries[]', JSON.stringify({ method: 'limit', values: [100] }));

  const notifsRes = await appwriteFetch(
    endpoint,
    projectId,
    apiKey,
    'GET',
    `/tablesdb/${databaseId}/tables/notifications/rows?${notifParams.toString()}`
  );

  if (notifsRes.ok && Array.isArray(notifsRes.data?.rows)) {
    for (const notif of notifsRes.data.rows) {
      const del = await appwriteFetch(
        endpoint,
        projectId,
        apiKey,
        'DELETE',
        `/tablesdb/${databaseId}/tables/notifications/rows/${encodeURIComponent(notif.$id)}`
      );
      if (del.ok) staleNotificationsDeleted++;
    }
  }

  const summary = {
    ok: true,
    mode: 'maintenance',
    expiredJobsClosed,
    staleNotificationsDeleted,
    ranAt: new Date().toISOString(),
  };
  log(`Maintenance completed: ${JSON.stringify(summary)}`);
  return summary;
}

async function handleAdminAction({ endpoint, projectId, databaseId, apiKey, payload, log }) {
  const action = String(payload.action || 'overview');

  if (action === 'overview') {
    const limitQ = new URLSearchParams();
    limitQ.append('queries[]', JSON.stringify({ method: 'limit', values: [100] }));

    const [usersRes, jobsRes, employersRes, seekersRes, appsRes] = await Promise.all([
      appwriteFetch(endpoint, projectId, apiKey, 'GET', '/users'),
      appwriteFetch(endpoint, projectId, apiKey, 'GET', `/tablesdb/${databaseId}/tables/jobs/rows?${limitQ}`),
      appwriteFetch(endpoint, projectId, apiKey, 'GET', `/tablesdb/${databaseId}/tables/employers/rows?${limitQ}`),
      appwriteFetch(endpoint, projectId, apiKey, 'GET', `/tablesdb/${databaseId}/tables/job_seekers/rows?${limitQ}`),
      appwriteFetch(endpoint, projectId, apiKey, 'GET', `/tablesdb/${databaseId}/tables/applications/rows?${limitQ}`),
    ]);

    const users = (usersRes.data?.users || []).map((u) => ({
      id: u.$id,
      name: u.name || '',
      email: u.email || '',
      status: Boolean(u.status),
      emailVerification: Boolean(u.emailVerification),
      role: Array.isArray(u.labels) && u.labels.includes('admin') ? 'admin' : u.prefs?.role || 'jobseeker',
      labels: u.labels || [],
      createdAt: u.$createdAt,
      accessedAt: u.accessedAt,
    }));

    return {
      ok: true,
      stats: {
        totalUsers: usersRes.data?.total ?? users.length,
        totalCandidates: seekersRes.data?.total ?? (seekersRes.data?.rows || []).length,
        totalEmployers: employersRes.data?.total ?? (employersRes.data?.rows || []).length,
        totalJobs: jobsRes.data?.total ?? (jobsRes.data?.rows || []).length,
        activeJobs: (jobsRes.data?.rows || []).filter((j) => j.status === 'Active').length,
        totalApplications: appsRes.data?.total ?? (appsRes.data?.rows || []).length,
      },
      users,
      jobs: jobsRes.data?.rows || [],
      employers: employersRes.data?.rows || [],
      candidates: seekersRes.data?.rows || [],
      applications: appsRes.data?.rows || [],
    };
  }

  if (action === 'toggle-user-status') {
    const { targetUserId, status } = payload;
    if (!targetUserId || typeof status !== 'boolean') {
      return { ok: false, status: 400, error: 'targetUserId and boolean status are required.' };
    }
    const res = await appwriteFetch(
      endpoint,
      projectId,
      apiKey,
      'PATCH',
      `/users/${encodeURIComponent(targetUserId)}/status`,
      { status }
    );
    if (!res.ok) return { ok: false, status: res.status, error: res.data?.message || 'Unable to update user status.' };
    log(`Admin updated user ${targetUserId} status -> ${status}`);
    return { ok: true, userId: targetUserId, status };
  }

  if (action === 'update-job-status') {
    const { jobId, status } = payload;
    if (!jobId || !['Active', 'Draft', 'Ended'].includes(status)) {
      return { ok: false, status: 400, error: 'Valid jobId and status (Active, Draft, Ended) required.' };
    }
    const res = await appwriteFetch(
      endpoint,
      projectId,
      apiKey,
      'PATCH',
      `/tablesdb/${databaseId}/tables/jobs/rows/${encodeURIComponent(jobId)}`,
      { data: { status } }
    );
    if (!res.ok) return { ok: false, status: res.status, error: res.data?.message || 'Unable to update job status.' };
    log(`Admin moderated job ${jobId} -> ${status}`);
    return { ok: true, jobId, status };
  }

  if (action === 'delete-job') {
    const { jobId } = payload;
    if (!jobId) return { ok: false, status: 400, error: 'jobId is required.' };
    const res = await appwriteFetch(
      endpoint,
      projectId,
      apiKey,
      'DELETE',
      `/tablesdb/${databaseId}/tables/jobs/rows/${encodeURIComponent(jobId)}`
    );
    if (!res.ok) return { ok: false, status: res.status, error: res.data?.message || 'Unable to delete job.' };
    log(`Admin deleted job ${jobId}`);
    return { ok: true, jobId };
  }

  if (action === 'run-maintenance') {
    return runMaintenance({ endpoint, projectId, databaseId, apiKey, log });
  }

  return { ok: false, status: 400, error: `Unknown admin action "${action}".` };
}

export default async ({ req, res, log, error }) => {
  if (req.method === 'GET' && req.path !== '/maintenance') {
    return res.json({
      ok: true,
      service: 'application-notifier',
      capabilities: ['application-notifications', 'maintenance-cleanup', 'server-verified-admin'],
    });
  }

  const endpoint = (process.env.APPWRITE_FUNCTION_API_ENDPOINT || 'https://nyc.cloud.appwrite.io/v1').replace(/\/+$/, '');
  const projectId = process.env.APPWRITE_FUNCTION_PROJECT_ID || '';
  const databaseId = process.env.HIREHIVE_DATABASE_ID || '';
  const apiKey = req.headers['x-appwrite-key'] || process.env.APPWRITE_API_KEY || '';

  if (!projectId || !databaseId || !apiKey) {
    error('Missing required Appwrite runtime configuration (projectId, databaseId, or dynamic API key).');
    return res.json({ error: 'Function configuration incomplete.' }, 500);
  }

  const trigger = req.headers['x-appwrite-trigger'] || '';
  if (trigger === 'schedule' || req.path === '/maintenance') {
    try {
      const summary = await runMaintenance({ endpoint, projectId, databaseId, apiKey, log });
      return res.json(summary);
    } catch (err) {
      error(`maintenance error: ${err.message}`);
      return res.json({ error: err.message }, 500);
    }
  }

  let payload = {};
  try {
    payload = req.bodyJson && typeof req.bodyJson === 'object' ? req.bodyJson : JSON.parse(req.bodyText || '{}');
  } catch {
    return res.json({ error: 'Invalid JSON payload.' }, 400);
  }

  // Server-Verified Admin Route
  if (req.path === '/admin' || payload.scope === 'admin') {
    const callerUserId = req.headers['x-appwrite-user-id'] || '';
    const authCheck = await verifyAdminCaller({ endpoint, projectId, apiKey, userId: callerUserId });
    if (!authCheck.authorized) {
      return res.json({ error: authCheck.error }, authCheck.status);
    }
    try {
      const result = await handleAdminAction({ endpoint, projectId, databaseId, apiKey, payload, log });
      return res.json(result, result.ok === false ? result.status || 400 : 200);
    } catch (err) {
      error(`admin action error: ${err.message}`);
      return res.json({ error: err.message }, 500);
    }
  }

  if (payload.action === 'maintenance') {
    try {
      const summary = await runMaintenance({ endpoint, projectId, databaseId, apiKey, log });
      return res.json(summary);
    } catch (err) {
      error(`maintenance error: ${err.message}`);
      return res.json({ error: err.message }, 500);
    }
  }

  const jobSeekerId = payload.job_seeker_id || payload.jobSeekerId;
  const employerId = payload.employer_id || payload.employerId || '';
  const jobId = payload.job_id || payload.jobId || '';
  const status = payload.status || payload.newStatus;

  if (!jobSeekerId || !status) {
    return res.json({ skipped: true, reason: 'Missing job_seeker_id or status.' });
  }

  try {
    let jobTitle = payload.jobTitle || 'this position';
    let companyName = payload.companyName || 'HireHive Employer';
    let seekerUserId = '';

    if (jobId && !payload.jobTitle) {
      const jobRes = await appwriteFetch(
        endpoint,
        projectId,
        apiKey,
        'GET',
        `/tablesdb/${databaseId}/tables/jobs/rows/${encodeURIComponent(jobId)}`
      );
      if (jobRes.ok && jobRes.data?.title) jobTitle = jobRes.data.title;
    }

    if (employerId && !payload.companyName) {
      const empRes = await appwriteFetch(
        endpoint,
        projectId,
        apiKey,
        'GET',
        `/tablesdb/${databaseId}/tables/employers/rows/${encodeURIComponent(employerId)}`
      );
      if (empRes.ok && empRes.data?.company_name) companyName = empRes.data.company_name;
    }

    const seekerRes = await appwriteFetch(
      endpoint,
      projectId,
      apiKey,
      'GET',
      `/tablesdb/${databaseId}/tables/job_seekers/rows/${encodeURIComponent(jobSeekerId)}`
    );
    if (seekerRes.ok && seekerRes.data?.user_id) {
      seekerUserId = seekerRes.data.user_id;
    }

    const template = STATUS_MESSAGES[status] || ((t, c) => ({
      title: 'Application Update',
      message: `Your application status for ${t} at ${c} is now ${status}.`,
    }));

    const { title, message } = template(jobTitle, companyName);

    const recentParams = new URLSearchParams();
    recentParams.append('queries[]', JSON.stringify({ method: 'equal', attribute: 'job_seeker_id', values: [jobSeekerId] }));
    recentParams.append('queries[]', JSON.stringify({ method: 'orderDesc', attribute: 'date' }));
    recentParams.append('queries[]', JSON.stringify({ method: 'limit', values: [5] }));

    const recentRes = await appwriteFetch(
      endpoint,
      projectId,
      apiKey,
      'GET',
      `/tablesdb/${databaseId}/tables/notifications/rows?${recentParams.toString()}`
    );

    if (recentRes.ok && Array.isArray(recentRes.data?.rows)) {
      const cutoffMs = Date.now() - 60 * 1000;
      const duplicate = recentRes.data.rows.find(
        (n) =>
          n.job_id === jobId &&
          n.title === title &&
          n.date &&
          new Date(n.date).getTime() >= cutoffMs
      );
      if (duplicate) {
        log(`Skipping duplicate notification for job_seeker=${jobSeekerId}, job=${jobId}`);
        return res.json({ ok: true, deduplicated: true, notificationId: duplicate.$id });
      }
    }

    const createRes = await appwriteFetch(
      endpoint,
      projectId,
      apiKey,
      'POST',
      `/tablesdb/${databaseId}/tables/notifications/rows`,
      {
        rowId: 'unique()',
        data: {
          job_seeker_id: jobSeekerId,
          job_id: jobId,
          employer_id: employerId,
          recipient_user_id: seekerUserId,
          recipient_role: 'jobseeker',
          action_url: '/my-applications',
          title,
          message,
          viewed: false,
          date: new Date().toISOString(),
        },
      }
    );

    if (!createRes.ok) {
      throw new Error(`Notification create failed (HTTP ${createRes.status}): ${JSON.stringify(createRes.data)}`);
    }

    log(`Created notification ${createRes.data.$id} for job_seeker=${jobSeekerId} (${status})`);
    return res.json({ ok: true, notificationId: createRes.data.$id, title, message });
  } catch (err) {
    error(`application-notifier error: ${err.message}`);
    return res.json({ error: err.message }, 500);
  }
};
