import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  MapPin,
  Globe,
  Building2,
  Users,
  Calendar,
  ExternalLink,
  Edit,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../supabaseClient';


function Employer_Profile() {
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
      // Get employer profile
      const { data: profile, error } = await supabase
        .from('Employers')
        .select('*')
        .eq('User_id', user.id)
        .single();

      if (error) throw error;

      if (profile) {
        setProfileData(profile);
      }
    } catch (error) {
      console.error('Error loading employer profile:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-gray-600">Loading company profile...</div>
      </div>
    );
  }

  if (!profileData) {
    return (
      <div className="min-h-screen bg-gray-50 p-6">
        <div className="text-center py-16">
          <h2 className="text-2xl font-bold text-gray-900 mb-4">No Company Profile Found</h2>
          <p className="text-gray-600 mb-6">Please create your company profile first.</p>
          <Link
            to="/custom-profile-employee"
            className="bg-green-300 text-gray-900 px-6 py-3 rounded-md border-2 border-gray-900 hover:bg-gray-950 hover:text-white transition font-medium"
          >
            Create Company Profile
          </Link>
        </div>
      </div>
    );
  }

  // Combine description and about_us to avoid duplication
  const getCompanyDescription = () => {
    if (profileData.Description && profileData.About_us) {
      return profileData.Description;
    }
    return profileData.Description || profileData.About_us || 'No company description provided.';
  };

  const getAboutUs = () => {
    return profileData.About_us;
  };

  return (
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
          src={profileData.Cover || "https://images.unsplash.com/photo-1497366216548-37526070297c?w=1200&h=300&fit=crop"}
          alt="Company Cover"
          className="w-full h-48 object-cover"
        />
        <div className="absolute bottom-4 left-6 z-20 text-white">
          <h1 className="text-3xl font-bold mb-1">{profileData.CompanyName}</h1>
          <p className="text-lg">Company Profile</p>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left Column */}
        <div className="lg:col-span-2 flex flex-col gap-6">
          
          {/* Company Overview */}
          <div className="bg-white rounded-xl p-6 border-2 border-gray-200">
            <div className="flex items-start gap-4 mb-4">
              <div className="w-16 h-16 border-2 border-green-400 rounded-full flex items-center justify-center">
                <div className="w-12 h-12 rounded-full flex items-center justify-center overflow-hidden">
                  <img
                    src={profileData.Logo || "https://images.unsplash.com/photo-1560472354-b33ff0c44a43?w=400&h=400&fit=crop&crop=center"}
                    alt="Company Logo"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
              
              <div className="flex-1">
                <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 mb-3">
                  <h2 className="text-xl font-bold text-gray-900">
                    {profileData.CompanyName}
                  </h2>
                  {profileData.Website && (
                    <a
                      href={profileData.Website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 text-green-600 hover:text-green-700 transition-colors duration-200 text-base"
                    >
                      <Globe size={16} />
                      Visit Website
                      <ExternalLink size={14} />
                    </a>
                  )}
                </div>
                
                <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 mb-4 text-gray-600">
                  {profileData.Industry && (
                    <div className="flex items-center gap-2">
                      <Building2 size={16} />
                      <span className="text-base">{profileData.Industry}</span>
                    </div>
                  )}
                  {profileData.Location && (
                    <div className="flex items-center gap-2">
                      <MapPin size={16} />
                      <span className="text-base">{profileData.Location}</span>
                    </div>
                  )}
                </div>
                
                <div className="w-full border-b-2 border-b-gray-200 mb-4"></div>
                
                <p className="text-gray-700 text-base leading-relaxed">
                  {getCompanyDescription()}
                </p>
              </div>
            </div>
          </div>

          {/* About Us - Only show if there's About_us content and it's different from Description */}
          {getAboutUs() && getAboutUs() !== profileData.Description && (
            <div className="bg-white rounded-xl p-6 border-2 border-gray-200">
              <h3 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2">
                <Users size={20} className="text-green-600" />
                About Us
              </h3>
              <div className="w-full border-b-2 border-b-gray-200 mb-4"></div>
              
              <p className="text-gray-700 text-base leading-relaxed whitespace-pre-line">
                {getAboutUs()}
              </p>
            </div>
          )}

          {/* Company Details */}
          <div className="bg-white rounded-xl p-6 border-2 border-gray-200">
            <h3 className="text-xl font-bold text-gray-900 mb-4">Company Details</h3>
            <div className="w-full border-b-2 border-b-gray-200 mb-6"></div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {profileData.Industry && (
                <div className="flex items-center gap-4 p-4 bg-gray-50 rounded-lg border border-gray-200">
                  <div className="p-3 bg-green-100 rounded-lg">
                    <Building2 size={24} className="text-green-600" />
                  </div>
                  <div>
                    <div className="text-sm font-medium text-gray-500">Industry</div>
                    <div className="text-gray-900 font-semibold text-base">{profileData.Industry}</div>
                  </div>
                </div>
              )}

              {profileData.Location && (
                <div className="flex items-center gap-4 p-4 bg-gray-50 rounded-lg border border-gray-200">
                  <div className="p-3 bg-green-100 rounded-lg">
                    <MapPin size={24} className="text-green-600" />
                  </div>
                  <div>
                    <div className="text-sm font-medium text-gray-500">Location</div>
                    <div className="text-gray-900 font-semibold text-base">{profileData.Location}</div>
                  </div>
                </div>
              )}

              {profileData.Website && (
                <div className="flex items-center gap-4 p-4 bg-gray-50 rounded-lg border border-gray-200">
                  <div className="p-3 bg-green-100 rounded-lg">
                    <Globe size={24} className="text-green-600" />
                  </div>
                  <div>
                    <div className="text-sm font-medium text-gray-500">Website</div>
                    <a 
                      href={profileData.Website} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="text-green-600 hover:text-green-700 font-semibold text-base"
                    >
                      Visit Website
                    </a>
                  </div>
                </div>
              )}

              <div className="flex items-center gap-4 p-4 bg-gray-50 rounded-lg border border-gray-200">
                <div className="p-3 bg-green-100 rounded-lg">
                  <Calendar size={24} className="text-green-600" />
                </div>
                <div>
                  <div className="text-sm font-medium text-gray-500">Profile Created</div>
                  <div className="text-gray-900 font-semibold text-base">
                    {profileData.created_at ? new Date(profileData.created_at).toLocaleDateString() : 'N/A'}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column */}
        <div className="flex flex-col gap-6">
          
          {/* Quick Actions */}
          <div className="bg-white rounded-xl p-6 border-2 border-gray-200">
            <h3 className="text-lg font-bold text-gray-900 mb-4">Quick Actions</h3>
            <div className="w-full border-b-2 border-b-gray-200 mb-4"></div>
            
            <div className="space-y-4">
              <Link
                to="/custom-profile-employee"
                className="w-full bg-green-300 text-gray-900 py-3 rounded-md border-2 border-gray-900 hover:bg-gray-950 hover:text-white transition font-semibold text-base flex items-center justify-center gap-2"
              >
                <Edit size={18} />
                Edit Company Profile
              </Link>
              
              <Link
                to="/jobs"
                className="w-full bg-white text-gray-900 py-3 rounded-md border-2 border-gray-900 hover:bg-gray-900 hover:text-white transition font-semibold text-base flex items-center justify-center gap-2"
              >
                <Building2 size={18} />
                View Job Listings
              </Link>
            </div>
          </div>

          {/* Contact Information */}
          <div className="bg-white rounded-xl p-6 border-2 border-gray-200">
            <h3 className="text-lg font-bold text-gray-900 mb-4">Contact Information</h3>
            <div className="w-full border-b-2 border-b-gray-200 mb-4"></div>
            
            <div className="space-y-4">
              {profileData.Website && (
                <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border border-gray-200">
                  <div className="flex items-center gap-3">
                    <Globe size={20} className="text-green-600" />
                    <div>
                      <div className="text-gray-900 font-medium text-base">Website</div>
                      <div className="text-gray-500 text-sm">Company Website</div>
                    </div>
                  </div>
                  <a 
                    href={profileData.Website} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="text-green-600 hover:text-green-700 transition-colors"
                  >
                    <ExternalLink size={16} />
                  </a>
                </div>
              )}
              
              <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border border-gray-200">
                <div className="flex items-center gap-3">
                  <Users size={20} className="text-green-600" />
                  <div>
                    <div className="text-gray-900 font-medium text-base">Company Status</div>
                    <div className="text-gray-500 text-sm">Active Profile</div>
                  </div>
                </div>
                <div className="w-3 h-3 bg-green-500 rounded-full"></div>
              </div>
            </div>
          </div>

          {/* Profile Status */}
          <div className="bg-white rounded-xl p-6 border-2 border-gray-200">
            <h3 className="text-lg font-bold text-gray-900 mb-4">Profile Status</h3>
            <div className="w-full border-b-2 border-b-gray-200 mb-4"></div>
            
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-gray-700 text-base">Profile Completion</span>
                <span className="text-green-600 font-semibold text-base">Complete</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-gray-700 text-base">Last Updated</span>
                <span className="text-gray-600 text-sm">
                  {profileData.updated_at ? new Date(profileData.updated_at).toLocaleDateString() : 'N/A'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-gray-700 text-base">Profile ID</span>
                <span className="text-gray-600 text-sm font-mono">{profileData.EmployerID}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Employer_Profile;