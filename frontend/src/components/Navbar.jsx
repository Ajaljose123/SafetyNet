import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Shield, LogOut, Bell, AlertTriangle, AlertOctagon } from 'lucide-react';
import { useState, useEffect } from 'react';
import api from '../services/api';

const Navbar = () => {
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const isPublicPage = ['/', '/login', '/register'].includes(location.pathname);
    const [unreadCount, setUnreadCount] = useState(0);
    const [emergencyAlerts, setEmergencyAlerts] = useState([]);
    const [hasActiveEmergency, setHasActiveEmergency] = useState(false);

    useEffect(() => {
        const fetchUnreadCount = async () => {
            if (user) {
                try {
                    const { data } = await api.get('/notifications');
                    const count = (data || []).filter(n => !n.isRead).length;
                    setUnreadCount(count);
                } catch (error) {
                    console.error('Failed to fetch notifications', error);
                }
            }
        };

        const fetchEmergencyAlerts = async () => {
            try {
                const { data } = await api.get('/alerts');
                const activeAlerts = (data || []).filter(alert => alert.status === 'Active');
                setEmergencyAlerts(activeAlerts);
                setHasActiveEmergency(activeAlerts.length > 0);
            } catch (error) {
                console.error('Failed to fetch emergency alerts', error);
            }
        };

        let notificationInterval, emergencyInterval;
        
        if (user) {
            fetchUnreadCount();
            fetchEmergencyAlerts();
            
            // Poll for new notifications every 30 seconds
            notificationInterval = setInterval(fetchUnreadCount, 30000);
            // Poll for emergency alerts every 10 seconds (more frequent for emergencies)
            emergencyInterval = setInterval(fetchEmergencyAlerts, 10000);
        }
        
        return () => {
            if (notificationInterval) clearInterval(notificationInterval);
            if (emergencyInterval) clearInterval(emergencyInterval);
        };
    }, [user]);

    const handleLogout = async () => {
        try {
            await logout();
            navigate('/');
        } catch (error) {
            console.error('Logout error:', error);
            // Still navigate even if logout fails
            navigate('/');
        }
    };

    return (
        <>
            {/* Emergency Alert Banner */}
            {hasActiveEmergency && !isPublicPage && (
                <div className="bg-red-600 text-white px-4 py-2 animate-pulse">
                    <div className="max-w-7xl mx-auto flex items-center justify-between">
                        <div className="flex items-center space-x-2">
                            <AlertOctagon className="h-5 w-5" />
                            <span className="font-bold text-sm">
                                🚨 EMERGENCY ALERT ACTIVE - {emergencyAlerts.length} Active {emergencyAlerts.length === 1 ? 'Alert' : 'Alerts'} 🚨
                            </span>
                        </div>
                        <Link 
                            to="/alerts" 
                            className="bg-white text-red-600 px-3 py-1 rounded-md text-xs font-bold hover:bg-red-50 transition-colors"
                        >
                            View Details
                        </Link>
                    </div>
                </div>
            )}
            
            <nav className={`bg-slate-800 text-white shadow-lg ${hasActiveEmergency && !isPublicPage ? 'border-b-4 border-red-600' : ''}`}>
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="flex items-center justify-between h-16">
                        <div className="flex items-center">
                            <Link to={user ? "/dashboard" : "/"} className="flex items-center space-x-2">
                                <Shield className={`h-8 w-8 ${hasActiveEmergency && !isPublicPage ? 'text-red-400 animate-pulse' : 'text-blue-400'}`} />
                                <span className="font-bold text-xl">SafetyNet</span>
                            </Link>
                        </div>

                        {user ? (
                            <div className="flex items-center space-x-4">
                                {user.role === 'citizen' && (
                                    <Link to="/report" className="bg-blue-600 hover:bg-blue-700 px-3 py-1.5 rounded-md text-sm font-medium transition-colors">
                                        Report Incident
                                    </Link>
                                )}
                                {user.role === 'admin' && (
                                    <Link to="/users" className="hover:text-blue-400 text-sm font-medium transition-colors">
                                        Manage Users
                                    </Link>
                                )}
                                <Link 
                                    to="/alerts" 
                                    className={`relative ${hasActiveEmergency ? 'text-red-400 animate-pulse' : 'text-red-400 hover:text-red-300'}`}
                                >
                                    <AlertTriangle className="h-5 w-5" />
                                    {hasActiveEmergency && (
                                        <span className="absolute -top-2 -right-2 bg-yellow-400 text-red-900 text-xs font-bold rounded-full h-5 w-5 flex items-center justify-center animate-bounce">
                                            {emergencyAlerts.length}
                                        </span>
                                    )}
                                </Link>
                                <Link to="/notifications" className="text-gray-300 hover:text-white relative">
                                    <Bell className="h-5 w-5" />
                                    {unreadCount > 0 && (
                                        <span className="absolute -top-2 -right-2 bg-red-500 text-white text-xs font-bold rounded-full h-5 w-5 flex items-center justify-center animate-pulse">
                                            {unreadCount > 9 ? '9+' : unreadCount}
                                        </span>
                                    )}
                                </Link>
                                <div className="flex items-center space-x-2 border-l border-slate-600 pl-4 ml-4">
                                    <span className="text-sm text-gray-300">
                                        {user.name} ({user.role})
                                    </span>
                                    <button
                                        onClick={handleLogout}
                                        className="p-1 text-gray-400 hover:text-white transition-colors"
                                        aria-label="Logout"
                                    >
                                        <LogOut className="h-5 w-5" />
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <div className="flex items-center space-x-4">
                                <Link to="/login" className="text-gray-300 hover:text-white font-medium">
                                    Login
                                </Link>
                                <Link to="/register" className="bg-blue-600 hover:bg-blue-700 px-4 py-2 rounded-md font-medium transition-colors">
                                    Register
                                </Link>
                            </div>
                        )}
                    </div>
                </div>
            </nav>
        </>
    );
};

export default Navbar;
