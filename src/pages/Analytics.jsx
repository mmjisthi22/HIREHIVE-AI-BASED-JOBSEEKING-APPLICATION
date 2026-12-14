import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  TrendingUp,
  Briefcase,
  Users,
  UserCheck,
  BarChart3,
  PieChart,
  Building,
  AlertCircle,
  RefreshCw,
  Clock,
  Plus,
} from 'lucide-react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
} from 'chart.js';
import { Pie, Bar } from 'react-chartjs-2';
import { useAuth } from '../contexts/useAuth';
import { isAppwriteConfigured, appwriteConfigError } from '../lib/appwrite';
import {
  getEmployerByUserId,
  listEmployerJobs,
  listApplicationsByEmployer,
  subscribeToApplications,
} from '../services/appwriteDb';
import { formatDate } from '../utils/sanitize';
import LoadingSpinner from '../components/LoadingSpinner';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement
);

const StatCard = ({ title, value, subtitle, icon, isPercentage = false }) => (
  <div className="bg-white rounded-xl p-5 sm:p-6 border border-gray-200 hover:shadow-md transition-shadow">
    <div className="flex items-center justify-between mb-4">
      <div className="p-2.5 bg-[#EDF7F2] rounded-lg">{icon}</div>
      {subtitle && (
        <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-gray-100 text-gray-700">
          {subtitle}
        </span>
      )}
    </div>
    <div className="text-2xl sm:text-3xl font-bold text-gray-900 mb-1">
      {isPercentage ? `${value}%` : value.toLocaleString()}
    </div>
    <p className="text-gray-600 text-sm">{title}</p>
  </div>
);

function Analytics() {
  const { user } = useAuth();
  const [employerData, setEmployerData] = useState(null);
  const [stats, setStats] = useState({
    totalJobs: 0,
    activeJobs: 0,
    totalApplications: 0,
    pendingApplications: 0,
    shortlistedCandidates: 0,
    selectedCandidates: 0,
    interviewRate: 0,
  });
  const [recentApplications, setRecentApplications] = useState([]);
  const [jobsLookup, setJobsLookup] = useState({});
  const [applicationDistribution, setApplicationDistribution] = useState([]);
  const [applicationsByJob, setApplicationsByJob] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadAnalytics = useCallback(async () => {
    if (!user) return;
    if (!isAppwriteConfigured) {
      setError(appwriteConfigError || 'Appwrite database is not configured.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const employer = await getEmployerByUserId(user.id);
      if (!employer) {
        setEmployerData(null);
        return;
      }

      setEmployerData(employer);

      const [allJobs, allApplications] = await Promise.all([
        listEmployerJobs(employer.EmployerID),
        listApplicationsByEmployer(employer.EmployerID),
      ]);

      const totalJobs = allJobs.length;
      const activeJobs = allJobs.filter((j) => j.Status === 'Active').length;
      const totalApplications = allApplications.length;
      const pendingApplications = allApplications.filter(
        (a) => a.Status === 'Applied' || a.Status === 'Under Review'
      ).length;
      const shortlistedCandidates = allApplications.filter(
        (a) => a.Status === 'Short Listed'
      ).length;
      const selectedCandidates = allApplications.filter(
        (a) => a.Status === 'Selected for Interview' || a.Status === 'Offered'
      ).length;
      const interviewRate =
        totalApplications > 0 ? Math.round((selectedCandidates / totalApplications) * 100) : 0;

      setStats({
        totalJobs,
        activeJobs,
        totalApplications,
        pendingApplications,
        shortlistedCandidates,
        selectedCandidates,
        interviewRate,
      });
      setRecentApplications(allApplications.slice(0, 5));
      setJobsLookup(Object.fromEntries(allJobs.map((j) => [j.JobID, j])));

      // Application status distribution
      const statusCounts = {
        Applied: 0,
        'Short Listed': 0,
        'Selected for Interview': 0,
        Rejected: 0,
      };

      allApplications.forEach((app) => {
        if (Object.prototype.hasOwnProperty.call(statusCounts, app.Status)) {
          statusCounts[app.Status] += 1;
        } else if (app.Status) {
          statusCounts.Applied += 1;
        }
      });

      setApplicationDistribution(
        Object.entries(statusCounts).map(([status, count]) => ({
          status,
          count,
          percentage: totalApplications > 0 ? Math.round((count / totalApplications) * 100) : 0,
        }))
      );

      // Compute per-job counts in memory (O(N) instead of N+1 DB calls)
      const jobAppStats = {};
      allApplications.forEach((app) => {
        if (!jobAppStats[app.Job_id]) {
          jobAppStats[app.Job_id] = { total: 0, selected: 0 };
        }
        jobAppStats[app.Job_id].total += 1;
        if (app.Status === 'Selected for Interview') {
          jobAppStats[app.Job_id].selected += 1;
        }
      });

      const byJob = allJobs
        .map((job) => ({
          category: job.Title || `Job #${job.JobID}`,
          applications: jobAppStats[job.JobID]?.total || 0,
          selected: jobAppStats[job.JobID]?.selected || 0,
        }))
        .filter((item) => item.applications > 0)
        .sort((a, b) => b.applications - a.applications)
        .slice(0, 10);

      setApplicationsByJob(byJob);
    } catch (err) {
      console.error('Error fetching analytics:', err);
      setError('Unable to load analytics data right now.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  // Real-time refresh when new applications arrive or statuses change
  useEffect(() => {
    if (!user || !isAppwriteConfigured) return undefined;
    return subscribeToApplications(() => {
      loadAnalytics();
    });
  }, [user, loadAnalytics]);

  const pieChartData = useMemo(
    () => ({
      labels: applicationDistribution.map((item) => item.status),
      datasets: [
        {
          data: applicationDistribution.map((item) => item.count),
          backgroundColor: [
            'rgba(43, 128, 227, 0.85)', // Applied - blue
            'rgba(139, 92, 246, 0.85)', // Short Listed - purple
            'rgba(45, 138, 104, 0.90)', // Selected for Interview - emerald
            'rgba(225, 29, 72, 0.80)', // Rejected - rose red
          ],
          borderColor: ['#2B80E3', '#7C3AED', '#2D8A68', '#E11D48'],
          borderWidth: 2,
          hoverOffset: 10,
        },
      ],
    }),
    [applicationDistribution]
  );

  const pieChartOptions = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'bottom',
          labels: {
            padding: 16,
            usePointStyle: true,
            pointStyle: 'circle',
            font: { size: 12 },
          },
        },
        tooltip: {
          callbacks: {
            label(context) {
              const label = context.label || '';
              const value = context.raw || 0;
              const total = context.dataset.data.reduce((a, b) => a + b, 0);
              const pct = total > 0 ? Math.round((value / total) * 100) : 0;
              return `${label}: ${value} (${pct}%)`;
            },
          },
        },
      },
      cutout: '52%',
    }),
    []
  );

  const barChartData = useMemo(
    () => ({
      labels: applicationsByJob.map((item) =>
        item.category.length > 22 ? `${item.category.slice(0, 22)}...` : item.category
      ),
      datasets: [
        {
          label: 'Total Applications',
          data: applicationsByJob.map((item) => item.applications),
          backgroundColor: 'rgba(45, 138, 104, 0.85)',
          borderColor: '#2D8A68',
          borderWidth: 1.5,
          borderRadius: 6,
        },
        {
          label: 'Selected for Interview',
          data: applicationsByJob.map((item) => item.selected),
          backgroundColor: 'rgba(43, 128, 227, 0.85)',
          borderColor: '#2B80E3',
          borderWidth: 1.5,
          borderRadius: 6,
        },
      ],
    }),
    [applicationsByJob]
  );

  const barChartOptions = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'top',
          labels: {
            padding: 14,
            usePointStyle: true,
            pointStyle: 'circle',
            font: { size: 12 },
          },
        },
        tooltip: { mode: 'index', intersect: false },
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: { maxRotation: 35, minRotation: 0 },
        },
        y: {
          beginAtZero: true,
          grid: { color: 'rgba(0, 0, 0, 0.08)' },
          ticks: { precision: 0 },
        },
      },
    }),
    []
  );

  if (loading) {
    return <LoadingSpinner fullScreen message="Loading analytics dashboard..." />;
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F8F9FA] py-6 sm:py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            {employerData?.Logo && (
              <img
                src={employerData.Logo}
                alt={employerData.CompanyName}
                className="w-14 h-14 rounded-xl object-cover border border-gray-200 shrink-0"
              />
            )}
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">Employer Dashboard &amp; Analytics</h1>
              <div className="flex items-center gap-1.5 text-gray-600 mt-0.5 text-sm sm:text-base">
                <Building size={16} className="text-gray-400" />
                <span className="font-medium">{employerData?.CompanyName || 'Your Company'}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
            <Link
              to="/job-management"
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#2D8A68] text-white rounded-lg text-sm font-semibold hover:bg-[#237154] transition-colors"
            >
              <Plus size={15} />
              Post Job
            </Link>
            <button
              type="button"
              onClick={loadAnalytics}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-white border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:border-gray-900 hover:text-gray-900 transition-colors"
            >
              <RefreshCw size={15} />
              Refresh
            </button>
          </div>
        </div>

        {error ? (
          <div className="bg-white rounded-xl border border-red-200 p-8 text-center">
            <AlertCircle size={36} className="text-red-500 mx-auto mb-3" />
            <p className="text-sm text-gray-700 mb-4">{error}</p>
            <button
              type="button"
              onClick={loadAnalytics}
              className="px-4 py-2 bg-gray-900 text-white rounded-lg text-sm font-medium"
            >
              Retry
            </button>
          </div>
        ) : (
          <>
            {/* KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              <StatCard
                title="Total Job Posts"
                value={stats.totalJobs}
                subtitle={`${stats.activeJobs} active`}
                icon={<Briefcase size={22} className="text-[#2D8A68]" />}
              />
              <StatCard
                title="Total Applications"
                value={stats.totalApplications}
                subtitle={`${stats.shortlistedCandidates} shortlisted`}
                icon={<Users size={22} className="text-[#2D8A68]" />}
              />
              <StatCard
                title="Pending Review"
                value={stats.pendingApplications}
                subtitle="Needs action"
                icon={<Clock size={22} className="text-[#2B80E3]" />}
              />
              <StatCard
                title="Interview / Offer"
                value={stats.selectedCandidates}
                subtitle="Pipeline"
                icon={<UserCheck size={22} className="text-[#2D8A68]" />}
              />
              <StatCard
                title="Conversion Rate"
                value={stats.interviewRate}
                subtitle="Advancing %"
                icon={<TrendingUp size={22} className="text-[#2D8A68]" />}
                isPercentage
              />
            </div>

            {/* Recent Applicants Feed */}
            {recentApplications.length > 0 && (
              <section className="bg-white rounded-xl p-5 sm:p-6 border border-gray-200">
                <div className="flex items-center justify-between gap-2 mb-4">
                  <h2 className="text-base sm:text-lg font-bold text-gray-900">
                    Recent Applicants Pipeline
                  </h2>
                  <Link
                    to="/applicants-management"
                    className="text-xs font-semibold text-[#2D8A68] hover:underline"
                  >
                    Review All Applicants →
                  </Link>
                </div>
                <div className="divide-y divide-gray-100">
                  {recentApplications.map((app) => (
                    <div
                      key={app.ApplicationID}
                      className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
                    >
                      <div>
                        <span className="font-semibold text-gray-900">
                          {jobsLookup[app.Job_id]?.Title || 'Job Opening'}
                        </span>
                        <span className="text-xs text-gray-500 ml-2">
                          Applied {formatDate(app.Applied_date)}
                        </span>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#EDF7F2] text-[#2D8A68] self-start sm:self-auto">
                        {app.Status}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Charts Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <section className="bg-white rounded-xl p-5 sm:p-6 border border-gray-200 min-w-0">
                <h2 className="text-base sm:text-lg font-bold text-gray-900 pb-3 mb-5 border-b border-gray-100 flex items-center gap-2">
                  <PieChart size={19} className="text-[#2D8A68]" />
                  Application Status Distribution
                </h2>
                <div className="relative w-full h-72 sm:h-80">
                  {applicationDistribution.some((item) => item.count > 0) ? (
                    <Pie data={pieChartData} options={pieChartOptions} />
                  ) : (
                    <div className="h-full flex flex-col items-center justify-center text-gray-500 text-sm">
                      <PieChart size={40} className="mb-2 text-gray-300" />
                      <p>No application data available yet.</p>
                    </div>
                  )}
                </div>
              </section>

              <section className="bg-white rounded-xl p-5 sm:p-6 border border-gray-200 min-w-0">
                <h2 className="text-base sm:text-lg font-bold text-gray-900 pb-3 mb-5 border-b border-gray-100 flex items-center gap-2">
                  <BarChart3 size={19} className="text-[#2D8A68]" />
                  Applications by Job Opening
                </h2>
                <div className="relative w-full h-72 sm:h-80">
                  {applicationsByJob.length > 0 ? (
                    <Bar data={barChartData} options={barChartOptions} />
                  ) : (
                    <div className="h-full flex flex-col items-center justify-center text-gray-500 text-sm">
                      <BarChart3 size={40} className="mb-2 text-gray-300" />
                      <p>No per-job application metrics available yet.</p>
                    </div>
                  )}
                </div>
              </section>
            </div>

            {/* Insights Summary */}
            <section className="bg-[#EDF7F2] rounded-xl p-5 sm:p-6 border border-[#BCE0D0]">
              <h2 className="text-base font-bold text-gray-900 mb-1.5">Recruitment Summary</h2>
              <p className="text-gray-700 text-sm leading-relaxed">
                {stats.totalApplications > 0
                  ? `Your company has received ${stats.totalApplications} application${stats.totalApplications === 1 ? '' : 's'} across ${stats.totalJobs} job posting${stats.totalJobs === 1 ? '' : 's'} (${stats.activeJobs} currently active). ${stats.selectedCandidates} candidate${stats.selectedCandidates === 1 ? ' has' : 's have'} progressed to the interview stage (${stats.interviewRate}% conversion).`
                  : 'Publish active job openings to start collecting applications and tracking recruitment analytics here.'}
              </p>
              {employerData?.Industry && (
                <p className="text-gray-700 text-xs sm:text-sm mt-2">
                  <strong>Industry:</strong> {employerData.Industry}
                </p>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  );
}

export default Analytics;
