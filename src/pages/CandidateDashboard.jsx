import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Briefcase,
  Bookmark,
  Bell,
  Sparkles,
  CheckCircle2,
  TrendingUp,
  ArrowRight,
  Clock,
  FileText,
  UserCheck,
  AlertCircle,
  RefreshCw,
  Trash2,
  Target,
} from 'lucide-react';
import { useAuth } from '../contexts/useAuth';
import { useToast } from '../contexts/useToast';
import { isAppwriteConfigured, appwriteConfigError } from '../lib/appwrite';
import {
  getJobSeekerFullProfile,
  listApplicationsByJobSeeker,
  listActiveJobsWithEmployers,
  listSavedJobsByUser,
  unsaveJobForUser,
  listNotificationsForUser,
  calculateProfileCompletion,
  subscribeToApplications,
  subscribeToNotifications,
} from '../services/appwriteDb';
import { fallbackEligibilityAnalysis } from '../services/aiEligibilityService';
import { formatDate } from '../utils/sanitize';
import LoadingSpinner from '../components/LoadingSpinner';

const STATUS_STYLE = {
  Applied: 'bg-blue-50 text-blue-800 border-blue-200',
  'Under Review': 'bg-indigo-50 text-indigo-800 border-indigo-200',
  'Short Listed': 'bg-purple-50 text-purple-800 border-purple-200',
  'Selected for Interview': 'bg-[#EDF7F2] text-[#2D8A68] border-[#BCE0D0]',
  Offered: 'bg-emerald-100 text-emerald-900 border-emerald-300',
  Rejected: 'bg-red-50 text-red-800 border-red-200',
  Withdrawn: 'bg-gray-100 text-gray-700 border-gray-200',
};

function CandidateDashboard() {
  const { user } = useAuth();
  const toast = useToast();

  const [profile, setProfile] = useState(null);
  const [applications, setApplications] = useState([]);
  const [jobsMap, setJobsMap] = useState({});
  const [employersMap, setEmployersMap] = useState({});
  const [activeJobs, setActiveJobs] = useState([]);
  const [savedJobs, setSavedJobs] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadDashboard = useCallback(async () => {
    if (!user) return;
    if (!isAppwriteConfigured) {
      setError(appwriteConfigError || 'Appwrite is not configured.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const fullProfile = await getJobSeekerFullProfile(user.id);
      setProfile(fullProfile);

      const [jobsList, savedList, appsResult, notifsList] = await Promise.all([
        listActiveJobsWithEmployers(50),
        listSavedJobsByUser(user.id).catch(() => []),
        fullProfile
          ? listApplicationsByJobSeeker(fullProfile.id)
          : Promise.resolve({ applications: [], jobsMap: {}, employersMap: {} }),
        listNotificationsForUser(user.id, 'jobseeker', fullProfile?.id).catch(() => []),
      ]);

      setActiveJobs(jobsList);
      setSavedJobs(savedList);
      setApplications(appsResult.applications || []);
      setJobsMap(appsResult.jobsMap || {});
      setEmployersMap(appsResult.employersMap || {});
      setNotifications(notifsList || []);
    } catch (err) {
      console.error('Candidate dashboard load error:', err);
      setError('Unable to load your dashboard right now.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  // Live Realtime updates for application status changes & notifications
  useEffect(() => {
    if (!user || !isAppwriteConfigured) return undefined;
    const unsubApps = subscribeToApplications(() => loadDashboard());
    const unsubNotifs = subscribeToNotifications(() => loadDashboard());
    return () => {
      unsubApps();
      unsubNotifs();
    };
  }, [user, loadDashboard]);

  const completion = useMemo(() => calculateProfileCompletion(profile), [profile]);

  const recommendedJobs = useMemo(() => {
    if (!profile || activeJobs.length === 0) return [];
    const appliedIds = new Set(
      applications.filter((a) => a.Status !== 'Withdrawn').map((a) => String(a.Job_id))
    );
    return activeJobs
      .filter((job) => !appliedIds.has(String(job.JobID)))
      .map((job) => ({
        job,
        fit: fallbackEligibilityAnalysis(profile, job),
      }))
      .sort((a, b) => b.fit.percentage - a.fit.percentage)
      .slice(0, 4);
  }, [profile, activeJobs, applications]);

  const savedJobDetails = useMemo(() => {
    const jobLookup = new Map(activeJobs.map((j) => [String(j.JobID), j]));
    return savedJobs
      .map((entry) => ({
        ...entry,
        job: jobLookup.get(String(entry.jobId)) || jobsMap[entry.jobId] || null,
      }))
      .filter((entry) => Boolean(entry.job));
  }, [savedJobs, activeJobs, jobsMap]);

  const skillRecommendations = useMemo(() => {
    const gapCounts = new Map();
    recommendedJobs.forEach(({ fit }) => {
      (fit.missingSkills || []).forEach((skill) => {
        gapCounts.set(skill, (gapCounts.get(skill) || 0) + 1);
      });
    });
    return [...gapCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([skill, count]) => ({ skill, count }));
  }, [recommendedJobs]);

  const handleUnsave = async (jobId) => {
    try {
      await unsaveJobForUser(user.id, jobId);
      setSavedJobs((prev) => prev.filter((s) => String(s.jobId) !== String(jobId)));
      toast.success('Removed from saved jobs.');
    } catch {
      toast.error('Unable to update saved jobs.');
    }
  };

  if (loading) {
    return <LoadingSpinner fullScreen message="Loading your candidate dashboard..." />;
  }

  const activeAppsCount = applications.filter((a) => a.Status !== 'Withdrawn').length;
  const interviewOrOfferCount = applications.filter((a) =>
    ['Short Listed', 'Selected for Interview', 'Offered'].includes(a.Status)
  ).length;
  const unreadNotifsCount = notifications.filter((n) => !n.Viewed).length;

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F8F9FA] py-6 sm:py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">
              Welcome back, {profile?.full_name || user?.full_name || 'Candidate'}
            </h1>
            <p className="text-sm sm:text-base text-gray-600 mt-1">
              Track your applications, saved roles, profile strength, and explainable AI matches.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to="/ai-tools"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-white text-[#2D8A68] border border-[#2D8A68]/60 rounded-lg text-sm font-semibold hover:bg-[#EDF7F2] transition-colors"
            >
              <Sparkles size={15} />
              AI Career Studio
            </Link>
            <Link
              to="/jobs"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#2D8A68] text-white rounded-lg text-sm font-semibold hover:bg-[#237154] transition-colors"
            >
              <Briefcase size={15} />
              Explore Jobs
            </Link>
          </div>
        </div>

        {error ? (
          <div className="bg-white rounded-xl border border-red-200 p-8 text-center">
            <AlertCircle size={36} className="text-red-500 mx-auto mb-3" />
            <p className="text-sm text-gray-700 mb-4">{error}</p>
            <button
              type="button"
              onClick={loadDashboard}
              className="inline-flex items-center gap-2 px-4 py-2 bg-gray-900 text-white rounded-lg text-sm font-medium"
            >
              <RefreshCw size={15} />
              Retry
            </button>
          </div>
        ) : (
          <>
            {/* KPI Row */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white rounded-xl border border-gray-200 p-5">
                <div className="flex items-center justify-between mb-3">
                  <span className="p-2 rounded-lg bg-[#EDF7F2] text-[#2D8A68]">
                    <UserCheck size={18} />
                  </span>
                  <span className="text-xs font-semibold text-[#2D8A68]">{completion.percentage}%</span>
                </div>
                <div className="w-full bg-gray-200 h-2 rounded-full overflow-hidden mb-2">
                  <div
                    className="h-2 bg-[#2D8A68] rounded-full transition-all"
                    style={{ width: `${completion.percentage}%` }}
                  />
                </div>
                <p className="text-xs sm:text-sm text-gray-600 font-medium">Profile Completion</p>
              </div>

              <Link
                to="/my-applications"
                className="bg-white rounded-xl border border-gray-200 p-5 hover:border-[#2D8A68]/50 transition-colors"
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="p-2 rounded-lg bg-blue-50 text-[#2B80E3]">
                    <FileText size={18} />
                  </span>
                  <span className="text-xs font-medium text-gray-500">{interviewOrOfferCount} advancing</span>
                </div>
                <div className="text-2xl font-bold text-gray-900">{activeAppsCount}</div>
                <p className="text-xs sm:text-sm text-gray-600 font-medium mt-0.5">Active Applications</p>
              </Link>

              <div className="bg-white rounded-xl border border-gray-200 p-5">
                <div className="flex items-center justify-between mb-3">
                  <span className="p-2 rounded-lg bg-rose-50 text-[#E11D48]">
                    <Bookmark size={18} />
                  </span>
                  <span className="text-xs font-medium text-gray-500">Synced</span>
                </div>
                <div className="text-2xl font-bold text-gray-900">{savedJobDetails.length}</div>
                <p className="text-xs sm:text-sm text-gray-600 font-medium mt-0.5">Saved Jobs</p>
              </div>

              <Link
                to="/jobseeker-notifications"
                className="bg-white rounded-xl border border-gray-200 p-5 hover:border-[#2D8A68]/50 transition-colors"
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="p-2 rounded-lg bg-amber-50 text-amber-700">
                    <Bell size={18} />
                  </span>
                  <span className="text-xs font-medium text-gray-500">{notifications.length} total</span>
                </div>
                <div className="text-2xl font-bold text-gray-900">{unreadNotifsCount}</div>
                <p className="text-xs sm:text-sm text-gray-600 font-medium mt-0.5">Unread Notifications</p>
              </Link>
            </div>

            {/* Profile Completion Prompt when < 100% */}
            {completion.percentage < 100 && (
              <div className="bg-white rounded-xl border border-[#BCE0D0] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-sm font-bold text-gray-900">
                    Boost your AI match accuracy ({completion.percentage}% complete)
                  </h2>
                  <p className="text-xs sm:text-sm text-gray-600 mt-1">
                    Add missing details: {completion.missing.slice(0, 4).join(', ')}
                    {completion.missing.length > 4 ? ` (+${completion.missing.length - 4} more)` : ''}.
                  </p>
                </div>
                <Link
                  to="/custom-profile"
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#2D8A68] text-white rounded-lg text-xs sm:text-sm font-semibold hover:bg-[#237154] shrink-0"
                >
                  Complete Profile
                  <ArrowRight size={14} />
                </Link>
              </div>
            )}

            {/* Main 2-Column Dashboard Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left 8 cols: Recommended Jobs + Recent Applications */}
              <div className="lg:col-span-8 space-y-6">
                {/* AI Recommended Jobs */}
                <section className="bg-white rounded-xl border border-gray-200 p-5 sm:p-6">
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <div>
                      <h2 className="text-base sm:text-lg font-bold text-gray-900 flex items-center gap-2">
                        <Sparkles size={18} className="text-[#2D8A68]" />
                        Recommended For You
                      </h2>
                      <p className="text-xs text-gray-500 mt-0.5">
                        Ranked by transparent skills, experience, education, and preference scoring.
                      </p>
                    </div>
                    <Link
                      to="/ai-tools"
                      className="text-xs font-semibold text-[#2D8A68] hover:underline shrink-0"
                    >
                      See All Matches
                    </Link>
                  </div>

                  {recommendedJobs.length === 0 ? (
                    <p className="text-sm text-gray-500 py-6 text-center">
                      No unapplied active openings to recommend right now.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {recommendedJobs.map(({ job, fit }) => (
                        <article
                          key={job.JobID}
                          className="p-4 rounded-xl border border-gray-200 hover:border-[#2D8A68]/60 transition-colors flex flex-col justify-between"
                        >
                          <div>
                            <div className="flex items-start justify-between gap-2 mb-2">
                              <div className="min-w-0">
                                <h3 className="text-sm font-bold text-gray-900 truncate">{job.Title}</h3>
                                <p className="text-xs text-[#2B80E3] font-medium truncate">{job.CompanyName}</p>
                              </div>
                              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#EDF7F2] text-[#2D8A68] shrink-0">
                                {fit.percentage}% Fit
                              </span>
                            </div>
                            <p className="text-xs text-gray-600 mb-3 line-clamp-2">{fit.description}</p>
                            <div className="flex flex-wrap gap-1 mb-3">
                              {fit.matchedSkills.slice(0, 3).map((s) => (
                                <span
                                  key={s}
                                  className="px-2 py-0.5 text-[11px] rounded bg-[#EDF7F2] text-[#2D8A68] font-medium"
                                >
                                  {s}
                                </span>
                              ))}
                              {fit.missingSkills.slice(0, 2).map((s) => (
                                <span
                                  key={s}
                                  className="px-2 py-0.5 text-[11px] rounded bg-amber-50 text-amber-800"
                                >
                                  Gap: {s}
                                </span>
                              ))}
                            </div>
                          </div>
                          <div className="flex items-center justify-between pt-2.5 border-t border-gray-100 text-xs">
                            <span className="text-gray-500 truncate">{job.WorkType} · {job.JobType}</span>
                            <Link
                              to={`/jobs/${job.JobID}`}
                              className="font-semibold text-[#2D8A68] hover:underline shrink-0"
                            >
                              View &amp; Apply →
                            </Link>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </section>

                {/* Recent Applications */}
                <section className="bg-white rounded-xl border border-gray-200 p-5 sm:p-6">
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <h2 className="text-base sm:text-lg font-bold text-gray-900 flex items-center gap-2">
                      <Clock size={18} className="text-[#2D8A68]" />
                      Recent Applications
                    </h2>
                    <Link
                      to="/my-applications"
                      className="text-xs font-semibold text-[#2D8A68] hover:underline"
                    >
                      Manage All ({applications.length})
                    </Link>
                  </div>

                  {applications.length === 0 ? (
                    <div className="text-center py-6">
                      <p className="text-sm text-gray-500 mb-3">You haven&apos;t submitted any applications yet.</p>
                      <Link
                        to="/jobs"
                        className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#2D8A68] text-white rounded-lg text-xs font-semibold hover:bg-[#237154]"
                      >
                        Browse Active Jobs
                      </Link>
                    </div>
                  ) : (
                    <div className="divide-y divide-gray-100">
                      {applications.slice(0, 5).map((app) => {
                        const job = jobsMap[app.Job_id];
                        const emp = employersMap[app.Employer_id];
                        const badgeClass =
                          STATUS_STYLE[app.Status] || 'bg-gray-100 text-gray-800 border-gray-200';
                        return (
                          <div
                            key={app.ApplicationID}
                            className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <Link
                                to={`/jobs/${app.Job_id}`}
                                className="text-sm font-semibold text-gray-900 hover:text-[#2D8A68] truncate block"
                              >
                                {job?.Title || 'Job Posting'}
                              </Link>
                              <p className="text-xs text-gray-500">
                                {emp?.CompanyName || 'Employer'} · Applied {formatDate(app.Applied_date)}
                              </p>
                            </div>
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold border self-start sm:self-auto shrink-0 ${badgeClass}`}
                            >
                              <CheckCircle2 size={12} />
                              {app.Status}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              </div>

              {/* Right 4 cols: Saved Jobs + Skill Priorities + Recent Notifications */}
              <div className="lg:col-span-4 space-y-6">
                {/* Saved Jobs */}
                <section className="bg-white rounded-xl border border-gray-200 p-5">
                  <div className="flex items-center justify-between mb-3">
                    <h2 className="text-base font-bold text-gray-900 flex items-center gap-2">
                      <Bookmark size={17} className="text-[#E11D48]" />
                      Saved Jobs ({savedJobDetails.length})
                    </h2>
                    <Link to="/jobs" className="text-xs font-semibold text-[#2D8A68] hover:underline">
                      Find More
                    </Link>
                  </div>
                  {savedJobDetails.length === 0 ? (
                    <p className="text-xs text-gray-500 py-4 text-center">
                      Heart any job in Find Jobs to sync it to your Appwrite account.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {savedJobDetails.slice(0, 5).map(({ jobId, job }) => (
                        <div
                          key={jobId}
                          className="p-3 rounded-lg bg-gray-50 border border-gray-100 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <Link
                              to={`/jobs/${job.JobID}`}
                              className="text-xs font-semibold text-gray-900 hover:text-[#2D8A68] truncate block"
                            >
                              {job.Title}
                            </Link>
                            <p className="text-[11px] text-gray-500 truncate">{job.CompanyName}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleUnsave(job.JobID)}
                            aria-label={`Remove ${job.Title} from saved jobs`}
                            className="p-1.5 text-gray-400 hover:text-red-600 rounded-md hover:bg-red-50 shrink-0"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {/* Skill Development Priorities */}
                <section className="bg-white rounded-xl border border-gray-200 p-5">
                  <div className="flex items-center justify-between mb-3">
                    <h2 className="text-base font-bold text-gray-900 flex items-center gap-2">
                      <Target size={17} className="text-[#2D8A68]" />
                      Top Skills to Learn
                    </h2>
                    <Link to="/ai-tools" className="text-xs font-semibold text-[#2D8A68] hover:underline">
                      Deep Dive
                    </Link>
                  </div>
                  {skillRecommendations.length === 0 ? (
                    <p className="text-xs text-gray-500">
                      Run the AI Skill Gap Analyzer to inspect targeted learning priorities.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {skillRecommendations.map(({ skill, count }) => (
                        <div
                          key={skill}
                          className="flex items-center justify-between px-3 py-2 rounded-lg bg-amber-50/70 border border-amber-200/70 text-xs"
                        >
                          <span className="font-semibold text-gray-900">{skill}</span>
                          <span className="text-amber-800 font-medium inline-flex items-center gap-1">
                            <TrendingUp size={12} />
                            In {count} top {count === 1 ? 'role' : 'roles'}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {/* Recent Notifications */}
                <section className="bg-white rounded-xl border border-gray-200 p-5">
                  <div className="flex items-center justify-between mb-3">
                    <h2 className="text-base font-bold text-gray-900 flex items-center gap-2">
                      <Bell size={17} className="text-[#2D8A68]" />
                      Recent Activity
                    </h2>
                    <Link
                      to="/jobseeker-notifications"
                      className="text-xs font-semibold text-[#2D8A68] hover:underline"
                    >
                      Inbox
                    </Link>
                  </div>
                  {notifications.length === 0 ? (
                    <p className="text-xs text-gray-500 py-3 text-center">No recent activity yet.</p>
                  ) : (
                    <div className="space-y-2.5">
                      {notifications.slice(0, 4).map((n) => (
                        <div
                          key={n.NotificationID}
                          className={`p-3 rounded-lg border text-xs ${
                            n.Viewed
                              ? 'bg-gray-50 border-gray-100'
                              : 'bg-[#EDF7F2]/60 border-[#BCE0D0]'
                          }`}
                        >
                          <div className="font-semibold text-gray-900">{n.Title}</div>
                          <p className="text-gray-600 line-clamp-2 mt-0.5">{n.Message}</p>
                          <div className="text-[11px] text-gray-400 mt-1">{formatDate(n.Date)}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default CandidateDashboard;

