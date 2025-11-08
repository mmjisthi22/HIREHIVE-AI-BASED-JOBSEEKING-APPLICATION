import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../supabaseClient';
import {
  User,
  Briefcase,
  GraduationCap,
  Award,
  Mail,
  Phone,
  MapPin,
  Calendar,
  Filter,
  Eye,
  X,
  ArrowLeft,
  FileText,
  Languages,
  ExternalLink
} from 'lucide-react';

function Applicants_Management() {
  const { user } = useAuth();
  const [employerId, setEmployerId] = useState(null);
  const [jobs, setJobs] = useState([]);
  const [selectedJob, setSelectedJob] = useState('');
  const [applications, setApplications] = useState([]);
  const [filteredApplications, setFilteredApplications] = useState([]);
  const [jobSeekers, setJobSeekers] = useState({});
  const [educations, setEducations] = useState({});
  const [experiences, setExperiences] = useState({});
  const [skillsFilter, setSkillsFilter] = useState('');
  const [experienceFilter, setExperienceFilter] = useState('');
  const [selectedProfile, setSelectedProfile] = useState(null);
  const [loading, setLoading] = useState(false);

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
    "10+ Years"
  ];

  // Get employer ID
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

  // Fetch jobs posted by employer
  useEffect(() => {
    const fetchJobs = async () => {
      if (employerId) {
        try {
          const { data, error } = await supabase
            .from('Jobs')
            .select('JobID, Title')
            .eq('EmployerID', employerId)
            .order('PostedAt', { ascending: false });

          if (error) throw error;
          setJobs(data || []);
        } catch (error) {
          console.error('Error fetching jobs:', error);
        }
      }
    };

    fetchJobs();
  }, [employerId]);

  // Fetch applications when job is selected
  useEffect(() => {
    const fetchApplications = async () => {
      if (selectedJob && employerId) {
        setLoading(true);
        try {
          const { data, error } = await supabase
            .from('Applications')
            .select('*')
            .eq('Job_id', selectedJob)
            .eq('Employer_id', employerId)
            .neq('Status', 'Rejected') // Exclude rejected applications
            .order('Applied_date', { ascending: false });

          if (error) throw error;
          setApplications(data || []);
        } catch (error) {
          console.error('Error fetching applications:', error);
        } finally {
          setLoading(false);
        }
      }
    };

    fetchApplications();
  }, [selectedJob, employerId]);

  // Fetch job seeker details for applications
  useEffect(() => {
    const fetchJobSeekerDetails = async () => {
      if (applications.length > 0) {
        const jobSeekerIds = [...new Set(applications.map(app => app.Job_Seeker_id))];
        
        try {
          // Fetch job seekers
          const { data: seekersData, error: seekersError } = await supabase
            .from('Job_Seekers')
            .select('*')
            .in('id', jobSeekerIds);

          if (seekersError) throw seekersError;

          const seekersMap = {};
          seekersData?.forEach(seeker => {
            seekersMap[seeker.id] = seeker;
          });
          setJobSeekers(seekersMap);

          // Fetch educations
          const { data: eduData, error: eduError } = await supabase
            .from('Education')
            .select('*')
            .in('job_seeker_id', jobSeekerIds);

          if (eduError) throw eduError;

          const eduMap = {};
          eduData?.forEach(edu => {
            if (!eduMap[edu.job_seeker_id]) {
              eduMap[edu.job_seeker_id] = [];
            }
            eduMap[edu.job_seeker_id].push(edu);
          });
          setEducations(eduMap);

          // Fetch work experiences
          const { data: expData, error: expError } = await supabase
            .from('Work_Experience')
            .select('*')
            .in('job_seeker_id', jobSeekerIds);

          if (expError) throw expError;

          const expMap = {};
          expData?.forEach(exp => {
            if (!expMap[exp.job_seeker_id]) {
              expMap[exp.job_seeker_id] = [];
            }
            expMap[exp.job_seeker_id].push(exp);
          });
          setExperiences(expMap);

        } catch (error) {
          console.error('Error fetching job seeker details:', error);
        }
      }
    };

    fetchJobSeekerDetails();
  }, [applications]);

  // Filter applications based on skills and experience
  useEffect(() => {
    let filtered = applications;

    if (skillsFilter) {
      filtered = filtered.filter(app => {
        const seeker = jobSeekers[app.Job_Seeker_id];
        if (seeker?.skills) {
          const skills = Array.isArray(seeker.skills) ? seeker.skills : JSON.parse(seeker.skills || '[]');
          return skills.some(skill => 
            skill.toLowerCase().includes(skillsFilter.toLowerCase())
          );
        }
        return false;
      });
    }

    if (experienceFilter) {
      filtered = filtered.filter(app => {
        const seekerExperiences = experiences[app.Job_Seeker_id] || [];
        // Calculate total experience in years
        let totalExperience = 0;
        seekerExperiences.forEach(exp => {
          const from = new Date(exp.from);
          const to = exp.to ? new Date(exp.to) : new Date();
          const years = (to - from) / (1000 * 60 * 60 * 24 * 365.25);
          totalExperience += years;
        });

        const filterYears = parseInt(experienceFilter);
        if (experienceFilter === '10+ Years') {
          return totalExperience >= 10;
        }
        return Math.floor(totalExperience) >= filterYears;
      });
    }

    setFilteredApplications(filtered);
  }, [applications, skillsFilter, experienceFilter, jobSeekers, experiences]);

  const handleStatusUpdate = async (applicationId, jobSeekerId, newStatus, message, title) => {
    try {
      // Update application status
      const { error: appError } = await supabase
        .from('Applications')
        .update({ Status: newStatus })
        .eq('ApplicationID', applicationId);

      if (appError) throw appError;

      // Create notification
      const { error: notifError } = await supabase
        .from('Notifications')
        .insert({
          Job_Seeker_id: jobSeekerId,
          Job_id: selectedJob,
          Employer_id: employerId,
          Message: message,
          Viewed: false,
          Date: new Date().toISOString(),
          Title: title
        });

      if (notifError) throw notifError;

      // Refresh applications (remove if rejected)
      if (newStatus === 'Rejected') {
        setApplications(prev => prev.filter(app => app.ApplicationID !== applicationId));
      } else {
        // Update status in local state
        setApplications(prev => prev.map(app => 
          app.ApplicationID === applicationId ? { ...app, Status: newStatus } : app
        ));
      }

      alert(`Application ${newStatus.toLowerCase()} successfully!`);
    } catch (error) {
      console.error('Error updating application status:', error);
      alert('Error updating application status: ' + error.message);
    }
  };

  const handleShortlist = (applicationId, jobSeekerId) => {
    handleStatusUpdate(
      applicationId,
      jobSeekerId,
      'Short Listed',
      'Congratulations! Your application has been shortlisted for further consideration.',
      'Application Shortlisted'
    );
  };

  const handleInvite = (applicationId, jobSeekerId) => {
    handleStatusUpdate(
      applicationId,
      jobSeekerId,
      'Selected for Interview',
      'Congratulations! You have been selected for an interview. We will contact you soon with the details.',
      'Interview Invitation'
    );
  };

  const handleReject = (applicationId, jobSeekerId) => {
    if (window.confirm('Are you sure you want to reject this application?')) {
      handleStatusUpdate(
        applicationId,
        jobSeekerId,
        'Rejected',
        'Thank you for your application. Unfortunately, we have decided to move forward with other candidates at this time.',
        'Application Status Update'
      );
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'Applied': return 'bg-blue-100 text-blue-800';
      case 'Short Listed': return 'bg-purple-100 text-purple-800';
      case 'Selected for Interview': return 'bg-green-100 text-green-800';
      case 'Rejected': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getHighestEducation = (jobSeekerId) => {
    const seekerEducations = educations[jobSeekerId] || [];
    if (seekerEducations.length === 0) return 'No education info';
    
    // Sort by end date (most recent first)
    const sorted = seekerEducations.sort((a, b) => new Date(b.to || '2100-01-01') - new Date(a.to || '2100-01-01'));
    return sorted[0].title || 'Education details not available';
  };

  const getSkills = (jobSeekerId) => {
    const seeker = jobSeekers[jobSeekerId];
    if (!seeker?.skills) return [];
    
    try {
      return Array.isArray(seeker.skills) ? seeker.skills : JSON.parse(seeker.skills || '[]');
    } catch {
      return [];
    }
  };

  const getLanguages = (jobSeekerId) => {
    const seeker = jobSeekers[jobSeekerId];
    if (!seeker?.languages) return [];
    
    try {
      return Array.isArray(seeker.languages) ? seeker.languages : JSON.parse(seeker.languages || '[]');
    } catch {
      return [];
    }
  };

  const getTotalExperience = (jobSeekerId) => {
    const seekerExperiences = experiences[jobSeekerId] || [];
    let totalMonths = 0;
    
    seekerExperiences.forEach(exp => {
      const from = new Date(exp.from);
      const to = exp.to ? new Date(exp.to) : new Date();
      const months = (to.getFullYear() - from.getFullYear()) * 12 + (to.getMonth() - from.getMonth());
      totalMonths += Math.max(0, months);
    });

    const years = Math.floor(totalMonths / 12);
    const months = totalMonths % 12;
    
    if (years >= 10) return '10+ Years';
    if (years === 0 && months === 0) return 'No experience';
    
    return years > 0 ? `${years} Year${years > 1 ? 's' : ''}` : `${months} Month${months > 1 ? 's' : ''}`;
  };

  // Profile View Component
  if (selectedProfile) {
    const profileData = selectedProfile;
    const profileExperiences = experiences[profileData.id] || [];
    const profileEducations = educations[profileData.id] || [];
    const profileSkills = getSkills(profileData.id);
    const profileLanguages = getLanguages(profileData.id);

    return (
      <div className="min-h-screen w-full p-6 bg-gray-50">
        
        {/* Back Button */}
        <div className="w-full mb-6">
          <button
            onClick={() => setSelectedProfile(null)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-white rounded-md border-2 border-gray-200 
            hover:bg-green-300 hover:border-gray-900 transition-all duration-300 text-gray-700 font-medium"
          >
            <ArrowLeft size={18} />
            Back to Applicants
          </button>
        </div>

        {/* Hero Section */}
        <div className="relative rounded-xl overflow-hidden shadow-sm mb-8 border-2 border-gray-200">
          <div className="absolute inset-0 bg-gradient-to-r from-black/50 to-black/20 z-10" />
          <img
            src={profileData.background_photo || "https://images.unsplash.com/photo-1497366216548-37526070297c?w=1200&h=300&fit=crop"}
            alt="Profile Background"
            className="w-full h-48 object-cover"
          />
          <div className="absolute bottom-4 left-6 z-20 text-white">
            <h1 className="text-3xl font-bold mb-1">{profileData.full_name || 'No Name Provided'}</h1>
            <p className="text-lg">Professional Profile</p>
          </div>
        </div>

        {/* Main Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Left Column */}
          <div className="lg:col-span-2 flex flex-col gap-6">
            
            {/* Profile Overview */}
            <div className="bg-white rounded-xl p-6 border-2 border-gray-200">
              <div className="flex items-start gap-4 mb-4">
                <div className="w-16 h-16 border-2 border-green-400 rounded-full flex items-center justify-center">
                  <div className="w-12 h-12 rounded-full flex items-center justify-center overflow-hidden">
                    <img
                      src={profileData.profile_photo || "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=400&h=400&fit=crop&crop=face"}
                      alt="Profile"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
                
                <div className="flex-1">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 mb-3">
                    <h2 className="text-xl font-bold text-gray-900">
                      {profileData.full_name || 'No Name Provided'}
                    </h2>
                  </div>
                  
                  <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 mb-4 text-gray-600">
                    <div className="flex items-center gap-2">
                      <Mail size={16} />
                      <span className="text-base">{profileData.email || 'No email provided'}</span>
                    </div>
                    {profileData.phone_number && (
                      <div className="flex items-center gap-2">
                        <Phone size={16} />
                        <span className="text-base">{profileData.phone_number}</span>
                      </div>
                    )}
                  </div>
                  
                  <div className="w-full border-b-2 border-b-gray-200 mb-4"></div>
                  
                  <p className="text-gray-700 text-base leading-relaxed">
                    {profileData.professional_bio || 'No professional bio provided.'}
                  </p>
                </div>
              </div>
            </div>

            {/* Skills */}
            {profileSkills.length > 0 && (
              <div className="bg-white rounded-xl p-6 border-2 border-gray-200">
                <h3 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2">
                  <Award size={20} className="text-green-600" />
                  Skills & Expertise
                </h3>
                <div className="w-full border-b-2 border-b-gray-200 mb-6"></div>
                
                <div className="flex flex-wrap gap-3">
                  {profileSkills.map((skill, index) => (
                    <div
                      key={index}
                      className="bg-green-100 text-green-800 px-4 py-2 rounded-lg font-medium text-sm border border-green-200"
                    >
                      {skill}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Work Experience */}
            {profileExperiences.length > 0 && (
              <div className="bg-white rounded-xl p-6 border-2 border-gray-200">
                <h3 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2">
                  <Briefcase size={20} className="text-green-600" />
                  Work Experience
                </h3>
                <div className="w-full border-b-2 border-b-gray-200 mb-6"></div>
                
                <div className="space-y-8">
                  {profileExperiences.map((exp) => (
                    <div key={exp.id} className="border-l-4 border-green-400 pl-4 ml-2">
                      <div className="mb-3">
                        <h4 className="text-lg font-semibold text-gray-900">{exp.role}</h4>
                        <p className="text-gray-600 font-medium">{exp.company}</p>
                        <div className="flex items-center gap-2 text-sm text-gray-500 mt-2">
                          <Calendar size={14} />
                          <span>
                            {new Date(exp.from).toLocaleDateString()} - {exp.to ? new Date(exp.to).toLocaleDateString() : 'Present'}
                          </span>
                        </div>
                      </div>
                      <p className="text-gray-700 text-base leading-relaxed">
                        {exp.description}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Education */}
            {profileEducations.length > 0 && (
              <div className="bg-white rounded-xl p-6 border-2 border-gray-200">
                <h3 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2">
                  <GraduationCap size={20} className="text-green-600" />
                  Education & Qualifications
                </h3>
                <div className="w-full border-b-2 border-b-gray-200 mb-6"></div>
                
                <div className="space-y-8">
                  {profileEducations.map((edu) => (
                    <div key={edu.id} className="border-l-4 border-green-400 pl-4 ml-2">
                      <div className="mb-3">
                        <h4 className="text-lg font-semibold text-gray-900">{edu.title}</h4>
                        <p className="text-gray-600 font-medium">{edu.university}</p>
                        <div className="flex items-center gap-2 text-sm text-gray-500 mt-2">
                          <Calendar size={14} />
                          <span>
                            {new Date(edu.from).toLocaleDateString()} - {edu.to ? new Date(edu.to).toLocaleDateString() : 'Present'}
                          </span>
                        </div>
                      </div>
                      <p className="text-gray-700 text-base leading-relaxed">
                        {edu.description}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right Column */}
          <div className="flex flex-col gap-6">
            
            {/* Languages */}
            {profileLanguages.length > 0 && (
              <div className="bg-white rounded-xl p-6 border-2 border-gray-200">
                <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                  <Languages size={18} className="text-green-600" />
                  Languages
                </h3>
                <div className="w-full border-b-2 border-b-gray-200 mb-4"></div>
                
                <div className="space-y-4">
                  {profileLanguages.map((language, index) => (
                    <div key={index} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border border-gray-200">
                      <span className="text-gray-900 font-medium text-base">{language}</span>
                      <span className="text-green-600 text-sm font-medium">Fluent</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Documents */}
            <div className="bg-white rounded-xl p-6 border-2 border-gray-200">
              <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                <FileText size={18} className="text-green-600" />
                Documents
              </h3>
              <div className="w-full border-b-2 border-b-gray-200 mb-4"></div>
              
              <div className="space-y-4">
                {profileData.cv_link && (
                  <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border border-gray-200">
                    <div className="flex items-center gap-3">
                      <FileText size={20} className="text-green-600" />
                      <div>
                        <div className="text-gray-900 font-medium text-base">Curriculum Vitae</div>
                        <div className="text-gray-500 text-sm">CV Document</div>
                      </div>
                    </div>
                    <a 
                      href={profileData.cv_link} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="text-green-600 hover:text-green-700 transition-colors"
                    >
                      <ExternalLink size={16} />
                    </a>
                  </div>
                )}
                
                {profileData.cover_link && (
                  <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border border-gray-200">
                    <div className="flex items-center gap-3">
                      <FileText size={20} className="text-green-600" />
                      <div>
                        <div className="text-gray-900 font-medium text-base">Cover Letter</div>
                        <div className="text-gray-500 text-sm">Cover Letter Document</div>
                      </div>
                    </div>
                    <a 
                      href={profileData.cover_link} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="text-green-600 hover:text-green-700 transition-colors"
                    >
                      <ExternalLink size={16} />
                    </a>
                  </div>
                )}
              </div>
            </div>

            {/* Experience Summary */}
            <div className="bg-white rounded-xl p-6 border-2 border-gray-200">
              <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                <Briefcase size={18} className="text-green-600" />
                Experience Summary
              </h3>
              <div className="w-full border-b-2 border-b-gray-200 mb-4"></div>
              
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-gray-600">Total Experience:</span>
                  <span className="font-semibold text-gray-900">{getTotalExperience(profileData.id)}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-gray-600">Positions Held:</span>
                  <span className="font-semibold text-gray-900">{profileExperiences.length}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-gray-600">Education Level:</span>
                  <span className="font-semibold text-gray-900">{getHighestEducation(profileData.id)}</span>
                </div>
              </div>
            </div>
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
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Applicants Management</h1>
          <p className="text-gray-600 text-base">
            Manage and review job applications for your posted positions.
          </p>
        </div>

        {/* Job Selection */}
        <div className="bg-white rounded-xl p-6 border-2 border-gray-200 mb-6">
          <label className="block text-lg font-semibold text-gray-900 mb-3">
            Select A Job Posting
          </label>
          <select
            value={selectedJob}
            onChange={(e) => setSelectedJob(e.target.value)}
            className="w-full p-3 border-2 border-gray-200 rounded-lg focus:border-green-400 focus:outline-none transition-colors text-base bg-white"
          >
            <option value="">Choose a job posting...</option>
            {jobs.map((job) => (
              <option key={job.JobID} value={job.JobID}>
                {job.Title}
              </option>
            ))}
          </select>
        </div>

        {selectedJob && (
          <>
            {/* Filters */}
            <div className="bg-white rounded-xl p-6 border-2 border-gray-200 mb-6">
              <div className="flex flex-col sm:flex-row gap-4">
                <div className="flex-1">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Filter by Skills
                  </label>
                  <input
                    type="text"
                    placeholder="Enter skill..."
                    value={skillsFilter}
                    onChange={(e) => setSkillsFilter(e.target.value)}
                    className="w-full p-3 border-2 border-gray-200 rounded-lg focus:border-green-400 focus:outline-none transition-colors text-base"
                  />
                </div>
                <div className="flex-1">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Filter by Experience
                  </label>
                  <select
                    value={experienceFilter}
                    onChange={(e) => setExperienceFilter(e.target.value)}
                    className="w-full p-3 border-2 border-gray-200 rounded-lg focus:border-green-400 focus:outline-none transition-colors text-base bg-white"
                  >
                    <option value="">All Experience Levels</option>
                    {experienceLevels.map((level) => (
                      <option key={level} value={level}>
                        {level}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Applicants List */}
            <div className="bg-white rounded-xl p-6 border-2 border-gray-200">
              <h2 className="text-xl font-semibold text-gray-900 mb-4">
                Applicants ({filteredApplications.length})
              </h2>

              {loading ? (
                <div className="text-center py-8">
                  <p className="text-gray-500">Loading applications...</p>
                </div>
              ) : filteredApplications.length === 0 ? (
                <div className="text-center py-8">
                  <p className="text-gray-500">
                    {applications.length === 0 ? 'No applications found for this job.' : 'No applicants match your filters.'}
                  </p>
                </div>
              ) : (
                <div className="grid gap-6">
                  {filteredApplications.map((application) => {
                    const jobSeeker = jobSeekers[application.Job_Seeker_id];
                    if (!jobSeeker) return null;

                    return (
                      <div
                        key={application.ApplicationID}
                        className="border-2 border-gray-200 rounded-lg p-6 hover:border-green-300 transition-colors"
                      >
                        <div className="flex flex-col lg:flex-row gap-6">
                          {/* Left Section - Profile */}
                          <div className="flex items-start gap-4 flex-1">
                            <img
                              src={jobSeeker.profile_photo || '/default-avatar.png'}
                              alt={jobSeeker.full_name}
                              className="w-16 h-16 rounded-full object-cover border-2 border-gray-200"
                            />
                            <div className="flex-1">
                              <h3 className="text-lg font-semibold text-gray-900 mb-2">
                                {jobSeeker.full_name}
                              </h3>
                              <div className="flex flex-wrap gap-4 mb-3">
                                <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${getStatusColor(application.Status)}`}>
                                  {application.Status}
                                </span>
                                <span className="flex items-center gap-1 text-sm text-gray-600">
                                  <Briefcase size={14} />
                                  {getTotalExperience(jobSeeker.id)}
                                </span>
                                <span className="flex items-center gap-1 text-sm text-gray-600">
                                  <GraduationCap size={14} />
                                  {getHighestEducation(jobSeeker.id)}
                                </span>
                              </div>
                              
                              {/* Skills Preview */}
                              <div className="mb-3">
                                <div className="flex flex-wrap gap-1">
                                  {getSkills(jobSeeker.id).slice(0, 5).map((skill, index) => (
                                    <span
                                      key={index}
                                      className="bg-green-50 text-green-700 px-2 py-1 rounded text-xs"
                                    >
                                      {skill}
                                    </span>
                                  ))}
                                  {getSkills(jobSeeker.id).length > 5 && (
                                    <span className="text-xs text-gray-500">
                                      +{getSkills(jobSeeker.id).length - 5} more
                                    </span>
                                  )}
                                </div>
                              </div>

                              <p className="text-gray-600 text-sm line-clamp-2">
                                {jobSeeker.professional_bio}
                              </p>
                            </div>
                          </div>

                          {/* Right Section - Actions */}
                          <div className="flex flex-col gap-2">
                            <button
                              onClick={() => setSelectedProfile(jobSeeker)}
                              className="flex items-center justify-center gap-2 bg-green-300 text-gray-900 px-4 py-2 rounded-lg border-2 border-gray-900 hover:bg-gray-950 hover:text-white transition-colors text-sm font-medium"
                            >
                              <Eye size={16} />
                              View Profile
                            </button>
                            <button
                              onClick={() => handleShortlist(application.ApplicationID, jobSeeker.id)}
                              disabled={application.Status === 'Short Listed'}
                              className="flex items-center justify-center gap-2 bg-green-500 text-white px-4 py-2 rounded-lg hover:bg-green-600 disabled:bg-green-300 disabled:cursor-not-allowed transition-colors text-sm"
                            >
                              Shortlist
                            </button>
                            <button
                              onClick={() => handleInvite(application.ApplicationID, jobSeeker.id)}
                              disabled={application.Status === 'Selected for Interview'}
                              className="flex items-center justify-center gap-2 bg-green-500 text-white px-4 py-2 rounded-lg hover:bg-green-600 disabled:bg-green-300 disabled:cursor-not-allowed transition-colors text-sm"
                            >
                              Invite
                            </button>
                            <button
                              onClick={() => handleReject(application.ApplicationID, jobSeeker.id)}
                              className="flex items-center justify-center gap-2 bg-red-300 text-white px-4 py-2 rounded-lg hover:bg-red-400 transition-colors text-sm"
                            >
                              Reject
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}

        {!selectedJob && (
          <div className="bg-white rounded-xl p-8 border-2 border-gray-200 text-center">
            <p className="text-gray-600 text-base">Select a job posting to view applicants</p>
            <p className="text-gray-500 text-sm mt-2">Choose from the dropdown above to get started</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default Applicants_Management;