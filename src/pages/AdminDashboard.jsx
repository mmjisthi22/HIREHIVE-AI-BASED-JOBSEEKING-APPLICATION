import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ShieldCheck,
  Users,
  Briefcase,
  Building2,
  FileText,
  RefreshCw,
  AlertCircle,
  Search,
  Trash2,
  Ban,
  CheckCircle2,
  Wrench,
} from 'lucide-react';
import { adminService } from '../services/adminService';
import { useToast } from '../contexts/useToast';
import { formatDate } from '../utils/sanitize';
import ConfirmDialog from '../components/ConfirmDialog';
import LoadingSpinner from '../components/LoadingSpinner';

function AdminDashboard() {
  const toast = useToast();

  const [tab, setTab] = useState('overview'); // 'overview' | 'users' | 'jobs' | 'companies'
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [busyId, setBusyId] = useState(null);
  const [runningMaint, setRunningMaint] = useState(false);
  const [confirmAction, setConfirmAction] = useState(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminService.getOverview();
      setData(res);
    } catch (err) {
      console.error('Admin overview load error:', err);
      setError(err.message || 'Unable to load admin console data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleToggleUserStatus = async (u) => {
    setBusyId(u.id);
    try {
      await adminService.toggleUserStatus(u.id, !u.status);
      setData((prev) => ({
        ...prev,
        users: prev.users.map((item) =>
          item.id === u.id ? { ...item, status: !u.status } : item
        ),
      }));
      toast.success(`Account ${!u.status ? 'enabled' : 'suspended'} successfully.`);
    } catch (err) {
      toast.error(err.message || 'Unable to update user status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleUpdateJobStatus = async (job, status) => {
    setBusyId(job.$id);
    try {
      await adminService.updateJobStatus(job.$id, status);
      setData((prev) => ({
        ...prev,
        jobs: prev.jobs.map((j) => (j.$id === job.$id ? { ...j, status } : j)),
      }));
      toast.success(`Job "${job.title}" updated to ${status}.`);
    } catch (err) {
      toast.error(err.message || 'Unable to update job status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteJob = async (job) => {
    setBusyId(job.$id);
    try {
      await adminService.deleteJob(job.$id);
      setData((prev) => ({
        ...prev,
        jobs: prev.jobs.filter((j) => j.$id !== job.$id),
      }));
      toast.success(`Job "${job.title}" permanently removed.`);
    } catch (err) {
      toast.error(err.message || 'Unable to delete job.');
    } finally {
      setBusyId(null);
      setConfirmAction(null);
    }
  };

  const handleRunMaintenance = async () => {
    setRunningMaint(true);
    try {
      const summary = await adminService.runMaintenance();
      toast.success(
        `Maintenance complete: ${summary.expiredJobsClosed} expired job(s) closed, ${summary.staleNotificationsDeleted} old notification(s) purged.`
      );
      await loadOverview();
    } catch (err) {
      toast.error(err.message || 'Maintenance run failed.');
    } finally {
      setRunningMaint(false);
    }
  };

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return (data?.users || []).filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (q && !`${u.name} ${u.email}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [data?.users, searchQuery, roleFilter]);

  const filteredJobs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return (data?.jobs || []).filter((j) => {
      if (q && !`${j.title} ${j.category || ''} ${j.status}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [data?.jobs, searchQuery]);

  if (loading) {
    return <LoadingSpinner fullScreen message="Verifying administrator privileges..." />;
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F8F9FA] py-6 sm:py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EDF7F2] text-[#2D8A68] text-xs font-semibold mb-2">
              <ShieldCheck size={14} />
              Server-Verified Administrator Console
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">Platform Administration</h1>
            <p className="text-sm text-gray-600 mt-1">
              Manage users, moderate job listings, monitor employers &amp; applications, and run maintenance.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleRunMaintenance}
              disabled={runningMaint}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-white text-[#2D8A68] border border-[#2D8A68]/60 rounded-lg text-sm font-semibold hover:bg-[#EDF7F2] disabled:opacity-60"
            >
              <Wrench size={15} />
              {runningMaint ? 'Running...' : 'Run Maintenance'}
            </button>
            <button
              type="button"
              onClick={loadOverview}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#2D8A68] text-white rounded-lg text-sm font-semibold hover:bg-[#237154]"
            >
              <RefreshCw size={15} />
              Refresh
            </button>
          </div>
        </div>

        {error ? (
          <div className="bg-white rounded-xl border border-red-200 p-8 text-center">
            <AlertCircle size={36} className="text-red-500 mx-auto mb-3" />
            <h2 className="text-base font-bold text-gray-900 mb-1">Administrator Access Denied or Unavailable</h2>
            <p className="text-sm text-gray-600 mb-4 max-w-md mx-auto">{error}</p>
            <button
              type="button"
              onClick={loadOverview}
              className="px-4 py-2 bg-gray-900 text-white rounded-lg text-sm font-medium"
            >
              Retry
            </button>
          </div>
        ) : (
          <>
            {/* KPI Row */}
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
              {[
                { label: 'Total Users', value: data?.stats?.totalUsers ?? 0, icon: Users },
                { label: 'Candidates', value: data?.stats?.totalCandidates ?? 0, icon: Users },
                { label: 'Employers', value: data?.stats?.totalEmployers ?? 0, icon: Building2 },
                {
                  label: 'Active / Total Jobs',
                  value: `${data?.stats?.activeJobs ?? 0} / ${data?.stats?.totalJobs ?? 0}`,
                  icon: Briefcase,
                },
                { label: 'Applications', value: data?.stats?.totalApplications ?? 0, icon: FileText },
              ].map((stat) => {
                const Icon = stat.icon;
                return (
                  <div key={stat.label} className="bg-white rounded-xl border border-gray-200 p-4 sm:p-5">
                    <div className="p-2 w-fit rounded-lg bg-[#EDF7F2] text-[#2D8A68] mb-3">
                      <Icon size={18} />
                    </div>
                    <div className="text-xl sm:text-2xl font-bold text-gray-900">{stat.value}</div>
                    <div className="text-xs text-gray-500 mt-0.5">{stat.label}</div>
                  </div>
                );
              })}
            </div>

            {/* Tabs */}
            <div className="flex flex-wrap gap-2 border-b border-gray-200 pb-3">
              {[
                { id: 'overview', label: 'Overview' },
                { id: 'users', label: `Users (${data?.users?.length || 0})` },
                { id: 'jobs', label: `Jobs (${data?.jobs?.length || 0})` },
                { id: 'companies', label: `Companies (${data?.employers?.length || 0})` },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setTab(t.id);
                    setSearchQuery('');
                  }}
                  className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
                    tab === t.id
                      ? 'bg-[#2D8A68] text-white'
                      : 'bg-white text-gray-700 border border-gray-200 hover:border-[#2D8A68]/50'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {tab === 'overview' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <section className="bg-white rounded-xl border border-gray-200 p-5">
                  <h2 className="text-base font-bold text-gray-900 mb-3">Recent User Registrations</h2>
                  <div className="divide-y divide-gray-100">
                    {(data?.users || []).slice(0, 6).map((u) => (
                      <div key={u.id} className="py-2.5 flex items-center justify-between gap-2 text-xs sm:text-sm">
                        <div className="min-w-0">
                          <div className="font-semibold text-gray-900 truncate">{u.name || 'Unnamed User'}</div>
                          <div className="text-xs text-gray-500 truncate">{u.email}</div>
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-gray-100 text-gray-700 capitalize shrink-0">
                          {u.role}
                        </span>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="bg-white rounded-xl border border-gray-200 p-5">
                  <h2 className="text-base font-bold text-gray-900 mb-3">Recent Application Activity</h2>
                  {(data?.applications || []).length === 0 ? (
                    <p className="text-sm text-gray-500 py-6 text-center">No applications recorded yet.</p>
                  ) : (
                    <div className="divide-y divide-gray-100">
                      {(data?.applications || []).slice(0, 6).map((app) => (
                        <div key={app.$id} className="py-2.5 flex items-center justify-between gap-2 text-xs sm:text-sm">
                          <div className="min-w-0">
                            <div className="font-semibold text-gray-900 truncate">Application #{app.$id.slice(0, 8)}</div>
                            <div className="text-xs text-gray-500">Submitted {formatDate(app.applied_date)}</div>
                          </div>
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#EDF7F2] text-[#2D8A68] shrink-0">
                            {app.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            )}

            {tab === 'users' && (
              <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-4">
                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="relative flex-1">
                    <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search users by name or email..."
                      className="w-full h-10 pl-9 pr-3 border border-gray-200 rounded-lg text-sm"
                    />
                  </div>
                  <select
                    value={roleFilter}
                    onChange={(e) => setRoleFilter(e.target.value)}
                    className="h-10 px-3 border border-gray-200 rounded-lg text-sm bg-white sm:w-44"
                  >
                    <option value="all">All Roles</option>
                    <option value="jobseeker">Job Seekers</option>
                    <option value="employer">Employers</option>
                    <option value="admin">Admins</option>
                  </select>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-gray-200 text-xs uppercase text-gray-500">
                        <th className="py-3 px-3">User</th>
                        <th className="py-3 px-3">Role</th>
                        <th className="py-3 px-3">Status</th>
                        <th className="py-3 px-3">Joined</th>
                        <th className="py-3 px-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {filteredUsers.map((u) => (
                        <tr key={u.id} className="hover:bg-gray-50">
                          <td className="py-3 px-3">
                            <div className="font-semibold text-gray-900">{u.name || 'Unnamed'}</div>
                            <div className="text-xs text-gray-500">{u.email}</div>
                          </td>
                          <td className="py-3 px-3 capitalize">{u.role}</td>
                          <td className="py-3 px-3">
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                                u.status ? 'bg-[#EDF7F2] text-[#2D8A68]' : 'bg-red-100 text-red-800'
                              }`}
                            >
                              {u.status ? <CheckCircle2 size={12} /> : <Ban size={12} />}
                              {u.status ? 'Active' : 'Suspended'}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-gray-600">{formatDate(u.createdAt)}</td>
                          <td className="py-3 px-3 text-right">
                            {u.role !== 'admin' && (
                              <button
                                type="button"
                                disabled={busyId === u.id}
                                onClick={() => handleToggleUserStatus(u)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                                  u.status
                                    ? 'bg-red-50 text-red-700 hover:bg-red-100'
                                    : 'bg-[#EDF7F2] text-[#2D8A68] hover:bg-[#d8efe4]'
                                } disabled:opacity-50`}
                              >
                                {u.status ? 'Suspend' : 'Reactivate'}
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {tab === 'jobs' && (
              <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-4">
                <div className="relative">
                  <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search jobs by title, category, or status..."
                    className="w-full h-10 pl-9 pr-3 border border-gray-200 rounded-lg text-sm"
                  />
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-gray-200 text-xs uppercase text-gray-500">
                        <th className="py-3 px-3">Job Title</th>
                        <th className="py-3 px-3">Type</th>
                        <th className="py-3 px-3">Status</th>
                        <th className="py-3 px-3">Posted</th>
                        <th className="py-3 px-3 text-right">Moderation</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {filteredJobs.map((job) => (
                        <tr key={job.$id} className="hover:bg-gray-50">
                          <td className="py-3 px-3 font-semibold text-gray-900">{job.title}</td>
                          <td className="py-3 px-3 text-gray-600">{job.job_type} · {job.work_type || 'On-site'}</td>
                          <td className="py-3 px-3">
                            <select
                              aria-label={`Moderate status for ${job.title}`}
                              value={job.status}
                              disabled={busyId === job.$id}
                              onChange={(e) => handleUpdateJobStatus(job, e.target.value)}
                              className="h-8 px-2 border border-gray-200 rounded-md text-xs bg-white"
                            >
                              <option value="Active">Active</option>
                              <option value="Draft">Draft</option>
                              <option value="Ended">Ended</option>
                            </select>
                          </td>
                          <td className="py-3 px-3 text-gray-600">{formatDate(job.posted_at)}</td>
                          <td className="py-3 px-3 text-right">
                            <button
                              type="button"
                              disabled={busyId === job.$id}
                              onClick={() => setConfirmAction({ type: 'delete-job', job })}
                              className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg"
                              aria-label={`Delete ${job.title}`}
                            >
                              <Trash2 size={15} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {tab === 'companies' && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {(data?.employers || []).map((emp) => (
                  <article key={emp.$id} className="bg-white rounded-xl border border-gray-200 p-5">
                    <h3 className="text-base font-bold text-gray-900">{emp.company_name}</h3>
                    <p className="text-xs text-[#2B80E3] font-medium mt-0.5">
                      {emp.industry || 'Industry not specified'} · {emp.location || 'Location not specified'}
                    </p>
                    <p className="text-xs text-gray-600 mt-2 line-clamp-3">
                      {emp.description || emp.about_us || 'No company description provided.'}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(confirmAction)}
        title="Delete Job Listing"
        message={
          confirmAction?.job ? (
            <>
              Permanently remove <strong className="text-gray-900">{confirmAction.job.title}</strong>{' '}
              from the platform? This action cannot be undone.
            </>
          ) : (
            ''
          )
        }
        confirmLabel="Yes, Delete Job"
        loading={Boolean(busyId)}
        onConfirm={() => confirmAction?.job && handleDeleteJob(confirmAction.job)}
        onCancel={() => setConfirmAction(null)}
      />
    </div>
  );
}

export default AdminDashboard;

