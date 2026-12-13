import { supabase, supabaseConfigError } from '../supabaseClient';
import { normalizeStringArray, calculateExperienceSummary } from '../utils/sanitize';

const DEEPSEEK_API_URL = 'https://api.deepseek.com/v1/chat/completions';
const REQUEST_TIMEOUT_MS = 15000;

const SKILL_DICTIONARY = [
  'javascript', 'typescript', 'python', 'java', 'c#', 'c++', 'php', 'ruby', 'go', 'rust', 'swift', 'kotlin',
  'react', 'angular', 'vue', 'next.js', 'node.js', 'node', 'express', 'django', 'flask', 'spring', 'laravel', '.net',
  'html', 'css', 'tailwind', 'sass', 'bootstrap', 'figma', 'ux', 'ui', 'wireframing', 'prototyping',
  'sql', 'postgresql', 'mysql', 'mongodb', 'nosql', 'redis', 'firebase', 'supabase', 'database',
  'aws', 'azure', 'gcp', 'cloud', 'docker', 'kubernetes', 'ci/cd', 'devops', 'linux', 'git', 'github',
  'rest', 'api', 'graphql', 'microservices', 'testing', 'jest', 'cypress', 'qa', 'automation',
  'machine learning', 'deep learning', 'ai', 'data science', 'data analysis', 'power bi', 'tableau', 'excel', 'pandas', 'tensorflow',
  'agile', 'scrum', 'project management', 'product management', 'leadership', 'communication', 'teamwork',
  'problem solving', 'analytical', 'marketing', 'seo', 'sales', 'accounting', 'finance', 'customer service',
  'frontend', 'backend', 'fullstack', 'full-stack', 'mobile', 'android', 'ios', 'flutter', 'react native',
  'cybersecurity', 'networking', 'wordpress', 'shopify', 'seo', 'copywriting', 'content strategy',
];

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

const extractRequiredSkills = (jobData) => {
  const combinedText = [
    jobData?.Title,
    jobData?.Requirements,
    jobData?.Description,
    typeof jobData?.Details === 'string' ? jobData.Details.replace(/<[^>]*>/g, ' ') : '',
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  if (!combinedText) return [];

  const matched = [];
  for (const skill of SKILL_DICTIONARY) {
    const escaped = skill.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const pattern = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i');
    if (pattern.test(combinedText)) {
      matched.push(skill);
    }
  }

  return [...new Set(matched)];
};

const formatSkillLabel = (skill) => {
  const acronyms = new Set(['sql', 'html', 'css', 'aws', 'gcp', 'ux', 'ui', 'ai', 'qa', 'api', 'seo', 'ios', 'php', 'ci/cd']);
  if (acronyms.has(skill.toLowerCase())) return skill.toUpperCase();
  return skill
    .split(' ')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
};

/**
 * Deterministic local skill-gap & candidate-fit analysis engine.
 * Used when external AI proxy/API is unconfigured or unreachable, producing accurate,
 * reproducible skill gap and fit insights without random text.
 */
export const fallbackEligibilityAnalysis = (jobSeekerData = {}, jobData = {}) => {
  const seekerSkills = normalizeStringArray(jobSeekerData.skills);
  const seekerSkillsLower = seekerSkills.map((s) => s.toLowerCase());
  const bioLower = (jobSeekerData.professional_bio || '').toLowerCase();
  const jobSkills = extractRequiredSkills(jobData);

  const matchedSkills = [];
  const missingSkills = [];

  for (const reqSkill of jobSkills) {
    const hasMatch =
      seekerSkillsLower.some((s) => s.includes(reqSkill) || reqSkill.includes(s)) ||
      bioLower.includes(reqSkill);
    if (hasMatch) {
      matchedSkills.push(formatSkillLabel(reqSkill));
    } else {
      missingSkills.push(formatSkillLabel(reqSkill));
    }
  }

  // Also check if any seeker skill directly appears in job requirements/title even outside dictionary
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

  // Score calculation (0 - 100)
  let score = 35;

  // 1. Skills weight (up to 45 points)
  const totalSkillTargets = matchedSkills.length + missingSkills.length;
  if (totalSkillTargets > 0) {
    score += (matchedSkills.length / totalSkillTargets) * 45;
  } else if (seekerSkills.length > 0) {
    score += Math.min(seekerSkills.length * 4, 25);
  }

  // 2. Experience weight (up to 15 points)
  const requiredYears = extractYearsFromLabel(jobData?.ExperienceLevel);
  const expSummary = calculateExperienceSummary(jobSeekerData.workExperience || []);
  const seekerYears =
    expSummary.totalYears > 0
      ? expSummary.totalYears
      : extractYearsFromLabel(jobSeekerData.experience_level) ?? 0;

  let experienceNote = null;
  if (requiredYears !== null) {
    if (seekerYears >= requiredYears) {
      score += 15;
      experienceNote = `Experience aligns with the ${jobData.ExperienceLevel} requirement`;
    } else if (seekerYears >= requiredYears * 0.6) {
      score += 9;
      experienceNote = `Close to the ${jobData.ExperienceLevel} experience target`;
    } else {
      score += 3;
    }
  } else if (seekerYears > 0) {
    score += 10;
  }

  // 3. Education / Bio completeness (up to 5 points)
  const hasEducation =
    (Array.isArray(jobSeekerData.education) && jobSeekerData.education.length > 0) ||
    Boolean(jobSeekerData.education && typeof jobSeekerData.education === 'string');
  if (hasEducation) score += 3;
  if (jobSeekerData.professional_bio && jobSeekerData.professional_bio.trim().length > 30) {
    score += 2;
  }

  const percentage = Math.max(10, Math.min(Math.round(score), 98));

  const strengths = [];
  if (matchedSkills.length > 0) {
    strengths.push(`Matching skills: ${matchedSkills.slice(0, 4).join(', ')}`);
  }
  if (experienceNote) {
    strengths.push(experienceNote);
  } else if (expSummary.totalMonths > 0) {
    strengths.push(`${expSummary.label} of documented work experience`);
  }
  if (hasEducation) {
    strengths.push('Academic qualifications listed on profile');
  }
  if (strengths.length === 0 && seekerSkills.length > 0) {
    strengths.push(`${seekerSkills.length} transferable skills on profile`);
  }

  const skillsToImprove = missingSkills.slice(0, 5).map((s) => `Develop hands-on proficiency in ${s}`);
  if (requiredYears !== null && seekerYears < requiredYears) {
    skillsToImprove.push(`Build experience toward the ${jobData.ExperienceLevel} target`);
  }
  if (skillsToImprove.length === 0 && percentage < 80) {
    skillsToImprove.push('Add specific projects and keywords from the job description to your bio');
  }

  let description;
  if (percentage >= 80) {
    description = 'Strong match across required skills and role expectations.';
  } else if (percentage >= 65) {
    description = 'Good alignment with a few targeted skills to strengthen.';
  } else if (percentage >= 45) {
    description = 'Moderate match; bridging key skill gaps will boost candidacy.';
  } else {
    description = 'Early match; focus on core required skills before applying.';
  }

  let recommendation;
  if (percentage >= 80) {
    recommendation = 'You are a strong candidate for this role. Highlight your matched skills and measurable outcomes in your application.';
  } else if (percentage >= 60) {
    recommendation = 'You have a solid foundation for this position. Emphasize transferable work and address the top skill gaps noted above.';
  } else if (percentage >= 40) {
    recommendation = 'Consider building a small portfolio project or certification covering the missing requirements before applying.';
  } else {
    recommendation = 'Focus on building the core skills requested for this role and updating your profile with relevant experience.';
  }

  return {
    percentage,
    description,
    matchedSkills,
    missingSkills,
    strengths: strengths.slice(0, 4),
    skillsToImprove: skillsToImprove.slice(0, 5),
    recommendation,
    source: 'local',
  };
};

// Generate comprehensive prompt for AI analysis
const generateEligibilityPrompt = (jobSeekerData, jobData) => {
  const skillsList = normalizeStringArray(jobSeekerData.skills);
  const expSummary = calculateExperienceSummary(jobSeekerData.workExperience || []);
  const educationSummary = Array.isArray(jobSeekerData.education)
    ? jobSeekerData.education.map((e) => `${e.title || ''} at ${e.university || ''}`).join('; ')
    : jobSeekerData.education || 'Not specified';

  return `Analyze the candidate's fit and skill gaps for this job position.

JOB POSITION:
- Title: ${jobData.Title || 'Not specified'}
- Company: ${resolveCompanyName(jobData)}
- Short Description: ${jobData.Description || 'Not specified'}
- Requirements: ${jobData.Requirements || 'Not specified'}
- Experience Level Required: ${jobData.ExperienceLevel || 'Not specified'}
- Education Required: ${jobData.EducationReq || 'Not specified'}
- Job Type: ${jobData.JobType || 'Not specified'}
- Salary Range: ${jobData.SalaryRange || 'Not specified'}

CANDIDATE PROFILE:
- Professional Bio: ${jobSeekerData.professional_bio || 'Not provided'}
- Skills: ${skillsList.length > 0 ? skillsList.join(', ') : 'Not specified'}
- Experience: ${expSummary.totalMonths > 0 ? expSummary.label : (jobSeekerData.experience_level || 'Not specified')}
- Education: ${educationSummary || 'Not specified'}

Return ONLY valid JSON matching this exact shape:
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

// Parse and validate AI response with safe fallback
const parseAIResponse = (aiResponse, jobSeekerData, jobData) => {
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
    const description =
      typeof parsed.description === 'string' && parsed.description.trim()
        ? parsed.description.trim()
        : fallback.description;

    return {
      percentage: Math.round(rawPercentage),
      description,
      matchedSkills: Array.isArray(parsed.matchedSkills)
        ? parsed.matchedSkills.map(String).filter(Boolean).slice(0, 8)
        : fallback.matchedSkills,
      missingSkills: Array.isArray(parsed.missingSkills)
        ? parsed.missingSkills.map(String).filter(Boolean).slice(0, 8)
        : fallback.missingSkills,
      strengths: Array.isArray(parsed.strengths) && parsed.strengths.length > 0
        ? parsed.strengths.map(String).filter(Boolean).slice(0, 4)
        : fallback.strengths,
      skillsToImprove: Array.isArray(parsed.skillsToImprove) && parsed.skillsToImprove.length > 0
        ? parsed.skillsToImprove.map(String).filter(Boolean).slice(0, 5)
        : fallback.skillsToImprove,
      recommendation:
        typeof parsed.recommendation === 'string' && parsed.recommendation.trim()
          ? parsed.recommendation.trim()
          : fallback.recommendation,
      source: 'ai',
    };
  } catch (parseError) {
    console.error('Failed to parse AI response, using local analysis engine:', parseError);
    return fallbackEligibilityAnalysis(jobSeekerData, jobData);
  }
};

/**
 * Main AI eligibility & skill-gap check.
 * Uses VITE_AI_API_URL (recommended secure server-side proxy) or VITE_DEEPSEEK_API_KEY (local dev),
 * and gracefully falls back to the deterministic local skill-gap analyzer if unconfigured or offline.
 */
export const checkEligibilityWithAI = async (jobSeekerData, jobData) => {
  const proxyUrl = import.meta.env.VITE_AI_API_URL?.trim();
  const deepseekKey = import.meta.env.VITE_DEEPSEEK_API_KEY?.trim();

  if (!proxyUrl && !deepseekKey) {
    return fallbackEligibilityAnalysis(jobSeekerData, jobData);
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const prompt = generateEligibilityPrompt(jobSeekerData, jobData);

    let response;
    if (proxyUrl) {
      response = await fetch(proxyUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobSeekerData, jobData, prompt }),
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(`AI proxy request failed with status ${response.status}`);
      }

      const proxyData = await response.json();
      if (typeof proxyData?.percentage === 'number') {
        return parseAIResponse(JSON.stringify(proxyData), jobSeekerData, jobData);
      }
      const content = proxyData?.choices?.[0]?.message?.content || proxyData?.content || '';
      return parseAIResponse(content, jobSeekerData, jobData);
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
          {
            role: 'system',
            content:
              'You are an expert career advisor and recruitment specialist. Analyze candidate profiles against job requirements and respond ONLY with valid JSON.',
          },
          {
            role: 'user',
            content: prompt,
          },
        ],
        max_tokens: 600,
        temperature: 0.2,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`AI API request failed with status ${response.status}`);
    }

    const data = await response.json();
    const aiResponse = data?.choices?.[0]?.message?.content;
    return parseAIResponse(aiResponse, jobSeekerData, jobData);
  } catch (error) {
    console.error('AI Eligibility check failed, falling back to local analysis:', error);
    return fallbackEligibilityAnalysis(jobSeekerData, jobData);
  } finally {
    clearTimeout(timeoutId);
  }
};

/**
 * Alias for Skill Gap Analyzer (returns full matchedSkills, missingSkills, strengths, skillsToImprove, recommendation).
 */
export const analyzeSkillGap = (jobSeekerData, jobData) =>
  checkEligibilityWithAI(jobSeekerData, jobData);

/**
 * Alias for Employer-side Candidate Fit Prediction.
 */
export const predictCandidateFit = (applicantProfile, jobData) =>
  checkEligibilityWithAI(applicantProfile, jobData);

// Fetch enriched job seeker profile (including work experience & education) from Supabase
export const fetchJobSeekerData = async (userId) => {
  if (!supabase) {
    throw new Error(supabaseConfigError || 'Database client not configured');
  }

  try {
    const { data, error } = await supabase
      .from('Job_Seekers')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();

    if (error) throw error;
    if (!data) {
      throw new Error('Job seeker profile not found. Please complete your profile first.');
    }

    const [{ data: workExp }, { data: education }] = await Promise.all([
      supabase.from('Work_Experience').select('*').eq('job_seeker_id', data.id),
      supabase.from('Education').select('*').eq('job_seeker_id', data.id),
    ]);

    return {
      ...data,
      skills: normalizeStringArray(data.skills),
      languages: normalizeStringArray(data.languages),
      workExperience: workExp || [],
      education: education || [],
    };
  } catch (error) {
    console.error('Error fetching job seeker data:', error);
    throw new Error(error.message || 'Unable to fetch job seeker profile.');
  }
};

// Fetch job data from Supabase
export const fetchJobData = async (jobId) => {
  if (!supabase) {
    throw new Error(supabaseConfigError || 'Database client not configured');
  }

  try {
    const { data, error } = await supabase
      .from('Jobs')
      .select(`
        *,
        Employers!inner(CompanyName, Logo, Location)
      `)
      .eq('JobID', jobId)
      .single();

    if (error) throw error;

    return {
      ...data,
      CompanyName: data.Employers?.CompanyName || 'Not specified',
      EmployerLocation: data.Employers?.Location || '',
    };
  } catch (error) {
    console.error('Error fetching job data:', error);
    throw new Error('Unable to fetch job details.');
  }
};
