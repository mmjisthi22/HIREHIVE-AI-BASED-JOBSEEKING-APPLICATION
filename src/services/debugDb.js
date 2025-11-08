import { supabase } from './supabaseClient';

export const debugDatabase = {
  async checkUsersTable() {
    try {
      console.log('🔍 Checking Users table structure...');
      
      // Get a sample record to see the structure
      const { data, error } = await supabase
        .from('Users')
        .select('*')
        .limit(1)
        .single();

      if (error) {
        console.error('❌ Error fetching Users table:', error);
        return { error: error.message };
      }

      console.log('✅ Users table structure:', Object.keys(data));
      console.log('📋 Sample record:', data);
      
      return { success: true, structure: Object.keys(data), sample: data };
    } catch (error) {
      console.error('💥 Debug error:', error);
      return { error: error.message };
    }
  },

  async checkTableColumns(tableName) {
    try {
      console.log(`🔍 Checking ${tableName} table columns...`);
      
      const { data, error } = await supabase
        .from(tableName)
        .select('*')
        .limit(0); // Just get column info

      if (error) {
        console.error(`❌ Error checking ${tableName}:`, error);
        return { error: error.message };
      }

      console.log(`✅ ${tableName} table accessible`);
      return { success: true };
    } catch (error) {
      console.error(`💥 Error checking ${tableName}:`, error);
      return { error: error.message };
    }
  }
};