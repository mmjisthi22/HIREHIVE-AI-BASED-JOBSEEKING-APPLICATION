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
} from 'lucide-react';
import { useAuth } from '../contexts/useAuth';
import { useToast } from '../contexts/useToast';
import { supabase, supabaseConfigError } from '../supabaseClient';
import { formatDate } from '../utils/sanitize';
import ConfirmDialog from '../components/ConfirmDialog';
import LoadingSpinner from '../components/LoadingSpinner';

const STATUS_FILTERS = ['All', 'Applied', 'Short Listed', 'Selected for Interview', 'Rejected'];

const getStatusBadge = (status) => {
  switch (status) {
    case 'Applied':
      return { classes: 'bg-blue-50 text-blue-800 border-blue-200', icon: Clock };
    case 'Short Listed':
      return { classes: 'bg-purple-50 text-purple-800 border-purple-200', icon: CheckCircle2 };
    case 'Selected for Interview':
      return { classes: 'bg-green-50 text-green-800 border-green-200', icon: CheckCircle2 };
    case 'Rejected':
      return { classes: 'bg-red-50 text-red-800 border-red-200', icon: X };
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
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [withdrawTarget, setWithdrawTarget] = useState(null);
  const [withdrawing, setWithdrawing] = useState(false);

  const loadApplications = useCallback(async () => {
    if (!user) return;
    if (!supabase) {
      setError(supabaseConfigError || 'Database connection is not configured.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const { data: seeker, error: seekerErr } = await supabase
        .from('Job_Seekers')
        .select('id')
        .eq('user_id', user.id)
        .maybeSingle();

      if (seekerErr) throw seekerErr;
      if (!seeker) {
        setJobSeekerId(null);
        setApplications([]);
        return;
      }

      setJobSeekerId(seeker.id);

      const { data: applicationsData, error: appsErr } = await supabase
        .from('Applications')
        .select('*')
        .eq('Job_Seeker_id', seeker.id)
        .order('Applied_date', { ascending: false });

      if (appsErr) throw appsErr;

      const list = applicationsData || [];
      setApplications(list);

      if (list.length > 0) {
        const jobIds = [...new Set(list.map((a) => a.Job_id).filter(Boolean))];
        const employerIds = [...new Set(list.map((a) => a.Employer_id).filter(Boolean))];

        const [jobsRes, employersRes] = await Promise.all([
          jobIds.length > 0
            ? supabase.from('Jobs').select('*').in('JobID', jobIds)
            : Promise.resolve({ data: [], error: null }),
          employerIds.length > 0
            ? supabase.from('Employers').select('*').in('EmployerID', employerIds)
            : Promise.resolve({ data: [], error: null }),
        ]);

        if (jobsRes.error) throw jobsRes.error;
        if (employersRes.error) throw employersRes.error;

        const jobsMap = {};
        (jobsRes.data || []).forEach((j) => {
          jobsMap[j.JobID] = j;
        });
        setJobs(jobsMap);

        const employersMap = {};
        (employersRes.data || []).forEach((e) => {
          employersMap[e.EmployerID] = e;
        });
        setEmployers(employersMap);
      }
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

  const filteredApplications = useMemo(() => {
    if (statusFilter === 'All') return applications;
    return applications.filter((app) => app.Status === statusFilter);
  }, [applications, statusFilter]);

  const handleWithdraw = async () => {
    if (!withdrawTarget || !jobSeekerId) return;

    setWithdrawing(true);
    try {
      const { error: deleteErr } = await supabase
        .from('Applications')
        .delete()
        .eq('ApplicationID', withdrawTarget.ApplicationID)
        .eq('Job_Seeker_id', jobSeekerId);

      if (deleteErr) throw deleteErr;

      setApplications((prev) =>
        prev.filter((app) => app.ApplicationID !== withdrawTarget.ApplicationID)
      );
      toast.success('Your application has been withdrawn.');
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
    <div className="min-h-[calc(100vh-4rem)] bg-gray-50 py-6 sm:py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">My Job Applications</h1>
            <p className="text-sm sm:text-base text-gray-600 mt-1">
              Track progress and manage all of your submitted job applications.
            </p>
          </div>
          <Link
            to="/jobs"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#87ED82] text-gray-900 border border-gray-900 rounded-lg text-sm font-semibold hover:bg-gray-900 hover:text-white transition-colors"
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
              const active = statusFilter === status;
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={`px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-medium border transition-colors ${
                    active
                      ? 'bg-gray-900 text-white border-gray-900'
                      : 'bg-white text-gray-700 border-gray-200 hover:border-gray-400'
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
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#87ED82] text-gray-900 border border-gray-900 rounded-lg font-semibold text-sm hover:bg-gray-900 hover:text-white transition-colors"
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
              const isLocked = application.Status === 'Selected for Interview';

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
                        <div className="flex items-center gap-1.5 text-gray-600 mt-1 text-sm">
                          <Building size={14} className="shrink-0 text-gray-400" />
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

                    <div className="space-y-1.5 text-xs sm:text-sm text-gray-600 mb-4">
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
                  </div>

                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-4 border-t border-gray-100">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${badge.classes}`}
                      >
                        <StatusIcon size={13} />
                        {application.Status}
                      </span>

                      <button
                        type="button"
                        onClick={() => setWithdrawTarget(application)}
                        disabled={isLocked}
                        className="px-3.5 py-1.5 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors text-xs font-medium disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        Withdraw
                      </button>
                    </div>

                    {isLocked && (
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
              ? This action cannot be undone.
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
