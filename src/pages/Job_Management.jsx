import React, { useState, useEffect } from "react";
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
  EyeOff
} from "lucide-react";
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../supabaseClient';

function Job_Management() {
  const { user } = useAuth();
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [employerId, setEmployerId] = useState(null);
  const [jobs, setJobs] = useState([]);
  const [filteredJobs, setFilteredJobs] = useState([]);
  const [applicationsCount, setApplicationsCount] = useState({});
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [editingJob, setEditingJob] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("All Statuses");
  
  const [formData, setFormData] = useState({
    title: "",
    shortDescription: "",
    requirements: "",
    salaryMin: 15000,
    salaryMax: 45000,
    jobType: "",
    experienceLevel: "",
    education: "",
    deadline: "",
    status: "Draft",
    details: "",
  });

  const jobTypes = ["Full-Time", "Part-Time", "Intern", "Contract"];
  const experienceLevels = [
    "1 Year",
    "2 Years",
    "3 Years",
    "4 Years",
    "5 Years",
    "6 Years",
    "7 Years",
    "8 Years",
    "9 Years",
    "10+ Years",
  ];
  const statusOptions = ["Active", "Draft", "Ended"];

  // Get employer ID when component mounts
  useEffect(() => {
    const getEmployerId = async () => {
      if (user) {
        try {
          const { data, error } = await supabase
            .from('Employers')
            .select('EmployerID')
            .eq('User_id', user.id)
            .single();

          if (data && !error) {
            setEmployerId(data.EmployerID);
          }
        } catch (error) {
          console.error('Error fetching employer ID:', error);
        }
      }
    };

    getEmployerId();
  }, [user]);

  // Fetch jobs when employerId changes
  useEffect(() => {
    if (employerId) {
      fetchJobs();
    }
  }, [employerId]);

  // Filter jobs when search term or status filter changes
  useEffect(() => {
    filterJobs();
  }, [jobs, searchTerm, statusFilter]);

  const filterJobs = () => {
    let filtered = jobs;

    // Apply search filter
    if (searchTerm) {
      filtered = filtered.filter(job =>
        job.Title?.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    // Apply status filter
    if (statusFilter !== "All Statuses") {
      filtered = filtered.filter(job => job.Status === statusFilter);
    }

    setFilteredJobs(filtered);
  };

  const fetchJobs = async () => {
    try {
      const { data, error } = await supabase
        .from('Jobs')
        .select('*')
        .eq('EmployerID', employerId)
        .order('PostedAt', { ascending: false });

      if (error) throw error;
      setJobs(data || []);
    } catch (error) {
      console.error('Error fetching jobs:', error);
    }
  };

  const fetchApplicationsCount = async () => {
    try {
      if (!employerId) return;

      // Fetch applications for all jobs of this employer
      const { data, error } = await supabase
        .from('Applications')
        .select('Job_id')
        .eq('Employer_id', employerId);

      if (error) throw error;

      // Count applications per job
      const countMap = {};
      data?.forEach(app => {
        countMap[app.Job_id] = (countMap[app.Job_id] || 0) + 1;
      });

      setApplicationsCount(countMap);
    } catch (error) {
      console.error('Error fetching applications count:', error);
    }
  };

  // Fetch applications count when employerId changes
  useEffect(() => {
    if (employerId) {
      fetchApplicationsCount();
    }
  }, [employerId]);

  const handleEditJob = (job) => {
    setEditingJob(job);
    
    // Parse salary range if it exists
    let salaryMin = 15000;
    let salaryMax = 45000;
    
    if (job.SalaryRange) {
      const salaryParts = job.SalaryRange.split(' - ');
      if (salaryParts.length === 2) {
        // Remove currency symbols and commas, then parse
        salaryMin = parseInt(salaryParts[0].replace(/[^0-9]/g, '')) || 15000;
        salaryMax = parseInt(salaryParts[1].replace(/[^0-9]/g, '')) || 45000;
      }
    }

    setFormData({
      title: job.Title || "",
      shortDescription: job.Description || "",
      requirements: job.Requirements || "",
      salaryMin: salaryMin,
      salaryMax: salaryMax,
      jobType: job.JobType || "",
      experienceLevel: job.ExperienceLevel || "",
      education: job.EducationReq || "",
      deadline: job.ApplicationDeadline ? job.ApplicationDeadline.split('T')[0] : "",
      status: job.Status || "Draft",
      details: job.Details || "",
    });
    setShowForm(true);
  };

  const handleUpdateJob = async (e) => {
    e.preventDefault();
    
    if (!employerId || !editingJob) {
      alert('Error: Could not find employer information or job to update.');
      return;
    }

    setLoading(true);

    try {
      const jobData = {
        EmployerID: employerId,
        Title: formData.title,
        Description: formData.shortDescription,
        Requirements: formData.requirements,
        SalaryRange: `${formatCurrency(formData.salaryMin)} - ${formatCurrency(formData.salaryMax)}`,
        JobType: formData.jobType,
        ExperienceLevel: formData.experienceLevel,
        EducationReq: formData.education,
        ApplicationDeadline: formData.deadline,
        Details: formData.details,
        Status: formData.status
      };

      const { error } = await supabase
        .from('Jobs')
        .update(jobData)
        .eq('JobID', editingJob.JobID);

      if (error) throw error;

      alert('Job updated successfully!');
      setShowForm(false);
      setEditingJob(null);
      setFormData({
        title: "",
        shortDescription: "",
        requirements: "",
        salaryMin: 15000,
        salaryMax: 45000,
        jobType: "",
        experienceLevel: "",
        education: "",
        deadline: "",
        status: "Draft",
        details: "",
      });
      fetchJobs();

    } catch (error) {
      console.error('Error updating job:', error);
      alert('Error updating job: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleStatus = async (job) => {
    try {
      const newStatus = job.Status === "Active" ? "Draft" : "Active";
      
      const { error } = await supabase
        .from('Jobs')
        .update({ Status: newStatus })
        .eq('JobID', job.JobID);

      if (error) throw error;

      fetchJobs();
    } catch (error) {
      console.error('Error updating job status:', error);
      alert('Error updating job status: ' + error.message);
    }
  };

  const handleDeleteJob = async (jobId) => {
    try {
      const { error } = await supabase
        .from('Jobs')
        .delete()
        .eq('JobID', jobId);

      if (error) throw error;

      setDeleteConfirm(null);
      fetchJobs();
      alert('Job deleted successfully!');
    } catch (error) {
      console.error('Error deleting job:', error);
      alert('Error deleting job: ' + error.message);
    }
  };

  const handleSubmit = async (e) => {
    if (editingJob) {
      handleUpdateJob(e);
      return;
    }
    
    e.preventDefault();
    
    if (!employerId) {
      alert('Error: Could not find employer information. Please try again.');
      return;
    }

    setLoading(true);

    try {
      const jobData = {
        EmployerID: employerId,
        Title: formData.title,
        Description: formData.shortDescription,
        Requirements: formData.requirements,
        SalaryRange: `${formatCurrency(formData.salaryMin)} - ${formatCurrency(formData.salaryMax)}`,
        JobType: formData.jobType,
        ExperienceLevel: formData.experienceLevel,
        EducationReq: formData.education,
        ApplicationDeadline: formData.deadline,
        PostedAt: new Date().toISOString(),
        Details: formData.details,
        Status: formData.status
      };

      const { data, error } = await supabase
        .from('Jobs')
        .insert([jobData])
        .select();

      if (error) {
        throw error;
      }

      console.log('Job created successfully:', data);
      alert('Job posted successfully!');

      setShowForm(false);
      setFormData({
        title: "",
        shortDescription: "",
        requirements: "",
        salaryMin: 15000,
        salaryMax: 45000,
        jobType: "",
        experienceLevel: "",
        education: "",
        deadline: "",
        status: "Draft",
        details: "",
      });
      fetchJobs();

    } catch (error) {
      console.error('Error creating job:', error);
      alert('Error creating job: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // prevent body scroll when modal is open
    document.body.style.overflow = showForm ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [showForm]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSalaryChange = (type, value) => {
    const num = parseInt(value, 10) || 0;
    setFormData((prev) => {
      const next = { ...prev, [type]: num };
      if (next.salaryMin > next.salaryMax) {
        if (type === "salaryMin") next.salaryMax = next.salaryMin;
        else next.salaryMin = next.salaryMax;
      }
      return next;
    });
  };

  // Rich text editor functions
  const formatText = (command, value = null) => {
    document.execCommand(command, false, value);
    const editor = document.getElementById('details-editor');
    setFormData(prev => ({
      ...prev,
      details: editor.innerHTML
    }));
  };

  const handleEditorChange = (e) => {
    setFormData(prev => ({
      ...prev,
      details: e.target.innerHTML
    }));
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat("en-LK", {
      style: "currency",
      currency: "LKR",
      minimumFractionDigits: 2,
    }).format(amount);
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'Active': return 'bg-green-100 text-green-800';
      case 'Draft': return 'bg-yellow-100 text-yellow-800';
      case 'Ended': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header Section */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Job Management</h1>
          <p className="text-gray-600 text-base">
            Create and manage your job postings. Track applications and update job
            status as needed.
          </p>
        </div>

        {/* Post New Job Button */}
        <div className="flex justify-between items-center mb-6">
          <div></div>
          <button
            onClick={() => {
              setEditingJob(null);
              setShowForm(true);
            }}
            className="bg-green-300 text-gray-900 px-6 py-3 rounded-md border-2 border-gray-900 hover:bg-gray-900 hover:text-white transition font-medium flex items-center gap-2"
          >
            <Plus size={20} />
            Post New Job
          </button>
        </div>

        {/* My Job Postings Section */}
        <div className="bg-white rounded-xl p-6 border-2 border-gray-200 mb-6">
          <div className="mb-6">
            <h2 className="text-2xl font-bold text-gray-900 mb-2">My Job Postings</h2>
            <p className="text-gray-600 text-base">
              Manage and track all your job postings in one place. Edit, close, or delete postings as needed.
            </p>
          </div>

          {/* Search and Filter Bar */}
          <div className="flex flex-col sm:flex-row gap-4 mb-6">
            <div className="flex-1">
              <input
                type="text"
                placeholder="Search by job title..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full p-3 border-2 border-gray-200 rounded-lg focus:border-green-400 focus:outline-none transition-colors text-base"
              />
            </div>
            <select 
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="p-3 border-2 border-gray-200 rounded-lg focus:border-green-400 focus:outline-none transition-colors text-base bg-white"
            >
              <option>All Statuses</option>
              <option>Active</option>
              <option>Draft</option>
              <option>Ended</option>
            </select>
          </div>

          {/* Jobs Table */}
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b-2 border-gray-200">
                  <th className="text-left py-4 px-4 font-semibold text-gray-900">Job Title</th>
                  <th className="text-left py-4 px-4 font-semibold text-gray-900">Status</th>
                  <th className="text-left py-4 px-4 font-semibold text-gray-900">Applications</th>
                  <th className="text-left py-4 px-4 font-semibold text-gray-900">Posted Date</th>
                  <th className="text-left py-4 px-4 font-semibold text-gray-900">Expiration Date</th>
                  <th className="text-left py-4 px-4 font-semibold text-gray-900">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredJobs.map((job) => (
                  <tr key={job.JobID} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="py-4 px-4">
                      <div className="font-medium text-gray-900">{job.Title}</div>
                    </td>
                    <td className="py-4 px-4">
                      <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${getStatusColor(job.Status)}`}>
                        {job.Status}
                      </span>
                    </td>
                    <td className="py-4 px-4">
                      <div className="text-gray-900 font-medium">
                        {applicationsCount[job.JobID] || 0}
                      </div>
                    </td>
                    <td className="py-4 px-4 text-gray-600">
                      {job.PostedAt ? formatDate(job.PostedAt) : 'N/A'}
                    </td>
                    <td className="py-4 px-4 text-gray-600">
                      {job.ApplicationDeadline ? formatDate(job.ApplicationDeadline) : 'N/A'}
                    </td>
                    <td className="py-4 px-4">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleEditJob(job)}
                          className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                          title="Edit Job"
                        >
                          <Edit size={16} />
                        </button>
                        <button
                          onClick={() => handleToggleStatus(job)}
                          className="p-2 text-orange-600 hover:bg-orange-50 rounded-lg transition-colors"
                          title={job.Status === 'Active' ? 'Set to Draft' : 'Set to Active'}
                        >
                          {job.Status === 'Active' ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                        <button
                          onClick={() => setDeleteConfirm(job.JobID)}
                          className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                          title="Delete Job"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            
            {filteredJobs.length === 0 && (
              <div className="text-center py-8">
                <p className="text-gray-500 text-base">
                  {jobs.length === 0 ? 'No job postings found.' : 'No jobs match your search criteria.'}
                </p>
                <p className="text-gray-400 text-sm mt-1">
                  {jobs.length === 0 ? 'Start by posting your first job!' : 'Try adjusting your search or filter.'}
                </p>
              </div>
            )}
            
            <div className="mt-4 text-sm text-gray-500">
              Showing {filteredJobs.length} of {jobs.length} jobs
            </div>
          </div>
        </div>

        {/* Delete Confirmation Modal */}
        {deleteConfirm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div
              className="absolute inset-0 bg-black/30 backdrop-blur-sm"
              onClick={() => setDeleteConfirm(null)}
              aria-hidden="true"
            />
            <div className="relative bg-white rounded-xl border-2 border-gray-200 shadow-lg p-6 max-w-md w-full">
              <h3 className="text-lg font-bold text-gray-900 mb-2">Confirm Delete</h3>
              <p className="text-gray-600 mb-6">
                Are you sure you want to delete this job posting? This action cannot be undone.
              </p>
              <div className="flex gap-3">
                <button
                  onClick={() => setDeleteConfirm(null)}
                  className="flex-1 bg-gray-300 text-gray-700 py-2 rounded-md border-2 border-gray-400 hover:bg-gray-400 transition font-medium"
                >
                  Cancel
                </button>
                <button
                  onClick={() => handleDeleteJob(deleteConfirm)}
                  className="flex-1 bg-red-500 text-white py-2 rounded-md border-2 border-red-600 hover:bg-red-600 transition font-medium"
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Job Post Form Modal */}
        {showForm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div
              className="absolute inset-0 bg-black/30 backdrop-blur-sm"
              onClick={() => {
                setShowForm(false);
                setEditingJob(null);
              }}
              aria-hidden="true"
            />
            <div
              role="dialog"
              aria-modal="true"
              className="relative w-full h-full max-h-full mx-auto flex items-center justify-center"
            >
              <div className="bg-white rounded-xl border-2 border-gray-200 shadow-lg w-full h-full max-h-[90vh] max-w-[90vw] flex flex-col overflow-hidden">
                {/* Header */}
                <div className="flex items-center justify-between p-6 border-b-2 border-gray-200 flex-shrink-0">
                  <div>
                    <h2 className="text-2xl font-bold text-gray-900">
                      {editingJob ? 'Edit Job Post' : 'Create a New Job Post'}
                    </h2>
                    <p className="text-gray-600 text-base mt-2">
                      {editingJob ? 'Update the job details below' : 'Fill in the details below to create a new job posting'}
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      setShowForm(false);
                      setEditingJob(null);
                    }}
                    className="text-gray-400 hover:text-gray-600 transition-colors"
                    aria-label="Close"
                  >
                    <X size={24} />
                  </button>
                </div>

                {/* Form */}
                <form
                  onSubmit={handleSubmit}
                  className="flex-1 flex flex-col min-h-0"
                >
                  <div className="flex-1 overflow-y-auto p-6">
                    <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
                      {/* Left Column */}
                      <div className="space-y-6">
                        {/* Job Title */}
                        <div className="mb-6">
                          <label className="block text-base font-medium text-gray-700 mb-3">
                            <Briefcase size={18} className="inline mr-2" />
                            Job Title *
                          </label>
                          <input
                            type="text"
                            name="title"
                            value={formData.title}
                            onChange={handleInputChange}
                            required
                            className="w-full p-3 border-2 border-gray-200 rounded-lg focus:border-green-400 focus:outline-none transition-colors text-base"
                            placeholder="e.g., Senior Frontend Developer"
                          />
                        </div>

                        {/* Job Type */}
                        <div className="mb-6">
                          <label className="block text-base font-medium text-gray-700 mb-3">
                            Job Type *
                          </label>
                          <select
                            name="jobType"
                            value={formData.jobType}
                            onChange={handleInputChange}
                            required
                            className="w-full p-3 border-2 border-gray-200 rounded-lg focus:border-green-400 focus:outline-none transition-colors text-base bg-white"
                          >
                            <option value="">Select Job Type</option>
                            {jobTypes.map((type) => (
                              <option key={type} value={type}>
                                {type}
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* Experience Level */}
                        <div className="mb-6">
                          <label className="block text-base font-medium text-gray-700 mb-3">
                            <User size={18} className="inline mr-2" />
                            Experience Level *
                          </label>
                          <select
                            name="experienceLevel"
                            value={formData.experienceLevel}
                            onChange={handleInputChange}
                            required
                            className="w-full p-3 border-2 border-gray-200 rounded-lg focus:border-green-400 focus:outline-none transition-colors text-base bg-white"
                          >
                            <option value="">Select Experience Level</option>
                            {experienceLevels.map((level) => (
                              <option key={level} value={level}>
                                {level}
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* Education Requirements */}
                        <div className="mb-6">
                          <label className="block text-base font-medium text-gray-700 mb-3">
                            <GraduationCap size={18} className="inline mr-2" />
                            Education Requirements
                          </label>
                          <input
                            type="text"
                            name="education"
                            value={formData.education}
                            onChange={handleInputChange}
                            className="w-full p-3 border-2 border-gray-200 rounded-lg focus:border-green-400 focus:outline-none transition-colors text-base"
                            placeholder="e.g., Bachelor's Degree in Computer Science"
                          />
                        </div>

                        {/* Application Deadline */}
                        <div className="mb-6">
                          <label className="block text-base font-medium text-gray-700 mb-3">
                            <Calendar size={18} className="inline mr-2" />
                            Application Deadline *
                          </label>
                          <input
                            type="date"
                            name="deadline"
                            value={formData.deadline}
                            onChange={handleInputChange}
                            required
                            min={new Date().toISOString().split("T")[0]}
                            className="w-full p-3 border-2 border-gray-200 rounded-lg focus:border-green-400 focus:outline-none transition-colors text-base"
                          />
                        </div>

                        {/* Status */}
                        <div className="mb-6">
                          <label className="block text-base font-medium text-gray-700 mb-3">
                            Status *
                          </label>
                          <select
                            name="status"
                            value={formData.status}
                            onChange={handleInputChange}
                            required
                            className="w-full p-3 border-2 border-gray-200 rounded-lg focus:border-green-400 focus:outline-none transition-colors text-base bg-white"
                          >
                            {statusOptions.map((status) => (
                              <option key={status} value={status}>
                                {status}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {/* Right Column */}
                      <div className="space-y-6">
                        {/* Short Description */}
                        <div className="mb-6">
                          <label className="block text-base font-medium text-gray-700 mb-3">
                            Short Description *
                          </label>
                          <textarea
                            name="shortDescription"
                            value={formData.shortDescription}
                            onChange={handleInputChange}
                            required
                            minLength={20}
                            rows={4}
                            className="w-full p-3 border-2 border-gray-200 rounded-lg focus:border-green-400 focus:outline-none transition-colors resize-none text-base"
                            placeholder="Brief description of the job role (minimum 20 characters)"
                          />
                          <p className="text-sm text-gray-500 mt-2">
                            {formData.shortDescription.length}/20 characters minimum
                          </p>
                        </div>

                        {/* Requirements */}
                        <div className="mb-6">
                          <label className="block text-base font-medium text-gray-700 mb-3">
                            <BookOpen size={18} className="inline mr-2" />
                            Requirements *
                          </label>
                          <textarea
                            name="requirements"
                            value={formData.requirements}
                            onChange={handleInputChange}
                            required
                            rows={4}
                            className="w-full p-3 border-2 border-gray-200 rounded-lg focus:border-green-400 focus:outline-none transition-colors resize-none text-base"
                            placeholder="List the key requirements and responsibilities for this position..."
                          />
                        </div>

                        {/* Detailed Description */}
                        <div className="mb-6">
                          <label className="block text-base font-medium text-gray-700 mb-3">
                            <Type size={18} className="inline mr-2" />
                            Detailed Description
                          </label>
                          
                          {/* Rich Text Editor Toolbar */}
                          <div className="flex flex-wrap gap-2 mb-3 p-3 bg-gray-50 rounded-lg border border-gray-200">
                            <button
                              type="button"
                              onClick={() => formatText('formatBlock', '<h2>')}
                              className="p-2 text-gray-700 hover:bg-gray-200 rounded transition-colors"
                              title="Heading"
                            >
                              <Type size={16} />
                            </button>
                            <button
                              type="button"
                              onClick={() => formatText('bold')}
                              className="p-2 text-gray-700 hover:bg-gray-200 rounded transition-colors"
                              title="Bold"
                            >
                              <Bold size={16} />
                            </button>
                            <button
                              type="button"
                              onClick={() => formatText('italic')}
                              className="p-2 text-gray-700 hover:bg-gray-200 rounded transition-colors"
                              title="Italic"
                            >
                              <Italic size={16} />
                            </button>
                            <button
                              type="button"
                              onClick={() => formatText('insertUnorderedList')}
                              className="p-2 text-gray-700 hover:bg-gray-200 rounded transition-colors"
                              title="Bullet List"
                            >
                              <List size={16} />
                            </button>
                            <button
                              type="button"
                              onClick={() => formatText('insertOrderedList')}
                              className="p-2 text-gray-700 hover:bg-gray-200 rounded transition-colors"
                              title="Numbered List"
                            >
                              <ListOrdered size={16} />
                            </button>
                          </div>

                          {/* Rich Text Editor */}
                          <div
                            id="details-editor"
                            contentEditable="true"
                            onInput={handleEditorChange}
                            dangerouslySetInnerHTML={{ __html: formData.details }}
                            className="w-full min-h-[200px] p-3 border-2 border-gray-200 rounded-lg focus:border-green-400 focus:outline-none transition-colors text-base resize-none overflow-y-auto bg-white"
                            style={{ 
                              maxHeight: '300px',
                              outline: 'none'
                            }}
                            placeholder="Add detailed job description with formatting..."
                          />
                          <p className="text-sm text-gray-500 mt-2">
                            Use the toolbar above to format your text (Headings, Bold, Italic, Lists)
                          </p>
                        </div>

                        {/* Salary Range */}
                        <div className="mb-6">
                          <label className="block text-base font-medium text-gray-700 mb-4">
                            <DollarSign size={18} className="inline mr-2" />
                            Salary Range
                          </label>

                          <div className="space-y-4">
                            {/* Min Salary */}
                            <div className="mb-4">
                              <label className="block text-sm text-gray-600 mb-3">
                                Minimum Salary
                              </label>
                              <input
                                type="range"
                                min="15000"
                                max="1000000"
                                step="5000"
                                value={formData.salaryMin}
                                onChange={(e) =>
                                  handleSalaryChange("salaryMin", e.target.value)
                                }
                                className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer slider"
                              />
                              <div className="text-sm text-gray-600 mt-2">
                                {formatCurrency(formData.salaryMin)}
                              </div>
                            </div>

                            {/* Max Salary */}
                            <div className="mb-4">
                              <label className="block text-sm text-gray-600 mb-3">
                                Maximum Salary
                              </label>
                              <input
                                type="range"
                                min="15000"
                                max="1000000"
                                step="5000"
                                value={formData.salaryMax}
                                onChange={(e) =>
                                  handleSalaryChange("salaryMax", e.target.value)
                                }
                                className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer slider"
                              />
                              <div className="text-sm text-gray-600 mt-2">
                                {formatCurrency(formData.salaryMax)}
                              </div>
                            </div>

                            {/* Salary Display */}
                            <div className="bg-gray-50 p-4 rounded-lg border border-gray-200 mt-4">
                              <p className="text-base font-medium text-gray-900 text-center">
                                {formatCurrency(formData.salaryMin)} -{" "}
                                {formatCurrency(formData.salaryMax)}
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Form Actions */}
                  <div className="flex gap-3 p-6 border-t-2 border-gray-200 bg-white flex-shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setShowForm(false);
                        setEditingJob(null);
                      }}
                      disabled={loading}
                      className="flex-1 bg-gray-300 text-gray-700 py-3 rounded-md border-2 border-gray-400 hover:bg-gray-400 transition font-medium text-base disabled:opacity-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={loading}
                      className="flex-1 bg-green-300 text-gray-900 py-3 rounded-md border-2 border-gray-900 hover:bg-gray-900 hover:text-white transition font-medium text-base disabled:opacity-50"
                    >
                      {loading ? (editingJob ? 'Updating...' : 'Creating...') : (editingJob ? 'Update Job Post' : 'Create Job Post')}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Custom CSS */}
      <style>{`
        .hide-scrollbar {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
        .hide-scrollbar::-webkit-scrollbar {
          display: none;
        }

        .slider::-webkit-slider-thumb {
          appearance: none;
          height: 20px;
          width: 20px;
          border-radius: 50%;
          background: #10b981;
          cursor: pointer;
          border: 2px solid #ffffff;
          box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
        }
        .slider::-moz-range-thumb {
          height: 20px;
          width: 20px;
          border-radius: 50%;
          background: #10b981;
          cursor: pointer;
          border: 2px solid #ffffff;
          box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
        }
        .slider::-webkit-slider-track {
          background: #e5e7eb;
          height: 8px;
          border-radius: 4px;
        }
        .slider::-moz-range-track {
          background: #e5e7eb;
          height: 8px;
          border-radius: 4px;
          border: none;
        }

        #details-editor:empty:before {
          content: "Add detailed job description with formatting...";
          color: #9ca3af;
        }

        #details-editor h2 {
          font-size: 1.5rem;
          font-weight: bold;
          margin: 1rem 0 0.5rem 0;
          color: #1f2937;
        }

        #details-editor ul, #details-editor ol {
          margin: 0.5rem 0;
          padding-left: 2rem;
        }

        #details-editor li {
          margin: 0.25rem 0;
        }
      `}</style>
    </div>
  );
}

export default Job_Management;