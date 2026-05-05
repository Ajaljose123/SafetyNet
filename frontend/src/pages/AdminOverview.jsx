import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { 
    Users, 
    Shield, 
    Activity, 
    CheckCircle, 
    Clock, 
    AlertTriangle,
    ArrowUpRight,
    TrendingUp,
    Bell,
    ArrowRight
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';

const AdminOverview = () => {
    const { user } = useAuth();
    const [stats, setStats] = useState({
        totalUsers: 0,
        totalAuthorities: 0,
        activeCases: 0,
        resolvedCases: 0,
        pendingReports: 0,
        recentIncidents: []
    });
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchStats = async () => {
            try {
                // Fetch all users to count citizens and authorities
                const { data: users } = await api.get('/users');
                const citizens = users.filter(u => u.role === 'citizen').length;
                const authorities = users.filter(u => u.role === 'authority').length;

                // Fetch all incidents
                const { data: incidents } = await api.get('/incidents');
                const active = incidents.filter(i => ['Assigned', 'In Progress', 'Visit Place', 'Report Submitted'].includes(i.status)).length;
                const resolved = incidents.filter(i => i.status === 'Resolved').length;
                const pending = incidents.filter(i => i.status === 'Reported').length;

                setStats({
                    totalUsers: citizens,
                    totalAuthorities: authorities,
                    activeCases: active,
                    resolvedCases: resolved,
                    pendingReports: pending,
                    recentIncidents: incidents.slice(0, 5) // Last 5 incidents
                });
            } catch (error) {
                console.error('Failed to fetch stats:', error);
            } finally {
                setLoading(false);
            }
        };

        fetchStats();
    }, []);

    const container = {
        hidden: { opacity: 0 },
        show: {
            opacity: 1,
            transition: {
                staggerChildren: 0.1
            }
        }
    };

    const item = {
        hidden: { y: 20, opacity: 0 },
        show: { y: 0, opacity: 1 }
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center h-full">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
            </div>
        );
    }

    return (
        <motion.div 
            variants={container}
            initial="hidden"
            animate="show"
            className="space-y-8"
        >
            {/* Hero Section */}
            <header className="relative p-8 rounded-3xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white overflow-hidden shadow-2xl shadow-blue-500/20">
                <div className="relative z-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                    <div>
                        <h1 className="text-3xl font-black mb-2 tracking-tight">System Introduction & Status</h1>
                        <p className="text-blue-100 max-w-xl text-lg opacity-90 leading-relaxed">
                            Welcome back, {user.name}. You are currently overseeing the SafetyNet Incident Management System. 
                            Monitor real-time activities and manage system stakeholders.
                        </p>
                    </div>
                    
                </div>
                {/* Decorative circles */}
                <div className="absolute -top-12 -right-12 w-64 h-64 bg-white/10 rounded-full blur-3xl"></div>
                <div className="absolute -bottom-8 left-1/4 w-32 h-32 bg-blue-400/20 rounded-full blur-2xl"></div>
            </header>

            {/* Quick Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {[
                    { label: 'Registered Citizens', value: stats.totalUsers, icon: Users, color: 'blue', trend: '+12%' },
                    { label: 'Verified Authorities', value: stats.totalAuthorities, icon: Shield, color: 'indigo', trend: '+2' },
                    { label: 'Active Investigations', value: stats.activeCases, icon: Activity, color: 'orange', trend: 'Live' },
                    { label: 'Success Resolutions', value: stats.resolvedCases, icon: CheckCircle, color: 'green', trend: '98%' },
                ].map((stat, i) => (
                    <motion.div 
                        key={i}
                        variants={item}
                        className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 hover:shadow-xl transition-all group"
                    >
                        <div className="flex justify-between items-start mb-4">
                            <div className={`p-3 rounded-xl bg-${stat.color}-50 text-${stat.color}-600 group-hover:scale-110 transition-transform`}>
                                <stat.icon className="w-6 h-6" />
                            </div>
                            <span className={`text-[10px] font-bold px-2 py-1 rounded-md bg-${stat.color}-50 text-${stat.color}-600 uppercase tracking-wider`}>
                                {stat.trend}
                            </span>
                        </div>
                        <h3 className="text-sm font-bold text-slate-500 uppercase tracking-widest mb-1">{stat.label}</h3>
                        <div className="flex items-baseline gap-2">
                            <span className="text-3xl font-black text-slate-900">{stat.value}</span>
                            {stat.label === 'Success Resolutions' && <TrendingUp className="w-4 h-4 text-green-500" />}
                        </div>
                    </motion.div>
                ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Recent Activity */}
                <motion.div variants={item} className="lg:col-span-2 bg-white rounded-3xl shadow-sm border border-slate-100 overflow-hidden">
                    <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                        <div>
                            <h2 className="text-xl font-black text-slate-900">Recent Incidents</h2>
                            <p className="text-xs text-slate-500 font-bold uppercase tracking-wider mt-1">Real-time status updates</p>
                        </div>
                        <Link to="/dashboard" className="text-blue-600 hover:text-blue-700 font-bold text-sm flex items-center gap-1 group">
                            Full Dashboard
                            <ArrowUpRight className="w-4 h-4 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                        </Link>
                    </div>
                    <div className="divide-y divide-slate-100">
                        {stats.recentIncidents.map((incident) => (
                            <div key={incident._id} className="p-5 hover:bg-slate-50 transition-colors flex items-center justify-between group">
                                <div className="flex items-center gap-4">
                                    <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${
                                        incident.isEmergency ? 'bg-red-50 text-red-600' : 'bg-blue-50 text-blue-600'
                                    }`}>
                                        {incident.isEmergency ? <AlertTriangle className="w-6 h-6" /> : <Clock className="w-6 h-6" />}
                                    </div>
                                    <div>
                                        <h4 className="font-bold text-slate-900 line-clamp-1">{incident.description}</h4>
                                        <div className="flex items-center gap-2 mt-1">
                                            <span className="text-xs font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-600 uppercase tracking-wider">{incident.type}</span>
                                            <span className="text-[10px] text-slate-400 font-medium">{new Date(incident.createdAt).toLocaleDateString()}</span>
                                        </div>
                                    </div>
                                </div>
                                <div className="flex items-center gap-3">
                                    <span className={`text-[10px] font-black px-2.5 py-1 rounded-full uppercase tracking-tighter border ${
                                        incident.status === 'Resolved' ? 'bg-green-50 text-green-700 border-green-100' :
                                        incident.status === 'In Progress' ? 'bg-blue-50 text-blue-700 border-blue-100' :
                                        'bg-orange-50 text-orange-700 border-orange-100'
                                    }`}>
                                        {incident.status}
                                    </span>
                                    <Link to={`/incident/${incident._id}/workflow`} className="p-2 rounded-lg hover:bg-white hover:shadow-md transition-all text-slate-400 hover:text-blue-600">
                                        <ArrowRight className="w-5 h-5" />
                                    </Link>
                                </div>
                            </div>
                        ))}
                    </div>
                </motion.div>

                {/* System Actions & Health */}
                <motion.div variants={item} className="space-y-8">
                    <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100">
                        <h3 className="text-lg font-black text-slate-900 mb-6 flex items-center gap-2">
                            <Shield className="w-5 h-5 text-blue-600" />
                            Administrative Actions
                        </h3>
                        <div className="space-y-3">
                            <Link to="/users" className="w-full p-4 rounded-2xl bg-slate-50 hover:bg-blue-50 hover:border-blue-200 border border-transparent transition-all flex items-center justify-between group">
                                <div className="flex items-center gap-3">
                                    <div className="p-2 bg-white rounded-lg shadow-sm text-blue-600">
                                        <Users className="w-4 h-4" />
                                    </div>
                                    <span className="font-bold text-slate-700">Verify Users</span>
                                </div>
                                <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-blue-500 transition-colors" />
                            </Link>
                            <Link to="/users?role=authority" className="w-full p-4 rounded-2xl bg-slate-50 hover:bg-indigo-50 hover:border-indigo-200 border border-transparent transition-all flex items-center justify-between group">
                                <div className="flex items-center gap-3">
                                    <div className="p-2 bg-white rounded-lg shadow-sm text-indigo-600">
                                        <Shield className="w-4 h-4" />
                                    </div>
                                    <span className="font-bold text-slate-700">Manage Departments</span>
                                </div>
                                <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-indigo-500 transition-colors" />
                            </Link>
                        </div>
                    </div>

                    <div className="bg-gradient-to-br from-slate-900 to-slate-800 p-8 rounded-3xl text-white shadow-xl">
                        <div className="flex items-center gap-3 mb-6">
                            <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></div>
                            <span className="text-xs font-bold uppercase tracking-widest text-slate-400">System Health</span>
                        </div>
                        <div className="space-y-6">
                            <div>
                                <div className="flex justify-between text-xs font-bold uppercase tracking-wider mb-2">
                                    <span>Server Load</span>
                                    <span className="text-blue-400">Normal (12%)</span>
                                </div>
                                <div className="h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
                                    <div className="h-full bg-blue-500 w-[12%] rounded-full shadow-[0_0_8px_rgba(59,130,246,0.5)]"></div>
                                </div>
                            </div>
                            <div>
                                <div className="flex justify-between text-xs font-bold uppercase tracking-wider mb-2">
                                    <span>Incident Response</span>
                                    <span className="text-green-400">Excellent (8min)</span>
                                </div>
                                <div className="h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
                                    <div className="h-full bg-green-500 w-[94%] rounded-full shadow-[0_0_8px_rgba(34,197,94,0.5)]"></div>
                                </div>
                            </div>
                        </div>
                    </div>
                </motion.div>
            </div>
        </motion.div>
    );
};

export default AdminOverview;
