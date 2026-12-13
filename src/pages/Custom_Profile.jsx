import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  User,
  Camera,
  Image as ImageIcon,
  Mail,
  Languages,
  FileText,
  X,
  Trash2,
  Plus,
  Loader2,
  CheckCircle2,
} from 'lucide-react';
import { useAuth } from '../contexts/useAuth';
import { useToast } from '../contexts/useToast';
import { supabase, supabaseConfigError } from '../supabaseClient';
import { normalizeStringArray } from '../utils/sanitize';
import LoadingSpinner from '../components/LoadingSpinner';

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const MAX_DOC_SIZE = 10 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const ALLOWED_DOC_EXTENSIONS = new Set(['pdf', 'doc', 'docx']);

function Custom_Profile() {
  const { user, refreshProfileStatus } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [initializing, setInitializing] = useState(true);
  const [saving, setSaving] = useState(false);
  const [profileExists, setProfileExists] = useState(false);
  const [jobSeekerId, setJobSeekerId] = useState(null);

  const [profileData, setProfileData] = useState({
    fullName: '',
    professionalBio: '',
    email: '',
    phone: '',
    skills: [],
    workExperience: [],
    education: [],
    languages: [],
  });

  // Track existing stored URLs separately from newly chosen File objects
  const [existingCvUrl, setExistingCvUrl] = useState(null);
  const [existingCoverUrl, setExistingCoverUrl] = useState(null);
  const [cvFile, setCvFile] = useState(null);
  const [coverLetterFile, setCoverLetterFile] = useState(null);

  const [newSkill, setNewSkill] = useState('');
  const [newLanguage, setNewLanguage] = useState('');
  const [profileImage, setProfileImage] = useState(null);
  const [backgroundImage, setBackgroundImage] = useState(null);
  const [profileImageFile, setProfileImageFile] = useState(null);
  const [backgroundImageFile, setBackgroundImageFile] = useState(null);

  const [workExpForm, setWorkExpForm] = useState({
    jobRole: '',
    company: '',
    startDate: '',
    endDate: '',
    description: '',
  });
  const [educationForm, setEducationForm] = useState({
    title: '',
    university: '',
    startDate: '',
    endDate: '',
    description: '',
  });

  const [showWorkExpForm, setShowWorkExpForm] = useState(false);
  const [showEducationForm, setShowEducationForm] = useState(false);

  const profileImageRef = useRef(null);
  const backgroundImageRef = useRef(null);
  const cvRef = useRef(null);
  const coverLetterRef = useRef(null);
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

  const loadExistingProfile = useCallback(async () => {
    if (!user) return;
    if (!supabase) {
      toast.error(supabaseConfigError || 'Database connection is not configured.');
      setInitializing(false);
      return;
    }

    setInitializing(true);
    try {
      const { data: profile, error } = await supabase
        .from('Job_Seekers')
        .select('*')
        .eq('user_id', user.id)
        .maybeSingle();

      if (error) throw error;

      if (profile) {
        setProfileExists(true);
        setJobSeekerId(profile.id);

        const [{ data: workData }, { data: eduData }] = await Promise.all([
          supabase.from('Work_Experience').select('*').eq('job_seeker_id', profile.id),
          supabase.from('Education').select('*').eq('job_seeker_id', profile.id),
        ]);

        setProfileData({
          fullName: profile.full_name || user.full_name || '',
          professionalBio: profile.professional_bio || '',
          email: profile.email || user.email || '',
          phone: profile.phone_number ? String(profile.phone_number) : '',
          skills: normalizeStringArray(profile.skills),
          languages: normalizeStringArray(profile.languages),
          workExperience: (workData || []).map((exp) => ({
            id: exp.id,
            jobRole: exp.role || '',
            company: exp.company || '',
            startDate: exp.from || '',
            endDate: exp.to || '',
            description: exp.description || '',
          })),
          education: (eduData || []).map((edu) => ({
            id: edu.id,
            title: edu.title || '',
            university: edu.university || '',
            startDate: edu.from || '',
            endDate: edu.to || '',
            description: edu.description || '',
          })),
        });

        setProfileImage(profile.profile_photo || null);
        setBackgroundImage(profile.background_photo || null);
        setExistingCvUrl(profile.cv_link || null);
        setExistingCoverUrl(profile.cover_link || null);
      } else {
        setProfileData((prev) => ({
          ...prev,
          fullName: user.full_name || '',
          email: user.email || '',
        }));
      }
    } catch (err) {
      console.error('Error loading profile for editing:', err);
      toast.error('Unable to load your existing profile details.');
    } finally {
      setInitializing(false);
    }
  }, [user, toast]);

  useEffect(() => {
    loadExistingProfile();
  }, [loadExistingProfile]);

  const uploadFile = async (file, folder) => {
    const fileExt = (file.name.split('.').pop() || 'bin').toLowerCase();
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
      toast.error('Image file size must be 5MB or less.');
      return false;
    }
    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      toast.error('Only JPG, PNG, and WebP images are supported.');
      return false;
    }
    return true;
  };

  const handleProfileImageChange = (e) => {
    const file = e.target.files?.[0];
    if (!validateImageFile(file)) return;
    setProfileImage(createPreviewUrl(file));
    setProfileImageFile(file);
  };

  const handleBackgroundImageChange = (e) => {
    const file = e.target.files?.[0];
    if (!validateImageFile(file)) return;
    setBackgroundImage(createPreviewUrl(file));
    setBackgroundImageFile(file);
  };

  const handleDocumentChange = (type, file) => {
    if (!file) return;
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    if (!ALLOWED_DOC_EXTENSIONS.has(ext)) {
      toast.error('Only PDF, DOC, and DOCX files are allowed.');
      return;
    }
    if (file.size > MAX_DOC_SIZE) {
      toast.error('Document size must be 10MB or less.');
      return;
    }

    if (type === 'cv') {
      setCvFile(file);
    } else {
      setCoverLetterFile(file);
    }
  };

  const handleAddSkill = () => {
    const trimmed = newSkill.trim();
    if (!trimmed) return;
    if (profileData.skills.some((s) => s.toLowerCase() === trimmed.toLowerCase())) {
      toast.info('That skill is already listed.');
      return;
    }
    setProfileData((prev) => ({ ...prev, skills: [...prev.skills, trimmed] }));
    setNewSkill('');
  };

  const handleRemoveSkill = (skillToRemove) => {
    setProfileData((prev) => ({
      ...prev,
      skills: prev.skills.filter((skill) => skill !== skillToRemove),
    }));
  };

  const handleAddLanguage = () => {
    const trimmed = newLanguage.trim();
    if (!trimmed) return;
    if (profileData.languages.some((l) => l.toLowerCase() === trimmed.toLowerCase())) {
      toast.info('That language is already listed.');
      return;
    }
    setProfileData((prev) => ({ ...prev, languages: [...prev.languages, trimmed] }));
    setNewLanguage('');
  };

  const handleRemoveLanguage = (langToRemove) => {
    setProfileData((prev) => ({
      ...prev,
      languages: prev.languages.filter((lang) => lang !== langToRemove),
    }));
  };

  const handleAddWorkExperience = () => {
    if (!workExpForm.jobRole.trim() || !workExpForm.company.trim()) {
      toast.warning('Please enter both Job Role and Company name.');
      return;
    }
    setProfileData((prev) => ({
      ...prev,
      workExperience: [...prev.workExperience, { id: Date.now(), ...workExpForm }],
    }));
    setWorkExpForm({ jobRole: '', company: '', startDate: '', endDate: '', description: '' });
    setShowWorkExpForm(false);
  };

  const handleRemoveWorkExperience = (id) => {
    setProfileData((prev) => ({
      ...prev,
      workExperience: prev.workExperience.filter((exp) => exp.id !== id),
    }));
  };

  const handleAddEducation = () => {
    if (!educationForm.title.trim() || !educationForm.university.trim()) {
      toast.warning('Please enter both Qualification Title and University.');
      return;
    }
    setProfileData((prev) => ({
      ...prev,
      education: [...prev.education, { id: Date.now(), ...educationForm }],
    }));
    setEducationForm({ title: '', university: '', startDate: '', endDate: '', description: '' });
    setShowEducationForm(false);
  };

  const handleRemoveEducation = (id) => {
    setProfileData((prev) => ({
      ...prev,
      education: prev.education.filter((edu) => edu.id !== id),
    }));
  };

  const handleSaveProfile = async () => {
    if (!user || !supabase) {
      toast.error('Please sign in to save your profile.');
      return;
    }

    if (!profileData.fullName.trim()) {
      toast.warning('Please enter your full name before saving.');
      return;
    }

    setSaving(true);
    try {
      let profilePhotoUrl = profileImageFile ? null : profileImage;
      let backgroundPhotoUrl = backgroundImageFile ? null : backgroundImage;
      let cvUrl = existingCvUrl;
      let coverLetterUrl = existingCoverUrl;

      if (profileImageFile) {
        profilePhotoUrl = await uploadFile(profileImageFile, 'Profile');
      }
      if (backgroundImageFile) {
        backgroundPhotoUrl = await uploadFile(backgroundImageFile, 'Cover');
      }
      if (cvFile instanceof File) {
        cvUrl = await uploadFile(cvFile, 'CV');
      }
      if (coverLetterFile instanceof File) {
        coverLetterUrl = await uploadFile(coverLetterFile, 'CoverLetter');
      }

      const phoneDigits = profileData.phone.replace(/\D/g, '');
      const parsedPhone = phoneDigits ? parseInt(phoneDigits, 10) : null;

      const payload = {
        user_id: user.id,
        full_name: profileData.fullName.trim(),
        professional_bio: profileData.professionalBio.trim(),
        email: profileData.email,
        phone_number: Number.isNaN(parsedPhone) ? null : parsedPhone,
        skills: profileData.skills,
        languages: profileData.languages,
        profile_photo: profilePhotoUrl,
        background_photo: backgroundPhotoUrl,
        cv_link: cvUrl,
        cover_link: coverLetterUrl,
      };

      let savedSeekerId = jobSeekerId;

      if (profileExists && jobSeekerId) {
        const { data, error } = await supabase
          .from('Job_Seekers')
          .update(payload)
          .eq('id', jobSeekerId)
          .eq('user_id', user.id)
          .select('id')
          .single();

        if (error) throw error;
        savedSeekerId = data.id;
      } else {
        const { data, error } = await supabase
          .from('Job_Seekers')
          .insert([payload])
          .select('id')
          .single();

        if (error) throw error;
        savedSeekerId = data.id;
        setJobSeekerId(data.id);
        setProfileExists(true);
      }

      // Replace work experience entries
      await supabase.from('Work_Experience').delete().eq('job_seeker_id', savedSeekerId);
      if (profileData.workExperience.length > 0) {
        const { error: workErr } = await supabase.from('Work_Experience').insert(
          profileData.workExperience.map((exp) => ({
            job_seeker_id: savedSeekerId,
            role: exp.jobRole,
            company: exp.company,
            from: exp.startDate || null,
            to: exp.endDate || null,
            description: exp.description || '',
          }))
        );
        if (workErr) throw workErr;
      }

      // Replace education entries
      await supabase.from('Education').delete().eq('job_seeker_id', savedSeekerId);
      if (profileData.education.length > 0) {
        const { error: eduErr } = await supabase.from('Education').insert(
          profileData.education.map((edu) => ({
            job_seeker_id: savedSeekerId,
            title: edu.title,
            university: edu.university,
            from: edu.startDate || null,
            to: edu.endDate || null,
            description: edu.description || '',
          }))
        );
        if (eduErr) throw eduErr;
      }

      setExistingCvUrl(cvUrl);
      setExistingCoverUrl(coverLetterUrl);
      setCvFile(null);
      setCoverLetterFile(null);
      setProfileImageFile(null);
      setBackgroundImageFile(null);

      await refreshProfileStatus();
      toast.success('Your profile has been saved!');
      navigate('/jobseeker-profile');
    } catch (err) {
      console.error('Error saving profile:', err);
      toast.error(err.message || 'Unable to save your profile. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  if (initializing) {
    return <LoadingSpinner fullScreen message="Loading profile editor..." />;
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-gray-50 py-6 sm:py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-6 sm:mb-8">
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">
            {profileExists ? 'Update Your Profile' : 'Create Your Profile'}
          </h1>
          <p className="text-sm sm:text-base text-gray-600 mt-1">
            {profileExists
              ? 'Keep your skills, work history, and resume up to date for better AI job matching.'
              : 'Complete your professional profile to start applying for jobs.'}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column */}
          <div className="lg:col-span-2 space-y-6">
            {/* Profile Photo */}
            <section className="bg-white rounded-xl p-5 sm:p-6 border border-gray-200 flex flex-col items-center">
              <div className="w-28 h-28 rounded-full border-4 border-[#87ED82] overflow-hidden bg-gray-100 flex items-center justify-center mb-4">
                {profileImage ? (
                  <img
                    src={profileImage}
                    alt="Profile preview"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <User size={44} className="text-gray-400" />
                )}
              </div>

              <input
                type="file"
                ref={profileImageRef}
                onChange={handleProfileImageChange}
                accept=".jpg,.jpeg,.png,.webp"
                className="hidden"
              />
              <button
                type="button"
                onClick={() => profileImageRef.current?.click()}
                className="bg-[#87ED82] text-gray-900 px-5 py-2 rounded-lg border border-gray-900 hover:bg-gray-900 hover:text-white transition-colors font-semibold text-sm flex items-center gap-2 mb-1.5"
              >
                <Camera size={16} />
                {profileImage ? 'Change Photo' : 'Upload Photo'}
              </button>
              <p className="text-xs text-gray-500">JPG, PNG, or WebP (Max 5MB)</p>
            </section>

            {/* Cover Photo */}
            <section className="bg-white rounded-xl p-5 sm:p-6 border border-gray-200">
              <h2 className="text-base font-semibold text-gray-900 mb-3">Background Photo</h2>
              <div className="relative rounded-xl overflow-hidden border-2 border-dashed border-gray-300 bg-gray-100 h-44 sm:h-48 flex items-center justify-center">
                {backgroundImage ? (
                  <img
                    src={backgroundImage}
                    alt="Background preview"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <ImageIcon size={40} className="text-gray-400" />
                )}

                <input
                  type="file"
                  ref={backgroundImageRef}
                  onChange={handleBackgroundImageChange}
                  accept=".jpg,.jpeg,.png,.webp"
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => backgroundImageRef.current?.click()}
                  className="absolute bg-white/90 text-gray-900 px-4 py-2 rounded-lg border border-gray-900 hover:bg-gray-900 hover:text-white transition-colors font-medium text-sm flex items-center gap-2 shadow-sm"
                >
                  <ImageIcon size={15} />
                  {backgroundImage ? 'Change Background' : 'Upload Background'}
                </button>
              </div>
              <p className="text-xs text-gray-500 mt-2 text-center">
                Recommended: 1200 &times; 300px (Max 5MB)
              </p>
            </section>

            {/* Bio */}
            <section className="bg-white rounded-xl p-5 sm:p-6 border border-gray-200">
              <h2 className="text-base font-semibold text-gray-900 mb-1">Professional Bio</h2>
              <p className="text-xs sm:text-sm text-gray-600 mb-3">
                Summarize your experience, strengths, and career goals.
              </p>
              <textarea
                value={profileData.professionalBio}
                onChange={(e) =>
                  setProfileData((prev) => ({ ...prev, professionalBio: e.target.value }))
                }
                placeholder="Describe your professional background, key achievements, and target roles..."
                rows={4}
                className="w-full p-3.5 border border-gray-300 rounded-lg text-sm focus:border-gray-900 focus:outline-none resize-none"
              />
            </section>

            {/* Work Experience */}
            <section className="bg-white rounded-xl p-5 sm:p-6 border border-gray-200">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div>
                  <h2 className="text-base font-semibold text-gray-900">Work Experience</h2>
                  <p className="text-xs sm:text-sm text-gray-600">
                    Add your relevant roles and accomplishments.
                  </p>
                </div>
                {!showWorkExpForm && (
                  <button
                    type="button"
                    onClick={() => setShowWorkExpForm(true)}
                    className="bg-[#87ED82] text-gray-900 px-4 py-2 rounded-lg border border-gray-900 hover:bg-gray-900 hover:text-white transition-colors font-semibold text-xs sm:text-sm inline-flex items-center gap-1.5"
                  >
                    <Plus size={16} />
                    Add Experience
                  </button>
                )}
              </div>

              {showWorkExpForm && (
                <div className="bg-gray-50 p-4 rounded-xl border border-gray-200 mb-4 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Job Role *
                      </label>
                      <input
                        type="text"
                        value={workExpForm.jobRole}
                        onChange={(e) =>
                          setWorkExpForm((prev) => ({ ...prev, jobRole: e.target.value }))
                        }
                        className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm bg-white focus:border-gray-900 focus:outline-none"
                        placeholder="e.g., Senior Frontend Developer"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Company *
                      </label>
                      <input
                        type="text"
                        value={workExpForm.company}
                        onChange={(e) =>
                          setWorkExpForm((prev) => ({ ...prev, company: e.target.value }))
                        }
                        className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm bg-white focus:border-gray-900 focus:outline-none"
                        placeholder="e.g., TechCorp"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Start Date
                      </label>
                      <input
                        type="date"
                        value={workExpForm.startDate}
                        onChange={(e) =>
                          setWorkExpForm((prev) => ({ ...prev, startDate: e.target.value }))
                        }
                        className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm bg-white focus:border-gray-900 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        End Date (leave blank if current)
                      </label>
                      <input
                        type="date"
                        value={workExpForm.endDate}
                        onChange={(e) =>
                          setWorkExpForm((prev) => ({ ...prev, endDate: e.target.value }))
                        }
                        className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm bg-white focus:border-gray-900 focus:outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">
                      Description
                    </label>
                    <textarea
                      value={workExpForm.description}
                      onChange={(e) =>
                        setWorkExpForm((prev) => ({ ...prev, description: e.target.value }))
                      }
                      rows={3}
                      className="w-full p-3 border border-gray-300 rounded-lg text-sm bg-white focus:border-gray-900 focus:outline-none resize-none"
                      placeholder="Describe responsibilities and key impact..."
                    />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleAddWorkExperience}
                      className="bg-gray-900 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors font-medium text-sm"
                    >
                      Save Experience
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowWorkExpForm(false)}
                      className="bg-white border border-gray-300 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-100 transition-colors font-medium text-sm"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              <div className="space-y-3">
                {profileData.workExperience.length === 0 ? (
                  <p className="text-sm text-gray-500">No work experience added yet.</p>
                ) : (
                  profileData.workExperience.map((exp) => (
                    <div
                      key={exp.id}
                      className="bg-gray-50 p-4 rounded-lg border border-gray-200 flex justify-between items-start gap-3"
                    >
                      <div className="min-w-0">
                        <h3 className="font-semibold text-gray-900 text-sm sm:text-base">
                          {exp.jobRole}
                        </h3>
                        <p className="text-sm text-gray-600">{exp.company}</p>
                        <p className="text-xs text-gray-500 mt-0.5">
                          {exp.startDate || 'Start'} &ndash; {exp.endDate || 'Present'}
                        </p>
                        {exp.description && (
                          <p className="text-gray-700 text-xs sm:text-sm mt-2">{exp.description}</p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveWorkExperience(exp.id)}
                        aria-label={`Remove ${exp.jobRole}`}
                        className="text-red-500 hover:text-red-700 p-1.5 rounded-lg hover:bg-red-50 shrink-0"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </section>

            {/* Education */}
            <section className="bg-white rounded-xl p-5 sm:p-6 border border-gray-200">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div>
                  <h2 className="text-base font-semibold text-gray-900">
                    Education &amp; Qualifications
                  </h2>
                  <p className="text-xs sm:text-sm text-gray-600">
                    Detail your degrees, diplomas, or certifications.
                  </p>
                </div>
                {!showEducationForm && (
                  <button
                    type="button"
                    onClick={() => setShowEducationForm(true)}
                    className="bg-[#87ED82] text-gray-900 px-4 py-2 rounded-lg border border-gray-900 hover:bg-gray-900 hover:text-white transition-colors font-semibold text-xs sm:text-sm inline-flex items-center gap-1.5"
                  >
                    <Plus size={16} />
                    Add Education
                  </button>
                )}
              </div>

              {showEducationForm && (
                <div className="bg-gray-50 p-4 rounded-xl border border-gray-200 mb-4 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Qualification Title *
                      </label>
                      <input
                        type="text"
                        value={educationForm.title}
                        onChange={(e) =>
                          setEducationForm((prev) => ({ ...prev, title: e.target.value }))
                        }
                        className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm bg-white focus:border-gray-900 focus:outline-none"
                        placeholder="e.g., BSc in Computer Science"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        University / Institution *
                      </label>
                      <input
                        type="text"
                        value={educationForm.university}
                        onChange={(e) =>
                          setEducationForm((prev) => ({ ...prev, university: e.target.value }))
                        }
                        className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm bg-white focus:border-gray-900 focus:outline-none"
                        placeholder="e.g., University of Colombo"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Start Date
                      </label>
                      <input
                        type="date"
                        value={educationForm.startDate}
                        onChange={(e) =>
                          setEducationForm((prev) => ({ ...prev, startDate: e.target.value }))
                        }
                        className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm bg-white focus:border-gray-900 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        End Date
                      </label>
                      <input
                        type="date"
                        value={educationForm.endDate}
                        onChange={(e) =>
                          setEducationForm((prev) => ({ ...prev, endDate: e.target.value }))
                        }
                        className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm bg-white focus:border-gray-900 focus:outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">
                      Description
                    </label>
                    <textarea
                      value={educationForm.description}
                      onChange={(e) =>
                        setEducationForm((prev) => ({ ...prev, description: e.target.value }))
                      }
                      rows={3}
                      className="w-full p-3 border border-gray-300 rounded-lg text-sm bg-white focus:border-gray-900 focus:outline-none resize-none"
                      placeholder="Academic highlights, honors, or coursework..."
                    />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleAddEducation}
                      className="bg-gray-900 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors font-medium text-sm"
                    >
                      Save Education
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowEducationForm(false)}
                      className="bg-white border border-gray-300 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-100 transition-colors font-medium text-sm"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              <div className="space-y-3">
                {profileData.education.length === 0 ? (
                  <p className="text-sm text-gray-500">No education qualifications added yet.</p>
                ) : (
                  profileData.education.map((edu) => (
                    <div
                      key={edu.id}
                      className="bg-gray-50 p-4 rounded-lg border border-gray-200 flex justify-between items-start gap-3"
                    >
                      <div className="min-w-0">
                        <h3 className="font-semibold text-gray-900 text-sm sm:text-base">
                          {edu.title}
                        </h3>
                        <p className="text-sm text-gray-600">{edu.university}</p>
                        <p className="text-xs text-gray-500 mt-0.5">
                          {edu.startDate || 'Start'} &ndash; {edu.endDate || 'Present'}
                        </p>
                        {edu.description && (
                          <p className="text-gray-700 text-xs sm:text-sm mt-2">{edu.description}</p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveEducation(edu.id)}
                        aria-label={`Remove ${edu.title}`}
                        className="text-red-500 hover:text-red-700 p-1.5 rounded-lg hover:bg-red-50 shrink-0"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>

          {/* Right Column */}
          <div className="space-y-6">
            {/* Full Name & Contact */}
            <section className="bg-white rounded-xl p-5 sm:p-6 border border-gray-200 space-y-4">
              <h2 className="text-base font-semibold text-gray-900 flex items-center gap-2">
                <Mail size={17} className="text-green-700" />
                Personal &amp; Contact Details
              </h2>
              <div>
                <label htmlFor="seeker-fullname" className="block text-xs font-medium text-gray-700 mb-1">
                  Full Name *
                </label>
                <input
                  id="seeker-fullname"
                  type="text"
                  value={profileData.fullName}
                  onChange={(e) =>
                    setProfileData((prev) => ({ ...prev, fullName: e.target.value }))
                  }
                  className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm focus:border-gray-900 focus:outline-none"
                  placeholder="Enter your full name"
                  required
                />
              </div>
              <div>
                <label htmlFor="seeker-email" className="block text-xs font-medium text-gray-700 mb-1">
                  Email Address
                </label>
                <input
                  id="seeker-email"
                  type="email"
                  value={profileData.email}
                  disabled
                  className="w-full h-10 px-3 border border-gray-200 bg-gray-50 rounded-lg text-sm text-gray-500 cursor-not-allowed"
                />
              </div>
              <div>
                <label htmlFor="seeker-phone" className="block text-xs font-medium text-gray-700 mb-1">
                  Phone Number
                </label>
                <input
                  id="seeker-phone"
                  type="tel"
                  value={profileData.phone}
                  onChange={(e) => setProfileData((prev) => ({ ...prev, phone: e.target.value }))}
                  className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm focus:border-gray-900 focus:outline-none"
                  placeholder="+94 7X XXX XXXX"
                />
              </div>
            </section>

            {/* Skills */}
            <section className="bg-white rounded-xl p-5 sm:p-6 border border-gray-200">
              <h2 className="text-base font-semibold text-gray-900 mb-1">Skills</h2>
              <p className="text-xs text-gray-600 mb-3">
                Used directly by HireHive&apos;s AI eligibility and skill-gap tools.
              </p>

              <div className="flex gap-2 mb-3">
                <input
                  type="text"
                  value={newSkill}
                  onChange={(e) => setNewSkill(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddSkill();
                    }
                  }}
                  className="flex-1 min-w-0 h-10 px-3 border border-gray-300 rounded-lg text-sm focus:border-gray-900 focus:outline-none"
                  placeholder="e.g., React, SQL"
                />
                <button
                  type="button"
                  onClick={handleAddSkill}
                  className="bg-gray-900 text-white px-4 rounded-lg hover:bg-green-700 transition-colors text-sm font-medium shrink-0"
                >
                  Add
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                {profileData.skills.map((skill, index) => (
                  <span
                    key={`${skill}-${index}`}
                    className="bg-green-50 text-green-900 border border-green-200 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium inline-flex items-center gap-1.5"
                  >
                    <span>{skill}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveSkill(skill)}
                      aria-label={`Remove ${skill}`}
                      className="text-green-700 hover:text-red-600 transition-colors"
                    >
                      <X size={13} />
                    </button>
                  </span>
                ))}
              </div>
            </section>

            {/* Languages */}
            <section className="bg-white rounded-xl p-5 sm:p-6 border border-gray-200">
              <h2 className="text-base font-semibold text-gray-900 mb-1 flex items-center gap-2">
                <Languages size={17} className="text-green-700" />
                Languages
              </h2>
              <p className="text-xs text-gray-600 mb-3">Add languages you communicate in.</p>

              <div className="flex gap-2 mb-3">
                <input
                  type="text"
                  value={newLanguage}
                  onChange={(e) => setNewLanguage(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddLanguage();
                    }
                  }}
                  className="flex-1 min-w-0 h-10 px-3 border border-gray-300 rounded-lg text-sm focus:border-gray-900 focus:outline-none"
                  placeholder="e.g., English"
                />
                <button
                  type="button"
                  onClick={handleAddLanguage}
                  className="bg-gray-900 text-white px-4 rounded-lg hover:bg-green-700 transition-colors text-sm font-medium shrink-0"
                >
                  Add
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                {profileData.languages.map((language, index) => (
                  <span
                    key={`${language}-${index}`}
                    className="bg-blue-50 text-blue-900 border border-blue-200 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium inline-flex items-center gap-1.5"
                  >
                    <span>{language}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveLanguage(language)}
                      aria-label={`Remove ${language}`}
                      className="text-blue-700 hover:text-red-600 transition-colors"
                    >
                      <X size={13} />
                    </button>
                  </span>
                ))}
              </div>
            </section>

            {/* Documents */}
            <section className="bg-white rounded-xl p-5 sm:p-6 border border-gray-200 space-y-4">
              <div>
                <h2 className="text-base font-semibold text-gray-900 flex items-center gap-2">
                  <FileText size={17} className="text-green-700" />
                  Documents
                </h2>
                <p className="text-xs text-gray-600 mt-0.5">PDF, DOC, or DOCX (Max 10MB)</p>
              </div>

              <div>
                <input
                  type="file"
                  ref={cvRef}
                  onChange={(e) => handleDocumentChange('cv', e.target.files?.[0])}
                  accept=".pdf,.doc,.docx"
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => cvRef.current?.click()}
                  className="w-full bg-[#87ED82] text-gray-900 py-2.5 px-4 rounded-lg border border-gray-900 hover:bg-gray-900 hover:text-white transition-colors font-semibold text-sm"
                >
                  {cvFile || existingCvUrl ? 'Replace CV' : 'Upload CV'}
                </button>
                {(cvFile || existingCvUrl) && (
                  <p className="text-xs text-green-700 mt-1.5 flex items-center justify-center gap-1 truncate">
                    <CheckCircle2 size={13} className="shrink-0" />
                    <span className="truncate">{cvFile ? cvFile.name : 'CV uploaded on file'}</span>
                  </p>
                )}
              </div>

              <div>
                <input
                  type="file"
                  ref={coverLetterRef}
                  onChange={(e) => handleDocumentChange('coverLetter', e.target.files?.[0])}
                  accept=".pdf,.doc,.docx"
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => coverLetterRef.current?.click()}
                  className="w-full bg-white text-gray-900 py-2.5 px-4 rounded-lg border border-gray-900 hover:bg-gray-900 hover:text-white transition-colors font-semibold text-sm"
                >
                  {coverLetterFile || existingCoverUrl
                    ? 'Replace Cover Letter'
                    : 'Upload Cover Letter'}
                </button>
                {(coverLetterFile || existingCoverUrl) && (
                  <p className="text-xs text-green-700 mt-1.5 flex items-center justify-center gap-1 truncate">
                    <CheckCircle2 size={13} className="shrink-0" />
                    <span className="truncate">
                      {coverLetterFile ? coverLetterFile.name : 'Cover letter uploaded on file'}
                    </span>
                  </p>
                )}
              </div>
            </section>

            {/* Save Button */}
            <button
              type="button"
              onClick={handleSaveProfile}
              disabled={saving}
              className="w-full h-12 bg-gray-900 text-white rounded-xl hover:bg-green-700 transition-colors font-semibold text-sm sm:text-base disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2 shadow-sm"
            >
              {saving && <Loader2 size={17} className="animate-spin" />}
              {saving ? 'Saving Profile...' : profileExists ? 'Update Profile' : 'Save Profile'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Custom_Profile;
