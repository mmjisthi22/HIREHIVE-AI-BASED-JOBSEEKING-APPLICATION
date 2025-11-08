import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Building2, User, Mail, Lock, Eye, EyeOff, ArrowLeft } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import Background from "../assets/background.svg";
import Logo from "../assets/logo.svg";
import "../pages/spacing-utilities.css";
import "../App.css";

function Login() {
  const [isLogin, setIsLogin] = useState(true)
  const [userType, setUserType] = useState('jobseeker')
  const [showPassword, setShowPassword] = useState(false)
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    confirmPassword: '',
    fullName: '',
  })
  const [message, setMessage] = useState({ type: '', text: '' })
  const [loading, setLoading] = useState(false)

  const auth = useAuth();
  const navigate = useNavigate()

  const handleInputChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    })
    if (message.text) setMessage({ type: '', text: '' })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    setMessage({ type: '', text: '' })

    try {
      if (isLogin) {
        console.log('🔐 Attempting login...');
        
        if (!auth.login || typeof auth.login !== 'function') {
          throw new Error('Login function not available from AuthContext');
        }

        const result = await auth.login(formData.email, formData.password)
        console.log('📨 Login response:', result);
        
        if (result.error) {
          setMessage({ type: 'error', text: result.error })
        } else {
          setMessage({ type: 'success', text: 'Login successful!' })
          setTimeout(() => {
            navigate('/profile')
          }, 1000)
        }
      } else {
        console.log('📝 Attempting registration...');
        
        // Validation
        if (formData.password !== formData.confirmPassword) {
          setMessage({ type: 'error', text: 'Passwords do not match' })
          setLoading(false)
          return
        }

        if (formData.password.length < 6) {
          setMessage({ type: 'error', text: 'Password must be at least 6 characters' })
          setLoading(false)
          return
        }

        // Email validation
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(formData.email)) {
          setMessage({ type: 'error', text: 'Please enter a valid email address' })
          setLoading(false)
          return
        }

        if (!auth.register || typeof auth.register !== 'function') {
          throw new Error('Register function not available from AuthContext');
        }

        const userData = {
          email: formData.email,
          password: formData.password,
          fullName: formData.fullName,
          userType: userType,
        }

        const result = await auth.register(userData)
        console.log('📨 Registration response:', result);
        
        if (result.error) {
          setMessage({ type: 'error', text: result.error })
        } else {
          setMessage({ 
            type: 'success', 
            text: result.message || 'Registration successful! You can now login.' 
          })
          // Reset form
          setFormData({
            email: '',
            password: '',
            confirmPassword: '',
            fullName: '',
          })
          // Switch to login mode
          setTimeout(() => setIsLogin(true), 2000)
        }
      }
    } catch (error) {
      console.error('💥 Form submission error:', error);
      setMessage({ 
        type: 'error', 
        text: error.message || 'An unexpected error occurred' 
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="w-full min-h-screen bg-gray-50 flex flex-col items-center justify-center p-4 relative">
      {/* Full Background Image */}
      <div 
        className="w-full h-full bg-cover bg-center bg-no-repeat absolute inset-0 opacity-10"
        style={{ backgroundImage: `url(${Background})` }}
      />

      {/* Back Button */}
      <Link 
        to="/" 
        className="absolute top-6 left-6 flex items-center text-gray-700 hover:text-gray-900 transition-colors duration-300 z-10 bg-white px-4 py-2 rounded-lg border border-gray-300"
      >
        <ArrowLeft size={20} className="mr-2" />
        Back to Home
      </Link>

      {/* Form Container */}
      <div className="w-full max-w-md bg-white rounded-2xl border-2 border-green-300 shadow-lg z-10">
        {/* Logo - Without Circle */}
        <div className="flex justify-center pt-8 pb-4">
          <img src={Logo} alt="HireHive" className="w-48 h-auto" />
        </div>

        {/* Form Header */}
        <div className="text-center px-8 pb-6">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            {isLogin ? 'Welcome Back' : 'Create Account'}
          </h1>
          <p className="text-gray-600 text-base">
            {isLogin ? 'Sign in to your account' : 'Join HireHive today'}
          </p>
          {isLogin && (
            <p className="text-sm text-yellow-600 mt-2">
              💡 Note: You can only be logged in on one device at a time
            </p>
          )}
        </div>

        {/* Message Display */}
        {message.text && (
          <div className={`mx-8 mb-4 p-3 rounded-lg ${
            message.type === 'error' 
              ? 'bg-red-100 text-red-700 border border-red-300' 
              : 'bg-green-100 text-green-700 border border-green-300'
          }`}>
            {message.text}
          </div>
        )}

        {/* User Type Selection */}
        {!isLogin && (
          <div className="px-8 pb-4">
            <div className="text-base text-gray-900 font-medium mb-3">I am a:</div>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setUserType('jobseeker')}
                className={`h-12 rounded-lg border-2 flex items-center justify-center transition-all duration-300 ${
                  userType === 'jobseeker' 
                    ? 'border-green-300 bg-green-50 text-green-700' 
                    : 'border-gray-300 bg-white text-gray-700 hover:border-gray-400'
                }`}
              >
                <User size={18} className="mr-2" />
                Job Seeker
              </button>
              <button
                type="button"
                onClick={() => setUserType('employer')}
                className={`h-12 rounded-lg border-2 flex items-center justify-center transition-all duration-300 ${
                  userType === 'employer' 
                    ? 'border-green-300 bg-green-50 text-green-700' 
                    : 'border-gray-300 bg-white text-gray-700 hover:border-gray-400'
                }`}
              >
                <Building2 size={18} className="mr-2" />
                Employer
              </button>
            </div>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="px-8 pb-8">
          {/* Full Name (Register only) */}
          {!isLogin && (
            <div className="mb-4">
              <label className="block text-gray-700 text-sm font-medium mb-2">
                Full Name
              </label>
              <div className="relative">
                <User size={18} className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  name="fullName"
                  value={formData.fullName}
                  onChange={handleInputChange}
                  className="w-full h-12 pl-10 pr-4 border-2 border-gray-300 rounded-lg outline-none focus:border-green-300 transition-colors duration-300"
                  placeholder="Enter your full name"
                  required={!isLogin}
                />
              </div>
            </div>
          )}

          {/* Email */}
          <div className="mb-4">
            <label className="block text-gray-700 text-sm font-medium mb-2">
              Email Address
            </label>
            <div className="relative">
              <Mail size={18} className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
              <input
                type="email"
                name="email"
                value={formData.email}
                onChange={handleInputChange}
                className="w-full h-12 pl-10 pr-4 border-2 border-gray-300 rounded-lg outline-none focus:border-green-300 transition-colors duration-300"
                placeholder="Enter your email"
                required
              />
            </div>
          </div>

          {/* Password */}
          <div className="mb-4">
            <label className="block text-gray-700 text-sm font-medium mb-2">
              Password
            </label>
            <div className="relative">
              <Lock size={18} className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
              <input
                type={showPassword ? "text" : "password"}
                name="password"
                value={formData.password}
                onChange={handleInputChange}
                className="w-full h-12 pl-10 pr-12 border-2 border-gray-300 rounded-lg outline-none focus:border-green-300 transition-colors duration-300"
                placeholder="Enter your password"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors duration-300"
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          {/* Confirm Password (Register only) */}
          {!isLogin && (
            <div className="mb-6">
              <label className="block text-gray-700 text-sm font-medium mb-2">
                Confirm Password
              </label>
              <div className="relative">
                <Lock size={18} className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
                <input
                  type={showPassword ? "text" : "password"}
                  name="confirmPassword"
                  value={formData.confirmPassword}
                  onChange={handleInputChange}
                  className="w-full h-12 pl-10 pr-4 border-2 border-gray-300 rounded-lg outline-none focus:border-green-300 transition-colors duration-300"
                  placeholder="Confirm your password"
                  required={!isLogin}
                />
              </div>
            </div>
          )}

          {/* Submit Button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full h-12 bg-green-300 text-white font-semibold rounded-lg hover:bg-green-400 transition-all duration-300 mb-4 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? 'Please wait...' : (isLogin ? 'Sign In' : 'Create Account')}
          </button>

          {/* Toggle between Login/Register */}
          <div className="text-center">
            <p className="text-gray-600 text-sm">
              {isLogin ? "Don't have an account? " : "Already have an account? "}
              <button
                type="button"
                onClick={() => {
                  setIsLogin(!isLogin)
                  setMessage({ type: '', text: '' })
                }}
                className="text-green-300 hover:text-green-400 font-semibold transition-colors duration-300"
              >
                {isLogin ? 'Sign Up' : 'Sign In'}
              </button>
            </p>
          </div>
        </form>
      </div>

      {/* Additional Info */}
      <div className="text-center mt-8 text-gray-500 text-sm max-w-md z-10">
        <p>
          By continuing, you agree to HireHive's{' '}
          <a href="#" className="text-green-300 hover:text-green-400 transition-colors duration-300">
            Terms of Service
          </a>{' '}
          and{' '}
          <a href="#" className="text-green-300 hover:text-green-400 transition-colors duration-300">
            Privacy Policy
          </a>
        </p>
      </div>
    </div>
  )
}

export default Login