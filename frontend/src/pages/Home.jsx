import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Shield, AlertTriangle, MessageSquare, MapPin, ClipboardList, CheckCircle, Users, FileText, Bell } from 'lucide-react';
import { motion } from 'framer-motion';
import heroImage from '../assets/hero-bg.png';

const Home = () => {
    const { user } = useAuth();
    return (
        <div className="flex flex-col min-h-screen bg-gray-50 text-gray-900 overflow-x-hidden">
            {/* Hero Section */}
            <header className="relative bg-slate-900 text-white min-h-[90vh] flex items-center overflow-hidden">
                {/* Background Pattern */}
                <div className="absolute inset-0 z-0">
                    <img 
                        src={heroImage} 
                        alt="Emergency Dashboard" 
                        className="w-full h-full object-cover opacity-30 scale-110"
                    />
                    <div className="absolute inset-0 bg-gradient-to-r from-slate-900 via-slate-900/80 to-transparent"></div>
                </div>

                <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24">
                    <motion.div 
                        initial={{ opacity: 0, y: 30 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.8 }}
                        className="max-w-2xl"
                    >
                        <div className="inline-flex items-center px-4 py-2 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 mb-6 backdrop-blur-sm">
                            <Shield className="h-4 w-4 mr-2" />
                            <span className="text-sm font-semibold uppercase tracking-wider">Advanced Emergency Response System</span>
                        </div>
                        <h1 className="text-5xl md:text-7xl font-extrabold tracking-tight mb-8 leading-tight">
                            Enhancing Public <span className="text-blue-500">Safety & Security.</span>
                        </h1>
                        <p className="text-xl text-gray-300 mb-10 leading-relaxed">
                            SafetyNet is an integrated platform connecting citizens and authorities for real-time emergency reporting, incident management, and automated alerts to ensure a safer community for everyone.
                        </p>
                        <div className="flex flex-col sm:flex-row gap-4">
                            <Link 
                                to="/register" 
                                className="bg-blue-600 hover:bg-blue-700 text-white px-8 py-4 rounded-xl text-lg font-bold transition-all transform hover:scale-105 shadow-xl shadow-blue-600/20 text-center"
                            >
                                Get Started Now
                            </Link>
                            <Link 
                                to="/login" 
                                className="bg-white/10 hover:bg-white/20 text-white border border-white/30 px-8 py-4 rounded-xl text-lg font-bold transition-all backdrop-blur-md text-center"
                            >
                                Member Login
                            </Link>
                        </div>
                    </motion.div>
                </div>
                
                {/* Animated scroll down indicator */}
                <motion.div 
                    animate={{ y: [0, 10, 0] }}
                    transition={{ repeat: Infinity, duration: 2 }}
                    className="absolute bottom-10 left-1/2 -translate-x-1/2 text-gray-400 focus:outline-none"
                >
                    <div className="w-6 h-10 border-2 border-gray-400 rounded-full flex justify-center p-1">
                        <div className="w-1 h-2 bg-gray-400 rounded-full"></div>
                    </div>
                </motion.div>
            </header>

            {/* Features Section */}
            <section className="py-24 bg-white">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="text-center mb-16">
                        <h2 className="text-3xl md:text-5xl font-bold text-slate-900 mb-4">Available System Features</h2>
                        <p className="text-gray-600 max-w-2xl mx-auto mb-8">SafetyNet provides a comprehensive suite of tools designed for rapid response and efficient public safety management.</p>
                        <div className="w-24 h-1.5 bg-blue-500 mx-auto rounded-full"></div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                        <FeatureCard 
                            icon={<AlertTriangle className="h-8 w-8 text-white" />}
                            iconBg="bg-red-500"
                            title="Instant Incident Reporting"
                            description="Citizens can report emergencies in seconds with GPS location, media uploads, and real-time status tracking."
                        />
                        <FeatureCard 
                            icon={<Users className="h-8 w-8 text-white" />}
                            iconBg="bg-blue-600"
                            title="Authority Management"
                            description="Role-based dashboards for Police, Fire, and Medical departments to manage and dispatch resources."
                        />
                        <FeatureCard 
                            icon={<Shield className="h-8 w-8 text-white" />}
                            iconBg="bg-indigo-600"
                            title="Worker Assignment"
                            description="Dispatch specific workers to incidents based on proximity and expertise for optimized response times."
                        />
                        <FeatureCard 
                            icon={<FileText className="h-8 w-8 text-white" />}
                            iconBg="bg-purple-600"
                            title="AI-Powered Reports"
                            description="Advanced AI analysis of incident patterns and frequency to help in predictive safety planning."
                        />
                        <FeatureCard 
                            icon={<Bell className="h-8 w-8 text-white" />}
                            iconBg="bg-orange-500"
                            title="Real-time Notifications"
                            description="Stay updated with instant push notifications about reported incidents and critical safety alerts."
                        />
                        <FeatureCard 
                            icon={<MapPin className="h-8 w-8 text-white" />}
                            iconBg="bg-teal-600"
                            title="Nearby Help Locator"
                            description="Quickly find and contact the nearest emergency services and authority stations based on your current location."
                        />
                    </div>
                </div>
            </section>

            {/* Steps Section */}
            <section className="py-24 bg-slate-50">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
                        <div>
                            <h2 className="text-4xl font-bold text-slate-900 mb-8">Empowering Your Safety with Modern Technology</h2>
                            <p className="text-lg text-gray-600 mb-8">
                                SafetyNet bridges the gap between those in need and emergency services. Our platform ensures that every report is handled with priority and precision.
                            </p>
                            
                            <div className="space-y-6">
                                <StepItem 
                                    number="01" 
                                    title="Quick Registration" 
                                    text="Sign up as a citizen to report or as an authority to respond." 
                                />
                                <StepItem 
                                    number="02" 
                                    title="Automatic Alerts" 
                                    text="Stay informed with real-time push notifications about active threats." 
                                />
                                <StepItem 
                                    number="03" 
                                    title="Action Tracking" 
                                    text="Watch the progress of your incident from report to resolution." 
                                />
                            </div>
                        </div>
                        <div className="relative">
                            <div className="bg-blue-600 rounded-3xl p-8 text-white shadow-2xl transform rotate-3 hover:rotate-0 transition-transform duration-500">
                                <div className="flex items-center space-x-3 mb-6">
                                    <div className="w-12 h-12 rounded-full bg-white/20 flex items-center justify-center">
                                        <CheckCircle className="h-6 w-6" />
                                    </div>
                                    <div>
                                        <div className="font-bold">Incident Status</div>
                                        <div className="text-xs text-blue-100">Last updated 2 mins ago</div>
                                    </div>
                                </div>
                                <div className="space-y-4">
                                    <div className="bg-white/10 p-4 rounded-xl border border-white/20">
                                        <div className="font-semibold text-sm">Police Dispatched</div>
                                        <div className="text-xs text-blue-50">(4.5km away)</div>
                                        <div className="w-full bg-white/20 h-1.5 mt-2 rounded-full overflow-hidden">
                                            <div className="bg-white w-3/4 h-full"></div>
                                        </div>
                                    </div>
                                    <div className="bg-white/10 p-4 rounded-xl border border-white/20 opacity-60">
                                        <div className="font-semibold text-sm">Medical Response</div>
                                        <div className="text-xs">Processing...</div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* CTA Section */}
            <section className="py-20">
                <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="bg-slate-900 rounded-3xl p-12 text-center text-white relative overflow-hidden">
                        <div className="absolute top-0 right-0 -translate-y-1/2 translate-x-1/2 w-64 h-64 bg-blue-600/20 rounded-full blur-3xl"></div>
                        <div className="absolute bottom-0 left-0 translate-y-1/2 -translate-x-1/2 w-64 h-64 bg-red-600/20 rounded-full blur-3xl"></div>
                        
                        <h2 className="text-4xl font-bold mb-6 relative z-10">Join SafetyNet Today</h2>
                        <p className="text-xl text-gray-400 mb-10 max-w-2xl mx-auto relative z-10">
                            Be part of the solution. Help keep your community safe by reporting incidents and receiving critical alerts.
                        </p>
                        <div className="flex flex-col sm:flex-row justify-center gap-4 relative z-10">
                            <Link to="/register" className="bg-blue-600 hover:bg-blue-700 px-10 py-4 rounded-xl font-bold transition-all shadow-xl shadow-blue-900/40">
                                Create Citizen/Athority Account
                            </Link>
                        </div>
                    </div>
                </div>
            </section>

            {/* Small Footer */}
            <footer className="py-10 border-t border-gray-200">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row justify-between items-center bg-transparent">
                    <Link to={user ? "/dashboard" : "/"} className="flex items-center space-x-2 mb-4 md:mb-0">
                        <Shield className="h-6 w-6 text-blue-600" />
                        <span className="font-bold text-xl">SafetyNet</span>
                    </Link>
                    <div className="text-gray-500 text-sm">
                        &copy; 2026 SafetyNet Advanced Emergency Response. All rights reserved.
                    </div>
                </div>
            </footer>
        </div>
    );
};

const FeatureCard = ({ icon, title, description, iconBg }) => (
    <motion.div 
        whileHover={{ y: -10 }}
        className="p-8 rounded-2xl bg-white border border-gray-100 shadow-xl hover:shadow-2xl transition-all duration-300"
    >
        <div className={`${iconBg} w-16 h-16 rounded-xl flex items-center justify-center mb-6 shadow-lg shadow-blue-500/10`}>
            {icon}
        </div>
        <h3 className="text-xl font-bold text-slate-900 mb-3">{title}</h3>
        <p className="text-gray-600 leading-relaxed">{description}</p>
    </motion.div>
);

const StepItem = ({ number, title, text }) => (
    <div className="flex items-start space-x-4">
        <div className="text-2xl font-black text-blue-500/30 font-mono pt-1">{number}</div>
        <div>
            <h4 className="font-bold text-slate-900 mb-1">{title}</h4>
            <p className="text-gray-600">{text}</p>
        </div>
    </div>
);

export default Home;
