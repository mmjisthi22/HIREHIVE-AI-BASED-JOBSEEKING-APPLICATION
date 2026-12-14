import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  MapPin,
  Globe,
  Calendar,
  Clock,
  DollarSign,
  User,
  BookOpen,
  Award,
  GraduationCap,
  ExternalLink,
  Building2,
  UserCheck,
  Loader2,
  TrendingUp,
  Target,
  CheckCircle2,
  AlertCircle,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../contexts/useAuth';
import { useToast } from '../contexts/useToast';
import { isAppwriteConfigured, appwriteConfigError } from '../lib/appwrite';
import {
  getJobWithEmployer,
  getJobSeekerByUserId,
  checkHasApplied,
  submitJobApplication,
} from '../services/appwriteDb';
import { checkEligibilityWithAI, fetchJobSeekerData } from '../services/aiEligibilityService';
import { sanitizeHtml, safeExternalUrl, formatDate } from '../utils/sanitize';
import LoadingSpinner from '../components/LoadingSpinner';

const EligibilityProgressBar = ({ result }) => {
  const { percentage, description, matchedSkills, missingSkills, strengths, skillsToImprove, recommendation } = result;

  const getProgressColor = (percent) => {
    if (percent >= 80) return 'bg-[#2D8A68]';
    if (percent >= 60) return 'bg-[#3BA27B]';
    if (percent >= 40) return 'bg-amber-500';
    return 'bg-red-500';
  };

  const getTextColor = (percent) => {
    if (percent >= 80) return 'text-[#2D8A68]';
    if (percent >= 60) return 'text-[#2D8A68]';
    if (percent >= 40) return 'text-amber-700';
    return 'text-red-700';
  };

  const getMatchLevel = (percent) => {
    if (percent >= 80) return 'Excellent Match';
    if (percent >= 60) return 'Good Match';
    if (percent >= 40) return 'Moderate Match';
    return 'Developing Match';
  };

  return (
    <div className="bg-white rounded-xl p-5 sm:p-6 border border-[#BCE0D0] shadow-xs space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-[#EDF7F2] rounded-lg shrink-0">
            <Sparkles size={20} className="text-[#2D8A68]" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-bold text-gray-900">AI Eligibility Analysis</h3>
            <p className="text-xs text-gray-500">Personalized profile &amp; skill-gap assessment</p>
          </div>
        </div>
        <div className="text-right shrink-0">
          <div className={`text-2xl font-bold ${getTextColor(percentage)}`}>{percentage}%</div>
          <div className="text-xs font-semibold text-gray-600">{getMatchLevel(percentage)}</div>
        </div>
      </div>

      <div>
        <div className="flex justify-between items-center mb-1.5 text-xs font-medium text-gray-700">
          <span>Overall Fit Score</span>
          <span>{percentage}%</span>
        </div>
        <div className="w-full bg-gray-200 rounded-full h-2.5 overflow-hidden">
          <div
            className={`h-2.5 rounded-full transition-all duration-700 ${getProgressColor(percentage)}`}
            style={{ width: `${percentage}%` }}
          />
        </div>
      </div>

      <div className="p-3.5 bg-[#EDF7F2] rounded-lg border border-[#BCE0D0] flex items-start gap-2.5">
        <Target size={17} className="text-[#2D8A68] mt-0.5 shrink-0" />
        <div>
          <h4 className="text-sm font-semibold text-gray-900 mb-0.5">Assessment</h4>
          <p className="text-xs sm:text-sm text-gray-700 leading-relaxed">{description}</p>
        </div>
      </div>

      {matchedSkills?.length > 0 && (
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wide text-gray-600 mb-2">
            Matched Skills
          </h4>
          <div className="flex flex-wrap gap-1.5">
            {matchedSkills.map((skill) => (
              <span
                key={skill}
                className="px-2.5 py-1 rounded-md text-xs font-medium bg-[#EDF7F2] text-[#2D8A68]"
              >
                {skill}
              </span>
            ))}
          </div>
        </div>
      )}

      {missingSkills?.length > 0 && (
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wide text-gray-600 mb-2">
            Skill Gaps Identified
          </h4>
          <div className="flex flex-wrap gap-1.5">
            {missingSkills.map((skill) => (
              <span
                key={skill}
                className="px-2.5 py-1 rounded-md text-xs font-medium bg-amber-100 text-amber-800"
              >
                {skill}
              </span>
            ))}
          </div>
        </div>
      )}

      {strengths?.length > 0 && (
        <div>
          <h4 className="text-sm font-semibold text-gray-900 mb-2 flex items-center gap-1.5">
            <CheckCircle2 size={15} className="text-green-600" />
            Your Strengths
          </h4>
          <ul className="space-y-1.5">
            {strengths.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2 text-xs sm:text-sm text-gray-700">
                <span className="w-1.5 h-1.5 bg-green-600 rounded-full mt-2 shrink-0" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {skillsToImprove?.length > 0 && (
        <div>
          <h4 className="text-sm font-semibold text-gray-900 mb-2 flex items-center gap-1.5">
            <TrendingUp size={15} className="text-blue-600" />
            Areas to Strengthen
          </h4>
          <ul className="space-y-1.5">
            {skillsToImprove.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2 text-xs sm:text-sm text-gray-700">
                <span className="w-1.5 h-1.5 bg-blue-600 rounded-full mt-2 shrink-0" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {recommendation && (
        <div className="p-3.5 bg-blue-50 rounded-lg border border-blue-200 flex items-start gap-2.5">
          <AlertCircle size={17} className="text-blue-700 mt-0.5 shrink-0" />
          <div>
            <h4 className="text-sm font-semibold text-gray-900 mb-0.5">Recommendation</h4>
            <p className="text-xs sm:text-sm text-gray-700 leading-relaxed">{recommendation}</p>
          </div>
        </div>
      )}
    </div>
  );
};

function JobDetails() {
  const { user } = useAuth();
  const toast = useToast();
  const { id } = useParams();

  const [jobData, setJobData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [hasApplied, setHasApplied] = useState(false);

  const [eligibilityLoading, setEligibilityLoading] = useState(false);
  const [eligibilityResults, setEligibilityResults] = useState(null);
  const [applying, setApplying] = useState(false);

  const fetchJobDetails = useCallback(async () => {
    if (!isAppwriteConfigured) {
      setError(appwriteConfigError || 'Appwrite database is not configured.');
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const job = await getJobWithEmployer(id);
      if (!job) {
        setError('This job listing could not be found.');
        setJobData(null);
        return;
      }

      const employer = job.Employers || {};
      setJobData({
        ...job,
        company: {
          name: employer.CompanyName || job.CompanyName || 'Company',
          industry: employer.Industry || '',
          location: employer.Location || '',
          description: employer.Description || employer.About_us || '',
          website: employer.Website || '',
          logo: employer.Logo || '',
          cover: employer.Cover || '',
          employer_id: employer.EmployerID || job.EmployerID || '',
        },
      });
    } catch (err) {
      console.error('Error fetching job details:', err);
      setError('Failed to load job details. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  const checkIfApplied = useCallback(async () => {
    if (!user || user.role !== 'jobseeker' || !isAppwriteConfigured) return;

    try {
      const jobSeekerData = await getJobSeekerByUserId(user.id);
      if (!jobSeekerData) return;

      const applied = await checkHasApplied(jobSeekerData.id, id);
      setHasApplied(applied);
    } catch (err) {
      console.error('Error checking application status:', err);
    }
  }, [id, user]);

  useEffect(() => {
    fetchJobDetails();
    checkIfApplied();
  }, [fetchJobDetails, checkIfApplied]);

  const sanitizedDetailsHtml = useMemo(
    () => sanitizeHtml(jobData?.Details || ''),
    [jobData?.Details]
  );

  const safeWebsiteHref = useMemo(
    () => safeExternalUrl(jobData?.company?.website),
    [jobData?.company?.website]
  );

  const handleApply = async () => {
    if (!user || user.role !== 'jobseeker') {
      toast.info('Please sign in as a job seeker to apply for this position.');
      return;
    }
    if (hasApplied || !jobData) return;

    setApplying(true);
    try {
      const jobSeekerData = await getJobSeekerByUserId(user.id);
      if (!jobSeekerData) {
        throw new Error('Please complete your job seeker profile before applying.');
      }

      if (!jobData.company?.employer_id || !jobData.JobID) {
        throw new Error('Job information is incomplete. Please refresh and try again.');
      }

      const result = await submitJobApplication({
        jobSeekerId: jobSeekerData.id,
        jobSeekerUserId: user.id,
        employerId: jobData.company.employer_id,
        jobId: jobData.JobID,
        jobTitle: jobData.Title,
        companyName: jobData.company.name,
        applicantName: jobSeekerData.full_name || user.full_name || 'A candidate',
      });

      if (result.alreadyApplied) {
        setHasApplied(true);
        toast.info('You have already applied for this position.');
        return;
      }

      setHasApplied(true);
      toast.success(`Your application for ${jobData.Title} has been submitted!`, 'Application Sent');
    } catch (err) {
      console.error('Error applying for job:', err);
      toast.error(err.message || 'Failed to submit your application. Please try again.');
    } finally {
      setApplying(false);
    }
  };

  const handleCheckEligibility = async () => {
    if (!user || user.role !== 'jobseeker') {
      toast.info('Please sign in as a job seeker to run AI eligibility analysis.');
      return;
    }

    setEligibilityLoading(true);
    try {
      const jobSeekerData = await fetchJobSeekerData(user.id);
      const result = await checkEligibilityWithAI(jobSeekerData, jobData);
      setEligibilityResults(result);
    } catch (err) {
      console.error('Error checking eligibility:', err);
      toast.error(err.message || 'Unable to analyze eligibility right now.');
    } finally {
      setEligibilityLoading(false);
    }
  };

  if (loading) {
    return <LoadingSpinner fullScreen message="Loading job details..." />;
  }

  if (error || !jobData) {
    return (
      <div className="min-h-[calc(100vh-4rem)] bg-gray-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-2xl border border-gray-200 p-8 text-center">
          <AlertCircle size={40} className="text-red-500 mx-auto mb-3" />
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Job Not Found</h1>
          <p className="text-sm text-gray-600 mb-6">
            {error || "The job you're looking for doesn't exist or was removed."}
          </p>
          <Link
            to="/jobs"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#2D8A68] text-white rounded-lg hover:bg-[#237154] transition-colors font-semibold text-sm"
          >
            <ArrowLeft size={16} />
            Back to Jobs
          </Link>
        </div>
      </div>
    );
  }

  const requirementItems = jobData.Requirements
    ? jobData.Requirements.split(/(?:\r?\n|\.\s+)/)
        .map((item) => item.trim())
        .filter(Boolean)
    : [];

  return (
    <div className="min-h-[calc(100vh-4rem)] w-full bg-[#F8F9FA] py-6 sm:py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Back Button */}
        <div className="mb-5">
          <Link
            to="/jobs"
            className="inline-flex items-center gap-2 px-3.5 py-2 bg-white rounded-lg border border-gray-200 hover:border-gray-900 transition-colors text-gray-700 hover:text-gray-900 text-sm font-medium"
          >
            <ArrowLeft size={16} />
            Back to Jobs
          </Link>
        </div>

        {/* Hero Banner */}
        <div className="relative rounded-2xl overflow-hidden shadow-xs mb-6 sm:mb-8 border border-gray-200 bg-gray-900">
          {jobData.company.cover ? (
            <img
              src={jobData.company.cover}
              alt={`${jobData.company.name} cover`}
              className="w-full h-44 sm:h-56 object-cover opacity-75"
            />
          ) : (
            <div className="w-full h-44 sm:h-56 bg-gradient-to-r from-gray-900 via-gray-800 to-green-950" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent" />
          <div className="absolute bottom-5 left-5 right-5 text-white">
            <span
              className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold mb-2 ${
                jobData.Status === 'Active'
                  ? 'bg-[#2D8A68] text-white'
                  : jobData.Status === 'Draft'
                    ? 'bg-amber-200 text-amber-900'
                    : 'bg-red-200 text-red-900'
              }`}
            >
              {jobData.Status}
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold leading-tight">{jobData.Title}</h1>
            <p className="text-sm sm:text-base text-gray-200 mt-1">{jobData.company.name}</p>
          </div>
        </div>

        {/* Main Two-Column Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column */}
          <div className="lg:col-span-2 space-y-6">
            {/* Company Profile */}
            <section className="bg-white rounded-xl p-5 sm:p-6 border border-gray-200">
              <div className="flex flex-col sm:flex-row items-start gap-4">
                <div className="w-16 h-16 border border-[#BCE0D0] rounded-xl flex items-center justify-center bg-[#EDF7F2] overflow-hidden shrink-0">
                  {jobData.company.logo ? (
                    <img
                      src={jobData.company.logo}
                      alt={`${jobData.company.name} logo`}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Building2 size={28} className="text-gray-400" />
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mb-2">
                    <h2 className="text-lg sm:text-xl font-bold text-gray-900">
                      {jobData.company.name}
                    </h2>
                    {safeWebsiteHref && (
                      <a
                        href={safeWebsiteHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#2B80E3] hover:text-[#1D63B8] text-sm font-medium break-all"
                      >
                        <Globe size={15} />
                        <span>Visit Website</span>
                        <ExternalLink size={13} />
                      </a>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 mb-4 text-sm text-gray-600">
                    {jobData.company.industry && (
                      <span className="inline-flex items-center gap-1.5">
                        <Building2 size={15} className="text-gray-400" />
                        {jobData.company.industry}
                      </span>
                    )}
                    {jobData.company.location && (
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin size={15} className="text-gray-400" />
                        {jobData.company.location}
                      </span>
                    )}
                  </div>

                  <p className="text-gray-700 text-sm sm:text-base leading-relaxed border-t border-gray-100 pt-4">
                    {jobData.company.description || 'No company description available.'}
                  </p>
                </div>
              </div>
            </section>

            {/* Job Description (Sanitized HTML) */}
            <section className="bg-white rounded-xl p-5 sm:p-6 border border-gray-200">
              <h2 className="text-lg sm:text-xl font-bold text-gray-900 pb-3 mb-4 border-b border-gray-100 flex items-center gap-2">
                <BookOpen size={20} className="text-[#2D8A68]" />
                Job Description
              </h2>
              {sanitizedDetailsHtml ? (
                <div
                  className="text-gray-700 text-sm sm:text-base leading-relaxed hh-rich-content break-words"
                  dangerouslySetInnerHTML={{ __html: sanitizedDetailsHtml }}
                />
              ) : jobData.Description ? (
                <p className="text-gray-700 text-sm sm:text-base leading-relaxed whitespace-pre-line">
                  {jobData.Description}
                </p>
              ) : (
                <p className="text-gray-500 text-sm">No detailed description provided.</p>
              )}
            </section>

            {/* Requirements */}
            <section className="bg-white rounded-xl p-5 sm:p-6 border border-gray-200">
              <h2 className="text-lg sm:text-xl font-bold text-gray-900 pb-3 mb-4 border-b border-gray-100 flex items-center gap-2">
                <Award size={20} className="text-[#2D8A68]" />
                Requirements
              </h2>
              {requirementItems.length > 0 ? (
                <ul className="space-y-2.5">
                  {requirementItems.map((req, index) => (
                    <li key={index} className="flex items-start gap-3 text-sm sm:text-base text-gray-700">
                      <span className="w-1.5 h-1.5 bg-[#2D8A68] rounded-full mt-2 shrink-0" />
                      <span>{req.endsWith('.') ? req : `${req}.`}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-gray-500 text-sm">No specific requirements listed.</p>
              )}
            </section>
          </div>

          {/* Right Column */}
          <div className="space-y-6">
            {/* Overview & Apply */}
            <section className="bg-white rounded-xl p-5 sm:p-6 border border-gray-200">
              <h2 className="text-lg sm:text-xl font-bold text-gray-900 pb-3 mb-4 border-b border-gray-100">
                Job Overview
              </h2>

              {jobData.Description && (
                <div className="mb-5">
                  <h3 className="text-sm font-semibold text-gray-900 mb-1.5">Summary</h3>
                  <p className="text-gray-600 text-sm leading-relaxed">{jobData.Description}</p>
                </div>
              )}

              <div className="space-y-3">
                {[
                  { icon: Building2, label: 'Job Type', value: jobData.JobType || 'Not specified' },
                  { icon: DollarSign, label: 'Salary Range', value: jobData.SalaryRange || 'Not specified' },
                  { icon: User, label: 'Experience Level', value: jobData.ExperienceLevel || 'Not specified' },
                  ...(jobData.EducationReq
                    ? [{ icon: GraduationCap, label: 'Education', value: jobData.EducationReq }]
                    : []),
                  { icon: Calendar, label: 'Posted Date', value: formatDate(jobData.PostedAt, { month: 'long' }) },
                  { icon: Clock, label: 'Application Deadline', value: formatDate(jobData.ApplicationDeadline, { month: 'long' }) },
                ].map((item) => {
                  const IconComponent = item.icon;
                  return (
                    <div
                      key={item.label}
                      className="flex items-center gap-3.5 p-3.5 bg-gray-50 rounded-lg border border-gray-100"
                    >
                      <div className="p-2.5 bg-[#EDF7F2] rounded-lg shrink-0">
                        <IconComponent size={18} className="text-[#2D8A68]" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs text-gray-500">{item.label}</div>
                        <div className="text-sm font-semibold text-gray-900 break-words">
                          {item.value}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Apply Actions */}
              <div className="mt-6 pt-5 border-t border-gray-100">
                {jobData.Status !== 'Active' ? (
                  <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-lg text-center text-xs sm:text-sm text-amber-800">
                    This position is no longer accepting applications.
                  </div>
                ) : !user ? (
                  <Link
                    to="/login"
                    className="w-full inline-flex items-center justify-center bg-[#2D8A68] text-white py-3 px-4 rounded-lg hover:bg-[#237154] transition-colors font-semibold text-sm"
                  >
                    Sign In to Apply
                  </Link>
                ) : user.role === 'jobseeker' ? (
                  hasApplied ? (
                    <button
                      type="button"
                      disabled
                      className="w-full bg-[#EDF7F2] text-[#2D8A68] py-3 px-4 rounded-lg border border-[#BCE0D0] font-semibold text-sm cursor-not-allowed flex items-center justify-center gap-2"
                    >
                      <CheckCircle2 size={17} />
                      Already Applied
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleApply}
                      disabled={applying}
                      className="w-full bg-[#2D8A68] text-white py-3 px-4 rounded-lg hover:bg-[#237154] transition-colors font-semibold text-sm disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                    >
                      {applying && <Loader2 size={16} className="animate-spin" />}
                      {applying ? 'Submitting Application...' : 'Apply for this Position'}
                    </button>
                  )
                ) : (
                  <p className="text-xs text-center text-gray-500">
                    Employer accounts cannot submit job applications.
                  </p>
                )}
              </div>
            </section>

            {/* AI Eligibility Section */}
            {user?.role === 'jobseeker' && jobData.Status === 'Active' && (
              <section className="bg-white rounded-xl p-5 sm:p-6 border border-gray-200">
                <h2 className="text-lg font-bold text-gray-900 pb-3 mb-3 border-b border-gray-100 flex items-center gap-2">
                  <UserCheck size={19} className="text-[#2D8A68]" />
                  AI Eligibility &amp; Skill Gap Check
                </h2>
                <p className="text-gray-600 mb-5 text-sm leading-relaxed">
                  Compare your profile skills and experience against this role to uncover strengths
                  and missing skill gaps.
                </p>

                <button
                  type="button"
                  onClick={handleCheckEligibility}
                  disabled={eligibilityLoading}
                  className="w-full flex items-center justify-center gap-2 bg-white text-[#2D8A68] border border-[#2D8A68]/60 py-2.5 px-4 rounded-lg hover:bg-[#2D8A68] hover:text-white transition-colors font-semibold text-sm disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {eligibilityLoading ? (
                    <>
                      <Loader2 size={17} className="animate-spin" />
                      Analyzing Your Profile...
                    </>
                  ) : (
                    <>
                      <Sparkles size={17} />
                      {eligibilityResults ? 'Re-run AI Analysis' : 'Check AI Eligibility'}
                    </>
                  )}
                </button>
              </section>
            )}

            {eligibilityResults && <EligibilityProgressBar result={eligibilityResults} />}
          </div>
        </div>
      </div>
    </div>
  );
}

export default JobDetails;
