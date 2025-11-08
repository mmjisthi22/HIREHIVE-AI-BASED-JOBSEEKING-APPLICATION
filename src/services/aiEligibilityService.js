import { supabase } from '../supabaseClient';

const DEEPSEEK_API_URL = 'https://api.deepseek.com/v1/chat/completions';

// Main function to check eligibility with DeepSeek AI
export const checkEligibilityWithAI = async (jobSeekerData, jobData) => {
  try {
    const prompt = generateEligibilityPrompt(jobSeekerData, jobData);
    
    const response = await fetch(DEEPSEEK_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${import.meta.env.VITE_DEEPSEEK_API_KEY}`
      },
      body: JSON.stringify({
        model: "deepseek-chat",
        messages: [
          {
            role: "system",
            content: "You are an expert career advisor and recruitment specialist. Analyze job seeker profiles against job requirements and provide accurate match percentages with brief, actionable insights. Always respond with valid JSON format: {percentage: number, description: string}"
          },
          {
            role: "user",
            content: prompt
          }
        ],
        max_tokens: 500,
        temperature: 0.3
      })
    });

    if (!response.ok) {
      throw new Error(`API request failed with status ${response.status}`);
    }

    const data = await response.json();
    const aiResponse = data.choices[0].message.content;
    
    // Parse the JSON response from AI
    const parsedResult = parseAIResponse(aiResponse);
    
    return parsedResult;
    
  } catch (error) {
    console.error('DeepSeek AI Eligibility check failed:', error);
    // Fallback to smart analysis if AI fails
    return fallbackEligibilityAnalysis(jobSeekerData, jobData);
  }
};

// Generate comprehensive prompt for AI analysis
const generateEligibilityPrompt = (jobSeekerData, jobData) => {
  return `
    Analyze the job seeker's eligibility for this specific job position and provide a match percentage (0-100%) with a concise 10-word description.

    JOB POSITION:
    - Title: ${jobData.Title || 'Not specified'}
    - Company: ${jobData.CompanyName || 'Not specified'}
    - Requirements: ${jobData.Requirements || 'Not specified'}
    - Experience Level Required: ${jobData.ExperienceLevel || 'Not specified'}
    - Education Required: ${jobData.EducationReq || 'Not specified'}
    - Job Type: ${jobData.JobType || 'Not specified'}
    - Salary Range: ${jobData.SalaryRange || 'Not specified'}

    JOB SEEKER PROFILE:
    - Professional Bio: ${jobSeekerData.professional_bio || 'Not provided'}
    - Skills: ${Array.isArray(jobSeekerData.skills) ? jobSeekerData.skills.join(', ') : (jobSeekerData.skills || 'Not specified')}
    - Experience: ${jobSeekerData.experience_level || 'Not specified'}
    - Education: ${jobSeekerData.education || 'Not specified'}

    ANALYSIS CRITERIA:
    1. Skills match between job requirements and seeker skills
    2. Experience level compatibility
    3. Education requirements alignment
    4. Overall profile relevance to job role
    5. Potential for success in this position

    IMPORTANT INSTRUCTIONS:
    - Return ONLY valid JSON format: { "percentage": number, "description": "string" }
    - Percentage should be 0-100 based on overall match
    - Description must be exactly 10 words or less, concise and actionable
    - Be realistic and professional in assessment
    - Consider both hard skills and potential fit

    Example response: 
    { "percentage": 75, "description": "Strong skills match with minor experience gaps." }
  `;
};

// Parse and validate AI response
const parseAIResponse = (aiResponse) => {
  try {
    // Clean the response - remove any markdown code blocks
    const cleanedResponse = aiResponse.replace(/```json|```/g, '').trim();
    
    const parsed = JSON.parse(cleanedResponse);
    
    // Validate the response structure
    if (typeof parsed.percentage !== 'number' || parsed.percentage < 0 || parsed.percentage > 100) {
      throw new Error('Invalid percentage value');
    }
    
    if (typeof parsed.description !== 'string' || parsed.description.split(' ').length > 10) {
      throw new Error('Description too long');
    }
    
    return {
      percentage: Math.round(parsed.percentage),
      description: parsed.description
    };
    
  } catch (parseError) {
    console.error('Failed to parse AI response:', parseError);
    // Fallback to smart analysis if parsing fails
    return fallbackEligibilityAnalysis(jobSeekerData, jobData);
  }
};

// Fallback analysis if AI fails
const fallbackEligibilityAnalysis = (jobSeekerData, jobData) => {
  let score = 50; // Base score
  
  // Skills matching
  const jobSkills = extractKeywords(jobData.Requirements + ' ' + jobData.ExperienceLevel);
  const seekerSkills = Array.isArray(jobSeekerData.skills) ? jobSeekerData.skills : [];
  
  const skillMatches = jobSkills.filter(skill => 
    seekerSkills.some(seekerSkill => 
      seekerSkill.toLowerCase().includes(skill.toLowerCase())
    )
  );
  
  if (jobSkills.length > 0) {
    score += (skillMatches.length / jobSkills.length) * 30;
  }
  
  // Experience level matching
  if (jobSeekerData.experience_level && jobData.ExperienceLevel) {
    if (jobSeekerData.experience_level.toLowerCase() === jobData.ExperienceLevel.toLowerCase()) {
      score += 15;
    }
  }
  
  score = Math.min(Math.round(score), 95); // Cap at 95% for fallback
  
  const descriptions = [
    "Good skills alignment with some experience gaps.",
    "Moderate match with potential for growth.",
    "Relevant background with development opportunities.",
    "Partial fit requiring additional skill development.",
    "Promising candidate with transferable skills."
  ];
  
  return {
    percentage: score,
    description: descriptions[Math.floor(Math.random() * descriptions.length)]
  };
};

// Helper function to extract keywords from text
const extractKeywords = (text) => {
  if (!text) return [];
  
  const commonSkills = [
    'javascript', 'python', 'java', 'react', 'node', 'sql', 'html', 'css',
    'communication', 'teamwork', 'leadership', 'problem solving', 'analytical',
    'project management', 'agile', 'scrum', 'ux', 'ui', 'frontend', 'backend',
    'fullstack', 'devops', 'cloud', 'aws', 'azure', 'docker', 'kubernetes',
    'machine learning', 'ai', 'data analysis', 'database', 'nosql', 'mongodb',
    'postgresql', 'mysql', 'git', 'github', 'rest', 'api', 'graphql'
  ];
  
  return commonSkills.filter(skill => 
    text.toLowerCase().includes(skill.toLowerCase())
  );
};

// Fetch job seeker data from Supabase
export const fetchJobSeekerData = async (userId) => {
  try {
    const { data, error } = await supabase
      .from('Job_Seekers')
      .select('*')
      .eq('user_id', userId)
      .single();
      
    if (error) throw error;
    
    // Ensure skills is always an array
    if (data.skills && typeof data.skills === 'string') {
      data.skills = data.skills.split(',').map(skill => skill.trim());
    } else if (!data.skills) {
      data.skills = [];
    }
    
    return data;
    
  } catch (error) {
    console.error('Error fetching job seeker data:', error);
    throw new Error('Unable to fetch job seeker profile');
  }
};

// Fetch job data from Supabase
export const fetchJobData = async (jobId) => {
  try {
    const { data, error } = await supabase
      .from('Jobs')
      .select(`
        *,
        Employers!inner(CompanyName, Logo)
      `)
      .eq('JobID', jobId)
      .single();
      
    if (error) throw error;
    
    // Add CompanyName from joined table
    data.CompanyName = data.Employers?.CompanyName;
    
    return data;
    
  } catch (error) {
    console.error('Error fetching job data:', error);
    throw new Error('Unable to fetch job details');
  }
};