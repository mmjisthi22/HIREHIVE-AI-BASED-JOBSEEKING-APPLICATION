import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Briefcase,
  Building2,
  Users,
  TrendingUp,
  Award,
  Star,
  Zap,
  Shield,
  CheckCircle,
  Search,
  Target,
  Rocket,
  HeartHandshake,
} from 'lucide-react';
import Logo from '../assets/logo.svg';
import Background from '../assets/background.svg';
import { useAuth } from '../contexts/useAuth';

const STATS = [
  { number: '10K+', label: 'Active Jobs', icon: Briefcase },
  { number: '5K+', label: 'Companies', icon: Building2 },
  { number: '50K+', label: 'Candidates Hired', icon: Users },
  { number: '95%', label: 'Success Rate', icon: TrendingUp },
];

const FEATURES = [
  {
    icon: Zap,
    title: 'Quick Apply',
    description:
      'Submit applications in one click and track every hiring stage from a single dashboard.',
  },
  {
    icon: Shield,
    title: 'Secure Platform',
    description:
      'Role-based access control and single-device session protection safeguard your career data.',
  },
  {
    icon: Award,
    title: 'Quality Jobs',
    description:
      'Discover vetted opportunities from active employers with transparent salary ranges and deadlines.',
  },
  {
    icon: CheckCircle,
    title: 'Smart AI Matching',
    description:
      'Instant AI eligibility scoring and skill-gap analysis align your profile with the right roles.',
  },
];

const TESTIMONIALS = [
  {
    name: 'Sarah Johnson',
    role: 'Software Engineer at TechCorp',
    content:
      'Found my dream job in just 2 weeks! The platform made job hunting so much easier and efficient.',
    rating: 5,
  },
  {
    name: 'Mike Chen',
    role: 'Product Designer at DesignHub',
    content:
      'The AI matching is incredible. It understood exactly what I was looking for in my next role.',
    rating: 5,
  },
  {
    name: 'Emily Davis',
    role: 'Marketing Manager at AdPro',
    content:
      'From application to offer in 10 days. The process was seamless and highly professional.',
    rating: 5,
  },
];

const INDUSTRIES = [
  { name: 'Technology', jobs: '2,500+', icon: Zap },
  { name: 'Healthcare', jobs: '1,800+', icon: HeartHandshake },
  { name: 'Finance', jobs: '1,200+', icon: TrendingUp },
  { name: 'Marketing', jobs: '900+', icon: Target },
  { name: 'Engineering', jobs: '1,600+', icon: Building2 },
  { name: 'Education', jobs: '700+', icon: Users },
];

const POPULAR_SEARCHES = [
  'Software Engineer',
  'Product Manager',
  'Data Analyst',
  'UX Designer',
];

const HOW_IT_WORKS = [
  {
    step: 1,
    title: 'Create Your Profile',
    description:
      'Build a comprehensive profile showcasing your skills, experience, education, and CV.',
  },
  {
    step: 2,
    title: 'Get Smart AI Matches',
    description:
      'Run AI eligibility checks and skill-gap analyses to see where your profile fits best.',
  },
  {
    step: 3,
    title: 'Apply & Connect',
    description:
      'Apply in one click and receive real-time updates directly from hiring teams.',
  },
];

const useScrollAnimation = (threshold = 0.1) => {
  const [isVisible, setIsVisible] = useState(false);
  const elementRef = useRef(null);

  useEffect(() => {
    const node = elementRef.current;
    if (!node) return undefined;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.unobserve(node);
        }
      },
      { threshold }
    );

    observer.observe(node);
    return () => {
      observer.unobserve(node);
    };
  }, [threshold]);

  return [elementRef, isVisible];
};

function Home() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [heroQuery, setHeroQuery] = useState('');

  const [statsRef, statsVisible] = useScrollAnimation(0.15);
  const [featuresRef, featuresVisible] = useScrollAnimation(0.1);
  const [industriesRef, industriesVisible] = useScrollAnimation(0.1);
  const [howItWorksRef, howItWorksVisible] = useScrollAnimation(0.1);
  const [testimonialsRef, testimonialsVisible] = useScrollAnimation(0.1);
  const [ctaRef, ctaVisible] = useScrollAnimation(0.15);

  const handleHeroSearch = (e) => {
    e.preventDefault();
    const trimmed = heroQuery.trim();
    if (trimmed) {
      navigate(`/jobs?search=${encodeURIComponent(trimmed)}`);
    } else {
      navigate('/jobs');
    }
  };

  const employerLink =
    user?.role === 'employer' ? '/job-management' : '/register?role=employer';

  return (
    <div className="w-full overflow-x-clip">
      {/* Hero Section */}
      <section
        className="relative w-full min-h-[calc(100vh-4rem)] flex items-center justify-center bg-gray-50 bg-center bg-no-repeat bg-cover py-16 sm:py-24 px-4 sm:px-6 lg:px-8"
        style={{ backgroundImage: `url(${Background})` }}
      >
        <div className="max-w-4xl w-full mx-auto text-center flex flex-col items-center">
          {/* AI Tag */}
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs sm:text-sm border border-green-300 bg-green-50 text-green-800 font-medium mb-6">
            <Rocket size={15} className="shrink-0" />
            <span>AI-Powered Career Platform</span>
          </div>

          {/* Main Title */}
          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-bold text-gray-900 tracking-tight leading-tight mb-4">
            Find Your Dream Job
            <br />
            Faster &amp; Smarter
          </h1>
          <p className="text-base sm:text-lg text-gray-600 max-w-2xl mb-8 leading-relaxed">
            Connect with top employers, analyze skill gaps with AI, and discover opportunities
            tailored to your experience.
          </p>

          {/* Search Container */}
          <form
            onSubmit={handleHeroSearch}
            className="w-full max-w-2xl p-2 border border-gray-300 focus-within:border-gray-900 rounded-xl flex flex-col sm:flex-row items-stretch sm:items-center gap-2 bg-white shadow-sm mb-5 transition-colors"
          >
            <div className="flex items-center flex-1 px-2.5">
              <Search size={18} className="text-gray-400 shrink-0 mr-2.5" />
              <input
                type="text"
                name="career"
                value={heroQuery}
                onChange={(e) => setHeroQuery(e.target.value)}
                aria-label="Search jobs by title, skills, or company"
                className="w-full py-2.5 outline-none border-none text-gray-900 text-sm sm:text-base placeholder:text-gray-400"
                placeholder="Job title, skills, or company..."
              />
            </div>
            <button
              type="submit"
              className="h-11 px-6 bg-[#87ED82] text-gray-900 border border-gray-900 rounded-lg hover:bg-gray-900 hover:text-white transition-colors font-semibold text-sm shrink-0"
            >
              Search Jobs
            </button>
          </form>

          {/* Popular Searches */}
          <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-gray-600">
            <span className="font-medium text-gray-500">Popular:</span>
            {POPULAR_SEARCHES.map((term) => (
              <Link
                key={term}
                to={`/jobs?search=${encodeURIComponent(term)}`}
                className="px-2.5 py-1 rounded-full bg-white border border-gray-200 hover:border-gray-900 hover:text-gray-900 transition-colors"
              >
                {term}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Stats Section */}
      <section ref={statsRef} className="w-full bg-white py-14 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div
            className={`text-center max-w-2xl mx-auto mb-10 sm:mb-12 transition-all duration-500 ${
              statsVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
            }`}
          >
            <h2 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-3">
              Trusted by Job Seekers Worldwide
            </h2>
            <p className="text-sm sm:text-base text-gray-600">
              Join thousands of professionals accelerating their careers through HireHive.
            </p>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {STATS.map((stat, index) => {
              const IconComponent = stat.icon;
              return (
                <div
                  key={stat.label}
                  className={`text-center bg-gray-50 rounded-xl p-5 sm:p-6 border border-gray-200 hover:border-green-400 hover:shadow-sm transition-all duration-300 ${
                    statsVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
                  }`}
                  style={{ transitionDelay: `${index * 75}ms` }}
                >
                  <div className="flex justify-center mb-3">
                    <div className="w-12 h-12 bg-[#87ED82] rounded-xl flex items-center justify-center">
                      <IconComponent size={22} className="text-gray-900" />
                    </div>
                  </div>
                  <div className="text-xl sm:text-2xl font-bold text-gray-900 mb-1">
                    {stat.number}
                  </div>
                  <div className="text-xs sm:text-sm text-gray-600 font-medium">{stat.label}</div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" ref={featuresRef} className="w-full bg-gray-50 py-14 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div
            className={`text-center max-w-2xl mx-auto mb-10 sm:mb-12 transition-all duration-500 ${
              featuresVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
            }`}
          >
            <h2 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-3">
              Why Professionals Choose HireHive
            </h2>
            <p className="text-sm sm:text-base text-gray-600">
              Built to connect ambitious talent with verified employers efficiently.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
            {FEATURES.map((feature, index) => {
              const IconComponent = feature.icon;
              return (
                <div
                  key={feature.title}
                  className={`bg-white rounded-xl p-6 border border-gray-200 hover:border-green-400 hover:shadow-md transition-all duration-300 ${
                    featuresVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
                  }`}
                  style={{ transitionDelay: `${index * 80}ms` }}
                >
                  <div className="w-11 h-11 bg-[#87ED82] rounded-lg flex items-center justify-center mb-4">
                    <IconComponent size={21} className="text-gray-900" />
                  </div>
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">{feature.title}</h3>
                  <p className="text-sm text-gray-600 leading-relaxed">{feature.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Industries Section */}
      <section ref={industriesRef} className="w-full bg-white py-14 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div
            className={`text-center max-w-2xl mx-auto mb-10 sm:mb-12 transition-all duration-500 ${
              industriesVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
            }`}
          >
            <h2 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-3">
              Explore Opportunities Across Industries
            </h2>
            <p className="text-sm sm:text-base text-gray-600">
              Discover open roles in your field of expertise.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {INDUSTRIES.map((industry, index) => {
              const IconComponent = industry.icon;
              return (
                <Link
                  key={industry.name}
                  to={`/jobs?search=${encodeURIComponent(industry.name)}`}
                  className={`bg-gray-50 rounded-xl p-4 sm:p-5 border border-gray-200 flex flex-col justify-center items-center hover:border-green-400 hover:bg-green-50/60 transition-all duration-300 text-center ${
                    industriesVisible ? 'opacity-100 scale-100' : 'opacity-0 scale-95'
                  }`}
                  style={{ transitionDelay: `${index * 60}ms` }}
                >
                  <div className="w-10 h-10 bg-[#87ED82] rounded-lg flex items-center justify-center mb-3">
                    <IconComponent size={19} className="text-gray-900" />
                  </div>
                  <h3 className="font-semibold text-gray-900 text-sm sm:text-base mb-0.5">
                    {industry.name}
                  </h3>
                  <p className="text-green-700 font-medium text-xs sm:text-sm">
                    {industry.jobs} Jobs
                  </p>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section id="how-it-works" ref={howItWorksRef} className="w-full bg-gray-50 py-14 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div
            className={`text-center max-w-2xl mx-auto mb-10 sm:mb-12 transition-all duration-500 ${
              howItWorksVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
            }`}
          >
            <h2 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-3">
              How HireHive Works
            </h2>
            <p className="text-sm sm:text-base text-gray-600">
              Get started in three simple steps.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {HOW_IT_WORKS.map((item, index) => (
              <div
                key={item.step}
                className={`text-center flex flex-col items-center p-6 sm:p-8 bg-white rounded-xl border border-gray-200 hover:shadow-md transition-all duration-300 ${
                  howItWorksVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
                }`}
                style={{ transitionDelay: `${index * 100}ms` }}
              >
                <div className="w-14 h-14 bg-[#87ED82] rounded-full flex items-center justify-center mb-4">
                  <span className="text-gray-900 text-lg font-bold">{item.step}</span>
                </div>
                <h3 className="text-lg sm:text-xl font-semibold text-gray-900 mb-2">
                  {item.title}
                </h3>
                <p className="text-sm sm:text-base text-gray-600 leading-relaxed">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Testimonials Section */}
      <section ref={testimonialsRef} className="w-full bg-white py-14 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div
            className={`text-center max-w-2xl mx-auto mb-10 sm:mb-12 transition-all duration-500 ${
              testimonialsVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
            }`}
          >
            <h2 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-3">Success Stories</h2>
            <p className="text-sm sm:text-base text-gray-600">
              Hear from professionals who found their next role through HireHive.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {TESTIMONIALS.map((testimonial, index) => (
              <div
                key={testimonial.name}
                className={`bg-gray-50 rounded-xl p-6 border border-gray-200 flex flex-col justify-between hover:shadow-md transition-all duration-300 ${
                  testimonialsVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
                }`}
                style={{ transitionDelay: `${index * 100}ms` }}
              >
                <div>
                  <div className="flex justify-center gap-1 mb-4" aria-label="5 out of 5 stars">
                    {Array.from({ length: testimonial.rating }).map((_, i) => (
                      <Star key={i} size={17} className="text-amber-400 fill-current" />
                    ))}
                  </div>
                  <p className="text-gray-700 text-sm sm:text-base mb-6 italic text-center leading-relaxed">
                    &ldquo;{testimonial.content}&rdquo;
                  </p>
                </div>

                <div className="flex flex-col items-center">
                  <div className="w-12 h-12 bg-[#87ED82] rounded-full flex items-center justify-center mb-2.5">
                    <span className="text-gray-900 font-bold text-sm">
                      {testimonial.name
                        .split(' ')
                        .map((part) => part[0])
                        .join('')}
                    </span>
                  </div>
                  <div className="text-center">
                    <h4 className="font-semibold text-gray-900 text-base">{testimonial.name}</h4>
                    <p className="text-gray-600 text-xs sm:text-sm">{testimonial.role}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section ref={ctaRef} className="w-full bg-gray-900 py-14 sm:py-20">
        <div
          className={`max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center transition-all duration-500 ${
            ctaVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
          }`}
        >
          <h2 className="text-2xl sm:text-3xl font-bold text-white mb-4">
            Ready to Advance Your Career?
          </h2>
          <p className="text-sm sm:text-lg text-gray-300 mb-8 max-w-2xl mx-auto leading-relaxed">
            Join professionals and hiring teams building faster, smarter career connections with
            HireHive.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 justify-center items-stretch sm:items-center">
            <Link
              to={user ? '/jobs' : '/register'}
              className="px-7 py-3 bg-[#87ED82] text-gray-900 font-semibold text-sm sm:text-base rounded-lg hover:bg-[#6ee268] transition-colors text-center"
            >
              {user ? 'Explore Open Roles' : 'Create Free Account'}
            </Link>
            <Link
              to="/jobs"
              className="px-7 py-3 bg-transparent text-white font-semibold text-sm sm:text-base rounded-lg border border-white/80 hover:bg-white hover:text-gray-900 transition-colors text-center"
            >
              Browse Jobs
            </Link>
          </div>
          <p className="text-gray-400 mt-5 text-xs">
            No credit card required &bull; Setup in 2 minutes
          </p>
        </div>
      </section>

      {/* Footer */}
      <footer className="w-full border-t border-gray-200 py-8 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row justify-between items-center gap-6">
            <Link to="/" className="shrink-0">
              <img src={Logo} alt="HireHive" className="h-7 w-auto" />
            </Link>
            <div className="flex flex-wrap justify-center gap-x-6 gap-y-2">
              <Link
                to="/"
                className="text-gray-600 hover:text-gray-900 transition-colors font-medium text-sm"
              >
                Home
              </Link>
              <Link
                to="/jobs"
                className="text-gray-600 hover:text-gray-900 transition-colors font-medium text-sm"
              >
                Browse Jobs
              </Link>
              <Link
                to={employerLink}
                className="text-gray-600 hover:text-gray-900 transition-colors font-medium text-sm"
              >
                For Employers
              </Link>
              <a
                href="#features"
                className="text-gray-600 hover:text-gray-900 transition-colors font-medium text-sm"
              >
                Features
              </a>
              <a
                href="#how-it-works"
                className="text-gray-600 hover:text-gray-900 transition-colors font-medium text-sm"
              >
                How It Works
              </a>
            </div>
          </div>
          <div className="border-t border-gray-200 mt-6 pt-6 text-center">
            <p className="text-gray-500 text-xs">
              &copy; {new Date().getFullYear()} HireHive. All rights reserved. Building the future of
              career connections.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default Home;
