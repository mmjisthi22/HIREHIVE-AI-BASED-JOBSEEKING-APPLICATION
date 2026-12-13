import React, { useEffect, useState, useCallback } from 'react';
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
} from 'lucide-react';
import { useAuth } from '../contexts/useAuth';
import { useToast } from '../contexts/useToast';
import { supabase, supabaseConfigError } from '../supabaseClient';
import {
  analyzeSkillGap,
  fallbackEligibilityAnalysis,
  fetchJobSeekerData,
} from '../services/aiEligibilityService';
import LoadingSpinner from '../components/LoadingSpinner';

function AI_Tools() {
  const { user } = useAuth();
  const toast = useToast();

  const [activeTab, setActiveTab] = useState('skill-gap');
  const [profile, setProfile] = useState(null);
  const [activeJobs, setActiveJobs] = useState([]);
  const [loadingInit, setLoadingInit] = useState(true);
  const [initError, setInitError] = useState(null);

  // Skill Gap Analyzer state
  const [analysisMode, setAnalysisMode] = useState('posted'); // 'posted' | 'custom'
  const [selectedJobId, setSelectedJobId] = useState('');
  const [customJob, setCustomJob] = useState({
    Title: '',
    ExperienceLevel: '2 Years',
    Requirements: '',
  });
  const [analyzing, setAnalyzing] = useState(false);
  const [gapResult, setGapResult] = useState(null);
  const [analyzedJobTitle, setAnalyzedJobTitle] = useState('');

  // Top Matches state
  const [topMatches, setTopMatches] = useState([]);

  const loadInitialData = useCallback(async () => {
    if (!user) return;
    if (!supabase) {
      setInitError(supabaseConfigError || 'Database connection is not configured.');
      setLoadingInit(false);
      return;
    }

    setLoadingInit(true);
    setInitError(null);

    try {
      const [seekerProfile, jobsResponse] = await Promise.all([
        fetchJobSeekerData(user.id),
        supabase
          .from('Jobs')
          .select(`
            JobID,
            Title,
            Description,
            Requirements,
            ExperienceLevel,
            EducationReq,
            JobType,
            SalaryRange,
            Employers!inner(CompanyName, Location)
          `)
          .eq('Status', 'Active')
          .order('PostedAt', { ascending: false })
          .limit(30),
      ]);

      if (jobsResponse.error) throw jobsResponse.error;

      const formattedJobs = (jobsResponse.data || []).map((job) => ({
        ...job,
        CompanyName: job.Employers?.CompanyName || 'Company',
        Location: job.Employers?.Location || '',
      }));

      setProfile(seekerProfile);
      setActiveJobs(formattedJobs);
      if (formattedJobs.length > 0) {
        setSelectedJobId(String(formattedJobs[0].JobID));
      }

      // Compute instant deterministic Fit Predictions across active jobs
      const ranked = formattedJobs
        .map((job) => ({
          job,
          fit: fallbackEligibilityAnalysis(seekerProfile, job),
        }))
        .sort((a, b) => b.fit.percentage - a.fit.percentage)
        .slice(0, 8);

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

  if (loadingInit) {
    return <LoadingSpinner fullScreen message="Preparing AI career tools..." />;
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-gray-50 py-6 sm:py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-green-100 text-green-800 text-xs font-semibold mb-2">
              <Sparkles size={13} />
              AI Career Studio
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">AI Job Search Tools</h1>
            <p className="text-sm sm:text-base text-gray-600 mt-1">
              Identify skill gaps against real job requirements and discover your highest-fit roles.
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
            {/* Tool Switcher Tabs */}
            <div className="flex flex-wrap gap-2 border-b border-gray-200 pb-3">
              <button
                type="button"
                onClick={() => setActiveTab('skill-gap')}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold transition-colors ${
                  activeTab === 'skill-gap'
                    ? 'bg-gray-900 text-white'
                    : 'bg-white text-gray-700 border border-gray-200 hover:border-gray-400'
                }`}
              >
                <Target size={16} />
                AI Skill Gap Analyzer
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('top-matches')}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold transition-colors ${
                  activeTab === 'top-matches'
                    ? 'bg-gray-900 text-white'
                    : 'bg-white text-gray-700 border border-gray-200 hover:border-gray-400'
                }`}
              >
                <TrendingUp size={16} />
                Candidate Fit Predictions ({topMatches.length})
              </button>
            </div>

            {activeTab === 'skill-gap' ? (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Configuration Panel */}
                <form
                  onSubmit={handleRunSkillGap}
                  className="lg:col-span-5 bg-white rounded-xl border border-gray-200 p-5 sm:p-6 space-y-5 h-fit"
                >
                  <div>
                    <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                      <SlidersHorizontal size={18} className="text-green-700" />
                      Select Target Role
                    </h2>
                    <p className="text-xs sm:text-sm text-gray-600 mt-1">
                      Compare your {profile?.skills?.length || 0} listed skills against a live job or
                      a custom job description.
                    </p>
                  </div>

                  {/* Mode Switch */}
                  <div className="grid grid-cols-2 gap-2 p-1 bg-gray-100 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setAnalysisMode('posted')}
                      className={`py-2 px-3 rounded-md text-xs sm:text-sm font-semibold transition-colors ${
                        analysisMode === 'posted'
                          ? 'bg-white text-gray-900 shadow-2xs'
                          : 'text-gray-600 hover:text-gray-900'
                      }`}
                    >
                      Active HireHive Job
                    </button>
                    <button
                      type="button"
                      onClick={() => setAnalysisMode('custom')}
                      className={`py-2 px-3 rounded-md text-xs sm:text-sm font-semibold transition-colors ${
                        analysisMode === 'custom'
                          ? 'bg-white text-gray-900 shadow-2xs'
                          : 'text-gray-600 hover:text-gray-900'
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
                          No active postings found. Switch to &ldquo;Custom Role&rdquo; to paste job
                          requirements directly.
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
                          onChange={(e) =>
                            setCustomJob((prev) => ({ ...prev, Title: e.target.value }))
                          }
                          placeholder="e.g., Full-Stack React & Node Engineer"
                          className="w-full h-11 px-3 border border-gray-300 rounded-lg text-sm focus:border-gray-900 focus:outline-none"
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
                          onChange={(e) =>
                            setCustomJob((prev) => ({ ...prev, ExperienceLevel: e.target.value }))
                          }
                          className="w-full h-11 px-3 border border-gray-300 rounded-lg text-sm bg-white focus:border-gray-900 focus:outline-none"
                        >
                          {['Entry Level', '1 Year', '2 Years', '3 Years', '5 Years', '7 Years', '10+ Years'].map(
                            (lvl) => (
                              <option key={lvl} value={lvl}>
                                {lvl}
                              </option>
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
                          onChange={(e) =>
                            setCustomJob((prev) => ({ ...prev, Requirements: e.target.value }))
                          }
                          placeholder="Paste required skills, technologies, and qualifications..."
                          className="w-full p-3 border border-gray-300 rounded-lg text-sm focus:border-gray-900 focus:outline-none resize-none"
                          required
                        />
                      </div>
                    </div>
                  )}

                  {/* User skills preview */}
                  <div className="p-3.5 bg-gray-50 rounded-lg border border-gray-200">
                    <div className="text-xs font-semibold text-gray-600 uppercase tracking-wide mb-2">
                      Your Profile Skills
                    </div>
                    {profile?.skills?.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {profile.skills.slice(0, 10).map((s) => (
                          <span
                            key={s}
                            className="px-2 py-0.5 bg-white border border-gray-200 text-gray-800 rounded text-xs"
                          >
                            {s}
                          </span>
                        ))}
                        {profile.skills.length > 10 && (
                          <span className="text-xs text-gray-500">
                            +{profile.skills.length - 10} more
                          </span>
                        )}
                      </div>
                    ) : (
                      <p className="text-xs text-amber-700">
                        No skills added yet. Add skills on your profile for more accurate matching.
                      </p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={analyzing || (analysisMode === 'posted' && activeJobs.length === 0)}
                    className="w-full h-11 bg-[#87ED82] text-gray-900 border border-gray-900 rounded-lg font-semibold text-sm hover:bg-gray-900 hover:text-white transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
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

                {/* Results Panel */}
                <div className="lg:col-span-7 bg-white rounded-xl border border-gray-200 p-5 sm:p-6">
                  {!gapResult ? (
                    <div className="h-full min-h-[20rem] flex flex-col items-center justify-center text-center px-4">
                      <div className="w-14 h-14 bg-green-50 rounded-full flex items-center justify-center mb-4">
                        <Target size={26} className="text-green-700" />
                      </div>
                      <h3 className="text-lg font-bold text-gray-900 mb-2">
                        Ready to Analyze Your Skill Fit
                      </h3>
                      <p className="text-sm text-gray-600 max-w-md">
                        Choose an active job posting or enter a custom role on the left to view your
                        match percentage, matched skills, missing gaps, and recommended next steps.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-6">
                      <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-gray-100">
                        <div>
                          <span className="text-xs font-semibold uppercase tracking-wide text-green-700">
                            Analysis Result
                          </span>
                          <h3 className="text-xl font-bold text-gray-900 mt-0.5">
                            {analyzedJobTitle}
                          </h3>
                          <p className="text-sm text-gray-600 mt-1">{gapResult.description}</p>
                        </div>
                        <div className="text-right">
                          <div className="text-3xl font-bold text-green-700">
                            {gapResult.percentage}%
                          </div>
                          <div className="text-xs font-medium text-gray-500">Match Score</div>
                        </div>
                      </div>

                      <div className="w-full bg-gray-200 rounded-full h-3 overflow-hidden">
                        <div
                          className={`h-3 rounded-full transition-all duration-700 ${
                            gapResult.percentage >= 70
                              ? 'bg-green-600'
                              : gapResult.percentage >= 45
                                ? 'bg-amber-500'
                                : 'bg-red-500'
                          }`}
                          style={{ width: `${gapResult.percentage}%` }}
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="p-4 rounded-xl bg-green-50/70 border border-green-200">
                          <h4 className="text-sm font-bold text-gray-900 mb-2.5 flex items-center gap-1.5">
                            <CheckCircle2 size={16} className="text-green-700" />
                            Matched Skills ({gapResult.matchedSkills?.length || 0})
                          </h4>
                          {gapResult.matchedSkills?.length > 0 ? (
                            <div className="flex flex-wrap gap-1.5">
                              {gapResult.matchedSkills.map((skill) => (
                                <span
                                  key={skill}
                                  className="px-2.5 py-1 rounded-md bg-white border border-green-200 text-green-900 text-xs font-medium"
                                >
                                  {skill}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <p className="text-xs text-gray-600">
                              No direct keyword matches detected yet.
                            </p>
                          )}
                        </div>

                        <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200">
                          <h4 className="text-sm font-bold text-gray-900 mb-2.5 flex items-center gap-1.5">
                            <TrendingUp size={16} className="text-amber-700" />
                            Missing Skill Gaps ({gapResult.missingSkills?.length || 0})
                          </h4>
                          {gapResult.missingSkills?.length > 0 ? (
                            <div className="flex flex-wrap gap-1.5">
                              {gapResult.missingSkills.map((skill) => (
                                <span
                                  key={skill}
                                  className="px-2.5 py-1 rounded-md bg-white border border-amber-200 text-amber-900 text-xs font-medium"
                                >
                                  {skill}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <p className="text-xs text-green-800 font-medium">
                              No major skill gaps identified for the listed requirements!
                            </p>
                          )}
                        </div>
                      </div>

                      {gapResult.skillsToImprove?.length > 0 && (
                        <div>
                          <h4 className="text-sm font-bold text-gray-900 mb-2">
                            Recommended Action Plan
                          </h4>
                          <ul className="space-y-2">
                            {gapResult.skillsToImprove.map((step, i) => (
                              <li
                                key={i}
                                className="flex items-start gap-2.5 text-sm text-gray-700 bg-gray-50 p-3 rounded-lg border border-gray-100"
                              >
                                <span className="w-5 h-5 rounded-full bg-[#87ED82] text-gray-900 text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                                  {i + 1}
                                </span>
                                <span>{step}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {gapResult.recommendation && (
                        <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 text-sm text-blue-900">
                          <strong>Career Advisor Note:</strong> {gapResult.recommendation}
                        </div>
                      )}

                      {analysisMode === 'posted' && selectedJobId && (
                        <div className="pt-2">
                          <Link
                            to={`/jobs/${selectedJobId}`}
                            className="inline-flex items-center gap-2 px-5 py-2.5 bg-gray-900 text-white rounded-lg text-sm font-semibold hover:bg-green-700 transition-colors"
                          >
                            View Job &amp; Apply
                            <ExternalLink size={15} />
                          </Link>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              /* Candidate Fit Predictions Tab */
              <div>
                {topMatches.length === 0 ? (
                  <div className="bg-white rounded-xl border border-gray-200 p-10 text-center">
                    <Briefcase size={40} className="text-gray-300 mx-auto mb-3" />
                    <h3 className="text-lg font-semibold text-gray-900 mb-1">
                      No Active Jobs to Rank Yet
                    </h3>
                    <p className="text-sm text-gray-600">
                      When employers publish active positions, your predicted fit scores will appear
                      here automatically.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {topMatches.map(({ job, fit }) => (
                      <article
                        key={job.JobID}
                        className="bg-white rounded-xl border border-gray-200 p-5 flex flex-col justify-between hover:border-green-400 hover:shadow-md transition-all"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-3 mb-3">
                            <div className="min-w-0">
                              <h3 className="text-base sm:text-lg font-bold text-gray-900 line-clamp-1">
                                {job.Title}
                              </h3>
                              <p className="text-sm text-gray-600">{job.CompanyName}</p>
                            </div>
                            <span
                              className={`px-3 py-1 rounded-full text-sm font-bold shrink-0 ${
                                fit.percentage >= 70
                                  ? 'bg-green-100 text-green-800'
                                  : fit.percentage >= 45
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-gray-100 text-gray-700'
                              }`}
                            >
                              {fit.percentage}% Fit
                            </span>
                          </div>

                          <div className="w-full bg-gray-200 rounded-full h-2 mb-3 overflow-hidden">
                            <div
                              className={`h-2 rounded-full ${
                                fit.percentage >= 70
                                  ? 'bg-green-600'
                                  : fit.percentage >= 45
                                    ? 'bg-amber-500'
                                    : 'bg-red-500'
                              }`}
                              style={{ width: `${fit.percentage}%` }}
                            />
                          </div>

                          <p className="text-xs sm:text-sm text-gray-600 mb-3">{fit.description}</p>

                          <div className="flex flex-wrap gap-1.5 mb-4">
                            {fit.matchedSkills.slice(0, 4).map((skill) => (
                              <span
                                key={skill}
                                className="px-2 py-0.5 rounded text-xs bg-green-50 text-green-800 font-medium border border-green-200"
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
                            className="flex-1 text-center px-4 py-2 bg-[#87ED82] text-gray-900 border border-gray-900 rounded-lg text-xs sm:text-sm font-semibold hover:bg-gray-900 hover:text-white transition-colors"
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
                            className="flex-1 text-center px-4 py-2 bg-white text-gray-900 border border-gray-300 rounded-lg text-xs sm:text-sm font-medium hover:border-gray-900 transition-colors"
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
          </>
        )}
      </div>
    </div>
  );
}

export default AI_Tools;
