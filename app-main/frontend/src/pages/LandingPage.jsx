import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { GraduationCap, Users, Calendar, ArrowRight, CheckCircle2 } from 'lucide-react';

const LandingPage = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-600 via-purple-600 to-pink-500">
      <div className="container mx-auto px-4 py-16">
        <div className="text-center mb-20 fade-in">
          <div className="flex justify-center mb-8 floating-animation">
            <div className="bg-white/20 backdrop-blur-lg rounded-full p-6 border border-white/30">
              <GraduationCap className="w-20 h-20 text-white" />
            </div>
          </div>
          <h1 className="text-5xl sm:text-6xl lg:text-7xl font-bold text-white mb-6 tracking-tight">
            Exam Seating Allocation
          </h1>
          <p className="text-xl text-white/90 max-w-3xl mx-auto mb-4">
            Intelligent seat allocation system for seamless examination management
          </p>
          <div className="flex flex-wrap justify-center gap-4 text-white/80 text-sm">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              <span>Automated Allocation</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              <span>Multi-Year Support</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              <span>Visual Classroom Layout</span>
            </div>
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-10 max-w-5xl mx-auto mb-20">
          <div 
            className="glass-card rounded-3xl p-10 cursor-pointer transform transition-all duration-300 hover:scale-105 group"
            onClick={() => navigate('/admin/login')}
            data-testid="admin-portal-card"
          >
            <div className="flex flex-col items-center text-center">
              <div className="bg-gradient-to-br from-indigo-500 to-purple-600 p-5 rounded-2xl mb-6 group-hover:scale-110 transition-transform duration-300">
                <Users className="w-14 h-14 text-white" />
              </div>
              <h2 className="text-3xl font-bold text-gray-800 mb-4">Admin Portal</h2>
              <p className="text-gray-600 mb-8 leading-relaxed">
                Upload student datasets, configure examination parameters, and manage seat allocations with ease
              </p>
              <Button 
                className="w-full bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white py-6 text-lg rounded-xl shadow-lg group-hover:shadow-xl transition-all"
                data-testid="admin-login-btn"
              >
                Access Admin Portal
                <ArrowRight className="ml-2 w-5 h-5 group-hover:translate-x-1 transition-transform" />
              </Button>
            </div>
          </div>

          <div 
            className="glass-card rounded-3xl p-10 cursor-pointer transform transition-all duration-300 hover:scale-105 group"
            onClick={() => navigate('/student/login')}
            data-testid="student-portal-card"
          >
            <div className="flex flex-col items-center text-center">
              <div className="bg-gradient-to-br from-blue-500 to-cyan-600 p-5 rounded-2xl mb-6 group-hover:scale-110 transition-transform duration-300">
                <Calendar className="w-14 h-14 text-white" />
              </div>
              <h2 className="text-3xl font-bold text-gray-800 mb-4">Student Portal</h2>
              <p className="text-gray-600 mb-8 leading-relaxed">
                View your examination schedule and exact seat location with interactive classroom visualization
              </p>
              <Button 
                className="w-full bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700 text-white py-6 text-lg rounded-xl shadow-lg group-hover:shadow-xl transition-all"
                data-testid="student-login-btn"
              >
                Check Your Seat
                <ArrowRight className="ml-2 w-5 h-5 group-hover:translate-x-1 transition-transform" />
              </Button>
            </div>
          </div>
        </div>

        <div className="grid md:grid-cols-3 gap-8 max-w-6xl mx-auto">
          <div className="text-center p-8 glass-card rounded-2xl">
            <div className="bg-gradient-to-br from-green-400 to-emerald-600 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6 shadow-lg">
              <span className="text-3xl font-bold text-white">1</span>
            </div>
            <h3 className="text-xl font-bold text-white mb-3">Upload Data</h3>
            <p className="text-white/80">Admin uploads student datasets via Excel files (supports up to 3 batches)</p>
          </div>
          <div className="text-center p-8 glass-card rounded-2xl">
            <div className="bg-gradient-to-br from-yellow-400 to-orange-500 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6 shadow-lg">
              <span className="text-3xl font-bold text-white">2</span>
            </div>
            <h3 className="text-xl font-bold text-white mb-3">Configure Exam</h3>
            <p className="text-white/80">Set date, session, rooms, benches, and subjects for the examination</p>
          </div>
          <div className="text-center p-8 glass-card rounded-2xl">
            <div className="bg-gradient-to-br from-purple-400 to-pink-600 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6 shadow-lg">
              <span className="text-3xl font-bold text-white">3</span>
            </div>
            <h3 className="text-xl font-bold text-white mb-3">Auto Allocation</h3>
            <p className="text-white/80">System intelligently allocates seats based on configured parameters</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LandingPage;