import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  User,
  Briefcase,
  GraduationCap,
  Award,
  Mail,
  Phone,
  Calendar,
  Eye,
  ArrowLeft,
  FileText,
  Languages,
  ExternalLink,
  Sparkles,
  Loader2,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '../contexts/useAuth';
import { useToast } from '../contexts/useToast';
import { supabase, supabaseConfigError } from '../supabaseClient';
import { predictCandidateFit } from '../services/aiEligibilityService';
import {
  normalizeStringArray,
  safeExternalUrl,
  formatDate,
  calculateExperienceSummary,
} from '../utils/sanitize';
import ConfirmDialog from '../components/ConfirmDialog';
import LoadingSpinner from '../components/LoadingSpinner';

const EXPERIENCE_LEVELS = [
  '1 Year',
  '2 Years',
  '3 Years',
  '4 Years',
  '5 Years',
  '6 Years',
  '7 Years',
  '8 Years',
  '9 Years',
  '10+ Years',
];

const getStatusBadgeClass = (status) => {
  switch (status) {
    case 'Applied':
      return 'bg-blue-100 text-blue-800';
    case 'Short Listed':
      return 'bg-purple-100 text-purple-800';
    case 'Selected for Interview':
      return 'bg-green-100 text-green-800';
    case 'Rejected':
      return 'bg-red-100 text-red-800';
    default:
      return 'bg-gray-100 text-gray-800';
  }
};

function Applicants_Management() {
  const { user } = useAuth();
  const toast = useToast();

  const [employerId, setEmployerId] = useState(null);
  const [jobs, setJobs] = useState([]);
  const [selectedJobId, setSelectedJobId] = useState('');
  const [applications, setApplications] = useState([]);
  const [jobSeekers, setJobSeekers] = useState({});
  const [educations, setEducations] = useState({});
  const [experiences, setExperiences] = useState({});

  const [skillsFilter, setSkillsFilter] = useState('');
  const [experienceFilter, setExperienceFilter] = useState('');
  const [selectedProfile, setSelectedProfile] = useState(null);

  const [initLoading, setInitLoading] = useState(true);
  const [appsLoading, setAppsLoading] = useState(false);
  const [fetchError, setFetchError] = useState(null);

  const [rejectTarget, setRejectTarget] = useState(null);
  const [updatingAppId, setUpdatingAppId] = useState(null);

  // AI Candidate Fit Prediction state keyed by `${jobId}-${jobSeekerId}`
  const [fitPredictions, setFitPredictions] = useState({});
  const [fitLoading, setFitLoading] = useState({});

  // Load employer & jobs
  const loadEmployerJobs = useCallback(async () => {
    if (!user) return;
    if (!supabase) {
      setFetchError(supabaseConfigError || 'Database connection is not configured.');
      setInitLoading(false);
      return;
    }

    setInitLoading(true);
    setFetchError(null);
    try {
      const { data: emp, error: empErr } = await supabase
        .from('Employers')
        .select('EmployerID')
        .eq('User_id', user.id)
        .maybeSingle();

      if (empErr) throw empErr;
      if (!emp) {
        setEmployerId(null);
        setJobs([]);
        return;
      }

      setEmployerId(emp.EmployerID);

      const { data: jobsData, error: jobsErr } = await supabase
        .from('Jobs')
        .select('JobID, Title, Description, Requirements, ExperienceLevel, EducationReq, JobType, SalaryRange')
        .eq('EmployerID', emp.EmployerID)
        .order('PostedAt', { ascending: false });

      if (jobsErr) throw jobsErr;
      setJobs(jobsData || []);
    } catch (err) {
      console.error('Error loading employer jobs:', err);
      setFetchError('Unable to load your job postings.');
    } finally {
      setInitLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadEmployerJobs();
  }, [loadEmployerJobs]);

  const selectedJobObj = useMemo(
    () => jobs.find((j) => String(j.JobID) === String(selectedJobId)) || null,
    [jobs, selectedJobId]
  );

  // Load applications + job seeker details when selectedJobId changes
  useEffect(() => {
    if (!selectedJobId || !employerId || !supabase) {
      setApplications([]);
      setJobSeekers({});
      setEducations({});
      setExperiences({});
      return;
    }

    let active = true;

    const loadApplicationsForJob = async () => {
      setAppsLoading(true);
      try {
        const { data: appsData, error: appsErr } = await supabase
          .from('Applications')
          .select('*')
          .eq('Job_id', selectedJobId)
          .eq('Employer_id', employerId)
          .neq('Status', 'Rejected')
          .order('Applied_date', { ascending: false });

        if (appsErr) throw appsErr;
        if (!active) return;

        const list = appsData || [];
        setApplications(list);

        if (list.length === 0) {
          setJobSeekers({});
          setEducations({});
          setExperiences({});
          return;
        }

        const seekerIds = [...new Set(list.map((a) => a.Job_Seeker_id).filter(Boolean))];

        const [seekersRes, eduRes, expRes] = await Promise.all([
          supabase.from('Job_Seekers').select('*').in('id', seekerIds),
          supabase.from('Education').select('*').in('job_seeker_id', seekerIds),
          supabase.from('Work_Experience').select('*').in('job_seeker_id', seekerIds),
        ]);

        if (!active) return;
        if (seekersRes.error) throw seekersRes.error;
        if (eduRes.error) throw eduRes.error;
        if (expRes.error) throw expRes.error;

        const seekersMap = {};
        (seekersRes.data || []).forEach((s) => {
          seekersMap[s.id] = {
            ...s,
            skills: normalizeStringArray(s.skills),
            languages: normalizeStringArray(s.languages),
          };
        });
        setJobSeekers(seekersMap);

        const eduMap = {};
        (eduRes.data || []).forEach((e) => {
          if (!eduMap[e.job_seeker_id]) eduMap[e.job_seeker_id] = [];
          eduMap[e.job_seeker_id].push(e);
        });
        setEducations(eduMap);

        const expMap = {};
        (expRes.data || []).forEach((e) => {
          if (!expMap[e.job_seeker_id]) expMap[e.job_seeker_id] = [];
          expMap[e.job_seeker_id].push(e);
        });
        setExperiences(expMap);
      } catch (err) {
        console.error('Error loading applicants:', err);
        if (active) toast.error('Unable to load applicants for this position.');
      } finally {
        if (active) setAppsLoading(false);
      }
    };

    loadApplicationsForJob();
    return () => {
      active = false;
    };
  }, [selectedJobId, employerId, toast]);

  const filteredApplications = useMemo(() => {
    const skillQuery = skillsFilter.trim().toLowerCase();

    return applications.filter((app) => {
      const seeker = jobSeekers[app.Job_Seeker_id];
      if (!seeker) return false;

      if (skillQuery) {
        const skills = normalizeStringArray(seeker.skills);
        const matched = skills.some((s) => s.toLowerCase().includes(skillQuery));
        if (!matched) return false;
      }

      if (experienceFilter) {
        const { totalYears } = calculateExperienceSummary(experiences[app.Job_Seeker_id] || []);
        const filterYears = parseInt(experienceFilter, 10);
        if (experienceFilter === '10+ Years') {
          if (totalYears < 10) return false;
        } else if (Math.floor(totalYears) < filterYears) {
          return false;
        }
      }

      return true;
    });
  }, [applications, jobSeekers, experiences, skillsFilter, experienceFilter]);

  const handleStatusUpdate = async (applicationId, jobSeekerId, newStatus, message, title) => {
    if (!employerId || !supabase) return;
    setUpdatingAppId(applicationId);

    try {
      const { error: appError } = await supabase
        .from('Applications')
        .update({ Status: newStatus })
        .eq('ApplicationID', applicationId)
        .eq('Employer_id', employerId);

      if (appError) throw appError;

      const { error: notifError } = await supabase.from('Notifications').insert({
        Job_Seeker_id: jobSeekerId,
        Job_id: selectedJobId,
        Employer_id: employerId,
        Message: message,
        Viewed: false,
        Date: new Date().toISOString(),
        Title: title,
      });

      if (notifError) {
        console.error('Notification creation warning:', notifError);
      }

      if (newStatus === 'Rejected') {
        setApplications((prev) => prev.filter((a) => a.ApplicationID !== applicationId));
      } else {
        setApplications((prev) =>
          prev.map((a) => (a.ApplicationID === applicationId ? { ...a, Status: newStatus } : a))
        );
      }

      toast.success(`Application updated to "${newStatus}".`);
    } catch (err) {
      console.error('Error updating application status:', err);
      toast.error(err.message || 'Unable to update application status.');
    } finally {
      setUpdatingAppId(null);
    }
  };

  const handlePredictFit = async (jobSeeker) => {
    if (!selectedJobObj || !jobSeeker) return;
    const key = `${selectedJobObj.JobID}-${jobSeeker.id}`;
    setFitLoading((prev) => ({ ...prev, [key]: true }));

    try {
      const enrichedSeeker = {
        ...jobSeeker,
        workExperience: experiences[jobSeeker.id] || [],
        education: educations[jobSeeker.id] || [],
      };
      const prediction = await predictCandidateFit(enrichedSeeker, selectedJobObj);
      setFitPredictions((prev) => ({ ...prev, [key]: prediction }));
    } catch (err) {
      console.error('Candidate fit prediction error:', err);
      toast.error('Unable to run candidate fit prediction right now.');
    } finally {
      setFitLoading((prev) => ({ ...prev, [key]: false }));
    }
  };

  const getHighestEducation = (jobSeekerId) => {
    const list = educations[jobSeekerId] || [];
    if (list.length === 0) return 'No education listed';
    const sorted = [...list].sort(
      (a, b) => new Date(b.to || '2100-01-01') - new Date(a.to || '2100-01-01')
    );
    return sorted[0].title || 'Education listed';
  };

  if (initLoading) {
    return <LoadingSpinner fullScreen message="Loading applicants workspace..." />;
  }

  // Candidate Full Profile View
  if (selectedProfile) {
    const profileExperiences = experiences[selectedProfile.id] || [];
    const profileEducations = educations[selectedProfile.id] || [];
    const profileSkills = normalizeStringArray(selectedProfile.skills);
    const profileLanguages = normalizeStringArray(selectedProfile.languages);
    const safeCv = safeExternalUrl(selectedProfile.cv_link);
    const safeCover = safeExternalUrl(selectedProfile.cover_link);
    const fitKey = selectedJobObj ? `${selectedJobObj.JobID}-${selectedProfile.id}` : null;
    const fitResult = fitKey ? fitPredictions[fitKey] : null;

    return (
      <div className="min-h-[calc(100vh-4rem)] w-full bg-gray-50 py-6 sm:py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-5">
            <button
              type="button"
              onClick={() => setSelectedProfile(null)}
              className="inline-flex items-center gap-2 px-3.5 py-2 bg-white rounded-lg border border-gray-200 hover:border-gray-900 transition-colors text-gray-700 hover:text-gray-900 text-sm font-medium"
            >
              <ArrowLeft size={16} />
              Back to Applicants
            </button>
          </div>

          <div className="relative rounded-2xl overflow-hidden shadow-xs mb-6 border border-gray-200 bg-gray-900">
            {selectedProfile.background_photo ? (
              <img
                src={selectedProfile.background_photo}
                alt="Candidate cover"
                className="w-full h-44 sm:h-52 object-cover opacity-80"
              />
            ) : (
              <div className="w-full h-44 sm:h-52 bg-gradient-to-r from-gray-900 via-gray-800 to-green-950" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent" />
            <div className="absolute bottom-5 left-5 right-5 text-white">
              <h1 className="text-2xl sm:text-3xl font-bold">
                {selectedProfile.full_name || 'Candidate Profile'}
              </h1>
              <p className="text-sm sm:text-base text-gray-200 mt-1">
                Applicant for {selectedJobObj?.Title || 'Selected Role'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
              <section className="bg-white rounded-xl p-5 sm:p-6 border border-gray-200">
                <div className="flex flex-col sm:flex-row items-start gap-4">
                  <div className="w-16 h-16 border-2 border-[#87ED82] rounded-full overflow-hidden bg-gray-100 flex items-center justify-center shrink-0">
                    {selectedProfile.profile_photo ? (
                      <img
                        src={selectedProfile.profile_photo}
                        alt={selectedProfile.full_name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <User size={28} className="text-gray-400" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h2 className="text-xl font-bold text-gray-900 mb-2">
                      {selectedProfile.full_name || 'No Name Provided'}
                    </h2>
                    <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-gray-600 mb-4">
                      <span className="inline-flex items-center gap-1.5 break-all">
                        <Mail size={15} className="text-gray-400 shrink-0" />
                        {selectedProfile.email || 'No email provided'}
                      </span>
                      {selectedProfile.phone_number && (
                        <span className="inline-flex items-center gap-1.5">
                          <Phone size={15} className="text-gray-400 shrink-0" />
                          {selectedProfile.phone_number}
                        </span>
                      )}
                    </div>
                    <p className="text-gray-700 text-sm sm:text-base leading-relaxed border-t border-gray-100 pt-4 whitespace-pre-line">
                      {selectedProfile.professional_bio || 'No professional bio provided.'}
                    </p>
                  </div>
                </div>
              </section>

              {profileSkills.length > 0 && (
                <section className="bg-white rounded-xl p-5 sm:p-6 border border-gray-200">
                  <h2 className="text-lg font-bold text-gray-900 pb-3 mb-4 border-b border-gray-100 flex items-center gap-2">
                    <Award size={19} className="text-green-700" />
                    Skills &amp; Expertise
                  </h2>
                  <div className="flex flex-wrap gap-2">
                    {profileSkills.map((skill, idx) => (
                      <span
                        key={`${skill}-${idx}`}
                        className="bg-green-50 text-green-900 border border-green-200 px-3 py-1.5 rounded-lg text-sm font-medium"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                </section>
              )}

              {profileExperiences.length > 0 && (
                <section className="bg-white rounded-xl p-5 sm:p-6 border border-gray-200">
                  <h2 className="text-lg font-bold text-gray-900 pb-3 mb-4 border-b border-gray-100 flex items-center gap-2">
                    <Briefcase size={19} className="text-green-700" />
                    Work Experience
                  </h2>
                  <div className="space-y-5">
                    {profileExperiences.map((exp) => (
                      <div key={exp.id} className="border-l-4 border-[#87ED82] pl-4">
                        <h3 className="text-base font-semibold text-gray-900">{exp.role}</h3>
                        <p className="text-sm text-gray-600 font-medium">{exp.company}</p>
                        <p className="text-xs text-gray-500 mt-1 mb-2 flex items-center gap-1.5">
                          <Calendar size={12} />
                          {formatDate(exp.from, {}, 'Start')} &ndash;{' '}
                          {exp.to ? formatDate(exp.to) : 'Present'}
                        </p>
                        {exp.description && (
                          <p className="text-sm text-gray-700 leading-relaxed">{exp.description}</p>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {profileEducations.length > 0 && (
                <section className="bg-white rounded-xl p-5 sm:p-6 border border-gray-200">
                  <h2 className="text-lg font-bold text-gray-900 pb-3 mb-4 border-b border-gray-100 flex items-center gap-2">
                    <GraduationCap size={19} className="text-green-700" />
                    Education &amp; Qualifications
                  </h2>
                  <div className="space-y-5">
                    {profileEducations.map((edu) => (
                      <div key={edu.id} className="border-l-4 border-[#87ED82] pl-4">
                        <h3 className="text-base font-semibold text-gray-900">{edu.title}</h3>
                        <p className="text-sm text-gray-600 font-medium">{edu.university}</p>
                        <p className="text-xs text-gray-500 mt-1 mb-2 flex items-center gap-1.5">
                          <Calendar size={12} />
                          {formatDate(edu.from, {}, 'Start')} &ndash;{' '}
                          {edu.to ? formatDate(edu.to) : 'Present'}
                        </p>
                        {edu.description && (
                          <p className="text-sm text-gray-700 leading-relaxed">{edu.description}</p>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>

            <div className="space-y-6">
              {/* AI Fit Summary */}
              {selectedJobObj && (
                <section className="bg-white rounded-xl p-5 sm:p-6 border border-gray-200">
                  <h2 className="text-base font-bold text-gray-900 pb-3 mb-3 border-b border-gray-100 flex items-center gap-2">
                    <Sparkles size={17} className="text-green-700" />
                    AI Candidate Fit
                  </h2>
                  {fitResult ? (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-gray-600">Predicted Fit</span>
                        <span className="text-2xl font-bold text-green-700">
                          {fitResult.percentage}%
                        </span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2.5 overflow-hidden">
                        <div
                          className="h-2.5 bg-green-600 rounded-full"
                          style={{ width: `${fitResult.percentage}%` }}
                        />
                      </div>
                      <p className="text-xs sm:text-sm text-gray-700">{fitResult.description}</p>
                      {fitResult.matchedSkills?.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {fitResult.matchedSkills.map((s) => (
                            <span
                              key={s}
                              className="px-2 py-0.5 rounded bg-green-100 text-green-800 text-xs font-medium"
                            >
                              {s}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handlePredictFit(selectedProfile)}
                      disabled={fitLoading[fitKey]}
                      className="w-full py-2.5 px-4 bg-gray-900 text-white rounded-lg text-sm font-semibold hover:bg-green-700 transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
                    >
                      {fitLoading[fitKey] ? (
                        <>
                          <Loader2 size={15} className="animate-spin" />
                          Predicting Fit...
                        </>
                      ) : (
                        <>
                          <Sparkles size={15} />
                          Run AI Fit Prediction
                        </>
                      )}
                    </button>
                  )}
                </section>
              )}

              <section className="bg-white rounded-xl p-5 sm:p-6 border border-gray-200">
                <h2 className="text-base font-bold text-gray-900 pb-3 mb-4 border-b border-gray-100 flex items-center gap-2">
                  <Briefcase size={17} className="text-green-700" />
                  Experience Summary
                </h2>
                <div className="space-y-2.5 text-sm">
                  <div className="flex justify-between gap-2">
                    <span className="text-gray-600">Total Experience</span>
                    <span className="font-semibold text-gray-900">
                      {calculateExperienceSummary(profileExperiences).label}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-gray-600">Positions Held</span>
                    <span className="font-semibold text-gray-900">{profileExperiences.length}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-gray-600">Highest Education</span>
                    <span className="font-semibold text-gray-900 text-right">
                      {getHighestEducation(selectedProfile.id)}
                    </span>
                  </div>
                </div>
              </section>

              {profileLanguages.length > 0 && (
                <section className="bg-white rounded-xl p-5 sm:p-6 border border-gray-200">
                  <h2 className="text-base font-bold text-gray-900 pb-3 mb-3 border-b border-gray-100 flex items-center gap-2">
                    <Languages size={17} className="text-green-700" />
                    Languages
                  </h2>
                  <div className="flex flex-wrap gap-2">
                    {profileLanguages.map((lang, idx) => (
                      <span
                        key={`${lang}-${idx}`}
                        className="px-3 py-1.5 rounded-lg bg-gray-50 border border-gray-200 text-sm font-medium text-gray-800"
                      >
                        {lang}
                      </span>
                    ))}
                  </div>
                </section>
              )}

              <section className="bg-white rounded-xl p-5 sm:p-6 border border-gray-200">
                <h2 className="text-base font-bold text-gray-900 pb-3 mb-3 border-b border-gray-100 flex items-center gap-2">
                  <FileText size={17} className="text-green-700" />
                  Documents
                </h2>
                <div className="space-y-2.5">
                  {safeCv && (
                    <a
                      href={safeCv}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border border-gray-200 hover:border-green-400 transition-colors"
                    >
                      <span className="text-sm font-medium text-gray-900">Curriculum Vitae</span>
                      <ExternalLink size={15} className="text-green-700" />
                    </a>
                  )}
                  {safeCover && (
                    <a
                      href={safeCover}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border border-gray-200 hover:border-green-400 transition-colors"
                    >
                      <span className="text-sm font-medium text-gray-900">Cover Letter</span>
                      <ExternalLink size={15} className="text-green-700" />
                    </a>
                  )}
                  {!safeCv && !safeCover && (
                    <p className="text-sm text-gray-500">No documents attached.</p>
                  )}
                </div>
              </section>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-gray-50 py-6 sm:py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">Applicants Management</h1>
          <p className="text-sm sm:text-base text-gray-600 mt-1">
            Review applicants, run AI candidate fit predictions, shortlist talent, and send
            interview invitations.
          </p>
        </div>

        {fetchError ? (
          <div className="bg-white rounded-xl border border-red-200 p-8 text-center">
            <AlertCircle size={36} className="text-red-500 mx-auto mb-3" />
            <p className="text-sm text-gray-700 mb-4">{fetchError}</p>
            <button
              type="button"
              onClick={loadEmployerJobs}
              className="inline-flex items-center gap-2 px-4 py-2 bg-gray-900 text-white rounded-lg text-sm font-medium"
            >
              <RefreshCw size={15} />
              Retry
            </button>
          </div>
        ) : (
          <>
            {/* Job Selector */}
            <div className="bg-white rounded-xl p-5 sm:p-6 border border-gray-200 shadow-2xs">
              <label htmlFor="select-job-posting" className="block text-sm font-semibold text-gray-900 mb-2">
                Select a Job Posting
              </label>
              <select
                id="select-job-posting"
                value={selectedJobId}
                onChange={(e) => setSelectedJobId(e.target.value)}
                className="w-full h-11 px-3 border border-gray-300 rounded-lg text-sm bg-white focus:border-gray-900 focus:outline-none"
              >
                <option value="">Choose a job posting...</option>
                {jobs.map((job) => (
                  <option key={job.JobID} value={job.JobID}>
                    {job.Title}
                  </option>
                ))}
              </select>
            </div>

            {selectedJobId ? (
              <>
                {/* Filters */}
                <div className="bg-white rounded-xl p-5 border border-gray-200 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="applicant-skill-filter" className="block text-xs font-semibold uppercase tracking-wide text-gray-600 mb-1.5">
                      Filter by Skill
                    </label>
                    <input
                      id="applicant-skill-filter"
                      type="text"
                      placeholder="e.g., React, Python, SQL..."
                      value={skillsFilter}
                      onChange={(e) => setSkillsFilter(e.target.value)}
                      className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm focus:border-gray-900 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="applicant-exp-filter" className="block text-xs font-semibold uppercase tracking-wide text-gray-600 mb-1.5">
                      Minimum Experience
                    </label>
                    <select
                      id="applicant-exp-filter"
                      value={experienceFilter}
                      onChange={(e) => setExperienceFilter(e.target.value)}
                      className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm bg-white focus:border-gray-900 focus:outline-none"
                    >
                      <option value="">All Experience Levels</option>
                      {EXPERIENCE_LEVELS.map((level) => (
                        <option key={level} value={level}>
                          {level}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Applicants List */}
                <div className="bg-white rounded-xl p-5 sm:p-6 border border-gray-200">
                  <h2 className="text-lg font-bold text-gray-900 mb-4">
                    Applicants ({filteredApplications.length})
                  </h2>

                  {appsLoading ? (
                    <LoadingSpinner message="Loading applicants..." />
                  ) : filteredApplications.length === 0 ? (
                    <div className="text-center py-10 text-sm text-gray-500">
                      {applications.length === 0
                        ? 'No active applications found for this job posting.'
                        : 'No applicants match your current skill or experience filters.'}
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {filteredApplications.map((application) => {
                        const jobSeeker = jobSeekers[application.Job_Seeker_id];
                        if (!jobSeeker) return null;

                        const skills = normalizeStringArray(jobSeeker.skills);
                        const expLabel = calculateExperienceSummary(
                          experiences[jobSeeker.id] || []
                        ).label;
                        const fitKey = `${selectedJobId}-${jobSeeker.id}`;
                        const fit = fitPredictions[fitKey];
                        const isBusy = updatingAppId === application.ApplicationID;

                        return (
                          <article
                            key={application.ApplicationID}
                            className="border border-gray-200 rounded-xl p-5 hover:border-green-400 transition-colors"
                          >
                            <div className="flex flex-col lg:flex-row gap-5">
                              {/* Candidate Info */}
                              <div className="flex items-start gap-4 flex-1 min-w-0">
                                <div className="w-14 h-14 rounded-full overflow-hidden border-2 border-[#87ED82] bg-gray-100 flex items-center justify-center shrink-0">
                                  {jobSeeker.profile_photo ? (
                                    <img
                                      src={jobSeeker.profile_photo}
                                      alt={jobSeeker.full_name}
                                      className="w-full h-full object-cover"
                                    />
                                  ) : (
                                    <User size={24} className="text-gray-400" />
                                  )}
                                </div>

                                <div className="flex-1 min-w-0">
                                  <div className="flex flex-wrap items-center gap-2 mb-1.5">
                                    <h3 className="text-base sm:text-lg font-bold text-gray-900">
                                      {jobSeeker.full_name}
                                    </h3>
                                    <span
                                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${getStatusBadgeClass(application.Status)}`}
                                    >
                                      {application.Status}
                                    </span>
                                    {fit && (
                                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#87ED82]/40 text-gray-900 border border-green-400">
                                        <Sparkles size={12} />
                                        {fit.percentage}% AI Fit
                                      </span>
                                    )}
                                  </div>

                                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs sm:text-sm text-gray-600 mb-3">
                                    <span className="inline-flex items-center gap-1">
                                      <Briefcase size={14} className="text-gray-400" />
                                      {expLabel}
                                    </span>
                                    <span className="inline-flex items-center gap-1">
                                      <GraduationCap size={14} className="text-gray-400" />
                                      {getHighestEducation(jobSeeker.id)}
                                    </span>
                                  </div>

                                  {skills.length > 0 && (
                                    <div className="flex flex-wrap gap-1.5 mb-2.5">
                                      {skills.slice(0, 6).map((skill, idx) => (
                                        <span
                                          key={`${skill}-${idx}`}
                                          className="bg-green-50 text-green-800 border border-green-200 px-2 py-0.5 rounded text-xs font-medium"
                                        >
                                          {skill}
                                        </span>
                                      ))}
                                      {skills.length > 6 && (
                                        <span className="text-xs text-gray-500 self-center">
                                          +{skills.length - 6} more
                                        </span>
                                      )}
                                    </div>
                                  )}

                                  {jobSeeker.professional_bio && (
                                    <p className="text-gray-600 text-xs sm:text-sm line-clamp-2">
                                      {jobSeeker.professional_bio}
                                    </p>
                                  )}

                                  {fit && (
                                    <div className="mt-3 p-3 rounded-lg bg-green-50/70 border border-green-200 text-xs text-gray-700">
                                      <strong>AI Fit Insight:</strong> {fit.description}
                                    </div>
                                  )}
                                </div>
                              </div>

                              {/* Actions */}
                              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-1 gap-2 lg:w-44 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => setSelectedProfile(jobSeeker)}
                                  className="inline-flex items-center justify-center gap-1.5 bg-[#87ED82] text-gray-900 px-3 py-2 rounded-lg border border-gray-900 hover:bg-gray-900 hover:text-white transition-colors text-xs sm:text-sm font-semibold"
                                >
                                  <Eye size={15} />
                                  View Profile
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handlePredictFit(jobSeeker)}
                                  disabled={fitLoading[fitKey]}
                                  className="inline-flex items-center justify-center gap-1.5 bg-gray-900 text-white px-3 py-2 rounded-lg hover:bg-green-700 transition-colors text-xs sm:text-sm font-medium disabled:opacity-60"
                                >
                                  {fitLoading[fitKey] ? (
                                    <Loader2 size={14} className="animate-spin" />
                                  ) : (
                                    <Sparkles size={14} />
                                  )}
                                  AI Fit Score
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleStatusUpdate(
                                      application.ApplicationID,
                                      jobSeeker.id,
                                      'Short Listed',
                                      'Congratulations! Your application has been shortlisted for further consideration.',
                                      'Application Shortlisted'
                                    )
                                  }
                                  disabled={isBusy || application.Status === 'Short Listed'}
                                  className="inline-flex items-center justify-center bg-purple-600 text-white px-3 py-2 rounded-lg hover:bg-purple-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors text-xs sm:text-sm font-medium"
                                >
                                  Shortlist
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleStatusUpdate(
                                      application.ApplicationID,
                                      jobSeeker.id,
                                      'Selected for Interview',
                                      'Congratulations! You have been selected for an interview. We will contact you soon with details.',
                                      'Interview Invitation'
                                    )
                                  }
                                  disabled={
                                    isBusy || application.Status === 'Selected for Interview'
                                  }
                                  className="inline-flex items-center justify-center bg-green-700 text-white px-3 py-2 rounded-lg hover:bg-green-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors text-xs sm:text-sm font-medium"
                                >
                                  Invite
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setRejectTarget({
                                      applicationId: application.ApplicationID,
                                      jobSeekerId: jobSeeker.id,
                                      name: jobSeeker.full_name,
                                    })
                                  }
                                  disabled={isBusy}
                                  className="col-span-2 sm:col-span-4 lg:col-span-1 inline-flex items-center justify-center bg-red-600 text-white px-3 py-2 rounded-lg hover:bg-red-700 disabled:opacity-40 transition-colors text-xs sm:text-sm font-medium"
                                >
                                  Reject
                                </button>
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="bg-white rounded-xl p-10 border border-gray-200 text-center">
                <Briefcase size={38} className="mx-auto mb-3 text-gray-300" />
                <p className="text-gray-700 font-medium text-base">
                  Select a job posting to review applicants
                </p>
                <p className="text-gray-500 text-sm mt-1">
                  {jobs.length === 0
                    ? 'You have not posted any jobs yet.'
                    : 'Choose one of your job openings from the dropdown above.'}
                </p>
              </div>
            )}
          </>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(rejectTarget)}
        title="Reject Applicant"
        message={
          rejectTarget ? (
            <>
              Are you sure you want to reject{' '}
              <strong className="text-gray-900">{rejectTarget.name || 'this applicant'}</strong>?
              They will receive a status update notification.
            </>
          ) : (
            ''
          )
        }
        confirmLabel="Yes, Reject"
        loading={updatingAppId === rejectTarget?.applicationId}
        onConfirm={async () => {
          if (!rejectTarget) return;
          const target = rejectTarget;
          setRejectTarget(null);
          await handleStatusUpdate(
            target.applicationId,
            target.jobSeekerId,
            'Rejected',
            'Thank you for your application. Unfortunately, we have decided to move forward with other candidates at this time.',
            'Application Status Update'
          );
        }}
        onCancel={() => setRejectTarget(null)}
      />
    </div>
  );
}

export default Applicants_Management;
