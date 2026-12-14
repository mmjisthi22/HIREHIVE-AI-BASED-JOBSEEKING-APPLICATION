import { getJobSeekerFullProfile, getJobWithEmployer } from './appwriteDb';
import {
  functions,
  ExecutionMethod,
  APPWRITE_CONFIG,
  isAppwriteConfigured,
} from '../lib/appwrite';
import { normalizeStringArray, calculateExperienceSummary } from '../utils/sanitize';

const DEEPSEEK_API_URL = 'https://api.deepseek.com/v1/chat/completions';
const REQUEST_TIMEOUT_MS = 15000;

// In-memory cache to prevent redundant AI invocations for identical profile+job pairs
const aiResultCache = new Map();
const CACHE_TTL_MS = 5 * 60 * 1000;

const SKILL_DICTIONARY = [
  'javascript', 'typescript', 'python', 'java', 'c#', 'c++', 'php', 'ruby', 'go', 'rust', 'swift', 'kotlin',
  'react', 'angular', 'vue', 'next.js', 'node.js', 'node', 'express', 'django', 'flask', 'spring', 'laravel', '.net',
  'html', 'css', 'tailwind', 'sass', 'bootstrap', 'figma', 'ux', 'ui', 'wireframing', 'prototyping',
  'sql', 'postgresql', 'mysql', 'mongodb', 'nosql', 'redis', 'firebase', 'appwrite', 'supabase', 'database',
  'aws', 'azure', 'gcp', 'cloud', 'docker', 'kubernetes', 'ci/cd', 'devops', 'linux', 'git', 'github',
  'rest', 'api', 'graphql', 'microservices', 'testing', 'jest', 'vitest', 'cypress', 'qa', 'automation',
  'machine learning', 'deep learning', 'ai', 'nlp', 'data science', 'data analysis', 'power bi', 'tableau', 'excel', 'pandas', 'tensorflow',
  'agile', 'scrum', 'project management', 'product management', 'leadership', 'communication', 'teamwork',
  'problem solving', 'analytical', 'marketing', 'seo', 'sales', 'accounting', 'finance', 'customer service',
  'frontend', 'backend', 'fullstack', 'full-stack', 'mobile', 'android', 'ios', 'flutter', 'react native',
  'cybersecurity', 'networking', 'wordpress', 'shopify', 'copywriting', 'content strategy',
  'design systems', 'responsive design', 'prompt engineering', 'product metrics', 'security', 'vite',
];

const RELATED_SKILL_GROUPS = [
  ['react', 'next.js', 'vue', 'angular', 'frontend', 'javascript', 'typescript'],
  ['node.js', 'node', 'express', 'backend', 'rest', 'api', 'graphql'],
  ['sql', 'postgresql', 'mysql', 'database'],
  ['mongodb', 'nosql', 'firebase', 'appwrite', 'supabase'],
  ['figma', 'ui', 'ux', 'wireframing', 'prototyping', 'design systems'],
  ['aws', 'azure', 'gcp', 'cloud', 'docker', 'kubernetes', 'devops'],
  ['python', 'machine learning', 'deep learning', 'nlp', 'data science', 'pandas', 'tensorflow'],
  ['jest', 'vitest', 'cypress', 'testing', 'qa', 'automation'],
];

const LEARNING_RESOURCES = {
  react: { resource: 'React Official Docs (react.dev)', project: 'Build a responsive SaaS dashboard with reusable hooks' },
  typescript: { resource: 'TypeScript Handbook (typescriptlang.org)', project: 'Refactor a REST API client with strict typed schemas' },
  'node.js': { resource: 'Node.js Learn Guides (nodejs.org/en/learn)', project: 'Build an authenticated REST service with rate limiting' },
  python: { resource: 'Official Python Tutorial & FastAPI Docs', project: 'Create a data processing CLI and automated test suite' },
  figma: { resource: 'Figma Learn Design Systems Course', project: 'Design a 12-component accessible UI kit with auto-layout' },
  sql: { resource: 'PostgreSQL Exercises (pgexercises.com)', project: 'Design a normalized job-board schema with indexed queries' },
  docker: { resource: 'Docker Getting Started Guide', project: 'Containerize a full-stack web app with multi-stage builds' },
  aws: { resource: 'AWS Skill Builder Cloud Practitioner Path', project: 'Deploy a SPA with serverless API endpoints and cloud storage' },
  'machine learning': { resource: 'Fast.ai & scikit-learn Official Guides', project: 'Build and evaluate a TF-IDF job-candidate similarity model' },
  tailwind: { resource: 'Tailwind CSS Official Documentation', project: 'Implement a responsive multi-breakpoint layout with zero overflow' },
  appwrite: { resource: 'Appwrite Official Docs (appwrite.io/docs)', project: 'Build an RBAC app with Appwrite Auth, TablesDB, and Functions' },
};

const resolveCompanyName = (jobData) =>
  jobData?.CompanyName || jobData?.company?.name || jobData?.Employers?.CompanyName || 'Not specified';

const extractYearsFromLabel = (label) => {
  if (!label || typeof label !== 'string') return null;
  const match = label.match(/(\d+)/);
  if (match) return parseInt(match[1], 10);
  const lower = label.toLowerCase();
  if (lower.includes('entry') || lower.includes('junior') || lower.includes('intern')) return 0;
  if (lower.includes('mid')) return 3;
  if (lower.includes('senior') || lower.includes('lead')) return 5;
  return null;
};

export const extractSkillsFromText = (text) => {
  const lower = String(text || '').toLowerCase();
  if (!lower) return [];
  const matched = [];
  for (const skill of SKILL_DICTIONARY) {
    const escaped = skill.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const pattern = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i');
    if (pattern.test(lower)) matched.push(skill);
  }
  return [...new Set(matched)];
};

const extractRequiredSkills = (jobData) => {
  const combinedText = [
    jobData?.Title || jobData?.title,
    jobData?.Requirements || jobData?.requirements,
    jobData?.PreferredSkills || jobData?.preferred_skills,
    jobData?.Description || jobData?.description,
    typeof jobData?.Details === 'string' ? jobData.Details.replace(/<[^>]*>/g, ' ') : '',
  ]
    .filter(Boolean)
    .join(' ');
  return extractSkillsFromText(combinedText);
};

const formatSkillLabel = (skill) => {
  const acronyms = new Set(['sql', 'html', 'css', 'aws', 'gcp', 'ux', 'ui', 'ai', 'qa', 'api', 'seo', 'ios', 'php', 'ci/cd', 'nlp']);
  if (acronyms.has(skill.toLowerCase())) return skill.toUpperCase();
  return skill
    .split(' ')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
};

const findRelatedSkill = (reqSkill, seekerSkillsLower) => {
  for (const group of RELATED_SKILL_GROUPS) {
    if (group.includes(reqSkill)) {
      const match = seekerSkillsLower.find((s) =>
        group.some((g) => g !== reqSkill && (s.includes(g) || g.includes(s)))
      );
      if (match) return match;
    }
  }
  return null;
};

/**
 * Deterministic, explainable skill-gap & candidate-fit analysis engine.
 * Weighted scoring: Skills (50), Experience (25), Education & Profile (15), Preferences (10).
 */
export const fallbackEligibilityAnalysis = (jobSeekerData = {}, jobData = {}) => {
  const seekerSkills = [
    ...normalizeStringArray(jobSeekerData.skills),
    ...normalizeStringArray(jobSeekerData.soft_skills),
  ];
  const seekerSkillsLower = seekerSkills.map((s) => s.toLowerCase());
  const bioLower = (jobSeekerData.professional_bio || '').toLowerCase();
  const jobSkills = extractRequiredSkills(jobData);

  const matchedSkills = [];
  const partialSkills = [];
  const missingSkills = [];

  for (const reqSkill of jobSkills) {
    const hasMatch =
      seekerSkillsLower.some((s) => s.includes(reqSkill) || reqSkill.includes(s)) ||
      bioLower.includes(reqSkill);
    if (hasMatch) {
      matchedSkills.push(formatSkillLabel(reqSkill));
    } else {
      const related = findRelatedSkill(reqSkill, seekerSkillsLower);
      if (related) {
        partialSkills.push(`${formatSkillLabel(reqSkill)} (transferable from ${formatSkillLabel(related)})`);
      } else {
        missingSkills.push(formatSkillLabel(reqSkill));
      }
    }
  }

  const jobFullText = `${jobData?.Title || ''} ${jobData?.Requirements || ''} ${jobData?.Description || ''}`.toLowerCase();
  for (const seekerSkill of seekerSkills) {
    const lower = seekerSkill.toLowerCase();
    if (
      lower.length >= 2 &&
      jobFullText.includes(lower) &&
      !matchedSkills.some((m) => m.toLowerCase() === lower)
    ) {
      matchedSkills.push(seekerSkill);
    }
  }

  // 1. Skills (up to 50)
  let skillsScore = 20;
  const totalSkillTargets = matchedSkills.length + partialSkills.length + missingSkills.length;
  if (totalSkillTargets > 0) {
    skillsScore = Math.round(((matchedSkills.length + partialSkills.length * 0.5) / totalSkillTargets) * 50);
  } else if (seekerSkills.length > 0) {
    skillsScore = Math.min(seekerSkills.length * 5, 35);
  }

  // 2. Experience (up to 25)
  const requiredYears = extractYearsFromLabel(jobData?.ExperienceLevel);
  const expSummary = calculateExperienceSummary(jobSeekerData.workExperience || []);
  const seekerYears =
    expSummary.totalYears > 0
      ? expSummary.totalYears
      : extractYearsFromLabel(jobSeekerData.experience_level) ?? 0;

  let experienceScore = 12;
  let experienceNote = null;
  if (requiredYears !== null) {
    if (seekerYears >= requiredYears) {
      experienceScore = 25;
      experienceNote = `Experience aligns with the ${jobData.ExperienceLevel} target`;
    } else if (seekerYears >= requiredYears * 0.6) {
      experienceScore = 17;
      experienceNote = `Close to the ${jobData.ExperienceLevel} experience target`;
    } else {
      experienceScore = 7;
    }
  } else if (seekerYears > 0) {
    experienceScore = 18;
  }

  // 3. Education & Profile Completeness (up to 15)
  const hasEducation =
    (Array.isArray(jobSeekerData.education) && jobSeekerData.education.length > 0) ||
    Boolean(jobSeekerData.education && typeof jobSeekerData.education === 'string');
  const hasRichBio = Boolean(jobSeekerData.professional_bio && jobSeekerData.professional_bio.trim().length > 40);
  const hasProjectsOrCerts =
    (Array.isArray(jobSeekerData.projects) && jobSeekerData.projects.length > 0) ||
    normalizeStringArray(jobSeekerData.certifications).length > 0;
  const educationScore = (hasEducation ? 8 : 3) + (hasRichBio ? 4 : 1) + (hasProjectsOrCerts ? 3 : 0);

  // 4. Role & Location Preferences (up to 10)
  let preferenceScore = 6;
  const prefRole = String(jobSeekerData.preferred_role || '').toLowerCase().trim();
  const prefLoc = String(jobSeekerData.preferred_location || '').toLowerCase().trim();
  if (prefRole && String(jobData?.Title || '').toLowerCase().includes(prefRole)) preferenceScore += 2;
  if (
    prefLoc &&
    (String(jobData?.Location || '').toLowerCase().includes(prefLoc) ||
      String(jobData?.WorkType || '').toLowerCase() === 'remote')
  ) {
    preferenceScore += 2;
  }

  const percentage = Math.max(12, Math.min(skillsScore + experienceScore + educationScore + preferenceScore, 98));

  const strengths = [];
  if (matchedSkills.length > 0) strengths.push(`Matching skills: ${matchedSkills.slice(0, 5).join(', ')}`);
  if (experienceNote) strengths.push(experienceNote);
  else if (expSummary.totalMonths > 0) strengths.push(`${expSummary.label} of documented work experience`);
  if (hasEducation) strengths.push('Academic qualifications listed on profile');
  if (hasProjectsOrCerts) strengths.push('Portfolio projects or certifications reinforce your profile');
  if (strengths.length === 0 && seekerSkills.length > 0) {
    strengths.push(`${seekerSkills.length} transferable skills on profile`);
  }

  const learningPlan = missingSkills.slice(0, 5).map((skill, idx) => {
    const ref = LEARNING_RESOURCES[skill.toLowerCase()];
    return {
      skill,
      priority: idx < 2 ? 'High' : 'Medium',
      resource: ref?.resource || `Official ${skill} documentation & hands-on exercises`,
      project: ref?.project || `Build a small portfolio project showcasing practical ${skill} skills`,
    };
  });

  const skillsToImprove = learningPlan.map((item) => `[${item.priority}] Learn ${item.skill} — ${item.project}`);
  if (requiredYears !== null && seekerYears < requiredYears) {
    skillsToImprove.push(`Build experience toward the ${jobData.ExperienceLevel} target`);
  }
  if (skillsToImprove.length === 0 && percentage < 85) {
    skillsToImprove.push('Add specific projects and keywords from the job description to your summary');
  }

  const description =
    percentage >= 80
      ? 'Strong match across required skills and role expectations.'
      : percentage >= 65
        ? 'Good alignment with a few targeted skills to strengthen.'
        : percentage >= 45
          ? 'Moderate match; bridging key skill gaps will boost candidacy.'
          : 'Early match; focus on core required skills before applying.';

  const recommendation =
    percentage >= 80
      ? 'Strong match for this role. Highlight your matched skills and measurable outcomes in your application.'
      : percentage >= 60
        ? 'Solid foundation for this position. Emphasize transferable work and address the top skill gaps noted above.'
        : 'Build a focused portfolio project or certification covering the top missing requirements before applying.';

  return {
    percentage,
    description,
    matchedSkills,
    partialSkills,
    missingSkills,
    strengths: strengths.slice(0, 4),
    skillsToImprove: skillsToImprove.slice(0, 5),
    learningPlan,
    scoreBreakdown: {
      skills: { score: skillsScore, max: 50 },
      experience: { score: experienceScore, max: 25 },
      educationAndProfile: { score: educationScore, max: 15 },
      preferences: { score: preferenceScore, max: 10 },
    },
    recommendation,
    source: 'local',
  };
};

export const fallbackResumeAnalysis = (resumeText = '', jobData = null) => {
  const raw = String(resumeText || '').slice(0, 20_000).trim();
  const wordCount = raw ? raw.split(/\s+/).filter(Boolean).length : 0;
  const detectedSkills = extractSkillsFromText(raw).map(formatSkillLabel);

  const hasEmail = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i.test(raw);
  const hasPhone = /(\+?\d[\d\s\-()]{7,}\d)/.test(raw);
  const hasLinks = /(github\.com|linkedin\.com|https?:\/\/)/i.test(raw);
  const hasExperienceSection = /\b(experience|employment|work history|intern|engineer|developer|designer|manager)\b/i.test(raw);
  const hasEducationSection = /\b(education|university|college|bachelor|master|bsc|msc|degree|diploma)\b/i.test(raw);
  const hasProjectsSection = /\b(projects?|portfolio|built|developed|architected)\b/i.test(raw);
  const hasQuantifiedMetrics = /\b(\d+%|\$\d+|\d+\+?\s*(users|projects|clients|years|months|ms|x))\b/i.test(raw);

  const missingInfo = [];
  if (!hasEmail) missingInfo.push('Contact email address');
  if (!hasPhone) missingInfo.push('Phone number');
  if (!hasLinks) missingInfo.push('Portfolio, LinkedIn, or GitHub URL');
  if (!hasExperienceSection) missingInfo.push('Work Experience or internship history section');
  if (!hasEducationSection) missingInfo.push('Education & qualifications section');
  if (!hasProjectsSection) missingInfo.push('Projects section demonstrating hands-on work');

  const formattingIssues = [];
  if (wordCount < 120) formattingIssues.push('Resume appears brief (< 120 words); expand with concrete responsibilities and outcomes.');
  if (wordCount > 1200) formattingIssues.push('Resume exceeds 1,200 words; aim for 1–2 concise, scannable pages.');
  if (!hasQuantifiedMetrics) formattingIssues.push('No measurable impact metrics found (e.g., %, users served, load time reduced).');
  if (!/[•\-*]/.test(raw) && raw.split('\n').length < 6) {
    formattingIssues.push('Use structured bullet points and clear section headings for ATS readability.');
  }

  let score = 40 + Math.min(detectedSkills.length * 3, 24);
  if (hasEmail) score += 5;
  if (hasLinks) score += 5;
  if (hasExperienceSection) score += 8;
  if (hasEducationSection) score += 6;
  if (hasProjectsSection) score += 6;
  if (hasQuantifiedMetrics) score += 6;
  if (wordCount < 120) score -= 12;

  const overallScore = Math.max(15, Math.min(Math.round(score), 98));
  const suggestions = [];
  if (!hasQuantifiedMetrics) suggestions.push('Add 1–2 quantified achievements per role (e.g., "Cut API latency by 30%").');
  if (!hasLinks) suggestions.push('Include clickable GitHub, LinkedIn, or portfolio links in your header.');
  if (detectedSkills.length < 5) suggestions.push('Add a dedicated Technical Skills section grouped by Languages, Frameworks, and Tools.');
  if (missingInfo.length > 0) suggestions.push(`Add missing sections/details: ${missingInfo.slice(0, 3).join(', ')}.`);

  let jobComparison = null;
  if (jobData && (jobData.Title || jobData.Requirements)) {
    const gap = fallbackEligibilityAnalysis(
      { skills: detectedSkills, professional_bio: raw.slice(0, 1500), education: hasEducationSection ? 'Listed' : '' },
      jobData
    );
    jobComparison = {
      jobTitle: jobData.Title || 'Target Role',
      matchPercentage: gap.percentage,
      matchedSkills: gap.matchedSkills,
      missingSkills: gap.missingSkills,
      summary: gap.description,
    };
    if (gap.missingSkills.length > 0) {
      suggestions.push(`Tailor for "${jobData.Title}" by showcasing real experience with ${gap.missingSkills.slice(0, 4).join(', ')} where applicable.`);
    }
  }

  return {
    overallScore,
    wordCount,
    detectedSkills,
    sectionsDetected: {
      contactEmail: hasEmail,
      phone: hasPhone,
      links: hasLinks,
      experience: hasExperienceSection,
      education: hasEducationSection,
      projects: hasProjectsSection,
      quantifiedImpact: hasQuantifiedMetrics,
    },
    missingInfo,
    formattingIssues,
    suggestions: suggestions.slice(0, 6),
    jobComparison,
    disclaimer: 'Evaluates only the resume content provided without fabricating qualifications.',
    source: 'local',
  };
};

const generateEligibilityPrompt = (jobSeekerData, jobData) => {
  const skillsList = normalizeStringArray(jobSeekerData.skills);
  const expSummary = calculateExperienceSummary(jobSeekerData.workExperience || []);
  const educationSummary = Array.isArray(jobSeekerData.education)
    ? jobSeekerData.education.map((e) => `${e.title || ''} at ${e.university || ''}`).join('; ')
    : jobSeekerData.education || 'Not specified';

  return `Analyze the candidate's fit and skill gaps for this job position based strictly on job-related qualifications.

JOB POSITION:
- Title: ${jobData.Title || 'Not specified'}
- Company: ${resolveCompanyName(jobData)}
- Short Description: ${jobData.Description || 'Not specified'}
- Requirements: ${jobData.Requirements || 'Not specified'}
- Preferred Skills: ${jobData.PreferredSkills || 'Not specified'}
- Experience Level Required: ${jobData.ExperienceLevel || 'Not specified'}
- Education Required: ${jobData.EducationReq || 'Not specified'}
- Job Type: ${jobData.JobType || 'Not specified'}

CANDIDATE PROFILE:
- Professional Bio: ${jobSeekerData.professional_bio || 'Not provided'}
- Skills: ${skillsList.length > 0 ? skillsList.join(', ') : 'Not specified'}
- Experience: ${expSummary.totalMonths > 0 ? expSummary.label : (jobSeekerData.experience_level || 'Not specified')}
- Education: ${educationSummary || 'Not specified'}

Return ONLY valid JSON:
{
  "percentage": 0-100 integer,
  "description": "Concise 1-sentence assessment (max 18 words)",
  "matchedSkills": ["skill1", "skill2"],
  "missingSkills": ["gap1", "gap2"],
  "strengths": ["strength 1", "strength 2"],
  "skillsToImprove": ["actionable improvement 1", "actionable improvement 2"],
  "recommendation": "Short actionable next step"
}`;
};

const parseAIResponse = (aiResponse, jobSeekerData, jobData, defaultSource = 'ai') => {
  try {
    if (!aiResponse || typeof aiResponse !== 'string') {
      throw new Error('Empty AI response');
    }

    const cleanedResponse = aiResponse.replace(/```json|```/gi, '').trim();
    const jsonMatch = cleanedResponse.match(/\{[\s\S]*\}/);
    const parsed = JSON.parse(jsonMatch ? jsonMatch[0] : cleanedResponse);

    const rawPercentage = Number(parsed.percentage);
    if (Number.isNaN(rawPercentage) || rawPercentage < 0 || rawPercentage > 100) {
      throw new Error('Invalid percentage value');
    }

    const fallback = fallbackEligibilityAnalysis(jobSeekerData, jobData);
    return {
      ...fallback,
      percentage: Math.round(rawPercentage),
      description:
        typeof parsed.description === 'string' && parsed.description.trim()
          ? parsed.description.trim()
          : fallback.description,
      matchedSkills: Array.isArray(parsed.matchedSkills)
        ? parsed.matchedSkills.map(String).filter(Boolean).slice(0, 8)
        : fallback.matchedSkills,
      partialSkills: Array.isArray(parsed.partialSkills)
        ? parsed.partialSkills.map(String).filter(Boolean).slice(0, 6)
        : fallback.partialSkills,
      missingSkills: Array.isArray(parsed.missingSkills)
        ? parsed.missingSkills.map(String).filter(Boolean).slice(0, 8)
        : fallback.missingSkills,
      strengths: Array.isArray(parsed.strengths) && parsed.strengths.length > 0
        ? parsed.strengths.map(String).filter(Boolean).slice(0, 4)
        : fallback.strengths,
      skillsToImprove: Array.isArray(parsed.skillsToImprove) && parsed.skillsToImprove.length > 0
        ? parsed.skillsToImprove.map(String).filter(Boolean).slice(0, 5)
        : fallback.skillsToImprove,
      learningPlan: Array.isArray(parsed.learningPlan) && parsed.learningPlan.length > 0
        ? parsed.learningPlan
        : fallback.learningPlan,
      scoreBreakdown: parsed.scoreBreakdown || fallback.scoreBreakdown,
      recommendation:
        typeof parsed.recommendation === 'string' && parsed.recommendation.trim()
          ? parsed.recommendation.trim()
          : fallback.recommendation,
      source: parsed.source || defaultSource,
    };
  } catch (parseError) {
    console.error('Failed to parse AI response, using local analysis engine:', parseError);
    return fallbackEligibilityAnalysis(jobSeekerData, jobData);
  }
};

export const checkEligibilityWithAI = async (jobSeekerData, jobData) => {
  const cacheKey = `${jobSeekerData?.id || 'anon'}:${(jobSeekerData?.skills || []).join(',')}:${jobData?.JobID || jobData?.Title || ''}`;
  const cached = aiResultCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return cached.value;
  }

  const proxyUrl = import.meta.env.VITE_AI_API_URL?.trim();
  const deepseekKey = import.meta.env.VITE_DEEPSEEK_API_KEY?.trim();
  const prompt = generateEligibilityPrompt(jobSeekerData, jobData);

  // 1. Primary path: Appwrite Cloud Function (`ai-career-analyzer`)
  if (!proxyUrl && isAppwriteConfigured && APPWRITE_CONFIG.functions?.aiCareerAnalyzer) {
    try {
      const execution = await functions.createExecution({
        functionId: APPWRITE_CONFIG.functions.aiCareerAnalyzer,
        body: JSON.stringify({ mode: 'eligibility', jobSeekerData, jobData, prompt }),
        async: false,
        method: ExecutionMethod.POST,
      });

      if (execution?.responseStatusCode >= 200 && execution?.responseStatusCode < 300 && execution?.responseBody) {
        const result = parseAIResponse(execution.responseBody, jobSeekerData, jobData, 'appwrite-function');
        aiResultCache.set(cacheKey, { ts: Date.now(), value: result });
        return result;
      }
    } catch (fnError) {
      console.warn('Appwrite AI function unavailable, trying fallback:', fnError?.message || fnError);
    }
  }

  if (!proxyUrl && !deepseekKey) {
    const localResult = fallbackEligibilityAnalysis(jobSeekerData, jobData);
    aiResultCache.set(cacheKey, { ts: Date.now(), value: localResult });
    return localResult;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    let response;
    if (proxyUrl) {
      response = await fetch(proxyUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'eligibility', jobSeekerData, jobData, prompt }),
        signal: controller.signal,
      });
      if (!response.ok) throw new Error(`AI proxy failed (${response.status})`);
      const proxyData = await response.json();
      const raw = typeof proxyData?.percentage === 'number'
        ? JSON.stringify(proxyData)
        : proxyData?.choices?.[0]?.message?.content || proxyData?.content || '';
      const result = parseAIResponse(raw, jobSeekerData, jobData);
      aiResultCache.set(cacheKey, { ts: Date.now(), value: result });
      return result;
    }

    response = await fetch(DEEPSEEK_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${deepseekKey}`,
      },
      body: JSON.stringify({
        model: 'deepseek-chat',
        messages: [
          { role: 'system', content: 'You are a fair recruitment advisor. Respond ONLY with valid JSON.' },
          { role: 'user', content: prompt },
        ],
        max_tokens: 600,
        temperature: 0.2,
      }),
      signal: controller.signal,
    });

    if (!response.ok) throw new Error(`AI API failed (${response.status})`);
    const data = await response.json();
    const result = parseAIResponse(data?.choices?.[0]?.message?.content, jobSeekerData, jobData);
    aiResultCache.set(cacheKey, { ts: Date.now(), value: result });
    return result;
  } catch (error) {
    console.error('AI Eligibility check failed, falling back to local analysis:', error);
    return fallbackEligibilityAnalysis(jobSeekerData, jobData);
  } finally {
    clearTimeout(timeoutId);
  }
};

export const analyzeResumeWithAI = async (resumeText, jobData = null) => {
  const cleanedText = String(resumeText || '').trim();
  if (cleanedText.length < 25) {
    throw new Error('Please provide at least 25 characters of resume text to analyze.');
  }

  if (isAppwriteConfigured && APPWRITE_CONFIG.functions?.aiCareerAnalyzer) {
    try {
      const execution = await functions.createExecution({
        functionId: APPWRITE_CONFIG.functions.aiCareerAnalyzer,
        body: JSON.stringify({
          mode: 'resume-analysis',
          resumeText: cleanedText.slice(0, 20_000),
          jobData,
        }),
        async: false,
        method: ExecutionMethod.POST,
      });

      if (execution?.responseStatusCode >= 200 && execution?.responseStatusCode < 300 && execution?.responseBody) {
        const parsed = JSON.parse(execution.responseBody);
        if (typeof parsed?.overallScore === 'number') {
          return parsed;
        }
      }
    } catch (err) {
      console.warn('Resume analyzer function fallback:', err?.message || err);
    }
  }

  return fallbackResumeAnalysis(cleanedText, jobData);
};

export const askCareerAssistant = async ({ message, history = [], profile = {}, jobs = [] }) => {
  const cleaned = String(message || '').trim();
  if (!cleaned) {
    throw new Error('Please enter a question for the AI Career Assistant.');
  }

  if (isAppwriteConfigured && APPWRITE_CONFIG.functions?.aiCareerAnalyzer) {
    try {
      const execution = await functions.createExecution({
        functionId: APPWRITE_CONFIG.functions.aiCareerAnalyzer,
        body: JSON.stringify({
          mode: 'career-assistant',
          message: cleaned.slice(0, 2000),
          history: history.slice(-6),
          profile: {
            skills: profile?.skills || [],
            professional_bio: profile?.professional_bio || '',
            preferred_role: profile?.preferred_role || '',
            workExperience: profile?.workExperience || [],
            education: profile?.education || [],
          },
          jobs: (jobs || []).slice(0, 10).map((j) => ({
            JobID: j.JobID,
            Title: j.Title,
            CompanyName: j.CompanyName,
            Requirements: j.Requirements,
            ExperienceLevel: j.ExperienceLevel,
            Location: j.Location,
            WorkType: j.WorkType,
          })),
        }),
        async: false,
        method: ExecutionMethod.POST,
      });

      if (execution?.responseStatusCode >= 200 && execution?.responseStatusCode < 300 && execution?.responseBody) {
        const parsed = JSON.parse(execution.responseBody);
        if (parsed?.reply) return parsed;
      }
    } catch (err) {
      console.warn('Career assistant function fallback:', err?.message || err);
    }
  }

  const topJobs = (jobs || [])
    .slice(0, 5)
    .map((job) => ({ job, fit: fallbackEligibilityAnalysis(profile, job) }))
    .sort((a, b) => b.fit.percentage - a.fit.percentage);

  const summary =
    topJobs.length > 0
      ? `Your top active role right now is **${topJobs[0].job.Title}** at ${topJobs[0].job.CompanyName} (${topJobs[0].fit.percentage}% match). Focus on closing missing skills like ${topJobs[0].fit.missingSkills.slice(0, 3).join(', ') || 'quantifying project outcomes'}.`
      : 'Keep your skills, work experience, and projects updated on your profile so I can match you accurately against new openings.';

  return {
    reply: summary,
    suggestedPrompts: [
      'What skills should I learn next?',
      'Help me prepare for an interview',
      'How can I improve my resume?',
    ],
    source: 'local',
  };
};

export const analyzeSkillGap = (jobSeekerData, jobData) =>
  checkEligibilityWithAI(jobSeekerData, jobData);

export const predictCandidateFit = (applicantProfile, jobData) =>
  checkEligibilityWithAI(applicantProfile, jobData);

export const fetchJobSeekerData = async (userId) => {
  try {
    const profile = await getJobSeekerFullProfile(userId);
    if (!profile) {
      throw new Error('Job seeker profile not found. Please complete your profile first.');
    }
    return profile;
  } catch (error) {
    console.error('Error fetching job seeker data:', error);
    throw new Error(error.message || 'Unable to fetch job seeker profile.');
  }
};

export const fetchJobData = async (jobId) => {
  try {
    const job = await getJobWithEmployer(jobId);
    if (!job) {
      throw new Error('Job not found.');
    }
    return job;
  } catch (error) {
    console.error('Error fetching job data:', error);
    throw new Error(error.message || 'Unable to fetch job details.');
  }
};
