import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Briefcase,
  Building,
  Calendar,
  MapPin,
  DollarSign,
  Clock,
  X,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  History,
} from 'lucide-react';
import { useAuth } from '../contexts/useAuth';
import { useToast } from '../contexts/useToast';
import { isAppwriteConfigured, appwriteConfigError } from '../lib/appwrite';
import {
  getJobSeekerByUserId,
  listApplicationsByJobSeeker,
  withdrawApplication,
  subscribeToApplications,
} from '../services/appwriteDb';
import { formatDate } from '../utils/sanitize';
import ConfirmDialog from '../components/ConfirmDialog';
import LoadingSpinner from '../components/LoadingSpinner';

const STATUS_FILTERS = [
  'All',
  'Applied',
  'Under Review',
  'Short Listed',
  'Selected for Interview',
  'Offered',
  'Rejected',
  'Withdrawn',
];

const getStatusBadge = (status) => {
  switch (status) {
    case 'Applied':
      return { classes: 'bg-blue-50 text-blue-800 border-blue-200', icon: Clock };
    case 'Under Review':
      return { classes: 'bg-indigo-50 text-indigo-800 border-indigo-200', icon: Clock };
    case 'Short Listed':
      return { classes: 'bg-purple-50 text-purple-800 border-purple-200', icon: CheckCircle2 };
    case 'Selected for Interview':
      return { classes: 'bg-[#EDF7F2] text-[#2D8A68] border-[#BCE0D0]', icon: CheckCircle2 };
    case 'Offered':
      return { classes: 'bg-emerald-100 text-emerald-900 border-emerald-300', icon: CheckCircle2 };
    case 'Rejected':
      return { classes: 'bg-red-50 text-red-800 border-red-200', icon: X };
    case 'Withdrawn':
      return { classes: 'bg-gray-100 text-gray-700 border-gray-200', icon: X };
    default:
      return { classes: 'bg-gray-100 text-gray-800 border-gray-200', icon: Clock };
  }
};

function My_Applications() {
  const { user } = useAuth();
  const toast = useToast();

  const [jobSeekerId, setJobSeekerId] = useState(null);
  const [applications, setApplications] = useState([]);
  const [jobs, setJobs] = useState({});
  const [employers, setEmployers] = useState({});
  const [statusFilter, setStatusFilter] = useState('All');
  const [expandedHistoryId, setExpandedHistoryId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [withdrawTarget, setWithdrawTarget] = useState(null);
  const [withdrawing, setWithdrawing] = useState(false);

  const loadApplications = useCallback(async () => {
    if (!user) return;
    if (!isAppwriteConfigured) {
      setError(appwriteConfigError || 'Appwrite database is not configured.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const seeker = await getJobSeekerByUserId(user.id);
      if (!seeker) {
        setJobSeekerId(null);
        setApplications([]);
        return;
      }

      setJobSeekerId(seeker.id);
      const { applications: list, jobsMap, employersMap } = await listApplicationsByJobSeeker(
        seeker.id
      );

      setApplications(list);
      setJobs(jobsMap);
      setEmployers(employersMap);
    } catch (err) {
      console.error('Error fetching applications:', err);
      setError('Unable to load your applications. Please check your connection and retry.');
      setApplications([]);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadApplications();
  }, [loadApplications]);

  // Live Realtime updates when an employer changes application status
  useEffect(() => {
    if (!user || !isAppwriteConfigured) return undefined;
    return subscribeToApplications(() => {
      loadApplications();
    });
  }, [user, loadApplications]);

  const filteredApplications = useMemo(() => {
    if (statusFilter === 'All') return applications;
    return applications.filter((app) => app.Status === statusFilter);
  }, [applications, statusFilter]);

  const handleWithdraw = async () => {
    if (!withdrawTarget || !jobSeekerId) return;

    setWithdrawing(true);
    try {
      const updated = await withdrawApplication(
        withdrawTarget.ApplicationID,
        withdrawTarget.StatusHistory
      );

      setApplications((prev) =>
        prev.map((app) =>
          app.ApplicationID === withdrawTarget.ApplicationID ? updated : app
        )
      );
      toast.success('Your application has been withdrawn. You may re-apply later if the role remains open.');
      setWithdrawTarget(null);
    } catch (err) {
      console.error('Error withdrawing application:', err);
      toast.error(err.message || 'Unable to withdraw application. Please try again.');
    } finally {
      setWithdrawing(false);
    }
  };

  if (loading) {
    return <LoadingSpinner fullScreen message="Loading your applications..." />;
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F8F9FA] py-6 sm:py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">My Job Applications</h1>
            <p className="text-sm sm:text-base text-gray-600 mt-1">
              Track progress, status history timestamps, and interview schedules in real time.
            </p>
          </div>
          <Link
            to="/jobs"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#2D8A68] text-white rounded-lg text-sm font-semibold hover:bg-[#237154] transition-colors"
          >
            <Briefcase size={16} />
            Browse More Jobs
          </Link>
        </div>

        {/* Status Filter Pills */}
        {applications.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-6">
            {STATUS_FILTERS.map((status) => {
              const count =
                status === 'All'
                  ? applications.length
                  : applications.filter((a) => a.Status === status).length;
              if (status !== 'All' && count === 0) return null;
              const active = statusFilter === status;
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={`px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-medium border transition-colors ${
                    active
                      ? 'bg-[#EDF7F2] text-[#2D8A68] border-[#BCE0D0] font-semibold'
                      : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300'
                  }`}
                >
                  {status} ({count})
                </button>
              );
            })}
          </div>
        )}

        {error ? (
          <div className="bg-white rounded-xl border border-red-200 p-8 text-center">
            <AlertCircle size={36} className="text-red-500 mx-auto mb-3" />
            <p className="text-gray-700 text-sm mb-4">{error}</p>
            <button
              type="button"
              onClick={loadApplications}
              className="inline-flex items-center gap-2 px-4 py-2 bg-gray-900 text-white rounded-lg text-sm font-medium"
            >
              <RefreshCw size={15} />
              Retry
            </button>
          </div>
        ) : filteredApplications.length === 0 ? (
          <div className="bg-white rounded-xl p-8 sm:p-12 border border-gray-200 text-center">
            <Briefcase size={42} className="mx-auto mb-3 text-gray-300" />
            <h2 className="text-lg font-semibold text-gray-900 mb-1">
              {applications.length === 0 ? 'No applications yet' : `No ${statusFilter} applications`}
            </h2>
            <p className="text-sm text-gray-600 mb-6 max-w-md mx-auto">
              {applications.length === 0
                ? 'Explore active openings and apply to roles matching your skills.'
                : 'Try selecting a different status filter above.'}
            </p>
            {applications.length === 0 ? (
              <Link
                to="/jobs"
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#2D8A68] text-white rounded-lg font-semibold text-sm hover:bg-[#237154] transition-colors"
              >
                Explore Jobs
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => setStatusFilter('All')}
                className="px-4 py-2 bg-gray-900 text-white rounded-lg text-sm font-medium"
              >
                View All Applications
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredApplications.map((application) => {
              const job = jobs[application.Job_id];
              const employer = employers[application.Employer_id];
              const badge = getStatusBadge(application.Status);
              const StatusIcon = badge.icon;
              const isLocked = ['Selected for Interview', 'Offered', 'Withdrawn', 'Rejected'].includes(
                application.Status
              );
              const historyOpen = expandedHistoryId === application.ApplicationID;

              return (
                <article
                  key={application.ApplicationID}
                  className="bg-white rounded-xl border border-gray-200 p-5 flex flex-col justify-between hover:shadow-md transition-shadow"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-3">
                      <div className="min-w-0">
                        <h3 className="text-base sm:text-lg font-bold text-gray-900 line-clamp-2">
                          {job?.Title || 'Job Posting Removed'}
                        </h3>
                        <div className="flex items-center gap-1.5 text-[#2B80E3] mt-1 text-sm font-medium">
                          <Building size={14} className="shrink-0" />
                          <span className="truncate">{employer?.CompanyName || 'Company Unavailable'}</span>
                        </div>
                      </div>
                      {job && (
                        <Link
                          to={`/jobs/${application.Job_id}`}
                          title="View Job Details"
                          aria-label={`View ${job.Title}`}
                          className="p-1.5 text-gray-400 hover:text-gray-900 rounded-lg hover:bg-gray-100 shrink-0"
                        >
                          <ExternalLink size={16} />
                        </Link>
                      )}
                    </div>

                    <div className="space-y-1.5 text-xs sm:text-sm text-gray-600 mb-3">
                      {job?.SalaryRange && (
                        <div className="flex items-center gap-2">
                          <DollarSign size={14} className="text-gray-400 shrink-0" />
                          <span className="truncate">{job.SalaryRange}</span>
                        </div>
                      )}
                      {job?.JobType && (
                        <div className="flex items-center gap-2">
                          <Briefcase size={14} className="text-gray-400 shrink-0" />
                          <span>{job.JobType}</span>
                        </div>
                      )}
                      {employer?.Location && (
                        <div className="flex items-center gap-2">
                          <MapPin size={14} className="text-gray-400 shrink-0" />
                          <span className="truncate">{employer.Location}</span>
                        </div>
                      )}
                      {application.Applied_date && (
                        <div className="flex items-center gap-2">
                          <Calendar size={14} className="text-gray-400 shrink-0" />
                          <span>Applied: {formatDate(application.Applied_date)}</span>
                        </div>
                      )}
                    </div>

                    {application.InterviewDate && (
                      <div className="mb-3 p-2.5 rounded-lg bg-[#EDF7F2] border border-[#BCE0D0] text-xs text-[#2D8A68]">
                        <strong>Interview:</strong> {application.InterviewDate}
                        {application.InterviewNotes && (
                          <div className="text-gray-700 mt-0.5">{application.InterviewNotes}</div>
                        )}
                      </div>
                    )}

                    {/* Expandable Status History Timeline */}
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedHistoryId(historyOpen ? null : application.ApplicationID)
                      }
                      className="w-full flex items-center justify-between text-xs font-medium text-gray-600 hover:text-gray-900 py-1.5"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <History size={13} />
                        Status History ({application.StatusHistory?.length || 1})
                      </span>
                      {historyOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    </button>

                    {historyOpen && (
                      <ol className="mt-1.5 mb-3 pl-3 border-l-2 border-[#BCE0D0] space-y-2 text-xs">
                        {(application.StatusHistory || []).map((entry, idx) => (
                          <li key={`${entry.status}-${idx}`} className="pl-2">
                            <div className="font-semibold text-gray-900">{entry.status}</div>
                            <div className="text-[11px] text-gray-500">
                              {formatDate(entry.timestamp, { hour: '2-digit', minute: '2-digit' })}
                            </div>
                            {entry.note && <div className="text-gray-600 mt-0.5">{entry.note}</div>}
                          </li>
                        ))}
                      </ol>
                    )}
                  </div>

                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-4 border-t border-gray-100">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${badge.classes}`}
                      >
                        <StatusIcon size={13} />
                        {application.Status}
                      </span>

                      {!isLocked && (
                        <button
                          type="button"
                          onClick={() => setWithdrawTarget(application)}
                          className="px-3.5 py-1.5 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors text-xs font-medium"
                        >
                          Withdraw
                        </button>
                      )}
                    </div>

                    {application.Status === 'Selected for Interview' && (
                      <p className="mt-2.5 text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-2.5 py-1.5 text-center">
                        Cannot withdraw after being selected for an interview.
                      </p>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(withdrawTarget)}
        title="Withdraw Application"
        message={
          withdrawTarget ? (
            <>
              Are you sure you want to withdraw your application for{' '}
              <strong className="text-gray-900">
                {jobs[withdrawTarget.Job_id]?.Title || 'this position'}
              </strong>{' '}
              at{' '}
              <strong className="text-gray-900">
                {employers[withdrawTarget.Employer_id]?.CompanyName || 'this company'}
              </strong>
              ? Your application will be marked as Withdrawn in your history.
            </>
          ) : (
            ''
          )
        }
        confirmLabel={withdrawing ? 'Withdrawing...' : 'Yes, Withdraw'}
        loading={withdrawing}
        onConfirm={handleWithdraw}
        onCancel={() => setWithdrawTarget(null)}
      />
    </div>
  );
}

export default My_Applications;
