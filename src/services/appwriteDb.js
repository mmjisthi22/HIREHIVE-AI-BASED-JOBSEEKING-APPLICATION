import {
  tablesDB,
  storage,
  realtime,
  ID,
  Query,
  Channel,
  Permission,
  Role,
  APPWRITE_CONFIG,
  isAppwriteConfigured,
  appwriteConfigError,
} from '../lib/appwrite';
import { normalizeStringArray } from '../utils/sanitize';

const DB_ID = APPWRITE_CONFIG.databaseId;
const BUCKET_ID = APPWRITE_CONFIG.bucketId;
const T = APPWRITE_CONFIG.tables;

const ensureConfigured = () => {
  if (!isAppwriteConfigured) {
    throw new Error(appwriteConfigError || 'Appwrite is not configured.');
  }
};

const safeJsonParse = (raw, fallback) => {
  if (!raw) return fallback;
  if (typeof raw !== 'string') return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
};

const inferWorkType = (location, description, title, jobType) => {
  const combined = `${location || ''} ${description || ''} ${title || ''} ${jobType || ''}`.toLowerCase();
  if (combined.includes('hybrid')) return 'Hybrid';
  if (combined.includes('remote')) return 'Remote';
  return 'On-site';
};

const inferCategory = (title, industry, description) => {
  const combined = `${title || ''} ${industry || ''} ${description || ''}`.toLowerCase();
  if (combined.includes('design') || combined.includes('ux') || combined.includes('ui')) return 'Design & UX';
  if (combined.includes('data') || combined.includes('analyst') || combined.includes('ml') || combined.includes('ai')) return 'AI & Data';
  if (combined.includes('finance') || combined.includes('fintech') || combined.includes('account')) return 'Finance & FinTech';
  if (combined.includes('marketing') || combined.includes('seo') || combined.includes('sales')) return 'Marketing & Sales';
  if (combined.includes('product') || combined.includes('project') || combined.includes('scrum')) return 'Product & Management';
  return 'Engineering & Tech';
};

// ===== Profile Completion Helper =====

export const calculateProfileCompletion = (profile) => {
  if (!profile) return { percentage: 0, missing: ['Create your candidate profile'] };
  const checks = [
    { label: 'Full name', done: Boolean(profile.full_name?.trim()), weight: 10 },
    { label: 'Phone number', done: Boolean(profile.phone_number?.trim()), weight: 8 },
    { label: 'Professional summary', done: Boolean(profile.professional_bio?.trim()?.length >= 30), weight: 12 },
    { label: 'Technical skills', done: (profile.skills?.length || 0) >= 3, weight: 15 },
    { label: 'Work experience', done: (profile.workExperience?.length || 0) >= 1, weight: 15 },
    { label: 'Education', done: (profile.education?.length || 0) >= 1, weight: 12 },
    { label: 'Resume / CV uploaded', done: Boolean(profile.cv_link), weight: 13 },
    { label: 'Profile photo', done: Boolean(profile.profile_photo), weight: 5 },
    { label: 'Portfolio / GitHub / LinkedIn', done: Boolean(profile.portfolio_url || profile.github_url || profile.linkedin_url), weight: 5 },
    { label: 'Projects or certifications', done: (profile.projects?.length || 0) >= 1 || (profile.certifications?.length || 0) >= 1, weight: 5 },
  ];
  const percentage = checks.reduce((sum, item) => sum + (item.done ? item.weight : 0), 0);
  const missing = checks.filter((c) => !c.done).map((c) => c.label);
  return { percentage, missing };
};

// ===== Row Mappers =====

export const mapEmployerRow = (row) => {
  if (!row) return null;
  return {
    ...row,
    id: row.$id,
    EmployerID: row.$id,
    User_id: row.user_id,
    CompanyName: row.company_name || '',
    Industry: row.industry || '',
    Location: row.location || '',
    Description: row.description || '',
    About_us: row.about_us || '',
    Website: row.website || '',
    Logo: row.logo || '',
    Cover: row.cover || '',
    created_at: row.$createdAt,
    updated_at: row.$updatedAt,
  };
};

export const mapJobSeekerRow = (row) => {
  if (!row) return null;
  const projects = safeJsonParse(row.projects_json, []);
  return {
    ...row,
    id: row.$id,
    skills: normalizeStringArray(row.skills),
    soft_skills: normalizeStringArray(row.soft_skills),
    certifications: normalizeStringArray(row.certifications),
    languages: normalizeStringArray(row.languages),
    projects: Array.isArray(projects) ? projects : [],
    portfolio_url: row.portfolio_url || '',
    github_url: row.github_url || '',
    linkedin_url: row.linkedin_url || '',
    preferred_role: row.preferred_role || '',
    preferred_location: row.preferred_location || '',
    cv_file_id: row.cv_file_id || '',
    cover_file_id: row.cover_file_id || '',
    created_at: row.$createdAt,
    updated_at: row.$updatedAt,
  };
};

export const mapJobRow = (row, employerRow = null) => {
  if (!row) return null;
  const employer = employerRow ? mapEmployerRow(employerRow) : null;
  return {
    ...row,
    id: row.$id,
    JobID: row.$id,
    EmployerID: row.employer_id,
    Title: row.title || '',
    Description: row.description || '',
    Details: row.details || '',
    Responsibilities: row.responsibilities || '',
    Requirements: row.requirements || '',
    PreferredSkills: row.preferred_skills || '',
    Benefits: row.benefits || '',
    Category: row.category || inferCategory(row.title, employer?.Industry, row.description),
    SalaryRange: row.salary_range || '',
    JobType: row.job_type || '',
    WorkType:
      row.work_type ||
      inferWorkType(employer?.Location, row.description, row.title, row.job_type),
    ExperienceLevel: row.experience_level || '',
    EducationReq: row.education_req || '',
    ApplicationDeadline: row.application_deadline || '',
    PostedAt: row.posted_at || row.$createdAt,
    Status: row.status || 'Draft',
    CompanyName: employer?.CompanyName || 'HireHive Employer',
    Logo: employer?.Logo || '',
    Location: employer?.Location || 'Location not specified',
    Industry: employer?.Industry || '',
    Employers: employer,
  };
};

export const mapApplicationRow = (row) => {
  if (!row) return null;
  const parsedHistory = safeJsonParse(row.status_history_json, []);
  const statusHistory =
    Array.isArray(parsedHistory) && parsedHistory.length > 0
      ? parsedHistory
      : [
          {
            status: row.status || 'Applied',
            timestamp: row.applied_date || row.$createdAt,
          },
        ];

  return {
    ...row,
    id: row.$id,
    ApplicationID: row.$id,
    Job_Seeker_id: row.job_seeker_id,
    Employer_id: row.employer_id,
    Job_id: row.job_id,
    Status: row.status || 'Applied',
    Applied_date: row.applied_date || row.$createdAt,
    StatusHistory: statusHistory,
    RecruiterNotes: row.recruiter_notes || '',
    InterviewDate: row.interview_date || '',
    InterviewNotes: row.interview_notes || '',
  };
};

export const mapNotificationRow = (row) => {
  if (!row) return null;
  return {
    ...row,
    id: row.$id,
    NotificationID: row.$id,
    Job_Seeker_id: row.job_seeker_id || '',
    Job_id: row.job_id || '',
    Employer_id: row.employer_id || '',
    RecipientUserId: row.recipient_user_id || '',
    RecipientRole: row.recipient_role || 'jobseeker',
    ActionUrl: row.action_url || '',
    Title: row.title || '',
    Message: row.message || '',
    Viewed: Boolean(row.viewed),
    Date: row.date || row.$createdAt,
  };
};

// ===== Generic Batch Helper =====

const listRowsByIds = async (tableId, ids = []) => {
  ensureConfigured();
  const uniqueIds = [...new Set(ids.filter(Boolean).map(String))];
  if (uniqueIds.length === 0) return [];

  const results = [];
  for (let i = 0; i < uniqueIds.length; i += 100) {
    const chunk = uniqueIds.slice(i, i + 100);
    const res = await tablesDB.listRows({
      databaseId: DB_ID,
      tableId,
      queries: [Query.equal('$id', chunk), Query.limit(100)],
    });
    results.push(...(res.rows || []));
  }
  return results;
};

// ===== Secure Storage (with progress, private document permissions, and deletion) =====

export const uploadProfileFileWithMeta = async (
  file,
  folder = '',
  userId = null,
  { isPrivate = false, onProgress = null } = {}
) => {
  ensureConfigured();
  const permissions = [Permission.read(isPrivate ? Role.users() : Role.any())];
  if (userId) {
    permissions.push(
      Permission.update(Role.user(userId)),
      Permission.delete(Role.user(userId))
    );
  }

  const uploaded = await storage.createFile({
    bucketId: BUCKET_ID,
    fileId: ID.unique(),
    file,
    permissions,
    ...(folder ? { folder } : {}),
    ...(typeof onProgress === 'function' ? { onProgress } : {}),
  });

  const url = storage.getFileView({
    bucketId: BUCKET_ID,
    fileId: uploaded.$id,
  });

  return { fileId: uploaded.$id, url };
};

export const uploadProfileFile = async (file, folder = '', userId = null, options = {}) => {
  const { url } = await uploadProfileFileWithMeta(file, folder, userId, options);
  return url;
};

export const deleteProfileFile = async (fileId) => {
  ensureConfigured();
  if (!fileId) return;
  try {
    await storage.deleteFile({
      bucketId: BUCKET_ID,
      fileId: String(fileId),
    });
  } catch (err) {
    if (err?.code !== 404) {
      console.warn('Storage file delete warning:', err?.message || err);
    }
  }
};

export const getFileDownloadUrl = (fileId) => {
  if (!isAppwriteConfigured || !fileId) return '';
  return storage.getFileDownload({
    bucketId: BUCKET_ID,
    fileId: String(fileId),
  });
};

// ===== Job Seekers, Work Experience & Education =====

export const getJobSeekerByUserId = async (userId) => {
  ensureConfigured();
  if (!userId) return null;

  const res = await tablesDB.listRows({
    databaseId: DB_ID,
    tableId: T.jobSeekers,
    queries: [Query.equal('user_id', userId), Query.limit(1)],
  });

  return res.rows?.[0] ? mapJobSeekerRow(res.rows[0]) : null;
};

export const getJobSeekerFullProfile = async (userId) => {
  const profile = await getJobSeekerByUserId(userId);
  if (!profile) return null;

  const [workRes, eduRes] = await Promise.all([
    tablesDB.listRows({
      databaseId: DB_ID,
      tableId: T.workExperience,
      queries: [Query.equal('job_seeker_id', profile.id), Query.limit(100)],
    }),
    tablesDB.listRows({
      databaseId: DB_ID,
      tableId: T.education,
      queries: [Query.equal('job_seeker_id', profile.id), Query.limit(100)],
    }),
  ]);

  return {
    ...profile,
    workExperience: (workRes.rows || []).map((r) => ({ ...r, id: r.$id })),
    education: (eduRes.rows || []).map((r) => ({ ...r, id: r.$id })),
  };
};

export const saveJobSeekerProfile = async ({
  existingId,
  userId,
  profilePayload,
  workExperience = [],
  education = [],
}) => {
  ensureConfigured();

  const data = {
    user_id: userId,
    full_name: profilePayload.full_name,
    professional_bio: profilePayload.professional_bio || '',
    email: profilePayload.email,
    phone_number: profilePayload.phone_number ? String(profilePayload.phone_number) : '',
    skills: normalizeStringArray(profilePayload.skills),
    soft_skills: normalizeStringArray(profilePayload.soft_skills),
    certifications: normalizeStringArray(profilePayload.certifications),
    languages: normalizeStringArray(profilePayload.languages),
    projects_json: JSON.stringify(Array.isArray(profilePayload.projects) ? profilePayload.projects : []),
    portfolio_url: profilePayload.portfolio_url || '',
    github_url: profilePayload.github_url || '',
    linkedin_url: profilePayload.linkedin_url || '',
    preferred_role: profilePayload.preferred_role || '',
    preferred_location: profilePayload.preferred_location || '',
    profile_photo: profilePayload.profile_photo || '',
    background_photo: profilePayload.background_photo || '',
    cv_link: profilePayload.cv_link || '',
    cover_link: profilePayload.cover_link || '',
    cv_file_id: profilePayload.cv_file_id || '',
    cover_file_id: profilePayload.cover_file_id || '',
  };

  let savedRow;
  if (existingId) {
    savedRow = await tablesDB.updateRow({
      databaseId: DB_ID,
      tableId: T.jobSeekers,
      rowId: existingId,
      data,
    });
  } else {
    savedRow = await tablesDB.createRow({
      databaseId: DB_ID,
      tableId: T.jobSeekers,
      rowId: ID.unique(),
      data,
      permissions: [
        Permission.read(Role.any()),
        Permission.update(Role.user(userId)),
        Permission.delete(Role.user(userId)),
      ],
    });
  }

  const jobSeekerId = savedRow.$id;

  const existingWork = await tablesDB.listRows({
    databaseId: DB_ID,
    tableId: T.workExperience,
    queries: [Query.equal('job_seeker_id', jobSeekerId), Query.limit(100)],
  });

  await Promise.all(
    (existingWork.rows || []).map((row) =>
      tablesDB.deleteRow({ databaseId: DB_ID, tableId: T.workExperience, rowId: row.$id })
    )
  );

  for (const exp of workExperience) {
    await tablesDB.createRow({
      databaseId: DB_ID,
      tableId: T.workExperience,
      rowId: ID.unique(),
      data: {
        job_seeker_id: jobSeekerId,
        role: exp.jobRole || exp.role || '',
        company: exp.company || '',
        from: exp.startDate || exp.from || '',
        to: exp.endDate || exp.to || '',
        description: exp.description || '',
      },
      permissions: [
        Permission.read(Role.any()),
        Permission.update(Role.user(userId)),
        Permission.delete(Role.user(userId)),
      ],
    });
  }

  const existingEdu = await tablesDB.listRows({
    databaseId: DB_ID,
    tableId: T.education,
    queries: [Query.equal('job_seeker_id', jobSeekerId), Query.limit(100)],
  });

  await Promise.all(
    (existingEdu.rows || []).map((row) =>
      tablesDB.deleteRow({ databaseId: DB_ID, tableId: T.education, rowId: row.$id })
    )
  );

  for (const edu of education) {
    await tablesDB.createRow({
      databaseId: DB_ID,
      tableId: T.education,
      rowId: ID.unique(),
      data: {
        job_seeker_id: jobSeekerId,
        title: edu.title || '',
        university: edu.university || '',
        from: edu.startDate || edu.from || '',
        to: edu.endDate || edu.to || '',
        description: edu.description || '',
      },
      permissions: [
        Permission.read(Role.any()),
        Permission.update(Role.user(userId)),
        Permission.delete(Role.user(userId)),
      ],
    });
  }

  return mapJobSeekerRow(savedRow);
};

// ===== Employers =====

export const getEmployerByUserId = async (userId) => {
  ensureConfigured();
  if (!userId) return null;

  const res = await tablesDB.listRows({
    databaseId: DB_ID,
    tableId: T.employers,
    queries: [Query.equal('user_id', userId), Query.limit(1)],
  });

  return res.rows?.[0] ? mapEmployerRow(res.rows[0]) : null;
};

export const saveEmployerProfile = async ({ existingId, userId, payload }) => {
  ensureConfigured();
  const data = {
    user_id: userId,
    company_name: payload.companyName,
    industry: payload.industry || '',
    location: payload.location || '',
    description: payload.aboutUs || '',
    about_us: payload.aboutUs || '',
    website: payload.website || '',
    logo: payload.logo || '',
    cover: payload.cover || '',
  };

  let savedRow;
  if (existingId) {
    savedRow = await tablesDB.updateRow({
      databaseId: DB_ID,
      tableId: T.employers,
      rowId: existingId,
      data,
    });
  } else {
    savedRow = await tablesDB.createRow({
      databaseId: DB_ID,
      tableId: T.employers,
      rowId: ID.unique(),
      data,
      permissions: [
        Permission.read(Role.any()),
        Permission.update(Role.user(userId)),
        Permission.delete(Role.user(userId)),
      ],
    });
  }

  return mapEmployerRow(savedRow);
};

// ===== Jobs =====

export const listActiveJobsWithEmployers = async (limit = 100, offset = 0) => {
  ensureConfigured();
  const queries = [
    Query.equal('status', 'Active'),
    Query.orderDesc('posted_at'),
    Query.limit(limit),
  ];
  if (offset > 0) queries.push(Query.offset(offset));

  const jobsRes = await tablesDB.listRows({
    databaseId: DB_ID,
    tableId: T.jobs,
    queries,
  });

  const jobRows = jobsRes.rows || [];
  if (jobRows.length === 0) return [];

  const employerIds = [...new Set(jobRows.map((j) => j.employer_id).filter(Boolean))];
  const employerRows = await listRowsByIds(T.employers, employerIds);
  const employerMap = Object.fromEntries(employerRows.map((e) => [e.$id, e]));

  return jobRows.map((job) => mapJobRow(job, employerMap[job.employer_id] || null));
};

export const getJobWithEmployer = async (jobId) => {
  ensureConfigured();
  if (!jobId) return null;

  try {
    const jobRow = await tablesDB.getRow({
      databaseId: DB_ID,
      tableId: T.jobs,
      rowId: String(jobId),
    });

    let employerRow = null;
    if (jobRow.employer_id) {
      try {
        employerRow = await tablesDB.getRow({
          databaseId: DB_ID,
          tableId: T.employers,
          rowId: String(jobRow.employer_id),
        });
      } catch {
        employerRow = null;
      }
    }

    return mapJobRow(jobRow, employerRow);
  } catch (error) {
    if (error?.code === 404) return null;
    throw error;
  }
};

export const listEmployerJobs = async (employerId) => {
  ensureConfigured();
  if (!employerId) return [];

  const res = await tablesDB.listRows({
    databaseId: DB_ID,
    tableId: T.jobs,
    queries: [
      Query.equal('employer_id', employerId),
      Query.orderDesc('posted_at'),
      Query.limit(100),
    ],
  });

  return (res.rows || []).map((row) => mapJobRow(row, null));
};

export const createJobPosting = async (employerId, userId, payload) => {
  ensureConfigured();
  const row = await tablesDB.createRow({
    databaseId: DB_ID,
    tableId: T.jobs,
    rowId: ID.unique(),
    data: {
      employer_id: employerId,
      title: payload.title,
      description: payload.description,
      details: payload.details || '',
      responsibilities: payload.responsibilities || '',
      requirements: payload.requirements,
      preferred_skills: payload.preferredSkills || '',
      benefits: payload.benefits || '',
      category: payload.category || 'Engineering & Tech',
      salary_range: payload.salaryRange || '',
      job_type: payload.jobType,
      work_type: payload.workType || 'On-site',
      experience_level: payload.experienceLevel,
      education_req: payload.educationReq || '',
      application_deadline: payload.applicationDeadline || '',
      posted_at: new Date().toISOString(),
      status: payload.status || 'Active',
    },
    permissions: [
      Permission.read(Role.any()),
      Permission.update(Role.user(userId)),
      Permission.delete(Role.user(userId)),
    ],
  });

  return mapJobRow(row, null);
};

export const updateJobPosting = async (jobId, payload) => {
  ensureConfigured();
  const data = {};
  if (payload.title !== undefined) data.title = payload.title;
  if (payload.description !== undefined) data.description = payload.description;
  if (payload.details !== undefined) data.details = payload.details;
  if (payload.responsibilities !== undefined) data.responsibilities = payload.responsibilities;
  if (payload.requirements !== undefined) data.requirements = payload.requirements;
  if (payload.preferredSkills !== undefined) data.preferred_skills = payload.preferredSkills;
  if (payload.benefits !== undefined) data.benefits = payload.benefits;
  if (payload.category !== undefined) data.category = payload.category;
  if (payload.salaryRange !== undefined) data.salary_range = payload.salaryRange;
  if (payload.jobType !== undefined) data.job_type = payload.jobType;
  if (payload.workType !== undefined) data.work_type = payload.workType;
  if (payload.experienceLevel !== undefined) data.experience_level = payload.experienceLevel;
  if (payload.educationReq !== undefined) data.education_req = payload.educationReq;
  if (payload.applicationDeadline !== undefined) data.application_deadline = payload.applicationDeadline;
  if (payload.status !== undefined) data.status = payload.status;

  const row = await tablesDB.updateRow({
    databaseId: DB_ID,
    tableId: T.jobs,
    rowId: String(jobId),
    data,
  });

  return mapJobRow(row, null);
};

export const deleteJobPosting = async (jobId) => {
  ensureConfigured();
  await tablesDB.deleteRow({
    databaseId: DB_ID,
    tableId: T.jobs,
    rowId: String(jobId),
  });
};

// ===== Saved Jobs (Appwrite-Persisted) =====

export const listSavedJobsByUser = async (userId) => {
  ensureConfigured();
  if (!userId) return [];

  const res = await tablesDB.listRows({
    databaseId: DB_ID,
    tableId: T.savedJobs,
    queries: [
      Query.equal('user_id', userId),
      Query.orderDesc('saved_at'),
      Query.limit(100),
    ],
  });

  return (res.rows || []).map((r) => ({
    id: r.$id,
    userId: r.user_id,
    jobId: String(r.job_id),
    savedAt: r.saved_at || r.$createdAt,
  }));
};

export const saveJobForUser = async (userId, jobId) => {
  ensureConfigured();
  if (!userId || !jobId) return null;

  const existing = await tablesDB.listRows({
    databaseId: DB_ID,
    tableId: T.savedJobs,
    queries: [
      Query.equal('user_id', userId),
      Query.equal('job_id', String(jobId)),
      Query.limit(1),
    ],
  });
  if ((existing.rows || []).length > 0) return existing.rows[0];

  return tablesDB.createRow({
    databaseId: DB_ID,
    tableId: T.savedJobs,
    rowId: ID.unique(),
    data: {
      user_id: userId,
      job_id: String(jobId),
      saved_at: new Date().toISOString(),
    },
    permissions: [
      Permission.read(Role.user(userId)),
      Permission.update(Role.user(userId)),
      Permission.delete(Role.user(userId)),
    ],
  });
};

export const unsaveJobForUser = async (userId, jobId) => {
  ensureConfigured();
  if (!userId || !jobId) return;

  const existing = await tablesDB.listRows({
    databaseId: DB_ID,
    tableId: T.savedJobs,
    queries: [
      Query.equal('user_id', userId),
      Query.equal('job_id', String(jobId)),
      Query.limit(10),
    ],
  });

  await Promise.all(
    (existing.rows || []).map((row) =>
      tablesDB.deleteRow({
        databaseId: DB_ID,
        tableId: T.savedJobs,
        rowId: row.$id,
      })
    )
  );
};

// ===== Applications =====

export const listApplicationsByJobSeeker = async (jobSeekerId) => {
  ensureConfigured();
  if (!jobSeekerId) return { applications: [], jobsMap: {}, employersMap: {} };

  const res = await tablesDB.listRows({
    databaseId: DB_ID,
    tableId: T.applications,
    queries: [
      Query.equal('job_seeker_id', jobSeekerId),
      Query.orderDesc('applied_date'),
      Query.limit(100),
    ],
  });

  const applications = (res.rows || []).map(mapApplicationRow);
  if (applications.length === 0) {
    return { applications: [], jobsMap: {}, employersMap: {} };
  }

  const jobIds = [...new Set(applications.map((a) => a.Job_id).filter(Boolean))];
  const employerIds = [...new Set(applications.map((a) => a.Employer_id).filter(Boolean))];

  const [jobRows, employerRows] = await Promise.all([
    listRowsByIds(T.jobs, jobIds),
    listRowsByIds(T.employers, employerIds),
  ]);

  const employersMap = Object.fromEntries(
    employerRows.map((e) => [e.$id, mapEmployerRow(e)])
  );
  const jobsMap = Object.fromEntries(
    jobRows.map((j) => [j.$id, mapJobRow(j, employerRows.find((e) => e.$id === j.employer_id))])
  );

  return { applications, jobsMap, employersMap };
};

export const listApplicationsByEmployer = async (employerId) => {
  ensureConfigured();
  if (!employerId) return [];

  const res = await tablesDB.listRows({
    databaseId: DB_ID,
    tableId: T.applications,
    queries: [
      Query.equal('employer_id', employerId),
      Query.orderDesc('applied_date'),
      Query.limit(100),
    ],
  });

  return (res.rows || []).map(mapApplicationRow);
};

export const listApplicantsForJob = async (jobId, employerId, { includeRejected = false } = {}) => {
  ensureConfigured();
  if (!jobId || !employerId) {
    return { applications: [], jobSeekersMap: {}, educationsMap: {}, experiencesMap: {} };
  }

  const queries = [
    Query.equal('job_id', jobId),
    Query.equal('employer_id', employerId),
    Query.orderDesc('applied_date'),
    Query.limit(100),
  ];
  if (!includeRejected) {
    queries.push(Query.notEqual('status', 'Rejected'));
    queries.push(Query.notEqual('status', 'Withdrawn'));
  }

  const res = await tablesDB.listRows({
    databaseId: DB_ID,
    tableId: T.applications,
    queries,
  });

  const applications = (res.rows || []).map(mapApplicationRow);
  if (applications.length === 0) {
    return { applications: [], jobSeekersMap: {}, educationsMap: {}, experiencesMap: {} };
  }

  const seekerIds = [...new Set(applications.map((a) => a.Job_Seeker_id).filter(Boolean))];

  const [seekerRows, eduRes, expRes] = await Promise.all([
    listRowsByIds(T.jobSeekers, seekerIds),
    tablesDB.listRows({
      databaseId: DB_ID,
      tableId: T.education,
      queries: [Query.equal('job_seeker_id', seekerIds), Query.limit(100)],
    }),
    tablesDB.listRows({
      databaseId: DB_ID,
      tableId: T.workExperience,
      queries: [Query.equal('job_seeker_id', seekerIds), Query.limit(100)],
    }),
  ]);

  const jobSeekersMap = Object.fromEntries(
    seekerRows.map((s) => [s.$id, mapJobSeekerRow(s)])
  );

  const educationsMap = {};
  (eduRes.rows || []).forEach((row) => {
    const key = row.job_seeker_id;
    if (!educationsMap[key]) educationsMap[key] = [];
    educationsMap[key].push({ ...row, id: row.$id });
  });

  const experiencesMap = {};
  (expRes.rows || []).forEach((row) => {
    const key = row.job_seeker_id;
    if (!experiencesMap[key]) experiencesMap[key] = [];
    experiencesMap[key].push({ ...row, id: row.$id });
  });

  return { applications, jobSeekersMap, educationsMap, experiencesMap };
};

export const checkHasApplied = async (jobSeekerId, jobId) => {
  ensureConfigured();
  if (!jobSeekerId || !jobId) return false;

  const res = await tablesDB.listRows({
    databaseId: DB_ID,
    tableId: T.applications,
    queries: [
      Query.equal('job_seeker_id', jobSeekerId),
      Query.equal('job_id', jobId),
      Query.notEqual('status', 'Withdrawn'),
      Query.limit(1),
    ],
  });

  return (res.rows || []).length > 0;
};

export const submitJobApplication = async ({
  jobSeekerId,
  jobSeekerUserId = '',
  employerId,
  jobId,
  jobTitle,
  companyName,
  applicantName = 'A candidate',
}) => {
  ensureConfigured();

  const alreadyApplied = await checkHasApplied(jobSeekerId, jobId);
  if (alreadyApplied) {
    return { alreadyApplied: true };
  }

  const nowIso = new Date().toISOString();
  const initialHistory = [
    { status: 'Applied', timestamp: nowIso, note: 'Application submitted by candidate' },
  ];

  const appRow = await tablesDB.createRow({
    databaseId: DB_ID,
    tableId: T.applications,
    rowId: ID.unique(),
    data: {
      job_seeker_id: jobSeekerId,
      employer_id: employerId,
      job_id: jobId,
      status: 'Applied',
      applied_date: nowIso,
      status_history_json: JSON.stringify(initialHistory),
      recruiter_notes: '',
      interview_date: '',
      interview_notes: '',
    },
  });

  // Notify Candidate
  try {
    await createNotification({
      jobSeekerId,
      jobId,
      employerId,
      recipientUserId: jobSeekerUserId,
      recipientRole: 'jobseeker',
      actionUrl: '/my-applications',
      title: 'Application Submitted',
      message: `You have successfully applied for ${jobTitle} at ${companyName}.`,
    });
  } catch (err) {
    console.error('Candidate notification insert failed (non-blocking):', err);
  }

  // Notify Employer (look up employer.user_id)
  try {
    const employerRow = await tablesDB.getRow({
      databaseId: DB_ID,
      tableId: T.employers,
      rowId: String(employerId),
    });
    if (employerRow?.user_id) {
      await createNotification({
        jobSeekerId,
        jobId,
        employerId,
        recipientUserId: employerRow.user_id,
        recipientRole: 'employer',
        actionUrl: '/applicants-management',
        title: 'New Application Received',
        message: `${applicantName} applied for ${jobTitle}. Review their profile in Applicants Management.`,
      });
    }
  } catch (err) {
    console.error('Employer notification insert failed (non-blocking):', err);
  }

  return { alreadyApplied: false, application: mapApplicationRow(appRow) };
};

export const withdrawApplication = async (applicationId, existingHistory = []) => {
  ensureConfigured();
  const nowIso = new Date().toISOString();
  const nextHistory = [
    ...(Array.isArray(existingHistory) ? existingHistory : []),
    { status: 'Withdrawn', timestamp: nowIso, note: 'Withdrawn by candidate' },
  ];

  const row = await tablesDB.updateRow({
    databaseId: DB_ID,
    tableId: T.applications,
    rowId: String(applicationId),
    data: {
      status: 'Withdrawn',
      status_history_json: JSON.stringify(nextHistory),
    },
  });

  return mapApplicationRow(row);
};

export const updateApplicationStatus = async ({
  applicationId,
  jobSeekerId,
  jobSeekerUserId = '',
  jobId,
  employerId,
  newStatus,
  existingHistory = [],
  recruiterNotes,
  interviewDate,
  interviewNotes,
  notificationTitle,
  notificationMessage,
}) => {
  ensureConfigured();
  const nowIso = new Date().toISOString();
  const nextHistory = [
    ...(Array.isArray(existingHistory) ? existingHistory : []),
    {
      status: newStatus,
      timestamp: nowIso,
      ...(interviewDate ? { note: `Interview scheduled: ${interviewDate}` } : {}),
    },
  ];

  const updateData = {
    status: newStatus,
    status_history_json: JSON.stringify(nextHistory),
  };
  if (recruiterNotes !== undefined) updateData.recruiter_notes = recruiterNotes;
  if (interviewDate !== undefined) updateData.interview_date = interviewDate;
  if (interviewNotes !== undefined) updateData.interview_notes = interviewNotes;

  const updatedRow = await tablesDB.updateRow({
    databaseId: DB_ID,
    tableId: T.applications,
    rowId: String(applicationId),
    data: updateData,
  });

  try {
    await createNotification({
      jobSeekerId,
      jobId,
      employerId,
      recipientUserId: jobSeekerUserId,
      recipientRole: 'jobseeker',
      actionUrl: '/my-applications',
      title: notificationTitle,
      message: notificationMessage,
    });
  } catch (err) {
    console.error('Status notification failed (non-blocking):', err);
  }

  return mapApplicationRow(updatedRow);
};

export const updateApplicationNotes = async (
  applicationId,
  { recruiterNotes, interviewDate, interviewNotes }
) => {
  ensureConfigured();
  const data = {};
  if (recruiterNotes !== undefined) data.recruiter_notes = recruiterNotes;
  if (interviewDate !== undefined) data.interview_date = interviewDate;
  if (interviewNotes !== undefined) data.interview_notes = interviewNotes;

  const row = await tablesDB.updateRow({
    databaseId: DB_ID,
    tableId: T.applications,
    rowId: String(applicationId),
    data,
  });

  return mapApplicationRow(row);
};

// ===== Notifications & Realtime =====

export const createNotification = async ({
  jobSeekerId = '',
  jobId = '',
  employerId = '',
  recipientUserId = '',
  recipientRole = 'jobseeker',
  actionUrl = '',
  title,
  message,
}) => {
  ensureConfigured();
  const row = await tablesDB.createRow({
    databaseId: DB_ID,
    tableId: T.notifications,
    rowId: ID.unique(),
    data: {
      job_seeker_id: jobSeekerId || recipientUserId || 'system',
      job_id: jobId || '',
      employer_id: employerId || '',
      recipient_user_id: recipientUserId || '',
      recipient_role: recipientRole || 'jobseeker',
      action_url: actionUrl || '',
      title,
      message,
      viewed: false,
      date: new Date().toISOString(),
    },
  });
  return mapNotificationRow(row);
};

export const listNotificationsByJobSeeker = async (jobSeekerId) => {
  ensureConfigured();
  if (!jobSeekerId) return [];

  const res = await tablesDB.listRows({
    databaseId: DB_ID,
    tableId: T.notifications,
    queries: [
      Query.equal('job_seeker_id', jobSeekerId),
      Query.orderDesc('date'),
      Query.limit(100),
    ],
  });

  return (res.rows || [])
    .filter((r) => !r.recipient_role || r.recipient_role === 'jobseeker')
    .map(mapNotificationRow);
};

export const listNotificationsForUser = async (userId, role, jobSeekerId = null) => {
  ensureConfigured();
  if (!userId) return [];

  if (role === 'employer' || role === 'admin') {
    const res = await tablesDB.listRows({
      databaseId: DB_ID,
      tableId: T.notifications,
      queries: [
        Query.equal('recipient_user_id', userId),
        Query.orderDesc('date'),
        Query.limit(100),
      ],
    });
    return (res.rows || []).map(mapNotificationRow);
  }

  // Job seeker: merge recipient_user_id and legacy job_seeker_id matches without duplicates
  const calls = [
    tablesDB.listRows({
      databaseId: DB_ID,
      tableId: T.notifications,
      queries: [
        Query.equal('recipient_user_id', userId),
        Query.orderDesc('date'),
        Query.limit(100),
      ],
    }),
  ];
  if (jobSeekerId) {
    calls.push(
      tablesDB.listRows({
        databaseId: DB_ID,
        tableId: T.notifications,
        queries: [
          Query.equal('job_seeker_id', jobSeekerId),
          Query.orderDesc('date'),
          Query.limit(100),
        ],
      })
    );
  }

  const results = await Promise.all(calls);
  const byId = new Map();
  for (const res of results) {
    for (const row of res.rows || []) {
      if (row.recipient_role === 'employer') continue;
      byId.set(row.$id, mapNotificationRow(row));
    }
  }

  return [...byId.values()].sort((a, b) => new Date(b.Date) - new Date(a.Date));
};

export const countUnreadNotifications = async (jobSeekerId) => {
  ensureConfigured();
  if (!jobSeekerId) return 0;

  const res = await tablesDB.listRows({
    databaseId: DB_ID,
    tableId: T.notifications,
    queries: [
      Query.equal('job_seeker_id', jobSeekerId),
      Query.equal('viewed', false),
      Query.limit(100),
    ],
  });

  return (res.rows || []).filter((r) => !r.recipient_role || r.recipient_role === 'jobseeker').length;
};

export const countUnreadNotificationsForUser = async (userId, role, jobSeekerId = null) => {
  const list = await listNotificationsForUser(userId, role, jobSeekerId);
  return list.filter((n) => !n.Viewed).length;
};

export const markNotificationRead = async (notificationId) => {
  ensureConfigured();
  await tablesDB.updateRow({
    databaseId: DB_ID,
    tableId: T.notifications,
    rowId: String(notificationId),
    data: { viewed: true },
  });
};

export const markAllNotificationsRead = async (notificationsOrSeekerId) => {
  ensureConfigured();
  let ids = [];

  if (Array.isArray(notificationsOrSeekerId)) {
    ids = notificationsOrSeekerId.filter((n) => !n.Viewed).map((n) => n.NotificationID || n.id);
  } else if (notificationsOrSeekerId) {
    const res = await tablesDB.listRows({
      databaseId: DB_ID,
      tableId: T.notifications,
      queries: [
        Query.equal('job_seeker_id', notificationsOrSeekerId),
        Query.equal('viewed', false),
        Query.limit(100),
      ],
    });
    ids = (res.rows || []).map((r) => r.$id);
  }

  await Promise.all(
    ids.map((rowId) =>
      tablesDB.updateRow({
        databaseId: DB_ID,
        tableId: T.notifications,
        rowId: String(rowId),
        data: { viewed: true },
      })
    )
  );
};

export const cleanupOldNotifications = async (jobSeekerId, days = 14) => {
  ensureConfigured();
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - days);

  const res = await tablesDB.listRows({
    databaseId: DB_ID,
    tableId: T.notifications,
    queries: [
      Query.equal('job_seeker_id', jobSeekerId),
      Query.equal('viewed', true),
      Query.lessThan('date', cutoff.toISOString()),
      Query.limit(100),
    ],
  });

  await Promise.all(
    (res.rows || []).map((row) =>
      tablesDB.deleteRow({
        databaseId: DB_ID,
        tableId: T.notifications,
        rowId: row.$id,
      })
    )
  );
};

const subscribeToTable = (tableId, onEvent) => {
  if (!isAppwriteConfigured) return () => {};

  let subscription = null;
  let cancelled = false;

  const channel = Channel.tablesdb(DB_ID).table(tableId).row();

  realtime
    .subscribe(channel, (event) => {
      if (!cancelled) onEvent(event);
    })
    .then((sub) => {
      if (cancelled) {
        sub.close?.().catch(() => {});
      } else {
        subscription = sub;
      }
    })
    .catch((err) => {
      console.error(`Appwrite Realtime (${tableId}) warning:`, err);
    });

  return () => {
    cancelled = true;
    if (subscription?.close) {
      subscription.close().catch(() => {});
    }
  };
};

export const subscribeToNotifications = (onEvent) => subscribeToTable(T.notifications, onEvent);
export const subscribeToApplications = (onEvent) => subscribeToTable(T.applications, onEvent);
export const subscribeToJobs = (onEvent) => subscribeToTable(T.jobs, onEvent);
