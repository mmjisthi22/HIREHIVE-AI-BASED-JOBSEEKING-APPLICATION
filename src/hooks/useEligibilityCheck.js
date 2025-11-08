import { useState } from 'react';
import { checkEligibilityWithAI, fetchJobSeekerData, fetchJobData } from '../services/aiEligibilityService';

export const useEligibilityCheck = () => {
  const [eligibilityLoading, setEligibilityLoading] = useState({});
  const [eligibilityResults, setEligibilityResults] = useState({});

  const checkEligibility = async (jobId, userId) => {
    if (!userId) {
      throw new Error('User ID is required');
    }

    setEligibilityLoading(prev => ({ ...prev, [jobId]: true }));

    try {
      // Fetch both job seeker and job data in parallel
      const [jobSeekerData, jobData] = await Promise.all([
        fetchJobSeekerData(userId),
        fetchJobData(jobId)
      ]);

      // Check eligibility with AI
      const result = await checkEligibilityWithAI(jobSeekerData, jobData);

      setEligibilityResults(prev => ({
        ...prev,
        [jobId]: result
      }));

      return result;

    } catch (error) {
      console.error('Error in eligibility check:', error);
      
      const errorResult = {
        percentage: 0,
        description: 'Error checking eligibility. Please try again.'
      };
      
      setEligibilityResults(prev => ({
        ...prev,
        [jobId]: errorResult
      }));
      
      throw error;
    } finally {
      setEligibilityLoading(prev => ({ ...prev, [jobId]: false }));
    }
  };

  const clearEligibilityResult = (jobId) => {
    setEligibilityResults(prev => {
      const newResults = { ...prev };
      delete newResults[jobId];
      return newResults;
    });
  };

  return {
    eligibilityLoading,
    eligibilityResults,
    checkEligibility,
    clearEligibilityResult
  };
};