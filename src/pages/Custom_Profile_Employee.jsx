import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Building2, 
  Camera, 
  Image as ImageIcon,
  Globe,
  Upload,
  X
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../supabaseClient';

function Custom_Profile_Employee() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [profileExists, setProfileExists] = useState(false);
  const [employerId, setEmployerId] = useState(null);

  // State management
  const [profileData, setProfileData] = useState({
    companyName: '',
    industry: '',
    location: '',
    aboutUs: '',
    website: '',
  });

  const [logoImage, setLogoImage] = useState(null);
  const [coverImage, setCoverImage] = useState(null);
  const [logoImageFile, setLogoImageFile] = useState(null);
  const [coverImageFile, setCoverImageFile] = useState(null);
  
  // Refs for file inputs
  const logoImageRef = useRef(null);
  const coverImageRef = useRef(null);

  // Check if profile exists on component mount
  useEffect(() => {
    if (user) {
      checkProfileExists();
    }
  }, [user]);

  const checkProfileExists = async () => {
    try {
      const { data, error } = await supabase
        .from('Employers')
        .select('*')
        .eq('User_id', user.id)
        .single();

      if (data && !error) {
        setProfileExists(true);
        setEmployerId(data.EmployerID);
        loadProfileData(data);
      }
    } catch (error) {
      console.log('No existing employer profile found');
    }
  };

  const loadProfileData = (profile) => {
    setProfileData({
      companyName: profile.CompanyName || '',
      industry: profile.Industry || '',
      location: profile.Location || '',
      aboutUs: profile.About_us || '',
      website: profile.Website || '',
    });

    if (profile.Logo) {
      setLogoImage(profile.Logo);
    }
    if (profile.Cover) {
      setCoverImage(profile.Cover);
    }
  };

  // Upload file to Supabase Storage
  const uploadFile = async (file, folder) => {
    const fileExt = file.name.split('.').pop();
    const fileName = `${Math.random()}.${fileExt}`;
    const filePath = `${folder}/${fileName}`;

    const { error } = await supabase.storage
      .from('Profile')
      .upload(filePath, file);

    if (error) throw error;

    const { data } = supabase.storage
      .from('Profile')
      .getPublicUrl(filePath);

    return data.publicUrl;
  };

  // Logo Image Handler
  const handleLogoImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        alert('File size must be less than 5MB');
        return;
      }
      if (!['image/jpeg', 'image/png'].includes(file.type)) {
        alert('Only JPG and PNG files are allowed');
        return;
      }
      setLogoImage(URL.createObjectURL(file));
      setLogoImageFile(file);
    }
  };

  // Cover Image Handler
  const handleCoverImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        alert('File size must be less than 5MB');
        return;
      }
      if (!['image/jpeg', 'image/png'].includes(file.type)) {
        alert('Only JPG and PNG files are allowed');
        return;
      }
      setCoverImage(URL.createObjectURL(file));
      setCoverImageFile(file);
    }
  };

  // Remove logo image
  const handleRemoveLogo = () => {
    setLogoImage(null);
    setLogoImageFile(null);
    if (logoImageRef.current) {
      logoImageRef.current.value = '';
    }
  };

  // Remove cover image
  const handleRemoveCover = () => {
    setCoverImage(null);
    setCoverImageFile(null);
    if (coverImageRef.current) {
      coverImageRef.current.value = '';
    }
  };

  // Save Profile to Supabase
  const handleSaveProfile = async () => {
    if (!user) {
      alert('Please log in to save profile');
      return;
    }

    setLoading(true);
    try {
      let logoUrl = logoImage;
      let coverUrl = coverImage;

      // Upload files if they exist
      if (logoImageFile) {
        logoUrl = await uploadFile(logoImageFile, 'Profile');
      }
      if (coverImageFile) {
        coverUrl = await uploadFile(coverImageFile, 'Cover');
      }

      // Prepare employer data
      const employerData = {
        CompanyName: profileData.companyName,
        Industry: profileData.industry,
        Location: profileData.location,
        About_us: profileData.aboutUs,
        Website: profileData.website,
        Logo: logoUrl,
        Cover: coverUrl,
        User_id: user.id
      };

      let employerResult;

      if (profileExists) {
        // Update existing profile
        const { data, error } = await supabase
          .from('Employers')
          .update(employerData)
          .eq('EmployerID', employerId)
          .select()
          .single();

        if (error) throw error;
        employerResult = data;
      } else {
        // Create new profile
        const { data, error } = await supabase
          .from('Employers')
          .insert([employerData])
          .select()
          .single();

        if (error) throw error;
        employerResult = data;
        setEmployerId(data.EmployerID);
        setProfileExists(true);
      }

      alert('Company profile saved successfully!');
      // Redirect to employer profile page using navigate
      navigate('/employer-profile');
    } catch (error) {
      console.error('Error saving company profile:', error);
      alert('Error saving company profile: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      
      {/* Header Section */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">
          Company Profile Management
        </h1>
        <h2 className="text-xl font-semibold text-gray-700 mb-1">
          {profileExists ? 'Update Your Company Profile' : 'Create Your Company Profile'}
        </h2>
        <p className="text-gray-600">
          {profileExists 
            ? 'Update your company profile information & photos' 
            : 'Complete your company profile to start posting jobs and attracting talent'
          }
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left Column - Photos and Basic Info */}
        <div className="lg:col-span-2 flex flex-col gap-6">
          
          {/* Company Logo Section */}
          <div className="bg-white rounded-xl p-6 border-2 border-gray-200">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Company Logo</h3>
            
            <div className="flex flex-col items-center">
              <div className="relative mb-4">
                <div className="w-32 h-32 rounded-full border-4 border-green-400 overflow-hidden bg-gray-200 flex items-center justify-center">
                  {logoImage ? (
                    <img 
                      src={logoImage} 
                      alt="Company Logo" 
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Building2 size={48} className="text-gray-400" />
                  )}
                </div>
                
                {logoImage && (
                  <button
                    onClick={handleRemoveLogo}
                    className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1 hover:bg-red-600 transition-colors"
                  >
                    <X size={16} />
                  </button>
                )}
              </div>
              
              <input
                type="file"
                ref={logoImageRef}
                onChange={handleLogoImageChange}
                accept=".jpg,.jpeg,.png"
                className="hidden"
              />
              <button
                onClick={() => logoImageRef.current?.click()}
                className="bg-green-300 text-gray-900 px-6 py-2 rounded-md border-2 border-gray-900 hover:bg-gray-950 hover:text-white transition font-medium mb-2 flex items-center gap-2"
              >
                <Camera size={18} />
                {logoImage ? 'Change Logo' : 'Upload New Logo'}
              </button>
              <p className="text-sm text-gray-500">PNG or JPG (Max 5MB)</p>
            </div>
          </div>

          {/* Cover Photo Section */}
          <div className="bg-white rounded-xl p-6 border-2 border-gray-200">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Cover Photo</h3>
            
            <div className="relative rounded-lg overflow-hidden border-2 border-gray-300 border-dashed bg-gray-100 h-48 flex items-center justify-center">
              {coverImage ? (
                <img 
                  src={coverImage} 
                  alt="Cover" 
                  className="w-full h-full object-cover"
                />
              ) : (
                <ImageIcon size={48} className="text-gray-400" />
              )}
              
              {coverImage && (
                <button
                  onClick={handleRemoveCover}
                  className="absolute top-2 right-2 bg-red-500 text-white rounded-full p-1 hover:bg-red-600 transition-colors"
                >
                  <X size={16} />
                </button>
              )}
              
              <input
                type="file"
                ref={coverImageRef}
                onChange={handleCoverImageChange}
                accept=".jpg,.jpeg,.png"
                className="hidden"
              />
              <button
                onClick={() => coverImageRef.current?.click()}
                className="absolute bg-white bg-opacity-90 text-gray-900 px-4 py-2 rounded-md border-2 border-gray-900 hover:bg-gray-950 hover:text-white transition font-medium flex items-center gap-2"
              >
                <Upload size={16} />
                {coverImage ? 'Change Cover' : 'Upload Cover Photo'}
              </button>
            </div>
            
            <p className="text-sm text-gray-500 mt-2 text-center">Recommended size: 1200x300px</p>
          </div>

          {/* About Us Section */}
          <div className="bg-white rounded-xl p-6 border-2 border-gray-200">
            <h3 className="text-lg font-semibold text-gray-900 mb-2">About Us</h3>
            <p className="text-gray-600 mb-4">Tell us about your company, mission, and values</p>
            
            <textarea
              value={profileData.aboutUs}
              onChange={(e) => setProfileData(prev => ({ ...prev, aboutUs: e.target.value }))}
              placeholder="Describe your company culture, mission, values, and what makes you unique..."
              className="w-full h-32 p-4 border-2 border-gray-200 rounded-lg resize-none focus:border-green-400 focus:outline-none transition-colors"
            />
          </div>
        </div>

        {/* Right Column - Company Information */}
        <div className="flex flex-col gap-6">
          
          {/* Company Information */}
          <div className="bg-white rounded-xl p-6 border-2 border-gray-200">
            <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <Building2 size={18} />
              Company Information
            </h3>
            <p className="text-gray-600 mb-4">Basic information about your company</p>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Company Name *</label>
                <input
                  type="text"
                  value={profileData.companyName}
                  onChange={(e) => setProfileData(prev => ({ ...prev, companyName: e.target.value }))}
                  className="w-full p-3 border-2 border-gray-200 rounded-lg focus:border-green-400 focus:outline-none transition-colors"
                  placeholder="Enter your company name"
                  required
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Industry</label>
                <input
                  type="text"
                  value={profileData.industry}
                  onChange={(e) => setProfileData(prev => ({ ...prev, industry: e.target.value }))}
                  className="w-full p-3 border-2 border-gray-200 rounded-lg focus:border-green-400 focus:outline-none transition-colors"
                  placeholder="e.g., Technology, Healthcare, Finance"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Location</label>
                <input
                  type="text"
                  value={profileData.location}
                  onChange={(e) => setProfileData(prev => ({ ...prev, location: e.target.value }))}
                  className="w-full p-3 border-2 border-gray-200 rounded-lg focus:border-green-400 focus:outline-none transition-colors"
                  placeholder="e.g., Colombo, Sri Lanka"
                />
              </div>
            </div>
          </div>

          {/* Contact Information */}
          <div className="bg-white rounded-xl p-6 border-2 border-gray-200">
            <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <Globe size={18} />
              Contact Information
            </h3>
            <p className="text-gray-600 mb-4">Where candidates can learn more about your company</p>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Website</label>
              <input
                type="url"
                value={profileData.website}
                onChange={(e) => setProfileData(prev => ({ ...prev, website: e.target.value }))}
                className="w-full p-3 border-2 border-gray-200 rounded-lg focus:border-green-400 focus:outline-none transition-colors"
                placeholder="https://www.example.com"
              />
            </div>
          </div>

          {/* Save Profile Button */}
          <button
            onClick={handleSaveProfile}
            disabled={loading || !profileData.companyName}
            className="w-full bg-green-500 text-white py-3 rounded-md border-2 border-green-600 hover:bg-green-600 transition font-semibold text-lg disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? 'Saving...' : (profileExists ? 'Update Profile' : 'Save Profile')}
          </button>

          {/* Required Fields Note */}
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
            <p className="text-sm text-yellow-700">
              <span className="font-semibold">Note:</span> Company Name is required to save your profile.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Custom_Profile_Employee;