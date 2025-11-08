import React, { useState, useEffect } from "react";
import NavigationBar from "../components/NavigationBar";
import { Link, useParams } from "react-router-dom";
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../supabaseClient';
import {
  ArrowLeft,
  MapPin,
  Globe,
  Calendar,
  Clock,
  DollarSign,
  Building,
  User,
  BookOpen,
  Award,
  GraduationCap,
  ExternalLink,
  Building2,
  UserCheck,
  Loader,
  TrendingUp,
  Target,
  CheckCircle,
  XCircle,
  AlertCircle,
  Check
} from "lucide-react";
import { checkEligibilityWithAI, fetchJobSeekerData } from "../services/aiEligibilityService";

// Progress Bar Component with detailed analysis
const EligibilityProgressBar = ({ percentage, description, skillsToImprove, strengths }) => {
  const getProgressColor = (percent) => {
    if (percent >= 80) return 'bg-green-500';
    if (percent >= 60) return 'bg-green-400';
    if (percent >= 40) return 'bg-yellow-500';
    if (percent >= 20) return 'bg-orange-500';
    return 'bg-red-500';
  };

  const getTextColor = (percent) => {
    if (percent >= 80) return 'text-green-600';
    if (percent >= 60) return 'text-green-600';
    if (percent >= 40) return 'text-yellow-600';
    if (percent >= 20) return 'text-orange-600';
    return 'text-red-600';
  };

  const getMatchLevel = (percent) => {
    if (percent >= 80) return 'Excellent Match';
    if (percent >= 60) return 'Good Match';
    if (percent >= 40) return 'Moderate Match';
    if (percent >= 20) return 'Limited Match';
    return 'Poor Match';
  };

  return (
    <div className="bg-white rounded-xl p-6 border-2 border-green-200 shadow-sm">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-green-100 rounded-lg">
            <UserCheck size={24} className="text-green-600" />
          </div>
          <div>
            <h3 className="text-xl font-bold text-gray-900">AI Eligibility Analysis</h3>
            <p className="text-gray-600 text-sm">Personalized match assessment</p>
          </div>
        </div>
        <div className="text-right">
          <div className={`text-2xl font-bold ${getTextColor(percentage)}`}>
            {percentage}%
          </div>
          <div className="text-sm font-medium text-gray-600">{getMatchLevel(percentage)}</div>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="mb-6">
        <div className="flex justify-between items-center mb-2">
          <span className="text-sm font-medium text-gray-700">Match Score</span>
          <span className="text-sm font-semibold text-gray-700">{percentage}%</span>
        </div>
        <div className="w-full bg-gray-200 rounded-full h-3">
          <div 
            className={`h-3 rounded-full transition-all duration-1000 ease-out ${getProgressColor(percentage)}`}
            style={{ width: `${percentage}%` }}
          ></div>
        </div>
      </div>

      {/* Overall Assessment */}
      <div className="mb-6 p-4 bg-green-50 rounded-lg border border-green-200">
        <div className="flex items-start gap-3">
          <Target size={18} className="text-green-600 mt-0.5 flex-shrink-0" />
          <div>
            <h4 className="font-semibold text-gray-900 mb-1">Overall Assessment</h4>
            <p className="text-gray-700 text-sm leading-relaxed">{description}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Strengths */}
        {strengths && strengths.length > 0 && (
          <div>
            <h4 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
              <CheckCircle size={16} className="text-green-500" />
              Your Strengths
            </h4>
            <div className="space-y-2">
              {strengths.map((strength, index) => (
                <div key={index} className="flex items-start gap-2">
                  <div className="w-1.5 h-1.5 bg-green-500 rounded-full mt-2 flex-shrink-0" />
                  <span className="text-sm text-gray-700">{strength}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Skills to Improve */}
        {skillsToImprove && skillsToImprove.length > 0 && (
          <div>
            <h4 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
              <TrendingUp size={16} className="text-blue-500" />
              Areas for Improvement
            </h4>
            <div className="space-y-2">
              {skillsToImprove.map((skill, index) => (
                <div key={index} className="flex items-start gap-2">
                  <div className="w-1.5 h-1.5 bg-blue-500 rounded-full mt-2 flex-shrink-0" />
                  <span className="text-sm text-gray-700">{skill}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Recommendations */}
      <div className="mt-6 p-4 bg-blue-50 rounded-lg border border-blue-200">
        <div className="flex items-start gap-3">
          <AlertCircle size={18} className="text-blue-600 mt-0.5 flex-shrink-0" />
          <div>
            <h4 className="font-semibold text-gray-900 mb-1">Recommendations</h4>
            <p className="text-gray-700 text-sm leading-relaxed">
              {percentage >= 80 
                ? "You're an excellent match! Consider applying and highlighting your relevant experience."
                : percentage >= 60
                ? "You have a good foundation. Focus on developing the identified skills to increase your chances."
                : percentage >= 40
                ? "Consider gaining experience in the areas mentioned above before applying."
                : "We recommend developing the required skills through courses or projects before applying."
              }
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

// Success Notification Component
const SuccessNotification = ({ show, onClose }) => {
  useEffect(() => {
    if (show) {
      const timer = setTimeout(() => {
        onClose();
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [show, onClose]);

  if (!show) return null;

  return (
    <div className="fixed top-4 left-1/2 transform -translate-x-1/2 z-50 animate-slide-down">
      <div className="bg-green-300 border-2 border-gray-900 rounded-lg p-4 shadow-lg flex items-center gap-3 min-w-80">
        <div className="w-8 h-8 bg-green-500 rounded-full flex items-center justify-center flex-shrink-0">
          <Check size={18} className="text-white" />
        </div>
        <div className="flex-1">
          <p className="text-gray-900 font-semibold">Application Submitted Successfully!</p>
          <p className="text-gray-700 text-sm">Your job application has been received.</p>
        </div>
        <button
          onClick={onClose}
          className="text-gray-700 hover:text-gray-900 transition-colors"
        >
          <XCircle size={18} />
        </button>
      </div>
    </div>
  );
};

function JobDetails() {
  const { user } = useAuth();
  const { id } = useParams();
  const [jobData, setJobData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [hasApplied, setHasApplied] = useState(false);
  
  // Eligibility states
  const [eligibilityLoading, setEligibilityLoading] = useState(false);
  const [eligibilityResults, setEligibilityResults] = useState(null);
  
  // Application states
  const [applying, setApplying] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);

  useEffect(() => {
    fetchJobDetails();
    if (user) {
      checkIfApplied();
    }
  }, [id, user]);

  const fetchJobDetails = async () => {
    try {
      setLoading(true);
      
      console.log('Fetching job details for ID:', id);
      
      // First, get the job details
      const { data: jobData, error: jobError } = await supabase
        .from("Jobs")
        .select("*")
        .eq('JobID', id)
        .single();

      if (jobError) throw jobError;

      if (jobData) {
        console.log('Job data:', jobData);
        
        // Then get the employer details separately
        const { data: employerData, error: employerError } = await supabase
          .from("Employers")
          .select("EmployerID, CompanyName, Logo, Cover, Industry, Location, Website, Description")
          .eq("EmployerID", jobData.EmployerID)
          .single();

        if (employerError) {
          console.error('Error fetching employer:', employerError);
          throw employerError;
        }

        console.log('Employer data:', employerData);

        setJobData({
          ...jobData,
          company: {
            name: employerData?.CompanyName || "",
            industry: employerData?.Industry || "",
            location: employerData?.Location || "",
            description: employerData?.Description || "",
            website: employerData?.Website || "",
            logo: employerData?.Logo || "",
            cover: employerData?.Cover || "",
            employer_id: employerData?.EmployerID || "",
          }
        });
      } else {
        setError("Job not found");
      }
    } catch (error) {
      console.error("Error fetching job details:", error);
      setError("Failed to load job details");
    } finally {
      setLoading(false);
    }
  };

  const checkIfApplied = async () => {
    if (!user || user.role !== 'jobseeker') return;

    try {
      console.log('Checking if user has applied for job:', id);
      
      // First get the job seeker ID
      const { data: jobSeekerData, error: jobSeekerError } = await supabase
        .from('Job_Seekers')
        .select('id')
        .eq('user_id', user.id)
        .single();

      if (jobSeekerError) {
        console.error('Error fetching job seeker data:', jobSeekerError);
        return;
      }

      console.log('Job seeker ID:', jobSeekerData.id);

      // Check if application exists
      const { data, error } = await supabase
        .from('Applications')
        .select('id')
        .eq('Job_Seeker_id', jobSeekerData.id)
        .eq('Job_id', id)
        .single();

      if (error) {
        // PGRST116 is "not found" error - no application exists
        if (error.code === 'PGRST116') {
          console.log('No application found for this job');
          setHasApplied(false);
        } else {
          console.error('Error checking application:', error);
        }
      } else if (data) {
        console.log('Application found:', data);
        setHasApplied(true);
      }
    } catch (error) {
      console.error('Error in checkIfApplied:', error);
    }
  };

  const handleApply = async () => {
    if (!user || user.role !== 'jobseeker') {
      alert('Please log in as a job seeker to apply for this position.');
      return;
    }

    if (hasApplied) {
      return;
    }

    setApplying(true);

    try {
      console.log('Starting application process...');

      // Get job seeker profile to get the job_seeker_id
      const { data: jobSeekerData, error: jobSeekerError } = await supabase
        .from('Job_Seekers')
        .select('id')
        .eq('user_id', user.id)
        .single();

      if (jobSeekerError) {
        console.error('Error fetching job seeker:', jobSeekerError);
        throw new Error('Could not find your job seeker profile. Please complete your profile first.');
      }

      console.log('Job seeker ID:', jobSeekerData.id);
      console.log('Job data:', jobData);
      console.log('Employer ID from job data:', jobData?.company?.employer_id);
      console.log('Job ID:', jobData?.JobID);

      // Validate that we have all required data
      if (!jobData?.company?.employer_id) {
        throw new Error('Employer information is missing. Please try refreshing the page.');
      }

      if (!jobData?.JobID) {
        throw new Error('Job information is incomplete. Please try refreshing the page.');
      }

      // Insert into Applications table
      const { data: applicationData, error: applicationError } = await supabase
        .from('Applications')
        .insert({
          Job_Seeker_id: jobSeekerData.id,
          Employer_id: jobData.company.employer_id,
          Job_id: jobData.JobID,
          Status: 'Applied',
          Applied_date: new Date().toISOString()
        })
        .select();

      if (applicationError) {
        console.error('Error inserting application:', applicationError);
        throw new Error(`Application failed: ${applicationError.message}`);
      }

      console.log('Application inserted:', applicationData);

      // Insert into Notifications table
      const { data: notificationData, error: notificationError } = await supabase
        .from('Notifications')
        .insert({
          Job_Seeker_id: jobSeekerData.id,
          Job_id: jobData.JobID,
          Employer_id: jobData.company.employer_id,
          Message: `You have successfully applied for ${jobData.Title} at ${jobData.company.name}`,
          Viewed: false,
          Date: new Date().toISOString(),
          Title: 'Application Submitted'
        })
        .select();

      if (notificationError) {
        console.error('Error creating notification:', notificationError);
        // Don't throw error here - application was successful, just notification failed
      } else {
        console.log('Notification created:', notificationData);
      }

      // FIX: Immediately update the hasApplied state and re-check from database
      setHasApplied(true);
      await checkIfApplied(); // Double-check to ensure consistency
      setShowSuccess(true);

    } catch (error) {
      console.error('Error applying for job:', error);
      alert(`Failed to submit application: ${error.message}`);
    } finally {
      setApplying(false);
    }
  };

  // Handle eligibility check
  const handleCheckEligibility = async () => {
    if (!user || user.role !== 'jobseeker') {
      alert('This feature is only available for job seekers. Please log in as a job seeker to use AI eligibility check.');
      return;
    }

    setEligibilityLoading(true);

    try {
      // Fetch job seeker data
      const jobSeekerData = await fetchJobSeekerData(user.id);
      
      // Check eligibility with AI
      const result = await checkEligibilityWithAI(jobSeekerData, jobData);
      
      // Enhanced result with detailed analysis
      const enhancedResult = {
        ...result,
        skillsToImprove: generateSkillsToImprove(result.percentage, jobData),
        strengths: generateStrengths(result.percentage, jobSeekerData)
      };
      
      setEligibilityResults(enhancedResult);

    } catch (error) {
      console.error('Error checking eligibility:', error);
      setEligibilityResults({
        percentage: 0,
        description: 'Unable to analyze eligibility at this time. Please try again.',
        skillsToImprove: [],
        strengths: []
      });
    } finally {
      setEligibilityLoading(false);
    }
  };

  // Generate skills to improve based on match percentage and job requirements
  const generateSkillsToImprove = (percentage, jobData) => {
    if (percentage >= 80) return [];
    
    const skills = [];
    if (jobData.Requirements) {
      if (jobData.Requirements.toLowerCase().includes('javascript') && percentage < 70) {
        skills.push("JavaScript and modern frameworks");
      }
      if (jobData.Requirements.toLowerCase().includes('react') && percentage < 70) {
        skills.push("React.js and state management");
      }
      if (jobData.Requirements.toLowerCase().includes('python') && percentage < 70) {
        skills.push("Python programming");
      }
      if (jobData.Requirements.toLowerCase().includes('sql') && percentage < 70) {
        skills.push("Database management and SQL");
      }
      if (jobData.Requirements.toLowerCase().includes('communication') && percentage < 60) {
        skills.push("Communication and teamwork skills");
      }
      if (jobData.Requirements.toLowerCase().includes('project') && percentage < 60) {
        skills.push("Project management experience");
      }
    }
    
    // Add generic suggestions based on percentage
    if (percentage < 40) {
      skills.push("Build relevant project portfolio");
      skills.push("Gain practical experience in the field");
    }
    
    return skills.slice(0, 4); // Limit to 4 skills
  };

  // Generate strengths based on job seeker profile
  const generateStrengths = (percentage, jobSeekerData) => {
    if (percentage < 40) return [];
    
    const strengths = [];
    if (jobSeekerData.skills && jobSeekerData.skills.length > 0) {
      strengths.push(`Strong ${jobSeekerData.skills.length}+ technical skills`);
    }
    if (jobSeekerData.experience_level) {
      strengths.push(`${jobSeekerData.experience_level} level experience`);
    }
    if (percentage >= 60) {
      strengths.push("Good alignment with job requirements");
    }
    if (percentage >= 80) {
      strengths.push("Excellent skills match");
      strengths.push("Strong potential for success");
    }
    
    return strengths.slice(0, 3); // Limit to 3 strengths
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'Not specified';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  if (loading) {
    return (
      <>
        <div className="min-h-screen w-full p-6 bg-gray-50 flex items-center justify-center">
          <div className="text-gray-600">Loading job details...</div>
        </div>
      </>
    );
  }

  if (error || !jobData) {
    return (
      <>
        <div className="min-h-screen w-full p-6 bg-gray-50 flex items-center justify-center">
          <div className="text-center">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">Job Not Found</h2>
            <p className="text-gray-600 mb-6">{error || "The job you're looking for doesn't exist."}</p>
            <Link
              to="/jobs"
              className="inline-flex items-center gap-2 px-6 py-3 bg-green-300 text-gray-900 rounded-lg border-2 border-gray-900 hover:bg-gray-900 hover:text-white transition font-medium"
            >
              <ArrowLeft size={18} />
              Back to Jobs
            </Link>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <SuccessNotification show={showSuccess} onClose={() => setShowSuccess(false)} />
      
      <div className="min-h-screen w-full p-6 bg-gray-50">
        
        {/* Back Button */}
        <div className="w-full mb-6">
          <Link
            to="/jobs"
            className="inline-flex items-center gap-2 px-4 py-2 bg-white rounded-md border-2 border-gray-200 
            hover:bg-green-300 hover:border-gray-900 transition-all duration-300 text-gray-700 font-medium"
          >
            <ArrowLeft size={18} />
            Back to Jobs
          </Link>
        </div>

        {/* Hero Section */}
        <div className="relative rounded-xl overflow-hidden shadow-sm mb-8 border-2 border-gray-200">
          <div className="absolute inset-0 bg-gradient-to-r from-black/50 to-black/20 z-10" />
          <img
            src={jobData.company.cover || "https://images.unsplash.com/photo-1497366216548-37526070297c?w=1200&h=300&fit=crop"}
            alt="Company Cover"
            className="w-full h-48 object-cover"
          />
          <div className="absolute bottom-4 left-6 z-20 text-white">
            <h1 className="text-3xl font-bold mb-1">{jobData.Title}</h1>
            <p className="text-lg">{jobData.company.name}</p>
          </div>
        </div>

        {/* Main Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Left Column */}
          <div className="lg:col-span-2 flex flex-col gap-6">
            
            {/* Company Profile */}
            <div className="bg-white rounded-xl p-6 border-2 border-gray-200">
              <div className="flex items-start gap-4 mb-4">
                <div className="w-16 h-16 border-2 border-green-400 rounded-full flex items-center justify-center">
                  <div className="w-12 h-12 rounded-full flex items-center justify-center overflow-hidden">
                    <img
                      src={jobData.company.logo || "https://images.unsplash.com/photo-1560472354-b33ff0c44a43?w=400&h=400&fit=crop&crop=center"}
                      alt="Company Logo"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
                
                <div className="flex-1">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 mb-3">
                    <h2 className="text-xl font-bold text-gray-900">
                      {jobData.company.name}
                    </h2>
                    {jobData.company.website && (
                      <a
                        href={`https://${jobData.company.website}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1 text-green-600 hover:text-green-700 transition-colors duration-200 text-base"
                      >
                        <Globe size={16} />
                        {jobData.company.website}
                        <ExternalLink size={14} />
                      </a>
                    )}
                  </div>
                  
                  <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 mb-4 text-gray-600">
                    {jobData.company.industry && (
                      <div className="flex items-center gap-2">
                        <Building2 size={16} />
                        <span className="text-base">{jobData.company.industry}</span>
                      </div>
                    )}
                    {jobData.company.location && (
                      <div className="flex items-center gap-2">
                        <MapPin size={16} />
                        <span className="text-base">{jobData.company.location}</span>
                      </div>
                    )}
                  </div>
                  
                  <div className="w-full border-b-2 border-b-gray-200 mb-4"></div>
                  
                  <p className="text-gray-700 text-base leading-relaxed">
                    {jobData.company.description || "No company description available."}
                  </p>
                </div>
              </div>
            </div>

            {/* Job Description */}
            <div className="bg-white rounded-xl p-6 border-2 border-gray-200">
              <h3 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2">
                <BookOpen size={20} className="text-green-600" />
                Job Description
              </h3>
              <div className="w-full border-b-2 border-b-gray-200 mb-4"></div>
              
              {jobData.Details ? (
                <div 
                  className="text-gray-700 leading-relaxed prose max-w-none"
                  dangerouslySetInnerHTML={{ __html: jobData.Details }}
                />
              ) : (
                <p className="text-gray-600 text-base">No detailed description provided.</p>
              )}
            </div>

            {/* Requirements */}
            <div className="bg-white rounded-xl p-6 border-2 border-gray-200">
              <h3 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2">
                <Award size={20} className="text-green-600" />
                Requirements
              </h3>
              <div className="w-full border-b-2 border-b-gray-200 mb-4"></div>
              
              {jobData.Requirements ? (
                <div className="text-gray-700 leading-relaxed flex flex-col gap-3">
                  {jobData.Requirements.split(". ").map(
                    (requirement, index) =>
                      requirement && (
                        <div key={index} className="flex items-start gap-3">
                          <div className="w-2 h-2 bg-green-400 rounded-full mt-2 flex-shrink-0" />
                          <span className="text-base">
                            {requirement.trim()}
                            {requirement.endsWith(".") ? "" : "."}
                          </span>
                        </div>
                      )
                  )}
                </div>
              ) : (
                <p className="text-gray-600 text-base">No specific requirements listed.</p>
              )}
            </div>
          </div>

          {/* Right Column */}
          <div className="flex flex-col gap-6">
            
            {/* Job Overview */}
            <div className="bg-white rounded-xl p-6 border-2 border-gray-200">
              <h3 className="text-xl font-bold text-gray-900 mb-4">Job Overview</h3>
              <div className="w-full border-b-2 border-b-gray-200 mb-6"></div>
              
              <div className="space-y-4">
                {/* Short Description */}
                {jobData.Description && (
                  <div className="mb-6">
                    <h4 className="text-base font-semibold text-gray-900 mb-2">About this Role</h4>
                    <p className="text-gray-700 text-sm leading-relaxed">
                      {jobData.Description}
                    </p>
                  </div>
                )}

                {/* Job Details Grid */}
                <div className="space-y-4">
                  <div className="flex items-center gap-4 p-4 bg-gray-50 rounded-lg border border-gray-200">
                    <div className="p-3 bg-green-100 rounded-lg">
                      <Building2 size={20} className="text-green-600" />
                    </div>
                    <div>
                      <div className="text-sm font-medium text-gray-500">Job Type</div>
                      <div className="text-gray-900 font-semibold text-base">{jobData.JobType || "Not specified"}</div>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 p-4 bg-gray-50 rounded-lg border border-gray-200">
                    <div className="p-3 bg-green-100 rounded-lg">
                      <DollarSign size={20} className="text-green-600" />
                    </div>
                    <div>
                      <div className="text-sm font-medium text-gray-500">Salary Range</div>
                      <div className="text-gray-900 font-semibold text-base">{jobData.SalaryRange || "Not specified"}</div>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 p-4 bg-gray-50 rounded-lg border border-gray-200">
                    <div className="p-3 bg-green-100 rounded-lg">
                      <User size={20} className="text-green-600" />
                    </div>
                    <div>
                      <div className="text-sm font-medium text-gray-500">Experience Level</div>
                      <div className="text-gray-900 font-semibold text-base">{jobData.ExperienceLevel || "Not specified"}</div>
                    </div>
                  </div>

                  {jobData.EducationReq && (
                    <div className="flex items-center gap-4 p-4 bg-gray-50 rounded-lg border border-gray-200">
                      <div className="p-3 bg-green-100 rounded-lg">
                        <GraduationCap size={20} className="text-green-600" />
                      </div>
                      <div>
                        <div className="text-sm font-medium text-gray-500">Education</div>
                        <div className="text-gray-900 font-semibold text-base">{jobData.EducationReq}</div>
                      </div>
                    </div>
                  )}

                  <div className="flex items-center gap-4 p-4 bg-gray-50 rounded-lg border border-gray-200">
                    <div className="p-3 bg-green-100 rounded-lg">
                      <Calendar size={20} className="text-green-600" />
                    </div>
                    <div>
                      <div className="text-sm font-medium text-gray-500">Posted Date</div>
                      <div className="text-gray-900 font-semibold text-base">
                        {formatDate(jobData.PostedAt)}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 p-4 bg-gray-50 rounded-lg border border-gray-200">
                    <div className="p-3 bg-green-100 rounded-lg">
                      <Clock size={20} className="text-green-600" />
                    </div>
                    <div>
                      <div className="text-sm font-medium text-gray-500">Application Deadline</div>
                      <div className="text-gray-900 font-semibold text-base">
                        {formatDate(jobData.ApplicationDeadline)}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 p-4 bg-gray-50 rounded-lg border border-gray-200">
                    <div className="p-3 bg-green-100 rounded-lg">
                      <Award size={20} className="text-green-600" />
                    </div>
                    <div>
                      <div className="text-sm font-medium text-gray-500">Status</div>
                      <div className="text-gray-900 font-semibold text-base">
                        <span className={`px-2 py-1 rounded-full text-xs ${
                          jobData.Status === 'Active' 
                            ? 'bg-green-100 text-green-800' 
                            : jobData.Status === 'Draft'
                            ? 'bg-yellow-100 text-yellow-800'
                            : 'bg-red-100 text-red-800'
                        }`}>
                          {jobData.Status}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Apply Button - Only show for job seekers */}
              {user?.role === 'jobseeker' && jobData.Status === 'Active' && (
                <div className="mt-6 pt-4 border-t-2 border-gray-200">
                  {hasApplied ? (
                    <button 
                      disabled
                      className="w-full bg-gray-300 text-gray-600 py-3 rounded-md border-2 border-gray-400 font-semibold text-base cursor-not-allowed"
                    >
                      Already Applied for this Position
                    </button>
                  ) : (
                    <button 
                      onClick={handleApply}
                      disabled={applying}
                      className="w-full bg-green-300 text-gray-900 py-3 rounded-md border-2 border-gray-900 hover:bg-gray-950 hover:text-white transition font-semibold text-base disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {applying ? 'Submitting Application...' : 'Apply for this Position'}
                    </button>
                  )}
                </div>
              )}

              {/* Status Message for non-active jobs */}
              {jobData.Status !== 'Active' && (
                <div className="mt-6 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
                  <p className="text-yellow-800 text-sm text-center">
                    This job is no longer accepting applications.
                  </p>
                </div>
              )}
            </div>

            {/* AI Eligibility Check Section */}
            {user?.role === 'jobseeker' && jobData.Status === 'Active' && (
              <div className="bg-white rounded-xl p-6 border-2 border-gray-200">
                <h3 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2">
                  <UserCheck size={20} className="text-green-600" />
                  Check Your Eligibility
                </h3>
                <div className="w-full border-b-2 border-b-gray-200 mb-6"></div>
                
                <p className="text-gray-600 mb-6 text-sm leading-relaxed">
                  Use our AI-powered analysis to see how well your profile matches this job position. 
                  Get personalized insights and recommendations.
                </p>

                {!eligibilityResults ? (
                  <button
                    onClick={handleCheckEligibility}
                    disabled={eligibilityLoading}
                    className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-green-500 to-green-600 text-white py-3 rounded-lg border-2 border-green-600 hover:from-green-600 hover:to-green-700 transition-all duration-200 font-semibold text-base disabled:opacity-50 disabled:cursor-not-allowed shadow-md"
                  >
                    {eligibilityLoading ? (
                      <>
                        <Loader size={18} className="animate-spin" />
                        AI Analyzing Your Profile...
                      </>
                    ) : (
                      <>
                        <UserCheck size={18} />
                        Check AI Eligibility
                      </>
                    )}
                  </button>
                ) : (
                  <div className="text-center">
                    <p className="text-green-600 font-semibold mb-2">Analysis Complete!</p>
                    <button
                      onClick={handleCheckEligibility}
                      className="text-green-600 hover:text-green-700 font-medium text-sm"
                    >
                      Re-analyze Profile
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Eligibility Results */}
            {eligibilityResults && (
              <EligibilityProgressBar 
                percentage={eligibilityResults.percentage}
                description={eligibilityResults.description}
                skillsToImprove={eligibilityResults.skillsToImprove}
                strengths={eligibilityResults.strengths}
              />
            )}
          </div>
        </div>
      </div>
    </>
  );
}

export default JobDetails;