import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Plus,
  X,
  Calendar,
  DollarSign,
  Briefcase,
  User,
  BookOpen,
  GraduationCap,
  Type,
  Bold,
  Italic,
  List,
  ListOrdered,
  Edit,
  Trash2,
  Eye,
  EyeOff,
  Search,
  AlertCircle,
  RefreshCw,
  Loader2,
} from 'lucide-react';
import { useAuth } from '../contexts/useAuth';
import { useToast } from '../contexts/useToast';
import { isAppwriteConfigured, appwriteConfigError } from '../lib/appwrite';
import {
  getEmployerByUserId,
  listEmployerJobs,
  listApplicationsByEmployer,
  createJobPosting,
  updateJobPosting,
  deleteJobPosting,
} from '../services/appwriteDb';
import { sanitizeHtml, formatCurrencyLKR, formatDate } from '../utils/sanitize';
import ConfirmDialog from '../components/ConfirmDialog';
import LoadingSpinner from '../components/LoadingSpinner';

const JOB_TYPES = ['Full-Time', 'Part-Time', 'Intern', 'Contract'];
const WORK_TYPES = ['On-site', 'Remote', 'Hybrid'];
const JOB_CATEGORIES = [
  'Engineering & Tech',
  'Design & UX',
  'AI & Data',
  'Product & Management',
  'Finance & FinTech',
  'Marketing & Sales',
  'Operations & HR',
];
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
const STATUS_OPTIONS = ['Active', 'Draft', 'Ended'];

const INITIAL_FORM_STATE = {
  title: '',
  shortDescription: '',
  responsibilities: '',
  requirements: '',
  preferredSkills: '',
  benefits: '',
  category: 'Engineering & Tech',
  salaryMin: 50000,
  salaryMax: 150000,
  jobType: '',
  workType: 'On-site',
  experienceLevel: '',
  education: '',
  deadline: '',
  status: 'Active',
  details: '',
};

const getStatusBadgeClass = (status) => {
  switch (status) {
    case 'Active':
      return 'bg-[#EDF7F2] text-[#2D8A68]';
    case 'Draft':
      return 'bg-amber-100 text-amber-800';
    case 'Ended':
      return 'bg-red-100 text-red-800';
    default:
      return 'bg-gray-100 text-gray-800';
  }
};

const parseSalaryRange = (salaryRange) => {
  if (!salaryRange || typeof salaryRange !== 'string') {
    return { salaryMin: 50000, salaryMax: 150000 };
  }
  const parts = salaryRange.split(' - ');
  if (parts.length !== 2) {
    return { salaryMin: 50000, salaryMax: 150000 };
  }
  const parsedMin = Math.round(parseFloat(parts[0].replace(/[^0-9.]/g, ''))) || 50000;
  const parsedMax = Math.round(parseFloat(parts[1].replace(/[^0-9.]/g, ''))) || 150000;
  return {
    salaryMin: Math.min(Math.max(parsedMin, 15000), 1000000),
    salaryMax: Math.min(Math.max(parsedMax, parsedMin), 1000000),
  };
};

function Job_Management() {
  const { user } = useAuth();
  const toast = useToast();
  const editorRef = useRef(null);

  const [employerId, setEmployerId] = useState(null);
  const [jobs, setJobs] = useState([]);
  const [applicationsCount, setApplicationsCount] = useState({});
  const [initialLoading, setInitialLoading] = useState(true);
  const [fetchError, setFetchError] = useState(null);

  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [editingJob, setEditingJob] = useState(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All Statuses');
  const [formData, setFormData] = useState(INITIAL_FORM_STATE);

  const loadEmployerJobs = useCallback(async () => {
    if (!user) return;
    if (!isAppwriteConfigured) {
      setFetchError(appwriteConfigError || 'Appwrite database is not configured.');
      setInitialLoading(false);
      return;
    }

    setInitialLoading(true);
    setFetchError(null);

    try {
      const emp = await getEmployerByUserId(user.id);
      if (!emp) {
        setEmployerId(null);
        setJobs([]);
        return;
      }

      setEmployerId(emp.EmployerID);

      const [jobsList, appsList] = await Promise.all([
        listEmployerJobs(emp.EmployerID),
        listApplicationsByEmployer(emp.EmployerID),
      ]);

      setJobs(jobsList);

      const countMap = {};
      appsList.forEach((app) => {
        countMap[app.Job_id] = (countMap[app.Job_id] || 0) + 1;
      });
      setApplicationsCount(countMap);
    } catch (err) {
      console.error('Error loading employer jobs:', err);
      setFetchError('Unable to load your job postings right now.');
    } finally {
      setInitialLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadEmployerJobs();
  }, [loadEmployerJobs]);

  // Prevent background scrolling when modal open & sync rich editor cleanly (prevents cursor reset)
  useEffect(() => {
    if (showForm) {
      document.body.style.overflow = 'hidden';
      if (editorRef.current) {
        editorRef.current.innerHTML = sanitizeHtml(formData.details || '');
      }
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
    // Intentionally sync editor DOM only when opening modal or changing editingJob
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showForm, editingJob]);

  const filteredJobs = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return jobs.filter((job) => {
      if (q && !job.Title?.toLowerCase().includes(q)) return false;
      if (statusFilter !== 'All Statuses' && job.Status !== statusFilter) return false;
      return true;
    });
  }, [jobs, searchTerm, statusFilter]);

  const openCreateModal = () => {
    setEditingJob(null);
    setFormData(INITIAL_FORM_STATE);
    setShowForm(true);
  };

  const openEditModal = (job) => {
    const { salaryMin, salaryMax } = parseSalaryRange(job.SalaryRange);
    setEditingJob(job);
    setFormData({
      title: job.Title || '',
      shortDescription: job.Description || '',
      responsibilities: job.Responsibilities || '',
      requirements: job.Requirements || '',
      preferredSkills: job.PreferredSkills || '',
      benefits: job.Benefits || '',
      category: job.Category || 'Engineering & Tech',
      salaryMin,
      salaryMax,
      jobType: job.JobType || '',
      workType: job.WorkType || 'On-site',
      experienceLevel: job.ExperienceLevel || '',
      education: job.EducationReq || '',
      deadline: job.ApplicationDeadline ? job.ApplicationDeadline.split('T')[0] : '',
      status: job.Status || 'Draft',
      details: job.Details || '',
    });
    setShowForm(true);
  };

  const closeFormModal = () => {
    setShowForm(false);
    setEditingJob(null);
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSalaryChange = (type, value) => {
    const num = parseInt(value, 10) || 15000;
    setFormData((prev) => {
      const next = { ...prev, [type]: num };
      if (next.salaryMin > next.salaryMax) {
        if (type === 'salaryMin') next.salaryMax = next.salaryMin;
        else next.salaryMin = next.salaryMax;
      }
      return next;
    });
  };

  const formatText = (command, value = null) => {
    if (!editorRef.current) return;
    editorRef.current.focus();
    document.execCommand(command, false, value);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!employerId || !isAppwriteConfigured) {
      toast.error('Employer profile not found. Please complete your company profile first.');
      return;
    }

    const sanitizedDetails = sanitizeHtml(editorRef.current?.innerHTML || formData.details || '');

    const payload = {
      title: formData.title.trim(),
      description: formData.shortDescription.trim(),
      responsibilities: formData.responsibilities.trim(),
      requirements: formData.requirements.trim(),
      preferredSkills: formData.preferredSkills.trim(),
      benefits: formData.benefits.trim(),
      category: formData.category || 'Engineering & Tech',
      salaryRange: `${formatCurrencyLKR(formData.salaryMin)} - ${formatCurrencyLKR(formData.salaryMax)}`,
      jobType: formData.jobType,
      workType: formData.workType || 'On-site',
      experienceLevel: formData.experienceLevel,
      educationReq: formData.education.trim(),
      applicationDeadline: formData.deadline,
      details: sanitizedDetails,
      status: formData.status,
    };

    setSaving(true);
    try {
      if (editingJob) {
        await updateJobPosting(editingJob.JobID, payload);
        toast.success('Job posting updated successfully!');
      } else {
        await createJobPosting(employerId, user.id, payload);
        toast.success('New job posted successfully!');
      }

      closeFormModal();
      setFormData(INITIAL_FORM_STATE);
      await loadEmployerJobs();
    } catch (err) {
      console.error('Error saving job posting:', err);
      toast.error(err.message || 'Unable to save job posting. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (job) => {
    if (!employerId || !isAppwriteConfigured) return;
    const newStatus = job.Status === 'Active' ? 'Draft' : 'Active';

    try {
      await updateJobPosting(job.JobID, { status: newStatus });

      setJobs((prev) =>
        prev.map((j) => (j.JobID === job.JobID ? { ...j, Status: newStatus } : j))
      );
      toast.success(`Job status updated to ${newStatus}.`);
    } catch (err) {
      console.error('Error toggling job status:', err);
      toast.error('Unable to update job status.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || !employerId || !isAppwriteConfigured) return;
    setDeleting(true);
    try {
      await deleteJobPosting(deleteTarget.JobID);

      setJobs((prev) => prev.filter((j) => j.JobID !== deleteTarget.JobID));
      toast.success('Job posting deleted.');
      setDeleteTarget(null);
    } catch (err) {
      console.error('Error deleting job:', err);
      toast.error(err.message || 'Unable to delete job posting.');
    } finally {
      setDeleting(false);
    }
  };

  if (initialLoading) {
    return <LoadingSpinner fullScreen message="Loading your job postings..." />;
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F8F9FA] py-6 sm:py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">Job Management</h1>
            <p className="text-sm sm:text-base text-gray-600 mt-1">
              Create, edit, publish, and track all of your company&apos;s job postings.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center justify-center gap-2 bg-[#2D8A68] text-white px-5 py-2.5 rounded-lg hover:bg-[#237154] transition-colors font-semibold text-sm shrink-0"
          >
            <Plus size={18} />
            Post New Job
          </button>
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
          <div className="bg-white rounded-xl p-5 sm:p-6 border border-gray-200 shadow-2xs">
            <div className="mb-5">
              <h2 className="text-lg sm:text-xl font-bold text-gray-900">My Job Postings</h2>
              <p className="text-xs sm:text-sm text-gray-600 mt-0.5">
                Showing {filteredJobs.length} of {jobs.length} total job
                {jobs.length === 1 ? '' : 's'}.
              </p>
            </div>

            {/* Search and Filter */}
            <div className="flex flex-col sm:flex-row gap-3 mb-6">
              <div className="relative flex-1">
                <Search
                  size={16}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"
                />
                <input
                  type="text"
                  placeholder="Search by job title..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full h-10 pl-10 pr-3 border border-gray-300 rounded-lg text-sm focus:border-gray-900 focus:outline-none"
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter by status"
                className="h-10 px-3 border border-gray-300 rounded-lg text-sm bg-white focus:border-gray-900 focus:outline-none sm:w-48"
              >
                <option value="All Statuses">All Statuses</option>
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            {filteredJobs.length === 0 ? (
              <div className="text-center py-12 px-4 border border-dashed border-gray-200 rounded-xl">
                <Briefcase size={38} className="mx-auto mb-3 text-gray-300" />
                <p className="text-gray-700 font-medium text-base">
                  {jobs.length === 0 ? 'No job postings yet' : 'No jobs match your filters'}
                </p>
                <p className="text-gray-500 text-sm mt-1">
                  {jobs.length === 0
                    ? 'Click "Post New Job" above to publish your first opening.'
                    : 'Try adjusting your search or status filter.'}
                </p>
              </div>
            ) : (
              <>
                {/* Mobile Card List (< md) */}
                <div className="md:hidden space-y-3">
                  {filteredJobs.map((job) => (
                    <div
                      key={job.JobID}
                      className="p-4 rounded-xl border border-gray-200 bg-gray-50/50 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-semibold text-gray-900 text-sm leading-snug">
                          {job.Title}
                        </h3>
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold shrink-0 ${getStatusBadgeClass(job.Status)}`}
                        >
                          {job.Status}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs text-gray-600">
                        <div>
                          <span className="text-gray-400 block">Applications</span>
                          <span className="font-semibold text-gray-900">
                            {applicationsCount[job.JobID] || 0}
                          </span>
                        </div>
                        <div>
                          <span className="text-gray-400 block">Deadline</span>
                          <span className="font-medium text-gray-800">
                            {formatDate(job.ApplicationDeadline, {}, 'N/A')}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 pt-2 border-t border-gray-200">
                        <button
                          type="button"
                          onClick={() => openEditModal(job)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium text-blue-700 bg-blue-50 rounded-lg hover:bg-blue-100"
                        >
                          <Edit size={14} />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(job)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium text-amber-800 bg-amber-50 rounded-lg hover:bg-amber-100"
                        >
                          {job.Status === 'Active' ? <EyeOff size={14} /> : <Eye size={14} />}
                          {job.Status === 'Active' ? 'Draft' : 'Publish'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(job)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium text-red-700 bg-red-50 rounded-lg hover:bg-red-100"
                        >
                          <Trash2 size={14} />
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Desktop Table (md+) */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-gray-200 text-xs uppercase tracking-wider text-gray-500">
                        <th className="py-3.5 px-4 font-semibold">Job Title</th>
                        <th className="py-3.5 px-4 font-semibold">Status</th>
                        <th className="py-3.5 px-4 font-semibold">Applications</th>
                        <th className="py-3.5 px-4 font-semibold">Posted Date</th>
                        <th className="py-3.5 px-4 font-semibold">Deadline</th>
                        <th className="py-3.5 px-4 font-semibold text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 text-sm">
                      {filteredJobs.map((job) => (
                        <tr key={job.JobID} className="hover:bg-gray-50 transition-colors">
                          <td className="py-3.5 px-4 font-medium text-gray-900">{job.Title}</td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${getStatusBadgeClass(job.Status)}`}
                            >
                              {job.Status}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 font-semibold text-gray-900">
                            {applicationsCount[job.JobID] || 0}
                          </td>
                          <td className="py-3.5 px-4 text-gray-600">
                            {formatDate(job.PostedAt, {}, 'N/A')}
                          </td>
                          <td className="py-3.5 px-4 text-gray-600">
                            {formatDate(job.ApplicationDeadline, {}, 'N/A')}
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => openEditModal(job)}
                                className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                title="Edit Job"
                                aria-label={`Edit ${job.Title}`}
                              >
                                <Edit size={16} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleStatus(job)}
                                className="p-2 text-amber-600 hover:bg-amber-50 rounded-lg transition-colors"
                                title={job.Status === 'Active' ? 'Move to Draft' : 'Publish Active'}
                                aria-label={`Toggle status for ${job.Title}`}
                              >
                                {job.Status === 'Active' ? <EyeOff size={16} /> : <Eye size={16} />}
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(job)}
                                className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                title="Delete Job"
                                aria-label={`Delete ${job.Title}`}
                              >
                                <Trash2 size={16} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Job Posting"
        message={
          deleteTarget ? (
            <>
              Are you sure you want to permanently delete{' '}
              <strong className="text-gray-900">{deleteTarget.Title}</strong>? This action cannot
              be undone.
            </>
          ) : (
            ''
          )
        }
        confirmLabel={deleting ? 'Deleting...' : 'Delete Job'}
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      {/* Create / Edit Job Modal */}
      {showForm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="job-form-modal-title"
        >
          <div
            className="absolute inset-0 bg-black/50 backdrop-blur-[1px]"
            onClick={closeFormModal}
            aria-hidden="true"
          />

          <div className="relative bg-white rounded-2xl border border-gray-200 shadow-2xl w-full max-w-5xl max-h-[92dvh] flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-4 p-4 sm:p-6 border-b border-gray-200 shrink-0">
              <div>
                <h2 id="job-form-modal-title" className="text-xl sm:text-2xl font-bold text-gray-900">
                  {editingJob ? 'Edit Job Post' : 'Create a New Job Post'}
                </h2>
                <p className="text-xs sm:text-sm text-gray-600 mt-1">
                  {editingJob
                    ? 'Update the details for this job opening.'
                    : 'Provide clear requirements so AI matching connects you with qualified candidates.'}
                </p>
              </div>
              <button
                type="button"
                onClick={closeFormModal}
                aria-label="Close modal"
                className="text-gray-400 hover:text-gray-700 p-1.5 rounded-lg hover:bg-gray-100"
              >
                <X size={20} />
              </button>
            </div>

            {/* Modal Form Body */}
            <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0">
              <div className="flex-1 overflow-y-auto p-4 sm:p-6 scrollbar-custom">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Left Column */}
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1.5">
                        <Briefcase size={15} className="inline mr-1.5 text-[#2D8A68]" />
                        Job Title *
                      </label>
                      <input
                        type="text"
                        name="title"
                        value={formData.title}
                        onChange={handleInputChange}
                        required
                        className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm focus:border-gray-900 focus:outline-none"
                        placeholder="e.g., Senior Frontend Developer"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1.5">
                          Job Type *
                        </label>
                        <select
                          name="jobType"
                          value={formData.jobType}
                          onChange={handleInputChange}
                          required
                          className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm bg-white focus:border-gray-900 focus:outline-none"
                        >
                          <option value="">Select Job Type</option>
                          {JOB_TYPES.map((type) => (
                            <option key={type} value={type}>
                              {type}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1.5">
                          Work Type *
                        </label>
                        <select
                          name="workType"
                          value={formData.workType}
                          onChange={handleInputChange}
                          required
                          className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm bg-white focus:border-gray-900 focus:outline-none"
                        >
                          {WORK_TYPES.map((type) => (
                            <option key={type} value={type}>
                              {type}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1.5">
                          <User size={15} className="inline mr-1.5 text-[#2D8A68]" />
                          Experience Level *
                        </label>
                        <select
                          name="experienceLevel"
                          value={formData.experienceLevel}
                          onChange={handleInputChange}
                          required
                          className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm bg-white focus:border-gray-900 focus:outline-none"
                        >
                          <option value="">Select Level</option>
                          {EXPERIENCE_LEVELS.map((level) => (
                            <option key={level} value={level}>
                              {level}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1.5">
                          Job Category *
                        </label>
                        <select
                          name="category"
                          value={formData.category}
                          onChange={handleInputChange}
                          required
                          className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm bg-white focus:border-gray-900 focus:outline-none"
                        >
                          {JOB_CATEGORIES.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1.5">
                          <GraduationCap size={15} className="inline mr-1.5 text-[#2D8A68]" />
                          Education Requirements
                        </label>
                        <input
                          type="text"
                          name="education"
                          value={formData.education}
                          onChange={handleInputChange}
                          className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm focus:border-gray-900 focus:outline-none"
                          placeholder="e.g., BSc in Computer Science"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1.5">
                          Preferred Skills (Optional)
                        </label>
                        <input
                          type="text"
                          name="preferredSkills"
                          value={formData.preferredSkills}
                          onChange={handleInputChange}
                          className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm focus:border-gray-900 focus:outline-none"
                          placeholder="e.g., TypeScript, Docker, GraphQL"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1.5">
                          Benefits (Optional)
                        </label>
                        <input
                          type="text"
                          name="benefits"
                          value={formData.benefits}
                          onChange={handleInputChange}
                          className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm focus:border-gray-900 focus:outline-none"
                          placeholder="e.g., Health insurance, flexible hours"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1.5">
                          <Calendar size={15} className="inline mr-1.5 text-[#2D8A68]" />
                          Application Deadline *
                        </label>
                        <input
                          type="date"
                          name="deadline"
                          value={formData.deadline}
                          onChange={handleInputChange}
                          required
                          min={editingJob ? undefined : new Date().toISOString().split('T')[0]}
                          className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm focus:border-gray-900 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1.5">
                          Status *
                        </label>
                        <select
                          name="status"
                          value={formData.status}
                          onChange={handleInputChange}
                          required
                          className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm bg-white focus:border-gray-900 focus:outline-none"
                        >
                          {STATUS_OPTIONS.map((status) => (
                            <option key={status} value={status}>
                              {status}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Salary Range */}
                    <div className="p-4 rounded-xl bg-gray-50 border border-gray-200 space-y-3">
                      <label className="block text-sm font-semibold text-gray-900">
                        <DollarSign size={15} className="inline mr-1 text-[#2D8A68]" />
                        Salary Range (LKR)
                      </label>

                      <div>
                        <div className="flex justify-between text-xs text-gray-600 mb-1">
                          <span>Minimum</span>
                          <span className="font-semibold text-gray-900">
                            {formatCurrencyLKR(formData.salaryMin)}
                          </span>
                        </div>
                        <input
                          type="range"
                          min="15000"
                          max="1000000"
                          step="5000"
                          value={formData.salaryMin}
                          onChange={(e) => handleSalaryChange('salaryMin', e.target.value)}
                          className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer hh-slider"
                        />
                      </div>

                      <div>
                        <div className="flex justify-between text-xs text-gray-600 mb-1">
                          <span>Maximum</span>
                          <span className="font-semibold text-gray-900">
                            {formatCurrencyLKR(formData.salaryMax)}
                          </span>
                        </div>
                        <input
                          type="range"
                          min="15000"
                          max="1000000"
                          step="5000"
                          value={formData.salaryMax}
                          onChange={(e) => handleSalaryChange('salaryMax', e.target.value)}
                          className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer hh-slider"
                        />
                      </div>

                      <div className="bg-white px-3 py-2 rounded-lg border border-gray-200 text-xs sm:text-sm font-semibold text-gray-900 text-center">
                        {formatCurrencyLKR(formData.salaryMin)} &ndash;{' '}
                        {formatCurrencyLKR(formData.salaryMax)}
                      </div>
                    </div>
                  </div>

                  {/* Right Column */}
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1.5">
                        Short Description *
                      </label>
                      <textarea
                        name="shortDescription"
                        value={formData.shortDescription}
                        onChange={handleInputChange}
                        required
                        minLength={20}
                        rows={3}
                        className="w-full p-3 border border-gray-300 rounded-lg text-sm focus:border-gray-900 focus:outline-none resize-none"
                        placeholder="Brief summary of the role (at least 20 characters)"
                      />
                      <p className="text-xs text-gray-500 mt-1">
                        {formData.shortDescription.length}/20 characters minimum
                      </p>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1.5">
                        <BookOpen size={15} className="inline mr-1.5 text-[#2D8A68]" />
                        Requirements *
                      </label>
                      <textarea
                        name="requirements"
                        value={formData.requirements}
                        onChange={handleInputChange}
                        required
                        rows={4}
                        className="w-full p-3 border border-gray-300 rounded-lg text-sm focus:border-gray-900 focus:outline-none resize-none"
                        placeholder="Key technical skills, tools, and qualifications (separate sentences with periods or new lines)..."
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1.5">
                        <Type size={15} className="inline mr-1.5 text-[#2D8A68]" />
                        Detailed Description
                      </label>
                      <div className="flex flex-wrap gap-1.5 mb-2 p-2 bg-gray-50 rounded-lg border border-gray-200">
                        <button
                          type="button"
                          onClick={() => formatText('formatBlock', '<h2>')}
                          className="p-2 text-gray-700 hover:bg-gray-200 rounded transition-colors"
                          title="Heading"
                          aria-label="Heading"
                        >
                          <Type size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => formatText('bold')}
                          className="p-2 text-gray-700 hover:bg-gray-200 rounded transition-colors"
                          title="Bold"
                          aria-label="Bold"
                        >
                          <Bold size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => formatText('italic')}
                          className="p-2 text-gray-700 hover:bg-gray-200 rounded transition-colors"
                          title="Italic"
                          aria-label="Italic"
                        >
                          <Italic size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => formatText('insertUnorderedList')}
                          className="p-2 text-gray-700 hover:bg-gray-200 rounded transition-colors"
                          title="Bullet List"
                          aria-label="Bullet List"
                        >
                          <List size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => formatText('insertOrderedList')}
                          className="p-2 text-gray-700 hover:bg-gray-200 rounded transition-colors"
                          title="Numbered List"
                          aria-label="Numbered List"
                        >
                          <ListOrdered size={15} />
                        </button>
                      </div>

                      <div
                        ref={editorRef}
                        contentEditable="true"
                        suppressContentEditableWarning
                        data-placeholder="Add detailed responsibilities, perks, and role context..."
                        className="hh-rich-editor w-full min-h-[160px] max-h-[240px] p-3 border border-gray-300 rounded-lg focus:border-gray-900 focus:outline-none text-sm overflow-y-auto bg-white"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Modal Footer */}
              <div className="flex flex-col-reverse sm:flex-row gap-3 p-4 sm:p-6 border-t border-gray-200 bg-gray-50 shrink-0">
                <button
                  type="button"
                  onClick={closeFormModal}
                  disabled={saving}
                  className="flex-1 h-11 bg-white text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-100 transition-colors font-medium text-sm disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 h-11 bg-[#2D8A68] text-white rounded-lg hover:bg-[#237154] transition-colors font-semibold text-sm disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {saving && <Loader2 size={16} className="animate-spin" />}
                  {saving
                    ? editingJob
                      ? 'Updating...'
                      : 'Publishing...'
                    : editingJob
                      ? 'Update Job Post'
                      : 'Create Job Post'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Job_Management;
