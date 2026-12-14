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
  Download,
  Globe,
  FolderGit2,
  Award,
} from 'lucide-react';
import { useAuth } from '../contexts/useAuth';
import { useToast } from '../contexts/useToast';
import { isAppwriteConfigured, appwriteConfigError } from '../lib/appwrite';
import {
  getJobSeekerFullProfile,
  saveJobSeekerProfile,
  uploadProfileFileWithMeta,
  deleteProfileFile,
  getFileDownloadUrl,
} from '../services/appwriteDb';
import { normalizeStringArray, safeExternalUrl } from '../utils/sanitize';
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
    softSkills: [],
    certifications: [],
    projects: [],
    portfolioUrl: '',
    githubUrl: '',
    linkedinUrl: '',
    preferredRole: '',
    preferredLocation: '',
    workExperience: [],
    education: [],
    languages: [],
  });

  // Track existing stored URLs & Appwrite file IDs separately from newly chosen File objects
  const [existingCvUrl, setExistingCvUrl] = useState(null);
  const [existingCoverUrl, setExistingCoverUrl] = useState(null);
  const [existingCvFileId, setExistingCvFileId] = useState('');
  const [existingCoverFileId, setExistingCoverFileId] = useState('');
  const [cvFile, setCvFile] = useState(null);
  const [coverLetterFile, setCoverLetterFile] = useState(null);
  const [uploadProgress, setUploadProgress] = useState(null);

  const [newSkill, setNewSkill] = useState('');
  const [newSoftSkill, setNewSoftSkill] = useState('');
  const [newCertification, setNewCertification] = useState('');
  const [newLanguage, setNewLanguage] = useState('');
  const [projectForm, setProjectForm] = useState({ title: '', url: '', description: '' });
  const [showProjectForm, setShowProjectForm] = useState(false);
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
    if (!isAppwriteConfigured) {
      toast.error(appwriteConfigError || 'Appwrite database is not configured.');
      setInitializing(false);
      return;
    }

    setInitializing(true);
    try {
      const profile = await getJobSeekerFullProfile(user.id);

      if (profile) {
        setProfileExists(true);
        setJobSeekerId(profile.id);

        setProfileData({
          fullName: profile.full_name || user.full_name || '',
          professionalBio: profile.professional_bio || '',
          email: profile.email || user.email || '',
          phone: profile.phone_number ? String(profile.phone_number) : '',
          skills: normalizeStringArray(profile.skills),
          softSkills: normalizeStringArray(profile.soft_skills),
          certifications: normalizeStringArray(profile.certifications),
          projects: Array.isArray(profile.projects) ? profile.projects : [],
          portfolioUrl: profile.portfolio_url || '',
          githubUrl: profile.github_url || '',
          linkedinUrl: profile.linkedin_url || '',
          preferredRole: profile.preferred_role || '',
          preferredLocation: profile.preferred_location || '',
          languages: normalizeStringArray(profile.languages),
          workExperience: (profile.workExperience || []).map((exp) => ({
            id: exp.id,
            jobRole: exp.role || '',
            company: exp.company || '',
            startDate: exp.from || '',
            endDate: exp.to || '',
            description: exp.description || '',
          })),
          education: (profile.education || []).map((edu) => ({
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
        setExistingCvFileId(profile.cv_file_id || '');
        setExistingCoverFileId(profile.cover_file_id || '');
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

  const uploadFile = async (file, folder, isPrivate = false) =>
    uploadProfileFileWithMeta(file, folder, user.id, {
      isPrivate,
      onProgress: (p) => {
        if (typeof p?.progress === 'number') {
          setUploadProgress(Math.round(p.progress));
        }
      },
    });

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

  const handleAddSoftSkill = () => {
    const trimmed = newSoftSkill.trim();
    if (!trimmed) return;
    if (profileData.softSkills.some((s) => s.toLowerCase() === trimmed.toLowerCase())) return;
    setProfileData((prev) => ({ ...prev, softSkills: [...prev.softSkills, trimmed] }));
    setNewSoftSkill('');
  };

  const handleAddCertification = () => {
    const trimmed = newCertification.trim();
    if (!trimmed) return;
    if (profileData.certifications.some((c) => c.toLowerCase() === trimmed.toLowerCase())) return;
    setProfileData((prev) => ({ ...prev, certifications: [...prev.certifications, trimmed] }));
    setNewCertification('');
  };

  const handleAddProject = () => {
    if (!projectForm.title.trim()) {
      toast.warning('Please enter a project title.');
      return;
    }
    if (projectForm.url.trim() && !safeExternalUrl(projectForm.url.trim())) {
      toast.warning('Project URL must start with http:// or https://.');
      return;
    }
    setProfileData((prev) => ({
      ...prev,
      projects: [...prev.projects, { id: Date.now(), ...projectForm }],
    }));
    setProjectForm({ title: '', url: '', description: '' });
    setShowProjectForm(false);
  };

  const handleRemoveDocument = async (type) => {
    if (type === 'cv') {
      if (existingCvFileId) await deleteProfileFile(existingCvFileId);
      setCvFile(null);
      setExistingCvUrl(null);
      setExistingCvFileId('');
      toast.info('CV removed. Click Save Profile to confirm.');
    } else {
      if (existingCoverFileId) await deleteProfileFile(existingCoverFileId);
      setCoverLetterFile(null);
      setExistingCoverUrl(null);
      setExistingCoverFileId('');
      toast.info('Cover letter removed. Click Save Profile to confirm.');
    }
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
    if (!user || !isAppwriteConfigured) {
      toast.error('Please sign in to save your profile.');
      return;
    }

    if (!profileData.fullName.trim()) {
      toast.warning('Please enter your full name before saving.');
      return;
    }

    for (const [label, urlVal] of [
      ['Portfolio URL', profileData.portfolioUrl],
      ['GitHub URL', profileData.githubUrl],
      ['LinkedIn URL', profileData.linkedinUrl],
    ]) {
      if (urlVal.trim() && !safeExternalUrl(urlVal.trim())) {
        toast.warning(`${label} must be a valid http:// or https:// URL.`);
        return;
      }
    }

    setSaving(true);
    setUploadProgress(null);
    try {
      let profilePhotoUrl = profileImageFile ? null : profileImage;
      let backgroundPhotoUrl = backgroundImageFile ? null : backgroundImage;
      let cvUrl = existingCvUrl;
      let coverLetterUrl = existingCoverUrl;
      let cvFileId = existingCvFileId;
      let coverFileId = existingCoverFileId;

      if (profileImageFile) {
        const res = await uploadFile(profileImageFile, 'Profile', false);
        profilePhotoUrl = res.url;
      }
      if (backgroundImageFile) {
        const res = await uploadFile(backgroundImageFile, 'Cover', false);
        backgroundPhotoUrl = res.url;
      }
      if (cvFile instanceof File) {
        const oldId = cvFileId;
        const res = await uploadFile(cvFile, 'CV', true);
        cvUrl = res.url;
        cvFileId = res.fileId;
        if (oldId) await deleteProfileFile(oldId);
      }
      if (coverLetterFile instanceof File) {
        const oldId = coverFileId;
        const res = await uploadFile(coverLetterFile, 'CoverLetter', true);
        coverLetterUrl = res.url;
        coverFileId = res.fileId;
        if (oldId) await deleteProfileFile(oldId);
      }

      const savedProfile = await saveJobSeekerProfile({
        existingId: profileExists ? jobSeekerId : null,
        userId: user.id,
        profilePayload: {
          full_name: profileData.fullName.trim(),
          professional_bio: profileData.professionalBio.trim(),
          email: profileData.email,
          phone_number: profileData.phone.trim(),
          skills: profileData.skills,
          soft_skills: profileData.softSkills,
          certifications: profileData.certifications,
          projects: profileData.projects,
          portfolio_url: profileData.portfolioUrl.trim(),
          github_url: profileData.githubUrl.trim(),
          linkedin_url: profileData.linkedinUrl.trim(),
          preferred_role: profileData.preferredRole.trim(),
          preferred_location: profileData.preferredLocation.trim(),
          languages: profileData.languages,
          profile_photo: profilePhotoUrl || '',
          background_photo: backgroundPhotoUrl || '',
          cv_link: cvUrl || '',
          cover_link: coverLetterUrl || '',
          cv_file_id: cvFileId || '',
          cover_file_id: coverFileId || '',
        },
        workExperience: profileData.workExperience,
        education: profileData.education,
      });

      setJobSeekerId(savedProfile.id);
      setProfileExists(true);
      setExistingCvUrl(cvUrl);
      setExistingCoverUrl(coverLetterUrl);
      setExistingCvFileId(cvFileId);
      setExistingCoverFileId(coverFileId);
      setCvFile(null);
      setCoverLetterFile(null);
      setProfileImageFile(null);
      setBackgroundImageFile(null);
      setUploadProgress(null);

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
    <div className="min-h-[calc(100vh-4rem)] bg-[#F8F9FA] py-6 sm:py-8">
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
              <div className="w-28 h-28 rounded-full border-4 border-[#2D8A68] overflow-hidden bg-[#EDF7F2] flex items-center justify-center mb-4">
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
                className="bg-[#2D8A68] text-white px-5 py-2 rounded-lg hover:bg-[#237154] transition-colors font-semibold text-sm flex items-center gap-2 mb-1.5"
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
                  className="absolute bg-white/95 text-[#2D8A68] px-4 py-2 rounded-lg border border-[#2D8A68]/60 hover:bg-[#2D8A68] hover:text-white transition-colors font-semibold text-sm flex items-center gap-2 shadow-sm"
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
                    className="bg-white text-[#2D8A68] px-4 py-2 rounded-lg border border-[#2D8A68]/60 hover:bg-[#EDF7F2] transition-colors font-semibold text-xs sm:text-sm inline-flex items-center gap-1.5"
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
                      className="bg-[#2D8A68] text-white px-4 py-2 rounded-lg hover:bg-[#237154] transition-colors font-medium text-sm"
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
                    className="bg-white text-[#2D8A68] px-4 py-2 rounded-lg border border-[#2D8A68]/60 hover:bg-[#EDF7F2] transition-colors font-semibold text-xs sm:text-sm inline-flex items-center gap-1.5"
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
                      className="bg-[#2D8A68] text-white px-4 py-2 rounded-lg hover:bg-[#237154] transition-colors font-medium text-sm"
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

            {/* Projects Portfolio */}
            <section className="bg-white rounded-xl p-5 sm:p-6 border border-gray-200">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div>
                  <h2 className="text-base font-semibold text-gray-900 flex items-center gap-2">
                    <FolderGit2 size={17} className="text-[#2D8A68]" />
                    Projects
                  </h2>
                  <p className="text-xs text-gray-600 mt-0.5">
                    Showcase real applications, academic capstones, or open-source work.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowProjectForm((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EDF7F2] text-[#2D8A68] text-xs font-semibold hover:bg-[#d8efe4]"
                >
                  <Plus size={14} />
                  Add Project
                </button>
              </div>

              {showProjectForm && (
                <div className="mb-4 p-4 rounded-xl bg-gray-50 border border-gray-200 space-y-3">
                  <input
                    type="text"
                    placeholder="Project title *"
                    value={projectForm.title}
                    onChange={(e) => setProjectForm((p) => ({ ...p, title: e.target.value }))}
                    className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm bg-white"
                  />
                  <input
                    type="url"
                    placeholder="Live demo or repository URL (https://...)"
                    value={projectForm.url}
                    onChange={(e) => setProjectForm((p) => ({ ...p, url: e.target.value }))}
                    className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm bg-white"
                  />
                  <textarea
                    rows={2}
                    placeholder="Key impact, stack, and outcomes..."
                    value={projectForm.description}
                    onChange={(e) => setProjectForm((p) => ({ ...p, description: e.target.value }))}
                    className="w-full p-3 border border-gray-300 rounded-lg text-sm bg-white resize-none"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={handleAddProject}
                      className="px-4 py-2 bg-[#2D8A68] text-white rounded-lg text-xs font-semibold hover:bg-[#237154]"
                    >
                      Save Project
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowProjectForm(false)}
                      className="px-4 py-2 bg-white border border-gray-300 text-gray-700 rounded-lg text-xs font-medium"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {profileData.projects.length === 0 ? (
                <p className="text-xs text-gray-500 py-2">No projects added yet.</p>
              ) : (
                <div className="space-y-3">
                  {profileData.projects.map((proj) => (
                    <div
                      key={proj.id || proj.title}
                      className="p-3.5 rounded-xl bg-gray-50 border border-gray-100 flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-gray-900">{proj.title}</div>
                        {proj.url && (
                          <div className="text-xs text-[#2B80E3] truncate">{proj.url}</div>
                        )}
                        {proj.description && (
                          <p className="text-xs text-gray-600 mt-1">{proj.description}</p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setProfileData((prev) => ({
                            ...prev,
                            projects: prev.projects.filter((p) => p.id !== proj.id),
                          }))
                        }
                        aria-label={`Remove ${proj.title}`}
                        className="p-1.5 text-gray-400 hover:text-red-600 rounded-lg"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Right Column */}
          <div className="space-y-6">
            {/* Full Name & Contact */}
            <section className="bg-white rounded-xl p-5 sm:p-6 border border-gray-200 space-y-4">
              <h2 className="text-base font-semibold text-gray-900 flex items-center gap-2">
                <Mail size={17} className="text-[#2D8A68]" />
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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="seeker-pref-role" className="block text-xs font-medium text-gray-700 mb-1">
                    Preferred Role
                  </label>
                  <input
                    id="seeker-pref-role"
                    type="text"
                    value={profileData.preferredRole}
                    onChange={(e) =>
                      setProfileData((prev) => ({ ...prev, preferredRole: e.target.value }))
                    }
                    className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm focus:border-gray-900 focus:outline-none"
                    placeholder="e.g., Frontend Engineer"
                  />
                </div>
                <div>
                  <label htmlFor="seeker-pref-loc" className="block text-xs font-medium text-gray-700 mb-1">
                    Preferred Location
                  </label>
                  <input
                    id="seeker-pref-loc"
                    type="text"
                    value={profileData.preferredLocation}
                    onChange={(e) =>
                      setProfileData((prev) => ({ ...prev, preferredLocation: e.target.value }))
                    }
                    className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm focus:border-gray-900 focus:outline-none"
                    placeholder="e.g., Remote or Colombo"
                  />
                </div>
              </div>
            </section>

            {/* Online Links */}
            <section className="bg-white rounded-xl p-5 sm:p-6 border border-gray-200 space-y-3">
              <h2 className="text-base font-semibold text-gray-900 flex items-center gap-2">
                <Globe size={17} className="text-[#2D8A68]" />
                Portfolio &amp; Social Links
              </h2>
              <input
                type="url"
                value={profileData.portfolioUrl}
                onChange={(e) => setProfileData((prev) => ({ ...prev, portfolioUrl: e.target.value }))}
                placeholder="Portfolio URL (https://...)"
                className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm focus:border-gray-900 focus:outline-none"
              />
              <input
                type="url"
                value={profileData.githubUrl}
                onChange={(e) => setProfileData((prev) => ({ ...prev, githubUrl: e.target.value }))}
                placeholder="GitHub URL (https://github.com/...)"
                className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm focus:border-gray-900 focus:outline-none"
              />
              <input
                type="url"
                value={profileData.linkedinUrl}
                onChange={(e) => setProfileData((prev) => ({ ...prev, linkedinUrl: e.target.value }))}
                placeholder="LinkedIn URL (https://linkedin.com/in/...)"
                className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm focus:border-gray-900 focus:outline-none"
              />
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
                  className="bg-[#2D8A68] text-white px-4 rounded-lg hover:bg-[#237154] transition-colors text-sm font-medium shrink-0"
                >
                  Add
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                {profileData.skills.map((skill, index) => (
                  <span
                    key={`${skill}-${index}`}
                    className="bg-[#EDF7F2] text-[#2D8A68] border border-[#BCE0D0] px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium inline-flex items-center gap-1.5"
                  >
                    <span>{skill}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveSkill(skill)}
                      aria-label={`Remove ${skill}`}
                      className="text-[#2D8A68] hover:text-red-600 transition-colors"
                    >
                      <X size={13} />
                    </button>
                  </span>
                ))}
              </div>
            </section>

            {/* Soft Skills & Certifications */}
            <section className="bg-white rounded-xl p-5 sm:p-6 border border-gray-200 space-y-4">
              <div>
                <h2 className="text-base font-semibold text-gray-900 mb-2 flex items-center gap-2">
                  <Award size={17} className="text-[#2D8A68]" />
                  Soft Skills
                </h2>
                <div className="flex gap-2 mb-2.5">
                  <input
                    type="text"
                    value={newSoftSkill}
                    onChange={(e) => setNewSoftSkill(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddSoftSkill();
                      }
                    }}
                    className="flex-1 min-w-0 h-9 px-3 border border-gray-300 rounded-lg text-xs sm:text-sm"
                    placeholder="e.g., Leadership, Agile"
                  />
                  <button
                    type="button"
                    onClick={handleAddSoftSkill}
                    className="bg-[#2D8A68] text-white px-3.5 rounded-lg text-xs font-medium"
                  >
                    Add
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {profileData.softSkills.map((s) => (
                    <span
                      key={s}
                      className="bg-gray-100 text-gray-800 px-2.5 py-1 rounded-lg text-xs inline-flex items-center gap-1"
                    >
                      {s}
                      <button
                        type="button"
                        onClick={() =>
                          setProfileData((prev) => ({
                            ...prev,
                            softSkills: prev.softSkills.filter((item) => item !== s),
                          }))
                        }
                        aria-label={`Remove ${s}`}
                      >
                        <X size={12} />
                      </button>
                    </span>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-gray-100">
                <h3 className="text-sm font-semibold text-gray-900 mb-2">Certifications</h3>
                <div className="flex gap-2 mb-2.5">
                  <input
                    type="text"
                    value={newCertification}
                    onChange={(e) => setNewCertification(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddCertification();
                      }
                    }}
                    className="flex-1 min-w-0 h-9 px-3 border border-gray-300 rounded-lg text-xs sm:text-sm"
                    placeholder="e.g., AWS Cloud Practitioner"
                  />
                  <button
                    type="button"
                    onClick={handleAddCertification}
                    className="bg-[#2D8A68] text-white px-3.5 rounded-lg text-xs font-medium"
                  >
                    Add
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {profileData.certifications.map((c) => (
                    <span
                      key={c}
                      className="bg-amber-50 text-amber-900 border border-amber-200 px-2.5 py-1 rounded-lg text-xs inline-flex items-center gap-1"
                    >
                      {c}
                      <button
                        type="button"
                        onClick={() =>
                          setProfileData((prev) => ({
                            ...prev,
                            certifications: prev.certifications.filter((item) => item !== c),
                          }))
                        }
                        aria-label={`Remove ${c}`}
                      >
                        <X size={12} />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            </section>

            {/* Languages */}
            <section className="bg-white rounded-xl p-5 sm:p-6 border border-gray-200">
              <h2 className="text-base font-semibold text-gray-900 mb-1 flex items-center gap-2">
                <Languages size={17} className="text-[#2D8A68]" />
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
                  className="bg-[#2D8A68] text-white px-4 rounded-lg hover:bg-[#237154] transition-colors text-sm font-medium shrink-0"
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

            {/* Secure Resume & Document Manager */}
            <section className="bg-white rounded-xl p-5 sm:p-6 border border-gray-200 space-y-4">
              <div>
                <h2 className="text-base font-semibold text-gray-900 flex items-center gap-2">
                  <FileText size={17} className="text-[#2D8A68]" />
                  Resume &amp; Documents
                </h2>
                <p className="text-xs text-gray-600 mt-0.5">
                  PDF, DOC, or DOCX (Max 10MB) · Protected for authenticated access only
                </p>
              </div>

              {uploadProgress !== null && (
                <div>
                  <div className="flex justify-between text-xs text-gray-600 mb-1">
                    <span>Uploading to Appwrite Storage...</span>
                    <span className="font-semibold text-[#2D8A68]">{uploadProgress}%</span>
                  </div>
                  <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden">
                    <div
                      className="h-2 bg-[#2D8A68] transition-all"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                </div>
              )}

              <div className="space-y-2">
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
                  className="w-full bg-[#2D8A68] text-white py-2.5 px-4 rounded-lg hover:bg-[#237154] transition-colors font-semibold text-sm"
                >
                  {cvFile || existingCvUrl ? 'Replace Resume / CV' : 'Upload Resume / CV'}
                </button>
                {(cvFile || existingCvUrl) && (
                  <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#EDF7F2] text-xs text-[#2D8A68]">
                    <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                      <CheckCircle2 size={13} className="shrink-0" />
                      <span className="truncate">{cvFile ? cvFile.name : 'Resume on file'}</span>
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {existingCvFileId && !cvFile && (
                        <a
                          href={getFileDownloadUrl(existingCvFileId)}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label="Download CV"
                          className="p-1 hover:bg-white rounded"
                        >
                          <Download size={13} />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => handleRemoveDocument('cv')}
                        aria-label="Delete CV"
                        className="p-1 text-red-600 hover:bg-white rounded"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-2">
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
                  className="w-full bg-white text-[#2D8A68] py-2.5 px-4 rounded-lg border border-[#2D8A68]/60 hover:bg-[#EDF7F2] transition-colors font-semibold text-sm"
                >
                  {coverLetterFile || existingCoverUrl
                    ? 'Replace Cover Letter'
                    : 'Upload Cover Letter'}
                </button>
                {(coverLetterFile || existingCoverUrl) && (
                  <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-gray-50 border border-gray-200 text-xs text-gray-700">
                    <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                      <CheckCircle2 size={13} className="shrink-0 text-[#2D8A68]" />
                      <span className="truncate">
                        {coverLetterFile ? coverLetterFile.name : 'Cover letter on file'}
                      </span>
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {existingCoverFileId && !coverLetterFile && (
                        <a
                          href={getFileDownloadUrl(existingCoverFileId)}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label="Download Cover Letter"
                          className="p-1 hover:bg-white rounded text-[#2D8A68]"
                        >
                          <Download size={13} />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => handleRemoveDocument('coverLetter')}
                        aria-label="Delete Cover Letter"
                        className="p-1 text-red-600 hover:bg-white rounded"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </section>

            {/* Save Button */}
            <button
              type="button"
              onClick={handleSaveProfile}
              disabled={saving}
              className="w-full h-12 bg-[#2D8A68] text-white rounded-xl hover:bg-[#237154] transition-colors font-semibold text-sm sm:text-base disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2 shadow-sm"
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
