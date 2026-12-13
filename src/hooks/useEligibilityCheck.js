import { useCallback, useState } from 'react';
import {
  checkEligibilityWithAI,
  fetchJobSeekerData,
  fetchJobData,
} from '../services/aiEligibilityService';

export const useEligibilityCheck = () => {
  const [eligibilityLoading, setEligibilityLoading] = useState({});
  const [eligibilityResults, setEligibilityResults] = useState({});
  const [eligibilityErrors, setEligibilityErrors] = useState({});

  const checkEligibility = useCallback(async (jobId, userId, preloadedJob = null) => {
    if (!userId) {
      throw new Error('Please sign in as a job seeker to run an eligibility check.');
    }

    setEligibilityLoading((prev) => ({ ...prev, [jobId]: true }));
    setEligibilityErrors((prev) => ({ ...prev, [jobId]: null }));

    try {
      const [jobSeekerData, jobData] = await Promise.all([
        fetchJobSeekerData(userId),
        preloadedJob ? Promise.resolve(preloadedJob) : fetchJobData(jobId),
      ]);

      const result = await checkEligibilityWithAI(jobSeekerData, jobData);

      setEligibilityResults((prev) => ({
        ...prev,
        [jobId]: result,
      }));

      return result;
    } catch (error) {
      console.error('Error in eligibility check:', error);
      const message = error.message || 'Unable to analyze eligibility right now. Please try again.';

      setEligibilityErrors((prev) => ({
        ...prev,
        [jobId]: message,
      }));

      throw error;
    } finally {
      setEligibilityLoading((prev) => ({ ...prev, [jobId]: false }));
    }
  }, []);

  const clearEligibilityResult = useCallback((jobId) => {
    setEligibilityResults((prev) => {
      const next = { ...prev };
      delete next[jobId];
      return next;
    });
    setEligibilityErrors((prev) => {
      const next = { ...prev };
      delete next[jobId];
      return next;
    });
  }, []);

  return {
    eligibilityLoading,
    eligibilityResults,
    eligibilityErrors,
    checkEligibility,
    clearEligibilityResult,
  };
};
