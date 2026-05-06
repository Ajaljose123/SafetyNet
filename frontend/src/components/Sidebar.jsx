import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
    LayoutDashboard,
    FileText,
    AlertTriangle,
    Building2,
    Users,
    UserCog,
    BarChart3,
    Settings,
    Activity,
    MapPin,
    Bell,
    UserCircle,
    Home,
    PlusCircle,
    HelpCircle,
    ChevronLeft,
    ChevronRight,
    Shield,
    BrainCircuit
} from 'lucide-react';

const Sidebar = ({ isCollapsed, setIsCollapsed }) => {
    const { user } = useAuth();
    const location = useLocation();

    if (!user) return null;

    const adminLinks = [
        { name: 'System Overview', path: '/overview', icon: Home },
        { name: 'AI Reports', path: '/ai-reports', icon: BrainCircuit },
        { name: 'Live Incident Map', path: '/dashboard', icon: LayoutDashboard },
        { name: 'Normal Incidents', path: '/dashboard?tab=normal', icon: FileText },
        { name: 'Emergency Alerts', path: '/alerts', icon: AlertTriangle },
        { name: 'Departments', path: '/departments', icon: Building2 },
        { name: 'Worker Management', path: '/users?role=authority', icon: UserCog },
        { name: 'Citizen Management', path: '/users?role=citizen', icon: Users },
    ];

    const authorityLinks = [
        { name: 'My Dashboard', path: '/dashboard', icon: LayoutDashboard },
        { name: 'AI Reports', path: '/ai-reports', icon: BrainCircuit },
        { name: 'Assigned Incidents', path: '/dashboard?tab=assigned', icon: FileText },
        { name: 'Emergency Alerts', path: '/alerts', icon: AlertTriangle },
        { name: 'Department Incidents', path: '/dashboard?tab=department', icon: Building2 },
        { name: 'Manage Workers', path: '/dashboard?tab=workers', icon: Users },
        { name: 'Reports', path: '/dashboard?tab=resolved', icon: BarChart3 },
        { name: 'Profile Settings', path: '/profile', icon: UserCircle },
    ];

    const citizenLinks = [
        { name: 'Home', path: '/dashboard', icon: Home },
        { name: 'AI Reports', path: '/ai-reports', icon: BrainCircuit },
        { name: 'Report Incident', path: '/report', icon: PlusCircle },
        { name: 'Emergency Request', path: '/alerts', icon: AlertTriangle },
        { name: 'Nearby Help', path: '/nearby-help', icon: MapPin },
        { name: 'Notifications', path: '/notifications', icon: Bell },
        { name: 'Profile', path: '/profile', icon: UserCircle },
    ];

    let links = [];
    if (user.role === 'admin') links = adminLinks;
    else if (user.role === 'authority') links = authorityLinks;
    else if (user.role === 'citizen') links = citizenLinks;

    return (
        <aside
            className={`bg-slate-900 text-slate-300 transition-all duration-300 ease-in-out flex flex-col relative ${isCollapsed ? 'w-20' : 'w-64'
                } h-full border-r border-slate-800`}
        >
            {/* Logo Area */}
            <div className="h-16 flex items-center justify-center border-b border-slate-800 px-4">
                <Shield className={`text-blue-500 shrink-0 ${isCollapsed ? 'w-8 h-8' : 'w-8 h-8 mr-3'}`} />
                {!isCollapsed && <span className="text-white font-bold text-xl tracking-wide whitespace-nowrap">SafetyNet</span>}
            </div>

            {/* Collapse Toggle */}
            <button
                onClick={() => setIsCollapsed(!isCollapsed)}
                className="absolute -right-3 top-20 bg-blue-600 text-white rounded-full p-1 shadow-lg hover:bg-blue-700 focus:outline-none transition-transform hover:scale-110 z-50"
            >
                {isCollapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
            </button>

            {/* Navigation Links */}
            <nav className="flex-1 overflow-y-auto py-6 space-y-1 custom-scrollbar">
                {links.map((link, index) => {
                    const currentPath = location.pathname + location.search;
                    const isActive = link.path !== '#' && (
                        currentPath === link.path ||
                        (location.pathname === link.path && !link.path.includes('?') && location.search === '')
                    );
                    const Icon = link.icon;
                    return (
                        <Link
                            key={index}
                            to={link.path}
                            title={isCollapsed ? link.name : ""}
                            className={`flex items-center px-4 py-3 mx-2 rounded-lg transition-all duration-200 group ${isActive
                                ? 'bg-blue-600/10 text-blue-400 font-medium'
                                : 'hover:bg-slate-800 hover:text-white'
                                }`}
                        >
                            <Icon className={`shrink-0 ${isActive ? 'text-blue-500' : 'text-slate-400 group-hover:text-blue-400'} ${isCollapsed ? 'w-6 h-6 mx-auto' : 'w-5 h-5 mr-3'}`} />
                            {!isCollapsed && (
                                <span className="truncate">{link.name}</span>
                            )}
                            {isActive && !isCollapsed && (
                                <div className="absolute left-0 w-1 h-8 bg-blue-500 rounded-r-full" />
                            )}
                        </Link>
                    );
                })}
            </nav>

            {/* Bottom Section */}
            {!isCollapsed && (
                <div className="p-4 border-t border-slate-800 text-xs text-slate-500 text-center">
                    SafetyNet © 2026
                </div>
            )}
        </aside>
    );
};

export default Sidebar;
