import { supabase } from '../supabaseClient';

export const checkJobSeekerProfile = async (userId) => {
  try {
    const { data, error } = await supabase
      .from('Job_Seekers')
      .select('id')
      .eq('user_id', userId)
      .single();

    return { exists: !!data && !error, error };
  } catch (error) {
    return { exists: false, error };
  }
};