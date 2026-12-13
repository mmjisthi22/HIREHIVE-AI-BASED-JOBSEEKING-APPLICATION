import { supabase } from '../supabaseClient';

export const checkJobSeekerProfile = async (userId) => {
  if (!supabase || !userId) {
    return { exists: false, profileId: null, error: null };
  }

  try {
    const { data, error } = await supabase
      .from('Job_Seekers')
      .select('id')
      .eq('user_id', userId)
      .maybeSingle();

    return { exists: !!data && !error, profileId: data?.id || null, error };
  } catch (error) {
    return { exists: false, profileId: null, error };
  }
};

export const checkEmployerProfile = async (userId) => {
  if (!supabase || !userId) {
    return { exists: false, profileId: null, error: null };
  }

  try {
    const { data, error } = await supabase
      .from('Employers')
      .select('EmployerID')
      .eq('User_id', userId)
      .maybeSingle();

    return { exists: !!data && !error, profileId: data?.EmployerID || null, error };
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
