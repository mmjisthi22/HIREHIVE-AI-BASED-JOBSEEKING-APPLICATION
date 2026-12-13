import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Building2,
  Camera,
  Image as ImageIcon,
  Globe,
  Upload,
  X,
  Loader2,
} from 'lucide-react';
import { useAuth } from '../contexts/useAuth';
import { useToast } from '../contexts/useToast';
import { supabase, supabaseConfigError } from '../supabaseClient';
import { safeExternalUrl } from '../utils/sanitize';
import LoadingSpinner from '../components/LoadingSpinner';

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

function Custom_Profile_Employee() {
  const { user, refreshProfileStatus } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [initializing, setInitializing] = useState(true);
  const [saving, setSaving] = useState(false);
  const [profileExists, setProfileExists] = useState(false);
  const [employerId, setEmployerId] = useState(null);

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

  const logoImageRef = useRef(null);
  const coverImageRef = useRef(null);
  const objectUrlsRef = useRef([]);

  useEffect(() => {
    const urls = objectUrlsRef.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  const createPreviewUrl = (file) => {
    const url = URL.createObjectURL(file);
    objectUrlsRef.current.push(url);
    return url;
  };

  const loadEmployerProfile = useCallback(async () => {
    if (!user) return;
    if (!supabase) {
      toast.error(supabaseConfigError || 'Database connection is not configured.');
      setInitializing(false);
      return;
    }

    setInitializing(true);
    try {
      const { data, error } = await supabase
        .from('Employers')
        .select('*')
        .eq('User_id', user.id)
        .maybeSingle();

      if (error) throw error;

      if (data) {
        setProfileExists(true);
        setEmployerId(data.EmployerID);
        setProfileData({
          companyName: data.CompanyName || '',
          industry: data.Industry || '',
          location: data.Location || '',
          aboutUs: data.About_us || data.Description || '',
          website: data.Website || '',
        });
        setLogoImage(data.Logo || null);
        setCoverImage(data.Cover || null);
      }
    } catch (err) {
      console.error('Error loading employer profile:', err);
      toast.error('Unable to load existing company profile.');
    } finally {
      setInitializing(false);
    }
  }, [user, toast]);

  useEffect(() => {
    loadEmployerProfile();
  }, [loadEmployerProfile]);

  const uploadFile = async (file, folder) => {
    const fileExt = (file.name.split('.').pop() || 'png').toLowerCase();
    const randomPart =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const filePath = `${folder}/${user.id}-${randomPart}.${fileExt}`;

    const { error } = await supabase.storage.from('Profile').upload(filePath, file);
    if (error) throw error;

    const { data } = supabase.storage.from('Profile').getPublicUrl(filePath);
    return data.publicUrl;
  };

  const validateImageFile = (file) => {
    if (!file) return false;
    if (file.size > MAX_IMAGE_SIZE) {
      toast.error('File size must be 5MB or less.');
      return false;
    }
    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      toast.error('Only JPG, PNG, and WebP images are allowed.');
      return false;
    }
    return true;
  };

  const handleLogoImageChange = (e) => {
    const file = e.target.files?.[0];
    if (!validateImageFile(file)) return;
    setLogoImage(createPreviewUrl(file));
    setLogoImageFile(file);
  };

  const handleCoverImageChange = (e) => {
    const file = e.target.files?.[0];
    if (!validateImageFile(file)) return;
    setCoverImage(createPreviewUrl(file));
    setCoverImageFile(file);
  };

  const handleRemoveLogo = () => {
    setLogoImage(null);
    setLogoImageFile(null);
    if (logoImageRef.current) logoImageRef.current.value = '';
  };

  const handleRemoveCover = () => {
    setCoverImage(null);
    setCoverImageFile(null);
    if (coverImageRef.current) coverImageRef.current.value = '';
  };

  const handleSaveProfile = async () => {
    if (!user || !supabase) {
      toast.error('Please sign in to save your company profile.');
      return;
    }

    if (!profileData.companyName.trim()) {
      toast.warning('Company Name is required.');
      return;
    }

    let normalizedWebsite = '';
    if (profileData.website.trim()) {
      const safeUrl = safeExternalUrl(profileData.website);
      if (!safeUrl) {
        toast.error('Please enter a valid website URL (e.g., https://example.com).');
        return;
      }
      normalizedWebsite = safeUrl;
    }

    setSaving(true);
    try {
      let logoUrl = logoImageFile ? null : logoImage;
      let coverUrl = coverImageFile ? null : coverImage;

      if (logoImageFile) {
        logoUrl = await uploadFile(logoImageFile, 'Profile');
      }
      if (coverImageFile) {
        coverUrl = await uploadFile(coverImageFile, 'Cover');
      }

      const employerData = {
        CompanyName: profileData.companyName.trim(),
        Industry: profileData.industry.trim(),
        Location: profileData.location.trim(),
        About_us: profileData.aboutUs.trim(),
        Website: normalizedWebsite,
        Logo: logoUrl,
        Cover: coverUrl,
        User_id: user.id,
      };

      if (profileExists && employerId) {
        const { error } = await supabase
          .from('Employers')
          .update(employerData)
          .eq('EmployerID', employerId)
          .eq('User_id', user.id);

        if (error) throw error;
      } else {
        const { data, error } = await supabase
          .from('Employers')
          .insert([employerData])
          .select('EmployerID')
          .single();

        if (error) throw error;
        setEmployerId(data.EmployerID);
        setProfileExists(true);
      }

      await refreshProfileStatus();
      toast.success('Company profile saved successfully!');
      navigate('/employer-profile');
    } catch (err) {
      console.error('Error saving company profile:', err);
      toast.error(err.message || 'Unable to save company profile. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  if (initializing) {
    return <LoadingSpinner fullScreen message="Loading company profile editor..." />;
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-gray-50 py-6 sm:py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-6 sm:mb-8">
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">
            {profileExists ? 'Update Company Profile' : 'Create Company Profile'}
          </h1>
          <p className="text-sm sm:text-base text-gray-600 mt-1">
            {profileExists
              ? 'Keep your company brand, details, and contact information up to date.'
              : 'Complete your company profile to start posting jobs and attracting talent.'}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column */}
          <div className="lg:col-span-2 space-y-6">
            {/* Company Logo */}
            <section className="bg-white rounded-xl p-5 sm:p-6 border border-gray-200 flex flex-col items-center">
              <h2 className="text-base font-semibold text-gray-900 self-start mb-4">
                Company Logo
              </h2>

              <div className="relative mb-4">
                <div className="w-28 h-28 rounded-full border-4 border-[#87ED82] overflow-hidden bg-gray-100 flex items-center justify-center">
                  {logoImage ? (
                    <img
                      src={logoImage}
                      alt="Company logo preview"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Building2 size={44} className="text-gray-400" />
                  )}
                </div>

                {logoImage && (
                  <button
                    type="button"
                    onClick={handleRemoveLogo}
                    aria-label="Remove logo"
                    className="absolute -top-1 -right-1 bg-red-600 text-white rounded-full p-1.5 hover:bg-red-700 transition-colors shadow"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              <input
                type="file"
                ref={logoImageRef}
                onChange={handleLogoImageChange}
                accept=".jpg,.jpeg,.png,.webp"
                className="hidden"
              />
              <button
                type="button"
                onClick={() => logoImageRef.current?.click()}
                className="bg-[#87ED82] text-gray-900 px-5 py-2 rounded-lg border border-gray-900 hover:bg-gray-900 hover:text-white transition-colors font-semibold text-sm flex items-center gap-2 mb-1.5"
              >
                <Camera size={16} />
                {logoImage ? 'Change Logo' : 'Upload Logo'}
              </button>
              <p className="text-xs text-gray-500">JPG, PNG, or WebP (Max 5MB)</p>
            </section>

            {/* Cover Photo */}
            <section className="bg-white rounded-xl p-5 sm:p-6 border border-gray-200">
              <h2 className="text-base font-semibold text-gray-900 mb-3">Cover Photo</h2>
              <div className="relative rounded-xl overflow-hidden border-2 border-dashed border-gray-300 bg-gray-100 h-44 sm:h-48 flex items-center justify-center">
                {coverImage ? (
                  <img
                    src={coverImage}
                    alt="Company cover preview"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <ImageIcon size={40} className="text-gray-400" />
                )}

                {coverImage && (
                  <button
                    type="button"
                    onClick={handleRemoveCover}
                    aria-label="Remove cover photo"
                    className="absolute top-2 right-2 bg-red-600 text-white rounded-full p-1.5 hover:bg-red-700 transition-colors shadow"
                  >
                    <X size={14} />
                  </button>
                )}

                <input
                  type="file"
                  ref={coverImageRef}
                  onChange={handleCoverImageChange}
                  accept=".jpg,.jpeg,.png,.webp"
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => coverImageRef.current?.click()}
                  className="absolute bg-white/90 text-gray-900 px-4 py-2 rounded-lg border border-gray-900 hover:bg-gray-900 hover:text-white transition-colors font-medium text-sm flex items-center gap-2 shadow-sm"
                >
                  <Upload size={15} />
                  {coverImage ? 'Change Cover' : 'Upload Cover Photo'}
                </button>
              </div>
              <p className="text-xs text-gray-500 mt-2 text-center">
                Recommended: 1200 &times; 300px (Max 5MB)
              </p>
            </section>

            {/* About Us */}
            <section className="bg-white rounded-xl p-5 sm:p-6 border border-gray-200">
              <h2 className="text-base font-semibold text-gray-900 mb-1">About Us</h2>
              <p className="text-xs sm:text-sm text-gray-600 mb-3">
                Share your company mission, culture, and what makes your team great to work with.
              </p>
              <textarea
                value={profileData.aboutUs}
                onChange={(e) =>
                  setProfileData((prev) => ({ ...prev, aboutUs: e.target.value }))
                }
                placeholder="Describe your company mission, values, and workplace culture..."
                rows={5}
                className="w-full p-3.5 border border-gray-300 rounded-lg text-sm focus:border-gray-900 focus:outline-none resize-none"
              />
            </section>
          </div>

          {/* Right Column */}
          <div className="space-y-6">
            <section className="bg-white rounded-xl p-5 sm:p-6 border border-gray-200 space-y-4">
              <h2 className="text-base font-semibold text-gray-900 flex items-center gap-2">
                <Building2 size={17} className="text-green-700" />
                Company Information
              </h2>

              <div>
                <label htmlFor="emp-name" className="block text-xs font-medium text-gray-700 mb-1">
                  Company Name *
                </label>
                <input
                  id="emp-name"
                  type="text"
                  value={profileData.companyName}
                  onChange={(e) =>
                    setProfileData((prev) => ({ ...prev, companyName: e.target.value }))
                  }
                  className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm focus:border-gray-900 focus:outline-none"
                  placeholder="Enter your company name"
                  required
                />
              </div>

              <div>
                <label htmlFor="emp-industry" className="block text-xs font-medium text-gray-700 mb-1">
                  Industry
                </label>
                <input
                  id="emp-industry"
                  type="text"
                  value={profileData.industry}
                  onChange={(e) =>
                    setProfileData((prev) => ({ ...prev, industry: e.target.value }))
                  }
                  className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm focus:border-gray-900 focus:outline-none"
                  placeholder="e.g., Technology, Healthcare, Finance"
                />
              </div>

              <div>
                <label htmlFor="emp-location" className="block text-xs font-medium text-gray-700 mb-1">
                  Location
                </label>
                <input
                  id="emp-location"
                  type="text"
                  value={profileData.location}
                  onChange={(e) =>
                    setProfileData((prev) => ({ ...prev, location: e.target.value }))
                  }
                  className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm focus:border-gray-900 focus:outline-none"
                  placeholder="e.g., Colombo, Sri Lanka"
                />
              </div>
            </section>

            <section className="bg-white rounded-xl p-5 sm:p-6 border border-gray-200 space-y-3">
              <h2 className="text-base font-semibold text-gray-900 flex items-center gap-2">
                <Globe size={17} className="text-green-700" />
                Online Presence
              </h2>
              <div>
                <label htmlFor="emp-website" className="block text-xs font-medium text-gray-700 mb-1">
                  Website URL
                </label>
                <input
                  id="emp-website"
                  type="url"
                  value={profileData.website}
                  onChange={(e) =>
                    setProfileData((prev) => ({ ...prev, website: e.target.value }))
                  }
                  className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm focus:border-gray-900 focus:outline-none"
                  placeholder="https://www.example.com"
                />
              </div>
            </section>

            <button
              type="button"
              onClick={handleSaveProfile}
              disabled={saving || !profileData.companyName.trim()}
              className="w-full h-12 bg-gray-900 text-white rounded-xl hover:bg-green-700 transition-colors font-semibold text-sm sm:text-base disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 shadow-sm"
            >
              {saving && <Loader2 size={17} className="animate-spin" />}
              {saving ? 'Saving Profile...' : profileExists ? 'Update Profile' : 'Save Profile'}
            </button>

            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 text-xs text-amber-800">
              <strong>Required:</strong> Enter your Company Name to save and activate your employer
              profile.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Custom_Profile_Employee;
