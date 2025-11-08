import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../supabaseClient';
import {
  Briefcase,
  Building,
  Calendar,
  MapPin,
  DollarSign,
  Clock,
  X,
  CheckCircle,
  AlertCircle
} from 'lucide-react';

function Applicants_Management() {
  const { user } = useAuth();
  const [jobSeekerId, setJobSeekerId] = useState(null);
  const [applications, setApplications] = useState([]);
  const [jobs, setJobs] = useState({});
  const [employers, setEmployers] = useState({});
  const [loading, setLoading] = useState(true);
  const [withdrawApplication, setWithdrawApplication] = useState(null);
  const [withdrawing, setWithdrawing] = useState(false);

  // Get job seeker ID
  useEffect(() => {
    const getJobSeekerId = async () => {
      if (user) {
        try {
          const { data, error } = await supabase
            .from('Job_Seekers')
            .select('id')
            .eq('user_id', user.id)
            .single();

          if (data && !error) {
            setJobSeekerId(data.id);
          } else {
            console.error('No job seeker found for user:', user.id);
          }
        } catch (error) {
          console.error('Error fetching job seeker ID:', error);
        }
      }
    };

    getJobSeekerId();
  }, [user]);

  // Fetch applications and related data
  useEffect(() => {
    const fetchApplications = async () => {
      if (!jobSeekerId) {
        setLoading(false);
        return;
      }

      setLoading(true);
      try {
        console.log('Fetching applications for job seeker:', jobSeekerId);

        // Fetch applications for this job seeker
        const { data: applicationsData, error: appsError } = await supabase
          .from('Applications')
          .select('*')
          .eq('Job_Seeker_id', jobSeekerId)
          .order('Applied_date', { ascending: false });

        if (appsError) throw appsError;

        console.log('Applications found:', applicationsData);

        if (applicationsData && applicationsData.length > 0) {
          // Get unique job IDs and employer IDs
          const jobIds = [...new Set(applicationsData.map(app => app.Job_id))];
          const employerIds = [...new Set(applicationsData.map(app => app.Employer_id))];

          // Fetch job details
          const { data: jobsData, error: jobsError } = await supabase
            .from('Jobs')
            .select('*')
            .in('JobID', jobIds);

          if (jobsError) throw jobsError;

          const jobsMap = {};
          jobsData?.forEach(job => {
            jobsMap[job.JobID] = job;
          });
          setJobs(jobsMap);

          // Fetch employer details
          const { data: employersData, error: employersError } = await supabase
            .from('Employers')
            .select('*')
            .in('EmployerID', employerIds);

          if (employersError) throw employersError;

          const employersMap = {};
          employersData?.forEach(employer => {
            employersMap[employer.EmployerID] = employer;
          });
          setEmployers(employersMap);

          setApplications(applicationsData || []);
        } else {
          setApplications([]);
        }

      } catch (error) {
        console.error('Error fetching applications:', error);
        setApplications([]);
      } finally {
        setLoading(false);
      }
    };

    fetchApplications();
  }, [jobSeekerId]);

  const handleWithdraw = async (applicationId) => {
    if (!applicationId) return;

    setWithdrawing(true);
    try {
      const { error } = await supabase
        .from('Applications')
        .delete()
        .eq('ApplicationID', applicationId)
        .eq('Job_Seeker_id', jobSeekerId);

      if (error) throw error;

      // Remove application from local state
      setApplications(prev => prev.filter(app => app.ApplicationID !== applicationId));
      
      alert('Application withdrawn successfully!');
      setWithdrawApplication(null);
    } catch (error) {
      console.error('Error withdrawing application:', error);
      alert('Error withdrawing application: ' + error.message);
    } finally {
      setWithdrawing(false);
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'Applied':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'Short Listed':
        return 'bg-purple-100 text-purple-800 border-purple-200';
      case 'Selected for Interview':
        return 'bg-green-100 text-green-800 border-green-200';
      case 'Rejected':
        return 'bg-red-100 text-red-800 border-red-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'Applied':
        return <Clock size={16} />;
      case 'Short Listed':
        return <CheckCircle size={16} />;
      case 'Selected for Interview':
        return <CheckCircle size={16} />;
      case 'Rejected':
        return <X size={16} />;
      default:
        return <Clock size={16} />;
    }
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 p-6">
        <div className="max-w-7xl mx-auto">
          <h1 className="text-3xl font-bold text-gray-900 mb-8">My Job Applications</h1>
          <div className="text-center py-16">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Loading your applications...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header Section */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">My Job Applications</h1>
          <p className="text-gray-600 text-base">
            Track and manage all your job applications in one place.
          </p>
        </div>

        {/* Applications List */}
        {applications.length === 0 ? (
          <div className="bg-white rounded-xl p-8 border-2 border-gray-200 text-center">
            <Briefcase size={48} className="mx-auto mb-4 text-gray-300" />
            <p className="text-gray-600 text-lg mb-2">No applications found</p>
            <p className="text-gray-500">You haven't applied to any jobs yet.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {applications.map((application) => {
              const job = jobs[application.Job_id];
              const employer = employers[application.Employer_id];

              if (!job || !employer) return null;

              return (
                <div
                  key={application.ApplicationID}
                  className="bg-white rounded-xl border-2 border-gray-200 p-6 hover:shadow-lg transition-shadow"
                >
                  {/* Job Title and Company */}
                  <div className="mb-4">
                    <h3 className="text-lg font-bold text-gray-900 mb-2 line-clamp-2">
                      {job.Title}
                    </h3>
                    <div className="flex items-center gap-2 text-gray-600 mb-3">
                      <Building size={16} />
                      <span className="text-sm">{employer.CompanyName}</span>
                    </div>
                  </div>

                  {/* Job Details */}
                  <div className="space-y-2 mb-4">
                    {job.SalaryRange && (
                      <div className="flex items-center gap-2 text-sm text-gray-600">
                        <DollarSign size={14} />
                        <span>{job.SalaryRange}</span>
                      </div>
                    )}
                    {job.JobType && (
                      <div className="flex items-center gap-2 text-sm text-gray-600">
                        <Briefcase size={14} />
                        <span>{job.JobType}</span>
                      </div>
                    )}
                    {employer.Location && (
                      <div className="flex items-center gap-2 text-sm text-gray-600">
                        <MapPin size={14} />
                        <span>{employer.Location}</span>
                      </div>
                    )}
                    {application.Applied_date && (
                      <div className="flex items-center gap-2 text-sm text-gray-600">
                        <Calendar size={14} />
                        <span>Applied: {formatDate(application.Applied_date)}</span>
                      </div>
                    )}
                  </div>

                  {/* Status and Actions */}
                  <div className="flex items-center justify-between pt-4 border-t border-gray-200">
                    <div className={`flex items-center gap-2 px-3 py-1 rounded-full text-sm font-medium border ${getStatusColor(application.Status)}`}>
                      {getStatusIcon(application.Status)}
                      {application.Status}
                    </div>
                    
                    <button
                      onClick={() => setWithdrawApplication(application)}
                      className="px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors text-sm font-medium"
                      disabled={application.Status === 'Selected for Interview'}
                    >
                      Withdraw
                    </button>
                  </div>

                  {/* Warning for Selected applications */}
                  {application.Status === 'Selected for Interview' && (
                    <div className="mt-3 p-2 bg-yellow-50 border border-yellow-200 rounded-lg">
                      <p className="text-xs text-yellow-800 text-center">
                        Cannot withdraw from selected applications
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Withdraw Confirmation Modal */}
        {withdrawApplication && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-xl p-6 max-w-md w-full border-2 border-gray-200">
              <div className="flex items-center gap-3 mb-4">
                <AlertCircle size={24} className="text-red-500" />
                <h3 className="text-lg font-bold text-gray-900">Withdraw Application</h3>
              </div>
              
              <p className="text-gray-600 mb-6">
                Are you sure you want to withdraw your application for{' '}
                <strong>{jobs[withdrawApplication.Job_id]?.Title}</strong> at{' '}
                <strong>{employers[withdrawApplication.Employer_id]?.CompanyName}</strong>?
                This action cannot be undone.
              </p>

              <div className="flex gap-3">
                <button
                  onClick={() => setWithdrawApplication(null)}
                  className="flex-1 px-4 py-2 border-2 border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors font-medium"
                  disabled={withdrawing}
                >
                  Cancel
                </button>
                <button
                  onClick={() => handleWithdraw(withdrawApplication.ApplicationID)}
                  className="flex-1 px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors font-medium flex items-center justify-center gap-2"
                  disabled={withdrawing}
                >
                  {withdrawing ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                      Withdrawing...
                    </>
                  ) : (
                    'Yes, Withdraw'
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default Applicants_Management;