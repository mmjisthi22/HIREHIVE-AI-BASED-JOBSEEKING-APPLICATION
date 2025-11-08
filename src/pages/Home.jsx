import React from "react";
import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { 
  MapPin, 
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
  HeartHandshake
} from "lucide-react";
import "../App.css";
import "../pages/spacing-utilities.css";
import Logo from "../assets/logo.svg";
import Background from "../assets/background.svg";

const stats = [
  { number: "10K+", label: "Active Jobs", icon: Briefcase },
  { number: "5K+", label: "Companies", icon: Building2 },
  { number: "50K+", label: "Candidates Hired", icon: Users },
  { number: "95%", label: "Success Rate", icon: TrendingUp }
];

const features = [
  {
    icon: Zap,
    title: "Quick Apply",
    description: "Submit applications with one click and save valuable time in your job search journey."
  },
  {
    icon: Shield,
    title: "Secure Platform",
    description: "Enterprise-grade security ensures your personal and professional data remains protected."
  },
  {
    icon: Award,
    title: "Quality Jobs",
    description: "Hand-picked opportunities from verified companies with competitive compensation packages."
  },
  {
    icon: CheckCircle,
    title: "Smart Matching",
    description: "Advanced AI algorithms match your skills and preferences with ideal career opportunities."
  }
];

const testimonials = [
  {
    name: "Sarah Johnson",
    role: "Software Engineer at TechCorp",
    content: "Found my dream job in just 2 weeks! The platform made job hunting so much easier and efficient.",
    rating: 5
  },
  {
    name: "Mike Chen",
    role: "Product Designer at DesignHub",
    content: "The AI matching is incredible. It understood exactly what I was looking for in my next role.",
    rating: 5
  },
  {
    name: "Emily Davis",
    role: "Marketing Manager at AdPro",
    content: "From application to offer in 10 days. The process was seamless and highly professional.",
    rating: 5
  }
];

const industries = [
  { name: "Technology", jobs: "2,500+", icon: Zap },
  { name: "Healthcare", jobs: "1,800+", icon: HeartHandshake },
  { name: "Finance", jobs: "1,200+", icon: TrendingUp },
  { name: "Marketing", jobs: "900+", icon: Target },
  { name: "Engineering", jobs: "1,600+", icon: Building2 },
  { name: "Education", jobs: "700+", icon: Users }
];

// Custom hook for scroll animations
const useScrollAnimation = (threshold = 0.1) => {
  const [isVisible, setIsVisible] = useState(false);
  const elementRef = useRef(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
        }
      },
      { threshold }
    );

    if (elementRef.current) {
      observer.observe(elementRef.current);
    }

    return () => {
      if (elementRef.current) {
        observer.unobserve(elementRef.current);
      }
    };
  }, [threshold]);

  return [elementRef, isVisible];
};

function Home() {
  const [isVisible, setIsVisible] = useState(false);
  const [heroRef, heroVisible] = useScrollAnimation(0.3);
  const [statsRef, statsVisible] = useScrollAnimation(0.2);
  const [featuresRef, featuresVisible] = useScrollAnimation(0.1);
  const [industriesRef, industriesVisible] = useScrollAnimation(0.1);
  const [howItWorksRef, howItWorksVisible] = useScrollAnimation(0.1);
  const [testimonialsRef, testimonialsVisible] = useScrollAnimation(0.1);
  const [ctaRef, ctaVisible] = useScrollAnimation(0.2);

  useEffect(() => {
    setIsVisible(true);
  }, []);

  return (
    <>
      {/* Hero Section */}
      <div 
        ref={heroRef}
        className="w-full h-screen flex justify-center bg-cover bg-center bg-no-repeat bg-gray-50 overflow-hidden"
        style={{ backgroundImage: `url(${Background})`, backgroundSize: '70%' }}
      >
        <div className="w-[80vw] h-full grid grid-cols-5 grid-rows-7">
          {/* Hero Content */}
          <div className="col-span-5 row-span-3 row-start-3 flex items-center justify-center flex-col px-4">
            {/* AI Tag */}
            <div className={`min-w-auto h-9 px-5 flex items-center justify-center rounded-full cursor-pointer text-sm border-2 border-green-300 bg-green-50 text-green-700 font-medium mb-6 transition-all duration-700 delay-300 ${heroVisible ? 'opacity-100 scale-100' : 'opacity-0 scale-95'}`}>
              <Rocket size={16} className="mr-2" />
              AI-Powered Career Platform
            </div>

            {/* Main Title */}
            <div className={`text-center text-gray-900 mb-6 transition-all duration-700 delay-500 ${heroVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}>
              <h1 className="text-5xl font-bold mb-3 leading-tight">
                Find Your Dream Job
                <br />
                Faster & Smarter
              </h1>
              <p className="text-lg text-gray-600 font-normal">
                Connect with top employers and discover opportunities that match your skills
              </p>
            </div>

            {/* Search Container */}
            <div className={`w-full max-w-2xl h-14 p-2 border-2 border-gray-300 rounded-xl flex items-center justify-center bg-white shadow-sm mb-6 transition-all duration-700 delay-700 ${heroVisible ? 'opacity-100 scale-100' : 'opacity-0 scale-105'}`}>
              <Search size={18} className="text-gray-400 ml-4 mr-2" />
              <input
                type="text"
                name="career"
                className="w-full h-full px-4 outline-none border-none text-gray-700 text-base"
                placeholder="Job title, skills, or company..."
              />
              <button className="min-w-auto h-10 px-6 cursor-pointer text-sm flex items-center justify-center bg-green-300 text-white rounded-lg hover:bg-green-400 transition-all duration-300 font-medium">
                Search
              </button>
            </div>

            {/* Popular Searches */}
            <div className={`text-xs text-gray-500 transition-all duration-700 delay-900 ${heroVisible ? 'opacity-100' : 'opacity-0'}`}>
              Popular: Software Engineer, Product Manager, Data Analyst, UX Designer
            </div>
          </div>
        </div>
      </div>

      {/* Stats Section */}
      <div ref={statsRef} className="w-full bg-white py-16 flex justify-center">
        <div className="w-[80vw] mx-auto">
          <div className={`text-center mb-12 transition-all duration-700 ${statsVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'}`}>
            <h2 className="text-3xl font-bold text-gray-900 mb-3">Trusted by Job Seekers Worldwide</h2>
            <p className="text-lg text-gray-600 mx-auto">
              Join thousands of professionals who have accelerated their careers through our platform
            </p>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            {stats.map((stat, index) => {
              const IconComponent = stat.icon;
              return (
                <div 
                  key={index} 
                  className={`text-center bg-gray-50 rounded-xl p-6 border border-gray-200 hover:border-green-300 hover:shadow-md transition-all duration-500 hover:-translate-y-1 ${
                    statsVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'
                  }`}
                  style={{ transitionDelay: `${index * 100}ms` }}
                >
                  <div className="flex justify-center mb-3">
                    <div className="w-14 h-14 bg-green-300 rounded-xl flex items-center justify-center">
                      <IconComponent size={24} className="text-white" />
                    </div>
                  </div>
                  <div className="text-2xl font-bold text-gray-900 mb-1">{stat.number}</div>
                  <div className="text-gray-600 font-medium text-base">{stat.label}</div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Features Section */}
      <div ref={featuresRef} className="w-full bg-gray-50 py-16 flex justify-center">
        <div className="w-[80vw] mx-auto">
          <div className={`text-center mb-12 transition-all duration-700 ${featuresVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'}`}>
            <h2 className="text-3xl font-bold text-gray-900 mb-3">Why Professionals Choose HireHive</h2>
            <p className="text-lg text-gray-600 mx-auto">
              We've built the most efficient platform to connect talent with opportunity
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {features.map((feature, index) => {
              const IconComponent = feature.icon;
              return (
                <div 
                  key={index} 
                  className={`bg-white rounded-xl p-6 border border-gray-200 hover:border-green-300 hover:shadow-lg transition-all duration-500 hover:-translate-y-2 group ${
                    featuresVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'
                  }`}
                  style={{ transitionDelay: `${index * 150}ms` }}
                >
                  <div className="w-12 h-12 bg-green-300 rounded-lg flex items-center justify-center mb-4 group-hover:scale-110 transition-transform duration-300">
                    <IconComponent size={24} className="text-white" />
                  </div>
                  <h3 className="text-xl font-semibold text-gray-900 mb-3">{feature.title}</h3>
                  <p className="text-gray-600 leading-relaxed text-base">{feature.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Industries Section */}
      <div ref={industriesRef} className="w-full bg-white py-16 flex justify-center">
        <div className="w-[80vw] mx-auto">
          <div className={`text-center mb-12 transition-all duration-700 ${industriesVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'}`}>
            <h2 className="text-3xl font-bold text-gray-900 mb-3">Explore Opportunities Across Industries</h2>
            <p className="text-lg text-gray-600">Discover jobs in your field of expertise</p>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            {industries.map((industry, index) => {
              const IconComponent = industry.icon;
              return (
                <div 
                  key={index} 
                  className={`bg-gray-50 rounded-lg p-4 border border-gray-200 flex flex-col justify-center items-center hover:border-green-300 hover:bg-green-50 transition-all duration-500 hover:scale-105 text-center ${
                    industriesVisible ? 'opacity-100 scale-100' : 'opacity-0 scale-95'
                  }`}
                  style={{ transitionDelay: `${index * 100}ms` }}
                >
                  <div className="w-10 h-10 bg-green-300 rounded-lg flex items-center justify-center mb-3">
                    <IconComponent size={20} className="text-white" />
                  </div>
                  <h3 className="font-semibold text-gray-900 text-base mb-1">{industry.name}</h3>
                  <p className="text-green-600 font-medium text-sm">{industry.jobs} Jobs</p>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* How It Works Section */}
      <div ref={howItWorksRef} className="w-full bg-gray-50 py-16 flex justify-center">
        <div className="w-[80vw] mx-auto">
          <div className={`text-center mb-12 transition-all duration-700 ${howItWorksVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'}`}>
            <h2 className="text-3xl font-bold text-gray-900 mb-3">How HireHive Works</h2>
            <p className="text-lg text-gray-600">Get started in three simple steps</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[1, 2, 3].map((step, index) => (
              <div 
                key={index} 
                className={`text-center flex items-center justify-center flex-col p-6 bg-white rounded-xl border border-gray-200 hover:shadow-lg transition-all duration-500 hover:-translate-y-1 ${
                  howItWorksVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'
                }`}
                style={{ transitionDelay: `${index * 200}ms` }}
              >
                <div className="w-16 h-16 bg-green-300 rounded-full flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition-transform duration-300">
                  <span className="text-white text-xl font-bold">{step}</span>
                </div>
                <h3 className="text-xl font-semibold text-gray-900 mb-3">
                  {step === 1 && "Create Your Profile"}
                  {step === 2 && "Get Smart Matches"}
                  {step === 3 && "Apply & Connect"}
                </h3>
                <p className="text-gray-600 text-base leading-relaxed">
                  {step === 1 && "Build a comprehensive profile showcasing your skills, experience, and career aspirations"}
                  {step === 2 && "Our AI analyzes your profile and matches you with relevant job opportunities"}
                  {step === 3 && "Apply with one click and connect directly with hiring managers and recruiters"}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Testimonials Section */}
      <div ref={testimonialsRef} className="w-full bg-white py-16 flex justify-center">
        <div className="w-[80vw] mx-auto">
          <div className={`text-center mb-12 transition-all duration-700 ${testimonialsVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'}`}>
            <h2 className="text-3xl font-bold text-gray-900 mb-3">Success Stories</h2>
            <p className="text-lg text-gray-600">Hear from professionals who found their perfect role</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {testimonials.map((testimonial, index) => (
              <div 
                key={index} 
                className={`bg-white rounded-xl p-6 border border-gray-200 hover:shadow-lg transition-all duration-500 hover:-translate-y-1 ${
                  testimonialsVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'
                }`}
                style={{ transitionDelay: `${index * 150}ms` }}
              >
                <div className="flex justify-center mb-4">
                  {Array.from({ length: testimonial.rating }).map((_, i) => (
                    <Star key={i} size={18} className="text-yellow-400 fill-current mx-1" />
                  ))}
                </div>
                <p className="text-gray-600 text-base mb-4 italic text-center leading-relaxed">"{testimonial.content}"</p>
                <div className="flex flex-col items-center">
                  <div className="w-14 h-14 bg-green-300 rounded-full flex items-center justify-center mb-3">
                    <Users size={20} className="text-white" />
                  </div>
                  <div className="text-center">
                    <h4 className="font-semibold text-gray-900 text-lg">{testimonial.name}</h4>
                    <p className="text-gray-600 text-sm">{testimonial.role}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* CTA Section */}
      <div ref={ctaRef} className="w-full bg-gray-900 py-16 flex justify-center">
        <div className="w-[80vw] mx-auto text-center">
          <h2 className={`text-3xl font-bold text-white mb-4 transition-all duration-700 ${ctaVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'}`}>
            Ready to Advance Your Career?
          </h2>
          <p className={`text-lg text-gray-300 mb-6 mx-auto transition-all duration-700 delay-200 ${ctaVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'}`}>
            Join thousands of professionals who have transformed their careers with HireHive. 
            Your next opportunity is waiting.
          </p>
          <div className={`flex flex-col sm:flex-row gap-4 justify-center items-center transition-all duration-700 delay-300 ${ctaVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'}`}>
            <Link to="/login" className="px-8 py-3 bg-green-300 text-white font-semibold text-base rounded-lg hover:bg-green-400 transition-all duration-300 hover:scale-105">
              Create Free Account
            </Link>
            <Link to="/jobs" className="px-8 py-3 bg-transparent text-white font-semibold text-base rounded-lg border-2 border-white hover:bg-white hover:text-gray-900 transition-all duration-300 hover:scale-105">
              Browse Jobs
            </Link>
          </div>
          <p className={`text-gray-400 mt-4 text-xs transition-all duration-700 delay-500 ${ctaVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'}`}>
            No credit card required • Setup in 2 minutes
          </p>
        </div>
      </div>

      {/* Footer */}
      <footer className="w-full border-t border-gray-200 py-8 bg-white flex items-center justify-center flex-col">
        <div className="w-[95vw] mx-auto">
          <div className="flex flex-col md:flex-row justify-between items-center">
            <div className="mb-4 md:mb-0">
              <img src={Logo} alt="HireHive" className="w-28 h-auto" />
            </div>
            <div className="flex flex-wrap justify-center gap-6">
              <Link to="/" className="text-gray-600 hover:text-gray-900 transition-colors duration-300 font-medium text-sm">
                Home
              </Link>
              <Link to="/jobs" className="text-gray-600 hover:text-gray-900 transition-colors duration-300 font-medium text-sm">
                Browse Jobs
              </Link>
              <Link to="/employer" className="text-gray-600 hover:text-gray-900 transition-colors duration-300 font-medium text-sm">
                For Employers
              </Link>
              <a href="#" className="text-gray-600 hover:text-gray-900 transition-colors duration-300 font-medium text-sm">
                About Us
              </a>
              <a href="#" className="text-gray-600 hover:text-gray-900 transition-colors duration-300 font-medium text-sm">
                Contact
              </a>
            </div>
          </div>
          <div className="border-t border-gray-200 mt-6 pt-6 text-center">
            <p className="text-gray-500 text-xs">
              © {new Date().getFullYear()} HireHive. All rights reserved. 
              Building the future of career connections.
            </p>
          </div>
        </div>
      </footer>
    </>
  );
}

export default Home;