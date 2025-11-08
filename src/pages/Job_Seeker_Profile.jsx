import React, { useState, useEffect } from 'react';
import NavigationBar from '../components/NavigationBar';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  MapPin,
  Mail,
  Phone,
  Briefcase,
  GraduationCap,
  BookOpen,
  Award,
  User,
  Calendar,
  FileText,
  Languages,
  ExternalLink,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../supabaseClient';

function Job_Seeker_Profile() {
  const { user } = useAuth();
  const [profileData, setProfileData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      loadProfileData();
    }
  }, [user]);

  const loadProfileData = async () => {
    try {
      // Get job seeker profile
      const { data: profile, error } = await supabase
        .from('Job_Seekers')
        .select('*')
        .eq('user_id', user.id)
        .single();

      if (error) throw error;

      if (profile) {
        // Get work experience
        const { data: workExp } = await supabase
          .from('Work_Experience')
          .select('*')
          .eq('job_seeker_id', profile.id);

        // Get education
        const { data: education } = await supabase
          .from('Education')
          .select('*')
          .eq('job_seeker_id', profile.id);

        setProfileData({
          ...profile,
          workExperience: workExp || [],
          education: education || []
        });
      }
    } catch (error) {
      console.error('Error loading profile:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <>
        <div className="min-h-screen bg-gray-50 flex items-center justify-center">
          <div className="text-gray-600">Loading profile...</div>
        </div>
      </>
    );
  }

  if (!profileData) {
    return (
      <>
        <div className="min-h-screen bg-gray-50 p-6">
          <div className="text-center py-16">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">No Profile Found</h2>
            <p className="text-gray-600 mb-6">Please create your profile first.</p>
            <Link
              to="/custom-profile"
              className="bg-green-300 text-gray-900 px-6 py-3 rounded-md border-2 border-gray-900 hover:bg-gray-950 hover:text-white transition font-medium"
            >
              Create Profile
            </Link>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <div className="min-h-screen w-full p-6 bg-gray-50">
        
        {/* Back Button */}
        <div className="w-full mb-6">
          <Link
            to={"/"}
            className="inline-flex items-center gap-2 px-4 py-2 bg-white rounded-md border-2 border-gray-200 
            hover:bg-green-300 hover:border-gray-900 transition-all duration-300 text-gray-700 font-medium"
          >
            <ArrowLeft size={18} />
            Back to Home
          </Link>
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
            <h1 className="text-3xl font-bold mb-1">{profileData.full_name || 'Your Name'}</h1>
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
                      {profileData.full_name || 'Your Name'}
                    </h2>
                  </div>
                  
                  <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 mb-4 text-gray-600">
                    <div className="flex items-center gap-2">
                      <Mail size={16} />
                      <span className="text-base">{profileData.email}</span>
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
            {profileData.skills && profileData.skills.length > 0 && (
              <div className="bg-white rounded-xl p-6 border-2 border-gray-200">
                <h3 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2">
                  <Award size={20} className="text-green-600" />
                  Skills & Expertise
                </h3>
                <div className="w-full border-b-2 border-b-gray-200 mb-6"></div>
                
                <div className="flex flex-wrap gap-3">
                  {profileData.skills.map((skill, index) => (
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
            {profileData.workExperience && profileData.workExperience.length > 0 && (
              <div className="bg-white rounded-xl p-6 border-2 border-gray-200">
                <h3 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2">
                  <Briefcase size={20} className="text-green-600" />
                  Work Experience
                </h3>
                <div className="w-full border-b-2 border-b-gray-200 mb-6"></div>
                
                <div className="space-y-8">
                  {profileData.workExperience.map((exp) => (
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
            {profileData.education && profileData.education.length > 0 && (
              <div className="bg-white rounded-xl p-6 border-2 border-gray-200">
                <h3 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2">
                  <GraduationCap size={20} className="text-green-600" />
                  Education & Qualifications
                </h3>
                <div className="w-full border-b-2 border-b-gray-200 mb-6"></div>
                
                <div className="space-y-8">
                  {profileData.education.map((edu) => (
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
            {profileData.languages && profileData.languages.length > 0 && (
              <div className="bg-white rounded-xl p-6 border-2 border-gray-200">
                <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                  <Languages size={18} className="text-green-600" />
                  Languages
                </h3>
                <div className="w-full border-b-2 border-b-gray-200 mb-4"></div>
                
                <div className="space-y-4">
                  {profileData.languages.map((language, index) => (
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

            {/* Edit Profile Button */}
            <div className="bg-white rounded-xl p-6 border-2 border-gray-200">
              <div className="text-center">
                <Link
                  to="/custom-profile"
                  className="w-full bg-green-300 text-gray-900 py-3 rounded-md border-2 border-gray-900 hover:bg-gray-950 hover:text-white transition font-semibold text-base flex items-center justify-center gap-2"
                >
                  <User size={18} />
                  Edit Profile
                </Link>
                <p className="text-gray-600 text-sm mt-3">
                  Update your profile information, skills, and documents
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

export default Job_Seeker_Profile;