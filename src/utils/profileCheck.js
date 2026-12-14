import { isAppwriteConfigured } from '../lib/appwrite';
import { getJobSeekerByUserId, getEmployerByUserId } from '../services/appwriteDb';

export const checkJobSeekerProfile = async (userId) => {
  if (!isAppwriteConfigured || !userId) {
    return { exists: false, profileId: null, error: null };
  }

  try {
    const profile = await getJobSeekerByUserId(userId);
    return { exists: !!profile, profileId: profile?.id || null, error: null };
  } catch (error) {
    return { exists: false, profileId: null, error };
  }
};

export const checkEmployerProfile = async (userId) => {
  if (!isAppwriteConfigured || !userId) {
    return { exists: false, profileId: null, error: null };
  }

  try {
    const profile = await getEmployerByUserId(userId);
    return { exists: !!profile, profileId: profile?.id || null, error: null };
  } catch (error) {
    return { exists: false, profileId: null, error };
  }
};

export const checkUserProfileExists = async (user) => {
  if (!user) return { exists: false, profileId: null, error: null };

  if (user.role === 'jobseeker') {
    return checkJobSeekerProfile(user.id);
  }
  if (user.role === 'employer') {
    return checkEmployerProfile(user.id);
  }
  return { exists: true, profileId: null, error: null };
};
