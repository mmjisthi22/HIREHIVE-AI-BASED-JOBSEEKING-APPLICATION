import React, { useState, useRef, useEffect } from 'react';
import NavigationBar from '../components/NavigationBar';
import { 
  User, 
  Camera, 
  Image as ImageIcon,
  Mail, 
  Phone, 
  Briefcase, 
  GraduationCap, 
  Languages,
  FileText,
  X,
  Trash2,
  Plus
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../supabaseClient';

function Custom_Profile() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [profileExists, setProfileExists] = useState(false);
  const [jobSeekerId, setJobSeekerId] = useState(null);

  // State management
  const [profileData, setProfileData] = useState({
    fullName: '',
    professionalBio: '',
    email: '',
    phone: '',
    skills: [],
    workExperience: [],
    education: [],
    languages: [],
    documents: {
      cv: null,
      coverLetter: null
    }
  });

  const [newSkill, setNewSkill] = useState('');
  const [newLanguage, setNewLanguage] = useState('');
  const [profileImage, setProfileImage] = useState(null);
  const [backgroundImage, setBackgroundImage] = useState(null);
  const [profileImageFile, setProfileImageFile] = useState(null);
  const [backgroundImageFile, setBackgroundImageFile] = useState(null);
  
  // Work Experience Form State
  const [workExpForm, setWorkExpForm] = useState({
    jobRole: '',
    company: '',
    startDate: '',
    endDate: '',
    description: ''
  });

  // Education Form State
  const [educationForm, setEducationForm] = useState({
    title: '',
    university: '',
    startDate: '',
    endDate: '',
    description: ''
  });

  const [showWorkExpForm, setShowWorkExpForm] = useState(false);
  const [showEducationForm, setShowEducationForm] = useState(false);

  // Refs for file inputs
  const profileImageRef = useRef(null);
  const backgroundImageRef = useRef(null);
  const cvRef = useRef(null);
  const coverLetterRef = useRef(null);

  // Check if profile exists on component mount
  useEffect(() => {
    if (user) {
      setProfileData(prev => ({ ...prev, email: user.email }));
      checkProfileExists();
    }
  }, [user]);

  const checkProfileExists = async () => {
    try {
      const { data, error } = await supabase
        .from('Job_Seekers')
        .select('*')
        .eq('user_id', user.id)
        .single();

      if (data && !error) {
        setProfileExists(true);
        setJobSeekerId(data.id);
        loadProfileData(data);
      }
    } catch (error) {
      console.log('No existing profile found');
    }
  };

  const loadProfileData = (profile) => {
    setProfileData({
      fullName: profile.full_name || '',
      professionalBio: profile.professional_bio || '',
      email: profile.email || user?.email || '',
      phone: profile.phone_number ? profile.phone_number.toString() : '',
      skills: profile.skills || [],
      languages: profile.languages || [],
      workExperience: [],
      education: [],
      documents: {
        cv: profile.cv_link ? { name: 'CV.pdf' } : null,
        coverLetter: profile.cover_link ? { name: 'CoverLetter.pdf' } : null
      }
    });

    if (profile.profile_photo) {
      setProfileImage(profile.profile_photo);
    }
    if (profile.background_photo) {
      setBackgroundImage(profile.background_photo);
    }

    loadWorkExperience(profile.id);
    loadEducation(profile.id);
  };

  const loadWorkExperience = async (jobSeekerId) => {
    const { data, error } = await supabase
      .from('Work_Experience')
      .select('*')
      .eq('job_seeker_id', jobSeekerId);

    if (data && !error) {
      const workExp = data.map(exp => ({
        id: exp.id,
        jobRole: exp.role,
        company: exp.company,
        startDate: exp.from,
        endDate: exp.to,
        description: exp.description
      }));
      setProfileData(prev => ({ ...prev, workExperience: workExp }));
    }
  };

  const loadEducation = async (jobSeekerId) => {
    const { data, error } = await supabase
      .from('Education')
      .select('*')
      .eq('job_seeker_id', jobSeekerId);

    if (data && !error) {
      const education = data.map(edu => ({
        id: edu.id,
        title: edu.title,
        university: edu.university,
        startDate: edu.from,
        endDate: edu.to,
        description: edu.description
      }));
      setProfileData(prev => ({ ...prev, education: education }));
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

  // Profile Image Handler
  const handleProfileImageChange = (e) => {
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
      setProfileImage(URL.createObjectURL(file));
      setProfileImageFile(file);
    }
  };

  // Background Image Handler
  const handleBackgroundImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setBackgroundImage(URL.createObjectURL(file));
      setBackgroundImageFile(file);
    }
  };

  // Skills Management
  const handleAddSkill = () => {
    if (newSkill.trim() && !profileData.skills.includes(newSkill.trim())) {
      setProfileData(prev => ({
        ...prev,
        skills: [...prev.skills, newSkill.trim()]
      }));
      setNewSkill('');
    }
  };

  const handleRemoveSkill = (skillToRemove) => {
    setProfileData(prev => ({
      ...prev,
      skills: prev.skills.filter(skill => skill !== skillToRemove)
    }));
  };

  // Languages Management
  const handleAddLanguage = () => {
    if (newLanguage.trim() && !profileData.languages.includes(newLanguage.trim())) {
      setProfileData(prev => ({
        ...prev,
        languages: [...prev.languages, newLanguage.trim()]
      }));
      setNewLanguage('');
    }
  };

  const handleRemoveLanguage = (languageToRemove) => {
    setProfileData(prev => ({
      ...prev,
      languages: prev.languages.filter(language => language !== languageToRemove)
    }));
  };

  // Work Experience Management
  const handleAddWorkExperience = () => {
    if (workExpForm.jobRole && workExpForm.company) {
      const newExperience = {
        id: Date.now(),
        ...workExpForm
      };
      setProfileData(prev => ({
        ...prev,
        workExperience: [...prev.workExperience, newExperience]
      }));
      setWorkExpForm({
        jobRole: '',
        company: '',
        startDate: '',
        endDate: '',
        description: ''
      });
      setShowWorkExpForm(false);
    }
  };

  const handleRemoveWorkExperience = (id) => {
    setProfileData(prev => ({
      ...prev,
      workExperience: prev.workExperience.filter(exp => exp.id !== id)
    }));
  };

  // Education Management
  const handleAddEducation = () => {
    if (educationForm.title && educationForm.university) {
      const newEducation = {
        id: Date.now(),
        ...educationForm
      };
      setProfileData(prev => ({
        ...prev,
        education: [...prev.education, newEducation]
      }));
      setEducationForm({
        title: '',
        university: '',
        startDate: '',
        endDate: '',
        description: ''
      });
      setShowEducationForm(false);
    }
  };

  const handleRemoveEducation = (id) => {
    setProfileData(prev => ({
      ...prev,
      education: prev.education.filter(edu => edu.id !== id)
    }));
  };

  // Document Handlers
  const handleDocumentUpload = (type, file) => {
    setProfileData(prev => ({
      ...prev,
      documents: {
        ...prev.documents,
        [type]: file
      }
    }));
  };

  // Save Profile to Supabase
  const handleSaveProfile = async () => {
    if (!user) {
      alert('Please log in to save profile');
      return;
    }

    setLoading(true);
    try {
      let profilePhotoUrl = profileImage;
      let backgroundPhotoUrl = backgroundImage;
      let cvUrl = null;
      let coverLetterUrl = null;

      // Upload files if they exist
      if (profileImageFile) {
        profilePhotoUrl = await uploadFile(profileImageFile, 'Profile');
      }
      if (backgroundImageFile) {
        backgroundPhotoUrl = await uploadFile(backgroundImageFile, 'Cover');
      }
      if (profileData.documents.cv) {
        cvUrl = await uploadFile(profileData.documents.cv, 'CV');
      }
      if (profileData.documents.coverLetter) {
        coverLetterUrl = await uploadFile(profileData.documents.coverLetter, 'CoverLetter');
      }

      // Prepare job seeker data
      const jobSeekerData = {
        user_id: user.id,
        full_name: profileData.fullName,
        professional_bio: profileData.professionalBio,
        email: profileData.email,
        phone_number: profileData.phone ? parseInt(profileData.phone.replace(/\D/g, '')) : null,
        skills: profileData.skills,
        languages: profileData.languages,
        profile_photo: profilePhotoUrl,
        background_photo: backgroundPhotoUrl,
        cv_link: cvUrl,
        cover_link: coverLetterUrl
      };

      let jobSeekerResult;

      if (profileExists) {
        // Update existing profile
        const { data, error } = await supabase
          .from('Job_Seekers')
          .update(jobSeekerData)
          .eq('id', jobSeekerId)
          .select()
          .single();

        if (error) throw error;
        jobSeekerResult = data;
      } else {
        // Create new profile
        const { data, error } = await supabase
          .from('Job_Seekers')
          .insert([jobSeekerData])
          .select()
          .single();

        if (error) throw error;
        jobSeekerResult = data;
        setJobSeekerId(data.id);
        setProfileExists(true);
      }

      // Save work experience
      await saveWorkExperience(jobSeekerResult.id);
      
      // Save education
      await saveEducation(jobSeekerResult.id);

      alert('Profile saved successfully!');
    } catch (error) {
      console.error('Error saving profile:', error);
      alert('Error saving profile: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const saveWorkExperience = async (jobSeekerId) => {
    // Delete existing work experience
    await supabase
      .from('Work_Experience')
      .delete()
      .eq('job_seeker_id', jobSeekerId);

    // Insert new work experience
    if (profileData.workExperience.length > 0) {
      const workExpData = profileData.workExperience.map(exp => ({
        job_seeker_id: jobSeekerId,
        role: exp.jobRole,
        company: exp.company,
        from: exp.startDate,
        to: exp.endDate,
        description: exp.description
      }));

      const { error } = await supabase
        .from('Work_Experience')
        .insert(workExpData);

      if (error) throw error;
    }
  };

  const saveEducation = async (jobSeekerId) => {
    // Delete existing education
    await supabase
      .from('Education')
      .delete()
      .eq('job_seeker_id', jobSeekerId);

    // Insert new education
    if (profileData.education.length > 0) {
      const educationData = profileData.education.map(edu => ({
        job_seeker_id: jobSeekerId,
        title: edu.title,
        university: edu.university,
        from: edu.startDate,
        to: edu.endDate,
        description: edu.description
      }));

      const { error } = await supabase
        .from('Education')
        .insert(educationData);

      if (error) throw error;
    }
  };

  return (
    <div>
      <div className="min-h-screen bg-gray-50 p-6">
        
        {/* Header Section */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            {profileExists ? 'Update Your Profile' : 'Create Your Profile'}
          </h1>
          <h2 className="text-xl font-semibold text-gray-700 mb-1">Your Profile</h2>
          <p className="text-gray-600">
            {profileExists 
              ? 'Update your public profile information & photos' 
              : 'Complete your profile to start applying for jobs'
            }
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Left Column - Photos and Basic Info */}
          <div className="lg:col-span-2 flex flex-col gap-6">
            
            {/* Profile Photo Section */}
            <div className="bg-white rounded-xl p-6 border-2 border-gray-200">
              <div className="flex flex-col items-center">
                <div className="relative mb-4">
                  <div className="w-32 h-32 rounded-full border-4 border-green-400 overflow-hidden bg-gray-200 flex items-center justify-center">
                    {profileImage ? (
                      <img 
                        src={profileImage} 
                        alt="Profile" 
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <User size={48} className="text-gray-400" />
                    )}
                  </div>
                </div>
                
                <input
                  type="file"
                  ref={profileImageRef}
                  onChange={handleProfileImageChange}
                  accept=".jpg,.jpeg,.png"
                  className="hidden"
                />
                <button
                  onClick={() => profileImageRef.current?.click()}
                  className="bg-green-300 text-gray-900 px-6 py-2 rounded-md border-2 border-gray-900 hover:bg-gray-950 hover:text-white transition font-medium mb-2 flex items-center gap-2"
                >
                  <Camera size={18} />
                  {profileImage ? 'Change Photo' : 'Upload Photo'}
                </button>
                <p className="text-sm text-gray-500">Max 5MB (JPG, PNG)</p>
              </div>
            </div>

            {/* Background Photo Section */}
            <div className="bg-white rounded-xl p-6 border-2 border-gray-200">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Background Photo</h3>
              
              <div className="relative rounded-lg overflow-hidden border-2 border-gray-300 border-dashed bg-gray-100 h-48 flex items-center justify-center">
                {backgroundImage ? (
                  <img 
                    src={backgroundImage} 
                    alt="Background" 
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <ImageIcon size={48} className="text-gray-400" />
                )}
                
                <input
                  type="file"
                  ref={backgroundImageRef}
                  onChange={handleBackgroundImageChange}
                  accept=".jpg,.jpeg,.png"
                  className="hidden"
                />
                <button
                  onClick={() => backgroundImageRef.current?.click()}
                  className="absolute bg-white bg-opacity-90 text-gray-900 px-4 py-2 rounded-md border-2 border-gray-900 hover:bg-gray-950 hover:text-white transition font-medium flex items-center gap-2"
                >
                  <ImageIcon size={16} />
                  {backgroundImage ? 'Change background' : 'Upload background'}
                </button>
              </div>
              
              <p className="text-sm text-gray-500 mt-2 text-center">Recommended size: 1200x300px</p>
            </div>

            {/* Professional Bio */}
            <div className="bg-white rounded-xl p-6 border-2 border-gray-200">
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Professional Bio</h3>
              <p className="text-gray-600 mb-4">Tell us about your professional background and expertise</p>
              
              <textarea
                value={profileData.professionalBio}
                onChange={(e) => setProfileData(prev => ({ ...prev, professionalBio: e.target.value }))}
                placeholder="Describe your professional experience, skills, and career goals..."
                className="w-full h-32 p-4 border-2 border-gray-200 rounded-lg resize-none focus:border-green-400 focus:outline-none transition-colors"
              />
            </div>

            {/* Work Experience */}
            <div className="bg-white rounded-xl p-6 border-2 border-gray-200">
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Work Experience</h3>
              <p className="text-gray-600 mb-4">Detail your professional work experience and accomplishments</p>

              {!showWorkExpForm ? (
                <button
                  onClick={() => setShowWorkExpForm(true)}
                  className="bg-green-300 text-gray-900 px-6 py-2 rounded-md border-2 border-gray-900 hover:bg-gray-950 hover:text-white transition font-medium mb-4 flex items-center gap-2"
                >
                  <Plus size={18} />
                  Add Work Experience
                </button>
              ) : (
                <div className="bg-gray-50 p-4 rounded-lg border-2 border-gray-200 mb-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Job Role</label>
                      <input
                        type="text"
                        value={workExpForm.jobRole}
                        onChange={(e) => setWorkExpForm(prev => ({ ...prev, jobRole: e.target.value }))}
                        className="w-full p-3 border-2 border-gray-200 rounded-lg focus:border-green-400 focus:outline-none transition-colors"
                        placeholder="e.g., Senior Frontend Developer"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Company</label>
                      <input
                        type="text"
                        value={workExpForm.company}
                        onChange={(e) => setWorkExpForm(prev => ({ ...prev, company: e.target.value }))}
                        className="w-full p-3 border-2 border-gray-200 rounded-lg focus:border-green-400 focus:outline-none transition-colors"
                        placeholder="e.g., Google Inc."
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Start Date</label>
                      <input
                        type="date"
                        value={workExpForm.startDate}
                        onChange={(e) => setWorkExpForm(prev => ({ ...prev, startDate: e.target.value }))}
                        className="w-full p-3 border-2 border-gray-200 rounded-lg focus:border-green-400 focus:outline-none transition-colors"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">End Date</label>
                      <input
                        type="date"
                        value={workExpForm.endDate}
                        onChange={(e) => setWorkExpForm(prev => ({ ...prev, endDate: e.target.value }))}
                        className="w-full p-3 border-2 border-gray-200 rounded-lg focus:border-green-400 focus:outline-none transition-colors"
                      />
                    </div>
                  </div>
                  <div className="mb-4">
                    <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                    <textarea
                      value={workExpForm.description}
                      onChange={(e) => setWorkExpForm(prev => ({ ...prev, description: e.target.value }))}
                      className="w-full h-24 p-3 border-2 border-gray-200 rounded-lg focus:border-green-400 focus:outline-none transition-colors resize-none"
                      placeholder="Describe your responsibilities and achievements..."
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={handleAddWorkExperience}
                      className="bg-green-500 text-white px-4 py-2 rounded-md hover:bg-green-600 transition font-medium"
                    >
                      Add Experience
                    </button>
                    <button
                      onClick={() => setShowWorkExpForm(false)}
                      className="bg-gray-300 text-gray-700 px-4 py-2 rounded-md hover:bg-gray-400 transition font-medium"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {/* Work Experience List */}
              <div className="space-y-4">
                {profileData.workExperience.map((exp) => (
                  <div key={exp.id} className="bg-gray-50 p-4 rounded-lg border-2 border-gray-200">
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <h4 className="font-semibold text-gray-900">{exp.jobRole}</h4>
                        <p className="text-gray-600">{exp.company}</p>
                        <p className="text-sm text-gray-500">
                          {exp.startDate} - {exp.endDate || 'Present'}
                        </p>
                      </div>
                      <button
                        onClick={() => handleRemoveWorkExperience(exp.id)}
                        className="text-red-500 hover:text-red-700 transition-colors"
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                    <p className="text-gray-700 text-sm">{exp.description}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Education */}
            <div className="bg-white rounded-xl p-6 border-2 border-gray-200">
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Education Qualification</h3>
              <p className="text-gray-600 mb-4">Detail your academic background and qualifications</p>

              {!showEducationForm ? (
                <button
                  onClick={() => setShowEducationForm(true)}
                  className="bg-green-300 text-gray-900 px-6 py-2 rounded-md border-2 border-gray-900 hover:bg-gray-950 hover:text-white transition font-medium mb-4 flex items-center gap-2"
                >
                  <Plus size={18} />
                  Add Education
                </button>
              ) : (
                <div className="bg-gray-50 p-4 rounded-lg border-2 border-gray-200 mb-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Title</label>
                      <input
                        type="text"
                        value={educationForm.title}
                        onChange={(e) => setEducationForm(prev => ({ ...prev, title: e.target.value }))}
                        className="w-full p-3 border-2 border-gray-200 rounded-lg focus:border-green-400 focus:outline-none transition-colors"
                        placeholder="e.g., Bachelor of Science"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">University</label>
                      <input
                        type="text"
                        value={educationForm.university}
                        onChange={(e) => setEducationForm(prev => ({ ...prev, university: e.target.value }))}
                        className="w-full p-3 border-2 border-gray-200 rounded-lg focus:border-green-400 focus:outline-none transition-colors"
                        placeholder="e.g., University of Colombo"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Start Date</label>
                      <input
                        type="date"
                        value={educationForm.startDate}
                        onChange={(e) => setEducationForm(prev => ({ ...prev, startDate: e.target.value }))}
                        className="w-full p-3 border-2 border-gray-200 rounded-lg focus:border-green-400 focus:outline-none transition-colors"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">End Date</label>
                      <input
                        type="date"
                        value={educationForm.endDate}
                        onChange={(e) => setEducationForm(prev => ({ ...prev, endDate: e.target.value }))}
                        className="w-full p-3 border-2 border-gray-200 rounded-lg focus:border-green-400 focus:outline-none transition-colors"
                      />
                    </div>
                  </div>
                  <div className="mb-4">
                    <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                    <textarea
                      value={educationForm.description}
                      onChange={(e) => setEducationForm(prev => ({ ...prev, description: e.target.value }))}
                      className="w-full h-24 p-3 border-2 border-gray-200 rounded-lg focus:border-green-400 focus:outline-none transition-colors resize-none"
                      placeholder="Describe your academic achievements..."
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={handleAddEducation}
                      className="bg-green-500 text-white px-4 py-2 rounded-md hover:bg-green-600 transition font-medium"
                    >
                      Add Education
                    </button>
                    <button
                      onClick={() => setShowEducationForm(false)}
                      className="bg-gray-300 text-gray-700 px-4 py-2 rounded-md hover:bg-gray-400 transition font-medium"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {/* Education List */}
              <div className="space-y-4">
                {profileData.education.map((edu) => (
                  <div key={edu.id} className="bg-gray-50 p-4 rounded-lg border-2 border-gray-200">
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <h4 className="font-semibold text-gray-900">{edu.title}</h4>
                        <p className="text-gray-600">{edu.university}</p>
                        <p className="text-sm text-gray-500">
                          {edu.startDate} - {edu.endDate || 'Present'}
                        </p>
                      </div>
                      <button
                        onClick={() => handleRemoveEducation(edu.id)}
                        className="text-red-500 hover:text-red-700 transition-colors"
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                    <p className="text-gray-700 text-sm">{edu.description}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right Column - Contact, Skills, Languages, Documents */}
          <div className="flex flex-col gap-6">
            
            {/* Full Name */}
            <div className="bg-white rounded-xl p-6 border-2 border-gray-200">
              <label className="block text-sm font-medium text-gray-700 mb-2">Full Name</label>
              <input
                type="text"
                value={profileData.fullName}
                onChange={(e) => setProfileData(prev => ({ ...prev, fullName: e.target.value }))}
                className="w-full p-3 border-2 border-gray-200 rounded-lg focus:border-green-400 focus:outline-none transition-colors"
                placeholder="Enter your full name"
              />
            </div>

            {/* Contact Information */}
            <div className="bg-white rounded-xl p-6 border-2 border-gray-200">
              <h3 className="text-lg font-semibold text-gray-900 mb-2 flex items-center gap-2">
                <Mail size={18} />
                Contact Information
              </h3>
              <p className="text-gray-600 mb-4">Keep your contact details up-to-date for potential employers</p>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                  <input
                    type="email"
                    value={profileData.email}
                    onChange={(e) => setProfileData(prev => ({ ...prev, email: e.target.value }))}
                    className="w-full p-3 border-2 border-gray-200 rounded-lg focus:border-green-400 focus:outline-none transition-colors"
                    placeholder="your.email@example.com"
                    disabled
                  />
                  <p className="text-xs text-gray-500 mt-1">Email cannot be changed</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Phone Number</label>
                  <input
                    type="tel"
                    value={profileData.phone}
                    onChange={(e) => setProfileData(prev => ({ ...prev, phone: e.target.value }))}
                    className="w-full p-3 border-2 border-gray-200 rounded-lg focus:border-green-400 focus:outline-none transition-colors"
                    placeholder="+94 XX XXX XXXX"
                  />
                </div>
              </div>
            </div>

            {/* Skills */}
            <div className="bg-white rounded-xl p-6 border-2 border-gray-200">
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Skills</h3>
              <p className="text-gray-600 mb-4">Add or remove skills that highlight your experience</p>
              
              <div className="flex gap-2 mb-4">
                <input
                  type="text"
                  value={newSkill}
                  onChange={(e) => setNewSkill(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && handleAddSkill()}
                  className="flex-1 p-3 border-2 border-gray-200 rounded-lg focus:border-green-400 focus:outline-none transition-colors"
                  placeholder="Add a skill"
                />
                <button
                  onClick={handleAddSkill}
                  className="bg-green-500 text-white px-4 py-2 rounded-md hover:bg-green-600 transition font-medium"
                >
                  Add
                </button>
              </div>
              
              <div className="flex flex-wrap gap-2">
                {profileData.skills.map((skill, index) => (
                  <div
                    key={index}
                    className="bg-green-100 text-green-800 px-3 py-2 rounded-lg flex items-center gap-2 group hover:bg-green-200 transition-colors"
                  >
                    <span>{skill}</span>
                    <button
                      onClick={() => handleRemoveSkill(skill)}
                      className="text-green-600 hover:text-green-800 transition-colors opacity-0 group-hover:opacity-100"
                    >
                      <X size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Languages */}
            <div className="bg-white rounded-xl p-6 border-2 border-gray-200">
              <h3 className="text-lg font-semibold text-gray-900 mb-2 flex items-center gap-2">
                <Languages size={18} />
                Languages
              </h3>
              <p className="text-gray-600 mb-4">Add languages you are proficient in</p>
              
              <div className="flex gap-2 mb-4">
                <input
                  type="text"
                  value={newLanguage}
                  onChange={(e) => setNewLanguage(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && handleAddLanguage()}
                  className="flex-1 p-3 border-2 border-gray-200 rounded-lg focus:border-green-400 focus:outline-none transition-colors"
                  placeholder="Add a language"
                />
                <button
                  onClick={handleAddLanguage}
                  className="bg-green-500 text-white px-4 py-2 rounded-md hover:bg-green-600 transition font-medium"
                >
                  Add
                </button>
              </div>
              
              <div className="flex flex-wrap gap-2">
                {profileData.languages.map((language, index) => (
                  <div
                    key={index}
                    className="bg-blue-100 text-blue-800 px-3 py-2 rounded-lg flex items-center gap-2 group hover:bg-blue-200 transition-colors"
                  >
                    <span>{language}</span>
                    <button
                      onClick={() => handleRemoveLanguage(language)}
                      className="text-blue-600 hover:text-blue-800 transition-colors opacity-0 group-hover:opacity-100"
                    >
                      <X size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Documents */}
            <div className="bg-white rounded-xl p-6 border-2 border-gray-200">
              <h3 className="text-lg font-semibold text-gray-900 mb-2 flex items-center gap-2">
                <FileText size={18} />
                Documents
              </h3>
              <p className="text-gray-600 mb-4">Upload your CV and Cover Letter</p>
              
              <div className="space-y-4">
                <div>
                  <input
                    type="file"
                    ref={cvRef}
                    onChange={(e) => handleDocumentUpload('cv', e.target.files[0])}
                    accept=".pdf,.doc,.docx"
                    className="hidden"
                  />
                  <button
                    onClick={() => cvRef.current?.click()}
                    className="w-full bg-green-300 text-gray-900 py-2 rounded-md border-2 border-gray-900 hover:bg-gray-950 hover:text-white transition font-medium mb-2"
                  >
                    Upload CV
                  </button>
                  {profileData.documents.cv && (
                    <p className="text-sm text-gray-600 text-center">
                      {profileData.documents.cv.name} 
                    </p>
                  )}
                </div>
                
                <div>
                  <input
                    type="file"
                    ref={coverLetterRef}
                    onChange={(e) => handleDocumentUpload('coverLetter', e.target.files[0])}
                    accept=".pdf,.doc,.docx"
                    className="hidden"
                  />
                  <button
                    onClick={() => coverLetterRef.current?.click()}
                    className="w-full bg-green-300 text-gray-900 py-2 rounded-md border-2 border-gray-900 hover:bg-gray-950 hover:text-white transition font-medium mb-2"
                  >
                    Upload Cover Letter
                  </button>
                  {profileData.documents.coverLetter && (
                    <p className="text-sm text-gray-600 text-center">
                      {profileData.documents.coverLetter.name}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Save Profile Button */}
            <button
              onClick={handleSaveProfile}
              disabled={loading}
              className="w-full bg-green-500 text-white py-3 rounded-md border-2 border-green-600 hover:bg-green-600 transition font-semibold text-lg disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Saving...' : (profileExists ? 'Update Profile' : 'Save Profile')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Custom_Profile;