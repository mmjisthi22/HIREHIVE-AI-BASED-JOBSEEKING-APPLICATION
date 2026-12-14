import React, { useEffect, useState, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles,
  Target,
  CheckCircle2,
  TrendingUp,
  Briefcase,
  Loader2,
  AlertCircle,
  ExternalLink,
  SlidersHorizontal,
  Award,
  FileSearch,
  MessageSquare,
  Send,
  Upload,
  BookOpen,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../contexts/useAuth';
import { useToast } from '../contexts/useToast';
import { isAppwriteConfigured, appwriteConfigError } from '../lib/appwrite';
import { listActiveJobsWithEmployers } from '../services/appwriteDb';
import {
  analyzeSkillGap,
  analyzeResumeWithAI,
  askCareerAssistant,
  fallbackEligibilityAnalysis,
  fetchJobSeekerData,
} from '../services/aiEligibilityService';
import LoadingSpinner from '../components/LoadingSpinner';

async function extractReadableTextFromFile(file) {
  if (!file) return '';
  if (file.type === 'text/plain' || /\.(txt|md)$/i.test(file.name)) {
    return file.text();
  }
  // Lightweight safe extraction for uncompressed text runs inside PDF/DOCX uploads
  const buffer = await file.arrayBuffer();
  const decoded = new TextDecoder('latin1').decode(buffer);
  const chunks = decoded.match(/[A-Za-z0-9@.+/:,\-()&#\s]{5,}/g) || [];
  return chunks
    .filter((c) => !/^(obj|endobj|stream|endstream|xref|trailer|startxref|PDF-)/i.test(c.trim()))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 18000);
}

function AI_Tools() {
  const { user } = useAuth();
  const toast = useToast();
  const resumeFileInputRef = useRef(null);

  const [activeTab, setActiveTab] = useState('skill-gap'); // 'skill-gap' | 'top-matches' | 'resume' | 'assistant'
  const [profile, setProfile] = useState(null);
  const [activeJobs, setActiveJobs] = useState([]);
  const [loadingInit, setLoadingInit] = useState(true);
  const [initError, setInitError] = useState(null);

  // Tab 1: Skill Gap Analyzer
  const [analysisMode, setAnalysisMode] = useState('posted');
  const [selectedJobId, setSelectedJobId] = useState('');
  const [customJob, setCustomJob] = useState({
    Title: '',
    ExperienceLevel: '2 Years',
    Requirements: '',
  });
  const [analyzing, setAnalyzing] = useState(false);
  const [gapResult, setGapResult] = useState(null);
  const [analyzedJobTitle, setAnalyzedJobTitle] = useState('');

  // Tab 2: Top Job Recommendations
  const [topMatches, setTopMatches] = useState([]);

  // Tab 3: AI Resume Analyzer
  const [resumeText, setResumeText] = useState('');
  const [resumeTargetJobId, setResumeTargetJobId] = useState('');
  const [analyzingResume, setAnalyzingResume] = useState(false);
  const [resumeResult, setResumeResult] = useState(null);

  // Tab 4: AI Career Assistant
  const [chatMessages, setChatMessages] = useState([
    {
      role: 'assistant',
      content:
        'Hi! I am your HireHive AI Career Assistant. Ask me about your best-matching active jobs, priority skills to learn, resume improvements, or interview preparation.',
    },
  ]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [suggestedPrompts, setSuggestedPrompts] = useState([
    'Which active HireHive jobs fit me best?',
    'What skills should I learn next?',
    'How can I improve my resume?',
    'Help me prepare for an interview',
  ]);

  const loadInitialData = useCallback(async () => {
    if (!user) return;
    if (!isAppwriteConfigured) {
      setInitError(appwriteConfigError || 'Appwrite database is not configured.');
      setLoadingInit(false);
      return;
    }

    setLoadingInit(true);
    setInitError(null);

    try {
      const [seekerProfile, formattedJobs] = await Promise.all([
        fetchJobSeekerData(user.id),
        listActiveJobsWithEmployers(30),
      ]);

      setProfile(seekerProfile);
      setActiveJobs(formattedJobs);
      if (formattedJobs.length > 0) {
        setSelectedJobId(String(formattedJobs[0].JobID));
        setResumeTargetJobId(String(formattedJobs[0].JobID));
      }

      const ranked = formattedJobs
        .map((job) => ({
          job,
          fit: fallbackEligibilityAnalysis(seekerProfile, job),
        }))
        .sort((a, b) => b.fit.percentage - a.fit.percentage)
        .slice(0, 10);

      setTopMatches(ranked);
    } catch (err) {
      console.error('Error initializing AI tools:', err);
      setInitError(err.message || 'Unable to load your profile or active job listings.');
    } finally {
      setLoadingInit(false);
    }
  }, [user]);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  const handleRunSkillGap = async (e) => {
    e.preventDefault();
    if (!profile) return;

    let targetJob = null;
    if (analysisMode === 'posted') {
      targetJob = activeJobs.find((j) => String(j.JobID) === String(selectedJobId));
      if (!targetJob) {
        toast.warning('Please select an active job posting first.');
        return;
      }
    } else {
      if (!customJob.Title.trim() || !customJob.Requirements.trim()) {
        toast.warning('Please enter both a target role title and its requirements.');
        return;
      }
      targetJob = {
        Title: customJob.Title.trim(),
        CompanyName: 'Target Role',
        ExperienceLevel: customJob.ExperienceLevel,
        Requirements: customJob.Requirements.trim(),
        Description: customJob.Requirements.trim(),
      };
    }

    setAnalyzing(true);
    try {
      const result = await analyzeSkillGap(profile, targetJob);
      setGapResult(result);
      setAnalyzedJobTitle(targetJob.Title);
    } catch (err) {
      console.error('Skill gap analysis error:', err);
      toast.error(err.message || 'Unable to complete skill gap analysis.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleResumeFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Please upload a file smaller than 5MB.');
      return;
    }
    try {
      const extracted = await extractReadableTextFromFile(file);
      if (extracted.length < 25) {
        toast.warning(
          'Could not extract plain text cleanly from this PDF (it may be scanned or compressed). Please copy-paste your resume text below.'
        );
        return;
      }
      setResumeText(extracted);
      toast.success(`Loaded resume text from ${file.name}.`);
    } catch {
      toast.error('Unable to read this file. Please paste your resume text directly.');
    }
  };

  const handleLoadFromProfile = () => {
    if (!profile) return;
    const summaryParts = [
      profile.full_name,
      profile.email,
      profile.phone_number,
      profile.github_url,
      profile.linkedin_url,
      profile.portfolio_url,
      '\nSUMMARY\n' + (profile.professional_bio || ''),
      '\nSKILLS\n' + [...(profile.skills || []), ...(profile.soft_skills || [])].join(', '),
      '\nWORK EXPERIENCE\n' +
        (profile.workExperience || [])
          .map((e) => `- ${e.role} at ${e.company} (${e.from || ''} - ${e.to || 'Present'}): ${e.description || ''}`)
          .join('\n'),
      '\nEDUCATION\n' +
        (profile.education || [])
          .map((e) => `- ${e.title}, ${e.university} (${e.from || ''} - ${e.to || ''})`)
          .join('\n'),
      '\nPROJECTS\n' +
        (profile.projects || []).map((p) => `- ${p.title}: ${p.description || ''}`).join('\n'),
    ];
    setResumeText(summaryParts.filter(Boolean).join('\n').trim());
    toast.info('Populated from your HireHive profile.');
  };

  const handleRunResumeAnalysis = async (e) => {
    e.preventDefault();
    if (resumeText.trim().length < 25) {
      toast.warning('Please paste or upload at least 25 characters of resume text.');
      return;
    }

    const targetJob = activeJobs.find((j) => String(j.JobID) === String(resumeTargetJobId)) || null;
    setAnalyzingResume(true);
    try {
      const result = await analyzeResumeWithAI(resumeText, targetJob);
      setResumeResult(result);
    } catch (err) {
      toast.error(err.message || 'Unable to analyze resume right now.');
    } finally {
      setAnalyzingResume(false);
    }
  };

  const handleSendChat = async (promptText) => {
    const text = (promptText ?? chatInput).trim();
    if (!text || chatLoading) return;

    const nextHistory = [...chatMessages, { role: 'user', content: text }];
    setChatMessages(nextHistory);
    setChatInput('');
    setChatLoading(true);

    try {
      const res = await askCareerAssistant({
        message: text,
        history: nextHistory,
        profile,
        jobs: activeJobs,
      });
      setChatMessages((prev) => [...prev, { role: 'assistant', content: res.reply }]);
      if (Array.isArray(res.suggestedPrompts) && res.suggestedPrompts.length > 0) {
        setSuggestedPrompts(res.suggestedPrompts);
      }
    } catch (err) {
      toast.error(err.message || 'Unable to reach AI Career Assistant.');
    } finally {
      setChatLoading(false);
    }
  };

  if (loadingInit) {
    return <LoadingSpinner fullScreen message="Preparing AI Career Studio..." />;
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F8F9FA] py-6 sm:py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EDF7F2] text-[#2D8A68] text-xs font-semibold mb-2">
              <Sparkles size={13} />
              AI Career Studio · Powered by Appwrite Functions
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">AI Job Search Tools</h1>
            <p className="text-sm sm:text-base text-gray-600 mt-1">
              Explainable skill-gap reports, personalized job recommendations, resume audits, and interactive career coaching.
            </p>
          </div>
          <Link
            to="/custom-profile"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-white text-gray-900 border border-gray-300 rounded-lg text-sm font-medium hover:border-gray-900 transition-colors"
          >
            <Award size={16} />
            Update My Skills ({profile?.skills?.length || 0})
          </Link>
        </div>

        {initError ? (
          <div className="bg-white rounded-xl border border-red-200 p-8 text-center">
            <AlertCircle size={36} className="text-red-500 mx-auto mb-3" />
            <p className="text-sm text-gray-700 mb-4">{initError}</p>
            <button
              type="button"
              onClick={loadInitialData}
              className="px-4 py-2 bg-gray-900 text-white rounded-lg text-sm font-medium"
            >
              Retry
            </button>
          </div>
        ) : (
          <>
            {/* 4-Tab Switcher */}
            <div className="flex flex-wrap gap-2 border-b border-gray-200 pb-3">
              {[
                { id: 'skill-gap', label: 'Skill Gap Analyzer', icon: Target },
                { id: 'top-matches', label: `Job Recommendations (${topMatches.length})`, icon: TrendingUp },
                { id: 'resume', label: 'AI Resume Analyzer', icon: FileSearch },
                { id: 'assistant', label: 'AI Career Assistant', icon: MessageSquare },
              ].map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors ${
                      active
                        ? 'bg-[#2D8A68] text-white'
                        : 'bg-white text-gray-700 border border-gray-200 hover:border-[#2D8A68]/50'
                    }`}
                  >
                    <Icon size={15} />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* TAB 1: AI SKILL GAP ANALYZER */}
            {activeTab === 'skill-gap' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <form
                  onSubmit={handleRunSkillGap}
                  className="lg:col-span-5 bg-white rounded-xl border border-gray-200 p-5 sm:p-6 space-y-5 h-fit"
                >
                  <div>
                    <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                      <SlidersHorizontal size={18} className="text-[#2D8A68]" />
                      Select Target Role
                    </h2>
                    <p className="text-xs sm:text-sm text-gray-600 mt-1">
                      Compare your {profile?.skills?.length || 0} listed skills against a live job or custom requirements.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2 p-1 bg-gray-100 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setAnalysisMode('posted')}
                      className={`py-2 px-3 rounded-md text-xs sm:text-sm font-semibold transition-colors ${
                        analysisMode === 'posted' ? 'bg-white text-gray-900 shadow-2xs' : 'text-gray-600'
                      }`}
                    >
                      Active HireHive Job
                    </button>
                    <button
                      type="button"
                      onClick={() => setAnalysisMode('custom')}
                      className={`py-2 px-3 rounded-md text-xs sm:text-sm font-semibold transition-colors ${
                        analysisMode === 'custom' ? 'bg-white text-gray-900 shadow-2xs' : 'text-gray-600'
                      }`}
                    >
                      Custom Role
                    </button>
                  </div>

                  {analysisMode === 'posted' ? (
                    <div>
                      <label htmlFor="ai-job-select" className="block text-sm font-medium text-gray-700 mb-1.5">
                        Choose an Active Posting
                      </label>
                      {activeJobs.length === 0 ? (
                        <p className="text-sm text-gray-500 p-3 bg-gray-50 rounded-lg border border-gray-200">
                          No active postings found. Switch to Custom Role to paste requirements.
                        </p>
                      ) : (
                        <select
                          id="ai-job-select"
                          value={selectedJobId}
                          onChange={(e) => setSelectedJobId(e.target.value)}
                          className="w-full h-11 px-3 border border-gray-300 rounded-lg text-sm bg-white focus:border-gray-900 focus:outline-none"
                        >
                          {activeJobs.map((job) => (
                            <option key={job.JobID} value={job.JobID}>
                              {job.Title} — {job.CompanyName}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div>
                        <label htmlFor="custom-role-title" className="block text-sm font-medium text-gray-700 mb-1.5">
                          Target Job Title *
                        </label>
                        <input
                          id="custom-role-title"
                          type="text"
                          value={customJob.Title}
                          onChange={(e) => setCustomJob((prev) => ({ ...prev, Title: e.target.value }))}
                          placeholder="e.g., Full-Stack React & Node Engineer"
                          className="w-full h-11 px-3 border border-gray-300 rounded-lg text-sm"
                          required
                        />
                      </div>
                      <div>
                        <label htmlFor="custom-role-exp" className="block text-sm font-medium text-gray-700 mb-1.5">
                          Experience Target
                        </label>
                        <select
                          id="custom-role-exp"
                          value={customJob.ExperienceLevel}
                          onChange={(e) => setCustomJob((prev) => ({ ...prev, ExperienceLevel: e.target.value }))}
                          className="w-full h-11 px-3 border border-gray-300 rounded-lg text-sm bg-white"
                        >
                          {['Entry Level', '1 Year', '2 Years', '3 Years', '5 Years', '7 Years', '10+ Years'].map(
                            (lvl) => (
                              <option key={lvl} value={lvl}>{lvl}</option>
                            )
                          )}
                        </select>
                      </div>
                      <div>
                        <label htmlFor="custom-role-req" className="block text-sm font-medium text-gray-700 mb-1.5">
                          Job Requirements *
                        </label>
                        <textarea
                          id="custom-role-req"
                          rows={5}
                          value={customJob.Requirements}
                          onChange={(e) => setCustomJob((prev) => ({ ...prev, Requirements: e.target.value }))}
                          placeholder="Paste required skills, technologies, and qualifications..."
                          className="w-full p-3 border border-gray-300 rounded-lg text-sm resize-none"
                          required
                        />
                      </div>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={analyzing || (analysisMode === 'posted' && activeJobs.length === 0)}
                    className="w-full h-11 bg-[#2D8A68] text-white rounded-lg font-semibold text-sm hover:bg-[#237154] transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {analyzing ? (
                      <>
                        <Loader2 size={16} className="animate-spin" />
                        Running Skill Gap Analysis...
                      </>
                    ) : (
                      <>
                        <Sparkles size={16} />
                        Analyze Skill Gap
                      </>
                    )}
                  </button>
                </form>

                {/* Skill Gap Results */}
                <div className="lg:col-span-7 bg-white rounded-xl border border-gray-200 p-5 sm:p-6">
                  {!gapResult ? (
                    <div className="h-full min-h-[20rem] flex flex-col items-center justify-center text-center px-4">
                      <div className="w-14 h-14 bg-[#EDF7F2] rounded-full flex items-center justify-center mb-4">
                        <Target size={26} className="text-[#2D8A68]" />
                      </div>
                      <h3 className="text-lg font-bold text-gray-900 mb-2">
                        Ready to Analyze Your Skill Fit
                      </h3>
                      <p className="text-sm text-gray-600 max-w-md">
                        Select a posting on the left to inspect matched skills, transferable partial matches, missing gaps, score breakdown, and a curated learning roadmap.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-5">
                      <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-gray-100">
                        <div>
                          <span className="text-xs font-semibold uppercase tracking-wide text-[#2D8A68]">
                            Explainable Skill Gap Report
                          </span>
                          <h3 className="text-xl font-bold text-gray-900 mt-0.5">{analyzedJobTitle}</h3>
                          <p className="text-sm text-gray-600 mt-1">{gapResult.description}</p>
                        </div>
                        <div className="text-right">
                          <div className="text-3xl font-bold text-[#2D8A68]">{gapResult.percentage}%</div>
                          <div className="text-xs font-medium text-gray-500">Overall Match</div>
                        </div>
                      </div>

                      {/* Transparent Score Breakdown */}
                      {gapResult.scoreBreakdown && (
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
                          {[
                            { label: 'Skills', val: gapResult.scoreBreakdown.skills },
                            { label: 'Experience', val: gapResult.scoreBreakdown.experience },
                            { label: 'Profile & Edu', val: gapResult.scoreBreakdown.educationAndProfile },
                            { label: 'Preferences', val: gapResult.scoreBreakdown.preferences },
                          ].map((b) => (
                            <div key={b.label} className="p-2.5 rounded-lg bg-gray-50 border border-gray-100">
                              <div className="text-xs text-gray-500">{b.label}</div>
                              <div className="text-sm font-bold text-gray-900 mt-0.5">
                                {b.val?.score ?? 0} / {b.val?.max ?? 0}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="p-4 rounded-xl bg-[#EDF7F2] border border-[#BCE0D0]">
                          <h4 className="text-sm font-bold text-gray-900 mb-2 flex items-center gap-1.5">
                            <CheckCircle2 size={15} className="text-[#2D8A68]" />
                            Matched Skills ({gapResult.matchedSkills?.length || 0})
                          </h4>
                          <div className="flex flex-wrap gap-1.5">
                            {gapResult.matchedSkills?.length > 0 ? (
                              gapResult.matchedSkills.map((skill) => (
                                <span
                                  key={skill}
                                  className="px-2.5 py-1 rounded-md bg-white border border-green-200 text-green-900 text-xs font-medium"
                                >
                                  {skill}
                                </span>
                              ))
                            ) : (
                              <span className="text-xs text-gray-600">No direct keyword matches detected.</span>
                            )}
                          </div>
                        </div>

                        <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200">
                          <h4 className="text-sm font-bold text-gray-900 mb-2 flex items-center gap-1.5">
                            <TrendingUp size={15} className="text-amber-700" />
                            Missing Skill Gaps ({gapResult.missingSkills?.length || 0})
                          </h4>
                          <div className="flex flex-wrap gap-1.5">
                            {gapResult.missingSkills?.length > 0 ? (
                              gapResult.missingSkills.map((skill) => (
                                <span
                                  key={skill}
                                  className="px-2.5 py-1 rounded-md bg-white border border-amber-200 text-amber-900 text-xs font-medium"
                                >
                                  {skill}
                                </span>
                              ))
                            ) : (
                              <span className="text-xs text-green-800 font-medium">No major skill gaps identified!</span>
                            )}
                          </div>
                        </div>
                      </div>

                      {gapResult.partialSkills?.length > 0 && (
                        <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-200">
                          <h4 className="text-xs font-bold text-blue-900 uppercase tracking-wide mb-2">
                            Partially Matching / Transferable Skills
                          </h4>
                          <div className="flex flex-wrap gap-1.5">
                            {gapResult.partialSkills.map((s) => (
                              <span
                                key={s}
                                className="px-2.5 py-1 rounded-md bg-white border border-blue-200 text-blue-900 text-xs"
                              >
                                {s}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Learning Roadmap with Priority, Resources & Suggested Projects */}
                      {gapResult.learningPlan?.length > 0 && (
                        <div>
                          <h4 className="text-sm font-bold text-gray-900 mb-2.5 flex items-center gap-1.5">
                            <BookOpen size={15} className="text-[#2D8A68]" />
                            Recommended Learning Priorities &amp; Projects
                          </h4>
                          <div className="space-y-2.5">
                            {gapResult.learningPlan.map((item, idx) => (
                              <div
                                key={`${item.skill}-${idx}`}
                                className="p-3.5 rounded-xl bg-gray-50 border border-gray-200 text-xs sm:text-sm"
                              >
                                <div className="flex items-center justify-between gap-2 mb-1">
                                  <span className="font-bold text-gray-900">{item.skill}</span>
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                                      item.priority === 'High'
                                        ? 'bg-red-100 text-red-800'
                                        : 'bg-amber-100 text-amber-800'
                                    }`}
                                  >
                                    {item.priority} Priority
                                  </span>
                                </div>
                                <p className="text-gray-700"><strong>Project:</strong> {item.project}</p>
                                <p className="text-gray-500 mt-0.5"><strong>Resource:</strong> {item.resource}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {gapResult.recommendation && (
                        <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 text-sm text-blue-900">
                          <strong>Advisor Summary:</strong> {gapResult.recommendation}
                        </div>
                      )}

                      {analysisMode === 'posted' && selectedJobId && (
                        <Link
                          to={`/jobs/${selectedJobId}`}
                          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#2D8A68] text-white rounded-lg text-sm font-semibold hover:bg-[#237154] transition-colors"
                        >
                          View Job &amp; Apply
                          <ExternalLink size={15} />
                        </Link>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 2: AI JOB RECOMMENDATIONS */}
            {activeTab === 'top-matches' && (
              <div>
                {topMatches.length === 0 ? (
                  <div className="bg-white rounded-xl border border-gray-200 p-10 text-center">
                    <Briefcase size={40} className="text-gray-300 mx-auto mb-3" />
                    <h3 className="text-lg font-semibold text-gray-900 mb-1">No Active Jobs to Rank Yet</h3>
                    <p className="text-sm text-gray-600">
                      Recommended jobs will appear automatically when active postings are published.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {topMatches.map(({ job, fit }) => (
                      <article
                        key={job.JobID}
                        className="bg-white rounded-xl border border-gray-200 p-5 flex flex-col justify-between hover:border-[#2D8A68]/60 hover:shadow-md transition-all"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-3 mb-2">
                            <div className="min-w-0">
                              <h3 className="text-base sm:text-lg font-bold text-gray-900 line-clamp-1">{job.Title}</h3>
                              <p className="text-sm text-[#2B80E3] font-medium">{job.CompanyName} · {job.WorkType}</p>
                            </div>
                            <span
                              className={`px-3 py-1 rounded-full text-sm font-bold shrink-0 ${
                                fit.percentage >= 70
                                  ? 'bg-[#EDF7F2] text-[#2D8A68]'
                                  : fit.percentage >= 45
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-gray-100 text-gray-700'
                              }`}
                            >
                              {fit.percentage}% Fit
                            </span>
                          </div>

                          <p className="text-xs sm:text-sm text-gray-600 mb-3">{fit.description}</p>

                          {fit.scoreBreakdown && (
                            <div className="text-[11px] text-gray-500 mb-3">
                              Score formula: Skills ({fit.scoreBreakdown.skills.score}/{fit.scoreBreakdown.skills.max}) + Experience ({fit.scoreBreakdown.experience.score}/{fit.scoreBreakdown.experience.max}) + Profile ({fit.scoreBreakdown.educationAndProfile.score}/{fit.scoreBreakdown.educationAndProfile.max}) + Preferences ({fit.scoreBreakdown.preferences.score}/{fit.scoreBreakdown.preferences.max})
                            </div>
                          )}

                          <div className="flex flex-wrap gap-1.5 mb-4">
                            {fit.matchedSkills.slice(0, 4).map((skill) => (
                              <span
                                key={skill}
                                className="px-2 py-0.5 rounded text-xs bg-[#EDF7F2] text-[#2D8A68] font-medium border border-[#BCE0D0]"
                              >
                                {skill}
                              </span>
                            ))}
                            {fit.missingSkills.slice(0, 2).map((skill) => (
                              <span
                                key={skill}
                                className="px-2 py-0.5 rounded text-xs bg-amber-50 text-amber-800 font-medium border border-amber-200"
                              >
                                Missing: {skill}
                              </span>
                            ))}
                          </div>
                        </div>

                        <div className="flex flex-col sm:flex-row gap-2.5 pt-3 border-t border-gray-100">
                          <Link
                            to={`/jobs/${job.JobID}`}
                            className="flex-1 text-center px-4 py-2 bg-[#2D8A68] text-white rounded-lg text-xs sm:text-sm font-semibold hover:bg-[#237154]"
                          >
                            View Job
                          </Link>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedJobId(String(job.JobID));
                              setAnalysisMode('posted');
                              setGapResult(fit);
                              setAnalyzedJobTitle(job.Title);
                              setActiveTab('skill-gap');
                            }}
                            className="flex-1 text-center px-4 py-2 bg-white text-[#2D8A68] border border-[#2D8A68]/60 rounded-lg text-xs sm:text-sm font-semibold hover:bg-[#EDF7F2]"
                          >
                            Inspect Skill Gap
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: AI RESUME ANALYZER */}
            {activeTab === 'resume' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <form
                  onSubmit={handleRunResumeAnalysis}
                  className="lg:col-span-5 bg-white rounded-xl border border-gray-200 p-5 sm:p-6 space-y-4 h-fit"
                >
                  <div>
                    <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                      <FileSearch size={18} className="text-[#2D8A68]" />
                      AI Resume Analyzer
                    </h2>
                    <p className="text-xs sm:text-sm text-gray-600 mt-1">
                      Extract skills, detect missing sections &amp; readability issues, and compare against a live HireHive role.
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <input
                      ref={resumeFileInputRef}
                      type="file"
                      accept=".txt,.md,.pdf"
                      onChange={handleResumeFileUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => resumeFileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-2 bg-gray-100 hover:bg-gray-200 text-gray-800 rounded-lg text-xs font-semibold"
                    >
                      <Upload size={14} />
                      Upload Resume (.pdf/.txt)
                    </button>
                    <button
                      type="button"
                      onClick={handleLoadFromProfile}
                      className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#EDF7F2] text-[#2D8A68] rounded-lg text-xs font-semibold hover:bg-[#d7efe3]"
                    >
                      Load From My Profile
                    </button>
                  </div>

                  <div>
                    <label htmlFor="resume-target-job" className="block text-xs font-semibold text-gray-700 mb-1">
                      Compare Against Active Job (Optional)
                    </label>
                    <select
                      id="resume-target-job"
                      value={resumeTargetJobId}
                      onChange={(e) => setResumeTargetJobId(e.target.value)}
                      className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm bg-white"
                    >
                      <option value="">General Resume Audit (No specific job)</option>
                      {activeJobs.map((job) => (
                        <option key={job.JobID} value={job.JobID}>
                          {job.Title} — {job.CompanyName}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="resume-text-area" className="block text-xs font-semibold text-gray-700 mb-1">
                      Resume Text *
                    </label>
                    <textarea
                      id="resume-text-area"
                      rows={10}
                      value={resumeText}
                      onChange={(e) => setResumeText(e.target.value)}
                      placeholder="Paste your resume content here or upload a file above..."
                      className="w-full p-3 border border-gray-300 rounded-lg text-xs sm:text-sm focus:border-[#2D8A68] focus:outline-none resize-y"
                      required
                    />
                    <p className="text-[11px] text-gray-500 mt-1">
                      Treated strictly as untrusted input; HireHive never fabricates skills or experience.
                    </p>
                  </div>

                  <button
                    type="submit"
                    disabled={analyzingResume}
                    className="w-full h-11 bg-[#2D8A68] text-white rounded-lg font-semibold text-sm hover:bg-[#237154] disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {analyzingResume ? (
                      <>
                        <Loader2 size={16} className="animate-spin" />
                        Analyzing Resume...
                      </>
                    ) : (
                      <>
                        <Sparkles size={16} />
                        Run Resume Audit
                      </>
                    )}
                  </button>
                </form>

                <div className="lg:col-span-7 bg-white rounded-xl border border-gray-200 p-5 sm:p-6">
                  {!resumeResult ? (
                    <div className="h-full min-h-[20rem] flex flex-col items-center justify-center text-center px-4">
                      <div className="w-14 h-14 bg-[#EDF7F2] rounded-full flex items-center justify-center mb-4">
                        <FileSearch size={26} className="text-[#2D8A68]" />
                      </div>
                      <h3 className="text-lg font-bold text-gray-900 mb-2">Resume Audit Results</h3>
                      <p className="text-sm text-gray-600 max-w-md">
                        Upload or paste your resume on the left to evaluate ATS readability, detected technical skills, missing sections, and job alignment.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-5">
                      <div className="flex items-start justify-between gap-4 pb-4 border-b border-gray-100">
                        <div>
                          <span className="text-xs font-semibold uppercase tracking-wide text-[#2D8A68]">
                            Resume Audit Complete
                          </span>
                          <h3 className="text-xl font-bold text-gray-900 mt-0.5">
                            ATS &amp; Quality Score
                          </h3>
                          <p className="text-xs text-gray-500 mt-0.5">
                            {resumeResult.wordCount} words analyzed · {resumeResult.detectedSkills?.length || 0} skills detected
                          </p>
                        </div>
                        <div className="text-right">
                          <div className="text-3xl font-bold text-[#2D8A68]">{resumeResult.overallScore}%</div>
                          <div className="text-xs text-gray-500">Readiness</div>
                        </div>
                      </div>

                      {/* Section Completeness Checklist */}
                      {resumeResult.sectionsDetected && (
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          {Object.entries({
                            'Email': resumeResult.sectionsDetected.contactEmail,
                            'Phone': resumeResult.sectionsDetected.phone,
                            'Links': resumeResult.sectionsDetected.links,
                            'Experience': resumeResult.sectionsDetected.experience,
                            'Education': resumeResult.sectionsDetected.education,
                            'Projects': resumeResult.sectionsDetected.projects,
                            'Metrics': resumeResult.sectionsDetected.quantifiedImpact,
                          }).map(([label, ok]) => (
                            <div
                              key={label}
                              className={`px-2.5 py-2 rounded-lg border text-xs font-medium flex items-center gap-1.5 ${
                                ok
                                  ? 'bg-[#EDF7F2] border-[#BCE0D0] text-[#2D8A68]'
                                  : 'bg-gray-50 border-gray-200 text-gray-500'
                              }`}
                            >
                              {ok ? <CheckCircle2 size={13} /> : <XCircle size={13} />}
                              {label}
                            </div>
                          ))}
                        </div>
                      )}

                      {resumeResult.detectedSkills?.length > 0 && (
                        <div>
                          <h4 className="text-xs font-bold uppercase tracking-wide text-gray-500 mb-2">
                            Extracted Skills
                          </h4>
                          <div className="flex flex-wrap gap-1.5">
                            {resumeResult.detectedSkills.map((s) => (
                              <span
                                key={s}
                                className="px-2.5 py-1 rounded-md bg-[#EDF7F2] text-[#2D8A68] text-xs font-medium"
                              >
                                {s}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {resumeResult.jobComparison && (
                        <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-200 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-bold text-gray-900">
                              Comparison vs. {resumeResult.jobComparison.jobTitle}
                            </span>
                            <span className="text-sm font-bold text-[#2B80E3]">
                              {resumeResult.jobComparison.matchPercentage}% Match
                            </span>
                          </div>
                          <p className="text-xs text-gray-700">{resumeResult.jobComparison.summary}</p>
                        </div>
                      )}

                      {resumeResult.formattingIssues?.length > 0 && (
                        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200">
                          <h4 className="text-sm font-bold text-amber-900 mb-1.5">Formatting &amp; Readability Checks</h4>
                          <ul className="list-disc pl-4 space-y-1 text-xs text-amber-900">
                            {resumeResult.formattingIssues.map((issue, idx) => (
                              <li key={idx}>{issue}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {resumeResult.suggestions?.length > 0 && (
                        <div>
                          <h4 className="text-sm font-bold text-gray-900 mb-2">Actionable Improvements</h4>
                          <ul className="space-y-2">
                            {resumeResult.suggestions.map((tip, idx) => (
                              <li
                                key={idx}
                                className="p-3 rounded-lg bg-gray-50 border border-gray-100 text-xs sm:text-sm text-gray-700"
                              >
                                {tip}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 4: AI CAREER ASSISTANT */}
            {activeTab === 'assistant' && (
              <div className="bg-white rounded-xl border border-gray-200 overflow-hidden flex flex-col h-[34rem]">
                <div className="px-5 py-3.5 border-b border-gray-200 bg-[#EDF7F2]/60 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <MessageSquare size={17} className="text-[#2D8A68]" />
                    <span className="text-sm font-bold text-gray-900">HireHive AI Career Assistant</span>
                  </div>
                  <span className="text-xs text-[#2D8A68] font-medium">
                    Context: {profile?.skills?.length || 0} skills · {activeJobs.length} live jobs
                  </span>
                </div>

                {/* Message History */}
                <div className="flex-1 overflow-y-auto p-5 space-y-4 scrollbar-custom">
                  {chatMessages.map((msg, idx) => (
                    <div
                      key={idx}
                      className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[85%] sm:max-w-[75%] rounded-2xl px-4 py-3 text-sm whitespace-pre-line leading-relaxed ${
                          msg.role === 'user'
                            ? 'bg-[#2D8A68] text-white'
                            : 'bg-gray-100 text-gray-800 border border-gray-200'
                        }`}
                      >
                        {msg.content}
                      </div>
                    </div>
                  ))}
                  {chatLoading && (
                    <div className="flex justify-start">
                      <div className="bg-gray-100 border border-gray-200 rounded-2xl px-4 py-3 text-xs text-gray-600 inline-flex items-center gap-2">
                        <Loader2 size={14} className="animate-spin text-[#2D8A68]" />
                        Thinking...
                      </div>
                    </div>
                  )}
                </div>

                {/* Suggested Prompt Chips */}
                <div className="px-5 py-2.5 border-t border-gray-100 bg-gray-50 flex flex-wrap gap-2">
                  {suggestedPrompts.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      disabled={chatLoading}
                      onClick={() => handleSendChat(prompt)}
                      className="px-3 py-1.5 rounded-full bg-white border border-gray-200 text-xs font-medium text-gray-700 hover:border-[#2D8A68] hover:text-[#2D8A68] transition-colors"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>

                {/* Chat Input */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSendChat();
                  }}
                  className="p-3.5 border-t border-gray-200 bg-white flex gap-2"
                >
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="Ask about skill gaps, resume tips, interview prep, or active jobs..."
                    className="flex-1 h-11 px-4 border border-gray-200 rounded-lg text-sm outline-none focus:border-[#2D8A68]"
                  />
                  <button
                    type="submit"
                    disabled={chatLoading || !chatInput.trim()}
                    className="px-5 h-11 bg-[#2D8A68] text-white rounded-lg text-sm font-semibold hover:bg-[#237154] disabled:opacity-50 inline-flex items-center gap-1.5"
                  >
                    <Send size={15} />
                    Send
                  </button>
                </form>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export default AI_Tools;
