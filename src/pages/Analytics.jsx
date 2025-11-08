import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../supabaseClient';
import {
  TrendingUp,
  TrendingDown,
  Briefcase,
  Users,
  UserCheck,
  BarChart3,
  PieChart,
  Building
} from 'lucide-react';

// Import Chart.js components
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
} from 'chart.js';
import { Pie, Bar } from 'react-chartjs-2';

// Register Chart.js components
ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement
);

function Analytics() {
  const { user } = useAuth();
  const [employerId, setEmployerId] = useState(null);
  const [employerData, setEmployerData] = useState(null);
  const [stats, setStats] = useState({
    totalJobs: 0,
    totalApplications: 0,
    selectedCandidates: 0,
    successRate: 0,
    jobsChange: 0,
    applicationsChange: 0,
    selectedChange: 0,
    successRateChange: 0
  });
  const [applicationDistribution, setApplicationDistribution] = useState([
    { status: 'Applied', count: 0, percentage: 0 },
    { status: 'Short Listed', count: 0, percentage: 0 },
    { status: 'Selected for Interview', count: 0, percentage: 0 }
  ]);
  const [hiresByCategory, setHiresByCategory] = useState([]);
  const [loading, setLoading] = useState(true);

  // Get employer ID and data
  useEffect(() => {
    const getEmployerData = async () => {
      if (user) {
        try {
          console.log('Fetching employer data for user:', user.id);
          const { data, error } = await supabase
            .from('Employers')
            .select('*')
            .eq('User_id', user.id)
            .single();

          if (data && !error) {
            console.log('Employer found:', data);
            setEmployerId(data.EmployerID);
            setEmployerData(data);
          } else {
            console.error('No employer found for user:', user.id, error);
            setLoading(false);
          }
        } catch (error) {
          console.error('Error fetching employer data:', error);
          setLoading(false);
        }
      }
    };

    getEmployerData();
  }, [user]);

  // Fetch analytics data for the specific employer
  useEffect(() => {
    const fetchAnalytics = async () => {
      if (!employerId) {
        console.log('No employer ID available');
        setLoading(false);
        return;
      }

      setLoading(true);
      try {
        console.log('Fetching analytics for employer ID:', employerId);

        // Fetch all jobs for this specific employer
        const { data: allJobs, error: jobsError } = await supabase
          .from('Jobs')
          .select('JobID, Title, Created_At, PostedAt')
          .eq('EmployerID', employerId);

        if (jobsError) {
          console.error('Error fetching jobs:', jobsError);
          throw jobsError;
        }

        console.log('Jobs found for employer:', allJobs);

        // Calculate job statistics for this employer
        const totalJobs = allJobs?.length || 0;
        
        // For demo purposes, calculate changes
        const jobsChange = totalJobs > 0 ? 25 : 0;

        // Fetch all applications for this specific employer
        const { data: allApplications, error: appsError } = await supabase
          .from('Applications')
          .select('*')
          .eq('Employer_id', employerId);

        if (appsError) {
          console.error('Error fetching applications:', appsError);
          throw appsError;
        }

        console.log('Applications found for employer:', allApplications);

        // Calculate application statistics for this employer
        const totalApplications = allApplications?.length || 0;
        const applicationsChange = totalApplications > 0 ? 15 : 0;

        // Calculate selected candidates for this employer
        const selectedCandidates = allApplications?.filter(app => 
          app.Status === 'Selected for Interview'
        ).length || 0;

        const selectedChange = selectedCandidates > 0 ? 10 : 0;

        // Calculate success rate for this employer
        const successRate = totalApplications > 0 ? 
          (selectedCandidates / totalApplications) * 100 : 0;

        const successRateChange = successRate > 0 ? 8 : 0;

        // Update stats
        setStats({
          totalJobs,
          totalApplications,
          selectedCandidates,
          successRate: Math.round(successRate),
          jobsChange: Math.round(jobsChange),
          applicationsChange: Math.round(applicationsChange),
          selectedChange: Math.round(selectedChange),
          successRateChange: Math.round(successRateChange)
        });

        // Application status distribution for this employer
        const statusCounts = {
          'Applied': 0,
          'Short Listed': 0,
          'Selected for Interview': 0
        };

        allApplications?.forEach(app => {
          if (statusCounts.hasOwnProperty(app.Status)) {
            statusCounts[app.Status]++;
          } else if (app.Status && app.Status !== 'Rejected') {
            statusCounts['Applied']++;
          }
        });

        const distribution = Object.entries(statusCounts).map(([status, count]) => ({
          status,
          count,
          percentage: totalApplications > 0 ? (count / totalApplications) * 100 : 0
        }));

        setApplicationDistribution(distribution);
        console.log('Application distribution for employer:', distribution);

        // Hires by job category for this employer
        if (allJobs && allJobs.length > 0) {
          const categoryData = await Promise.all(
            allJobs.map(async (job) => {
              const { data: jobApps, error } = await supabase
                .from('Applications')
                .select('*')
                .eq('Job_id', job.JobID);

              if (error) {
                console.error(`Error fetching applications for job ${job.JobID}:`, error);
                return {
                  category: job.Title || `Job ${job.JobID}`,
                  applications: 0,
                  selected: 0
                };
              }

              const applications = jobApps || [];
              const selected = applications.filter(app => app.Status === 'Selected for Interview').length;

              return {
                category: job.Title || `Job ${job.JobID}`,
                applications: applications.length,
                selected: selected
              };
            })
          );

          // Sort by applications
          const sortedCategoryData = categoryData
            .filter(item => item.applications > 0)
            .sort((a, b) => b.applications - a.applications);

          setHiresByCategory(sortedCategoryData);
          console.log('Hires by category for employer:', sortedCategoryData);
        } else {
          setHiresByCategory([]);
        }

      } catch (error) {
        console.error('Error fetching analytics:', error);
        
        // If there's an error, try to fetch data with alternative approach
        try {
          console.log('Trying alternative data fetch approach...');
          
          // Alternative: Get jobs first, then applications for those jobs
          const { data: jobs } = await supabase
            .from('Jobs')
            .select('JobID, Title')
            .eq('EmployerID', employerId);

          const jobIds = jobs?.map(job => job.JobID) || [];
          
          if (jobIds.length > 0) {
            const { data: applications } = await supabase
              .from('Applications')
              .select('*')
              .in('Job_id', jobIds);

            console.log('Alternative fetch - Jobs:', jobs);
            console.log('Alternative fetch - Applications:', applications);

            const totalJobs = jobs.length;
            const totalApplications = applications?.length || 0;
            const selectedCandidates = applications?.filter(app => 
              app.Status === 'Selected for Interview'
            ).length || 0;
            const successRate = totalApplications > 0 ? 
              (selectedCandidates / totalApplications) * 100 : 0;

            setStats({
              totalJobs,
              totalApplications,
              selectedCandidates,
              successRate: Math.round(successRate),
              jobsChange: totalJobs > 0 ? 25 : 0,
              applicationsChange: totalApplications > 0 ? 15 : 0,
              selectedChange: selectedCandidates > 0 ? 10 : 0,
              successRateChange: successRate > 0 ? 8 : 0
            });

            // Distribution
            const statusCounts = {
              'Applied': 0,
              'Short Listed': 0,
              'Selected for Interview': 0
            };

            applications?.forEach(app => {
              if (statusCounts.hasOwnProperty(app.Status)) {
                statusCounts[app.Status]++;
              }
            });

            const distribution = Object.entries(statusCounts).map(([status, count]) => ({
              status,
              count,
              percentage: totalApplications > 0 ? (count / totalApplications) * 100 : 0
            }));

            setApplicationDistribution(distribution);

            // Category data
            const categoryData = jobs.map(job => {
              const jobApplications = applications?.filter(app => app.Job_id === job.JobID) || [];
              const selected = jobApplications.filter(app => app.Status === 'Selected for Interview').length;
              
              return {
                category: job.Title || `Job ${job.JobID}`,
                applications: jobApplications.length,
                selected: selected
              };
            }).filter(item => item.applications > 0)
              .sort((a, b) => b.applications - a.applications);

            setHiresByCategory(categoryData);
          }
        } catch (fallbackError) {
          console.error('Fallback approach also failed:', fallbackError);
        }
      } finally {
        setLoading(false);
      }
    };

    if (employerId) {
      fetchAnalytics();
    }
  }, [employerId]);

  // Pie Chart Data and Options
  const pieChartData = {
    labels: applicationDistribution.map(item => item.status),
    datasets: [
      {
        data: applicationDistribution.map(item => item.count),
        backgroundColor: [
          'rgba(74, 222, 128, 0.8)',  // green-400
          'rgba(134, 239, 172, 0.8)', // green-300
          'rgba(187, 247, 208, 0.8)', // green-200
        ],
        borderColor: [
          'rgba(74, 222, 128, 1)',
          'rgba(134, 239, 172, 1)',
          'rgba(187, 247, 208, 1)',
        ],
        borderWidth: 2,
        hoverOffset: 15,
      },
    ],
  };

  const pieChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'bottom',
        labels: {
          padding: 20,
          usePointStyle: true,
          pointStyle: 'circle',
          font: {
            size: 12,
            weight: '500',
          },
        },
      },
      tooltip: {
        callbacks: {
          label: function(context) {
            const label = context.label || '';
            const value = context.raw || 0;
            const total = context.dataset.data.reduce((a, b) => a + b, 0);
            const percentage = total > 0 ? Math.round((value / total) * 100) : 0;
            return `${label}: ${value} (${percentage}%)`;
          }
        }
      },
    },
    cutout: '50%',
  };

  // Bar Chart Data and Options
  const barChartData = {
    labels: hiresByCategory.map(item => item.category),
    datasets: [
      {
        label: 'Applications',
        data: hiresByCategory.map(item => item.applications),
        backgroundColor: 'rgba(134, 239, 172, 0.8)', // green-300
        borderColor: 'rgba(74, 222, 128, 1)', // green-400
        borderWidth: 2,
        borderRadius: 8,
        borderSkipped: false,
      },
      {
        label: 'Selected',
        data: hiresByCategory.map(item => item.selected),
        backgroundColor: 'rgba(74, 222, 128, 0.8)', // green-400
        borderColor: 'rgba(34, 197, 94, 1)', // green-500
        borderWidth: 2,
        borderRadius: 8,
        borderSkipped: false,
      },
    ],
  };

  const barChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top',
        labels: {
          padding: 15,
          usePointStyle: true,
          pointStyle: 'circle',
          font: {
            size: 12,
            weight: '500',
          },
        },
      },
      tooltip: {
        mode: 'index',
        intersect: false,
      },
    },
    scales: {
      x: {
        grid: {
          display: false,
        },
        ticks: {
          maxRotation: 45,
          minRotation: 45,
        },
      },
      y: {
        beginAtZero: true,
        grid: {
          color: 'rgba(0, 0, 0, 0.1)',
        },
        ticks: {
          stepSize: 1,
        },
      },
    },
  };

  const StatCard = ({ title, value, change, icon, isPercentage = false }) => (
    <div className="bg-white rounded-xl p-6 border-2 border-gray-200 hover:shadow-lg transition-shadow">
      <div className="flex items-center justify-between mb-4">
        <div className="p-3 bg-green-100 rounded-lg">
          {icon}
        </div>
        <div className={`flex items-center gap-1 text-sm font-medium ${
          change >= 0 ? 'text-green-600' : 'text-red-600'
        }`}>
          {change >= 0 ? <TrendingUp size={16} /> : <TrendingDown size={16} />}
          {Math.abs(change)}% {change >= 0 ? 'increase' : 'decrease'}
        </div>
      </div>
      <h3 className="text-2xl font-bold text-gray-900 mb-1">
        {isPercentage ? `${value}%` : value.toLocaleString()}
      </h3>
      <p className="text-gray-600 text-sm">{title}</p>
    </div>
  );

  const PieChartComponent = () => (
    <div className="bg-white rounded-xl p-6 border-2 border-gray-200">
      <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
        <PieChart size={20} className="text-green-600" />
        Application Status Distribution
      </h3>
      <div className="w-full border-b-2 border-b-gray-200 mb-6"></div>
      <div className="h-80">
        {applicationDistribution.some(item => item.count > 0) ? (
          <Pie data={pieChartData} options={pieChartOptions} />
        ) : (
          <div className="h-full flex items-center justify-center text-gray-500">
            <div className="text-center">
              <PieChart size={48} className="mx-auto mb-2 text-gray-300" />
              <p>No application data available</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  const BarChartComponent = () => (
    <div className="bg-white rounded-xl p-6 border-2 border-gray-200">
      <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
        <BarChart3 size={20} className="text-green-600" />
        Applications by Job Category
      </h3>
      <div className="w-full border-b-2 border-b-gray-200 mb-6"></div>
      <div className="h-80">
        {hiresByCategory.length > 0 ? (
          <Bar data={barChartData} options={barChartOptions} />
        ) : (
          <div className="h-full flex items-center justify-center text-gray-500">
            <div className="text-center">
              <BarChart3 size={48} className="mx-auto mb-2 text-gray-300" />
              <p>No job category data available</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 p-6">
        <div className="max-w-7xl mx-auto">
          <h1 className="text-3xl font-bold text-gray-900 mb-8">Analytics Dashboard</h1>
          <div className="text-center py-16">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Loading analytics data...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header Section with Company Info */}
        <div className="mb-8">
          <div className="flex items-center gap-4 mb-4">
            {employerData?.Logo && (
              <img
                src={employerData.Logo}
                alt={employerData.CompanyName}
                className="w-16 h-16 rounded-lg object-cover border-2 border-gray-200"
              />
            )}
            <div>
              <h1 className="text-3xl font-bold text-gray-900 mb-2">
                Analytics Dashboard
              </h1>
              <div className="flex items-center gap-2 text-gray-600">
                <Building size={18} />
                <span className="text-lg font-medium">{employerData?.CompanyName || 'Your Company'}</span>
              </div>
            </div>
          </div>
          <p className="text-gray-600 text-base">Overview Statistics for Your Company</p>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <StatCard
            title="Total Job Posts"
            value={stats.totalJobs}
            change={stats.jobsChange}
            icon={<Briefcase size={24} className="text-green-600" />}
          />
          <StatCard
            title="Total Applications"
            value={stats.totalApplications}
            change={stats.applicationsChange}
            icon={<Users size={24} className="text-green-600" />}
          />
          <StatCard
            title="Selected Candidates"
            value={stats.selectedCandidates}
            change={stats.selectedChange}
            icon={<UserCheck size={24} className="text-green-600" />}
          />
          <StatCard
            title="Success Rate"
            value={stats.successRate}
            change={stats.successRateChange}
            icon={<TrendingUp size={24} className="text-green-600" />}
            isPercentage={true}
          />
        </div>

        {/* Charts Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <PieChartComponent />
          <BarChartComponent />
        </div>

        {/* Additional Info */}
        <div className="mt-8 bg-green-50 rounded-xl p-6 border-2 border-green-200">
          <h3 className="text-lg font-semibold text-gray-900 mb-2">Analytics Insights</h3>
          <p className="text-gray-600 text-sm">
            {stats.totalApplications > 0 ? (
              `Your company has received ${stats.totalApplications} applications across ${stats.totalJobs} job posts. 
              Your current success rate is ${stats.successRate}% with ${stats.selectedCandidates} candidates selected for interview.`
            ) : (
              'Start posting jobs to see analytics data. Track your hiring performance and make data-driven decisions for your company.'
            )}
          </p>
          {employerData?.Industry && (
            <p className="text-gray-600 text-sm mt-2">
              <strong>Industry:</strong> {employerData.Industry}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export default Analytics;