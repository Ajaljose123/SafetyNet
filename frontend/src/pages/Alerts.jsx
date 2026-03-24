import { useState, useEffect } from 'react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Link } from 'react-router-dom';
import { AlertOctagon, CheckCircle2, Shield, Users, MapPin, Phone, Clock, Check, AlertCircle, FileText, ArrowRight, Briefcase, UserCircle, AlertTriangle, Activity } from 'lucide-react';
import { toast } from 'react-toastify';

const Alerts = () => {
    const { user } = useAuth();
    const [alerts, setAlerts] = useState([]);

    const [countdowns, setCountdowns] = useState({});
    const [acceptedIncidents, setAcceptedIncidents] = useState({});
    const [locationDetails, setLocationDetails] = useState({});
    const [incidentStatuses, setIncidentStatuses] = useState({});

    const fetchAlerts = async () => {
        try {
            const { data } = await api.get('/alerts');
            
            // Filter out resolved and revoked alerts - only show active ones
            const activeAlerts = data.filter(alert => alert.status === 'Active');
            
            // Sort: Active alerts first, then by creation date (newest first)
            const sortedAlerts = activeAlerts.sort((a, b) => {
                // Priority 1: Active status comes first
                if (a.status === 'Active' && b.status !== 'Active') return -1;
                if (a.status !== 'Active' && b.status === 'Active') return 1;
                // Priority 2: Newer alerts come first
                return new Date(b.createdAt) - new Date(a.createdAt);
            });
            setAlerts(sortedAlerts);
            
            // Fetch location details for each alert
            sortedAlerts.forEach(async (alert) => {
                if (alert.location && alert.location.lat && alert.location.lng && !locationDetails[alert._id]) {
                    try {
                        const response = await fetch(
                            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${alert.location.lat}&lon=${alert.location.lng}&zoom=18&addressdetails=1`,
                            { headers: { 'User-Agent': 'SafetyNet-App/1.0' } }
                        );
                        const locationData = await response.json();
                        if (locationData && locationData.display_name) {
                            setLocationDetails(prev => ({
                                ...prev,
                                [alert._id]: locationData.display_name
                            }));
                        }
                    } catch (error) {
                        console.error('Error fetching location details:', error);
                    }
                }
            });
            
            // Fetch incident statuses for accepted alerts
            sortedAlerts.forEach(async (alert) => {
                const acceptedAssignment = alert.assignedAuthorities?.find(a => a.accepted);
                if (acceptedAssignment && alert._id) {
                    try {
                        // Get incidents and find the one related to this alert
                        const { data: incidentsData } = await api.get('/incidents');
                        const relatedIncident = incidentsData.find(inc => inc.emergencyAlertId === alert._id);
                        
                        if (relatedIncident) {
                            setIncidentStatuses(prev => ({
                                ...prev,
                                [alert._id]: {
                                    status: relatedIncident.status,
                                    updatedAt: relatedIncident.updatedAt
                                }
                            }));
                        }
                    } catch (error) {
                        console.error('Error fetching incident status:', error);
                    }
                }
            });
        } catch (error) {
            console.error('Error fetching alerts:', error);
            toast.error(error.response?.data?.message || 'Failed to load alerts');
        }
    };

    useEffect(() => {
        const load = async () => {
            await fetchAlerts();
        };
        load();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Countdown timer effect
    useEffect(() => {
        const updateCountdowns = () => {
            const newCountdowns = {};
            alerts.forEach(alert => {
                if (alert.assignedAuthorities) {
                    alert.assignedAuthorities.forEach((assignment, index) => {
                        if (!assignment.accepted && assignment.responseDeadline) {
                            const deadline = new Date(assignment.responseDeadline);
                            const now = new Date();
                            const diff = deadline - now;
                            
                            if (diff > 0) {
                                const minutes = Math.floor(diff / 60000);
                                const seconds = Math.floor((diff % 60000) / 1000);
                                newCountdowns[`${alert._id}-${index}`] = {
                                    minutes,
                                    seconds,
                                    totalMs: diff,
                                    expired: false
                                };
                            } else {
                                newCountdowns[`${alert._id}-${index}`] = {
                                    minutes: 0,
                                    seconds: 0,
                                    totalMs: 0,
                                    expired: true
                                };
                            }
                        }
                    });
                }
            });
            setCountdowns(newCountdowns);
        };

        updateCountdowns();
        const interval = setInterval(updateCountdowns, 1000);
        return () => clearInterval(interval);
    }, [alerts]);

    const acceptAlert = async (alertId) => {
        try {
            const { data } = await api.put(`/alerts/${alertId}/accept`);
            
            // Store the created incident info
            if (data.incident) {
                setAcceptedIncidents(prev => ({
                    ...prev,
                    [alertId]: data.incident
                }));
            }
            
            toast.success(data.message || 'You have accepted the emergency alert. Please respond immediately!');
            fetchAlerts();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to accept alert');
        }
    };

    const updateStatus = async (id, status) => {
        try {
            await api.put(`/alerts/${id}/status`, { status });
            toast.success('Alert updated');
            fetchAlerts();
        } catch {
            toast.error('Failed to update alert');
        }
    };

    const getCurrentUserAssignment = (alert) => {
        return alert.assignedAuthorities?.find(
            a => a.authority?._id === user?._id || a.authority === user?._id
        );
    };

    const formatTimeRemaining = (countdown) => {
        if (!countdown) return '';
        if (countdown.expired) return 'Expired';
        return `${countdown.minutes}:${countdown.seconds.toString().padStart(2, '0')}`;
    };

    // Status colors similar to incidents
    const statusColors = {
        'Reported': 'bg-red-100 text-red-800',
        'Assigned': 'bg-orange-100 text-orange-800',
        'In Progress': 'bg-yellow-100 text-yellow-800',
        'Visit Place': 'bg-purple-100 text-purple-800',
        'Report Submitted': 'bg-blue-100 text-blue-800',
        'Resolved': 'bg-green-100 text-green-800',
        'Active': 'bg-red-100 text-red-800',
        'Revoked': 'bg-gray-100 text-gray-800'
    };

    return (
        <div className="space-y-8">
            <div>
                <h3 className="text-xl font-bold text-gray-900 mb-4">Active Emergency Alerts</h3>
                {/* Grid layout like incidents */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {alerts.map((alert) => {
                        const userAssignment = getCurrentUserAssignment(alert);
                        const isAssigned = !!userAssignment;
                        const isAccepted = userAssignment?.accepted;
                        const assignmentIndex = alert.assignedAuthorities?.findIndex(
                            a => a.authority?._id === user?._id || a.authority === user?._id
                        );
                        const countdownKey = `${alert._id}-${assignmentIndex}`;
                        const countdown = countdowns[countdownKey];
                        const createdIncident = acceptedIncidents[alert._id];
                        
                        return (
                            <div 
                                key={alert._id} 
                                className={`bg-white rounded-lg shadow-md hover:shadow-lg transition-transform transform hover:-translate-y-1 cursor-pointer overflow-hidden border-2 ${alert.status === 'Active' ? 'border-red-300 hover:border-red-400' : 'border-gray-200 hover:border-gray-300'}`}
                            >
                                <div className="p-6">
                                    {/* Header with type and status */}
                                    <div className="flex justify-between items-start mb-4">
                                        <div className="flex flex-col gap-1">
                                            <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-red-100 text-red-800">
                                                <AlertTriangle className="w-3 h-3 mr-1" />
                                                {alert.type}
                                            </span>
                                            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-orange-100 text-orange-800">
                                                Emergency Alert
                                            </span>
                                        </div>
                                        <div className="flex flex-col items-end gap-1">
                                            <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${statusColors[alert.status] || 'bg-gray-100 text-gray-800'}`}>
                                                {alert.status}
                                            </span>
                                            {alert.status === 'Active' && (
                                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold bg-red-500 text-white animate-pulse">
                                                    PRIORITY
                                                </span>
                                            )}
                                            {isAccepted && (
                                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-green-200 text-green-800">
                                                    <Check className="w-3 h-3 mr-1" />
                                                    Accepted
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                    
                                    {/* Description */}
                                    <p className="text-gray-700 mb-4 line-clamp-3">{alert.description}</p>
                                    
                                    {/* Location and Reporter */}
                                    <div className="space-y-2 text-sm text-gray-500 mb-4">
                                        <div className="flex items-start gap-2">
                                            <MapPin className="h-4 w-4 mr-2 mt-0.5 text-red-500 flex-shrink-0" />
                                            <div>
                                                <div className="text-gray-700 font-medium">
                                                    Lat: {alert.location.lat.toFixed(4)}, Lng: {alert.location.lng.toFixed(4)}
                                                </div>
                                                {locationDetails[alert._id] && (
                                                    <div className="text-xs text-gray-600 mt-1">
                                                        {locationDetails[alert._id]}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                        <div className="flex items-center">
                                            <UserCircle className="h-4 w-4 mr-2" />
                                            <span className="text-gray-600">Reporter:</span>
                                            <span className="ml-1 font-medium text-gray-800">{alert.sender?.name || 'Unknown'}</span>
                                        </div>
                                        <div className="flex items-center">
                                            <Clock className="h-4 w-4 mr-2 text-red-500" />
                                            <span className="px-2 py-0.5 bg-red-100 text-red-800 rounded text-xs font-medium">
                                                {new Date(alert.createdAt).toLocaleString()}
                                            </span>
                                        </div>
                                    </div>
                                    
                                    {/* Assigned Authorities */}
                                    {alert.assignedAuthorities && alert.assignedAuthorities.length > 0 && (
                                        <div className="border-t border-gray-200 pt-4 mt-4">
                                            <h5 className="text-xs font-semibold text-gray-600 uppercase tracking-wider mb-2">
                                                Assigned Authorities
                                            </h5>
                                            <div className="space-y-2">
                                                {alert.assignedAuthorities.map((assignment, idx) => {
                                                    
                                                    return (
                                                        <div key={idx} className={`flex items-center justify-between p-2 rounded ${assignment.accepted ? 'bg-green-50' : 'bg-gray-50'}`}>
                                                            <div className="flex items-center gap-2">
                                                                <Shield className={`w-4 h-4 ${assignment.department === 'Police' ? 'text-blue-600' : 'text-green-600'}`} />
                                                                <div>
                                                                    <p className="text-sm font-medium text-gray-800">{assignment.department}</p>
                                                                    {assignment.authority && (
                                                                        <p className="text-xs text-gray-600">{assignment.authority.name}</p>
                                                                    )}
                                                                </div>
                                                            </div>
                                                            <div>
                                                                {assignment.accepted ? (
                                                                    <span className="text-xs px-2 py-0.5 rounded-full bg-green-200 text-green-800">
                                                                        Accepted
                                                                    </span>
                                                                ) : (
                                                                    <span className="text-xs px-2 py-0.5 rounded-full bg-yellow-200 text-yellow-800">
                                                                        Pending
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    )}
                                    
                                    {/* Investigation Status */}
                                    {incidentStatuses[alert._id] && (
                                        <div className="border-t border-gray-200 pt-4 mt-4">
                                            <h5 className="text-xs font-semibold text-gray-600 uppercase tracking-wider mb-3 flex items-center gap-2">
                                                <Activity className="w-4 h-4" />
                                                Investigation Status
                                            </h5>
                                            <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-lg p-3">
                                                <div className="flex items-center justify-between mb-2">
                                                    <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${statusColors[incidentStatuses[alert._id].status]}`}>
                                                        <Activity className="w-3 h-3 mr-1" />
                                                        {incidentStatuses[alert._id].status}
                                                    </span>
                                                    {incidentStatuses[alert._id].updatedAt && (
                                                        <span className="text-xs text-gray-600 flex items-center gap-1">
                                                            <Clock className="w-3 h-3" />
                                                            Updated {new Date(incidentStatuses[alert._id].updatedAt).toLocaleString()}
                                                        </span>
                                                    )}
                                                </div>
                                                
                                                {/* Progress indicator */}
                                                <div className="mt-2">
                                                    <div className="flex items-center justify-between text-xs text-gray-600 mb-1">
                                                        <span>Progress</span>
                                                        <span className="font-medium">
                                                            {[
                                                                'Reported',
                                                                'Assigned',
                                                                'In Progress',
                                                                'Visit Place',
                                                                'Report Submitted',
                                                                'Resolved'
                                                            ].indexOf(incidentStatuses[alert._id].status) + 1}/6
                                                        </span>
                                                    </div>
                                                    <div className="w-full bg-gray-200 rounded-full h-2">
                                                        <div 
                                                            className="bg-gradient-to-r from-blue-500 to-indigo-600 h-2 rounded-full transition-all duration-500"
                                                            style={{ 
                                                                width: `${Math.min((( [
                                                                    'Reported',
                                                                    'Assigned',
                                                                    'In Progress',
                                                                    'Visit Place',
                                                                    'Report Submitted',
                                                                    'Resolved'
                                                                ].indexOf(incidentStatuses[alert._id].status) + 1) / 6) * 100, 100)}%` 
                                                            }}
                                                        ></div>
                                                    </div>
                                                </div>
                                                
                                                {/* Status-specific icons and messages */}
                                                {incidentStatuses[alert._id].status === 'In Progress' && (
                                                    <div className="mt-2 flex items-center gap-2 text-xs text-yellow-800 bg-yellow-50 p-2 rounded">
                                                        <AlertTriangle className="w-3 h-3" />
                                                        <span>Authority is actively investigating</span>
                                                    </div>
                                                )}
                                                
                                                {incidentStatuses[alert._id].status === 'Visit Place' && (
                                                    <div className="mt-2 flex items-center gap-2 text-xs text-purple-800 bg-purple-50 p-2 rounded">
                                                        <MapPin className="w-3 h-3" />
                                                        <span>Authority at the incident location</span>
                                                    </div>
                                                )}
                                                
                                                {incidentStatuses[alert._id].status === 'Report Submitted' && (
                                                    <div className="mt-2 flex items-center gap-2 text-xs text-blue-800 bg-blue-50 p-2 rounded">
                                                        <FileText className="w-3 h-3" />
                                                        <span>Final report submitted, awaiting resolution</span>
                                                    </div>
                                                )}
                                                
                                                {incidentStatuses[alert._id].status === 'Resolved' && (
                                                    <div className="mt-2 flex items-center gap-2 text-xs text-green-800 bg-green-50 p-2 rounded">
                                                        <CheckCircle2 className="w-3 h-3" />
                                                        <span>Incident successfully resolved</span>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    )}
                                    
                                    {/* Action Section */}
                                    <div className="border-t border-gray-200 pt-4 mt-4">
                                        {isAssigned && alert.status === 'Active' && !isAccepted && countdown && !countdown.expired && (
                                            <div className="mb-3">
                                                <div className="flex items-center justify-between mb-2">
                                                    <span className="text-xs font-semibold text-red-600 uppercase">
                                                        Time to Accept
                                                    </span>
                                                    <span className={`text-lg font-black font-mono ${countdown.totalMs < 120000 ? 'text-red-600 animate-pulse' : 'text-red-700'}`}>
                                                        {formatTimeRemaining(countdown)}
                                                    </span>
                                                </div>
                                                <button
                                                    onClick={() => acceptAlert(alert._id)}
                                                    className="w-full bg-green-600 hover:bg-green-700 text-white font-bold py-2 px-4 rounded-lg transition-colors flex items-center justify-center gap-2"
                                                >
                                                    <Check className="w-4 h-4" />
                                                    Accept Emergency
                                                </button>
                                            </div>
                                        )}
                                        
                                        {isAccepted && createdIncident && (
                                            <Link
                                                to={`/incident/${createdIncident._id}/workflow`}
                                                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded-lg transition-colors flex items-center justify-center gap-2"
                                            >
                                                <Briefcase className="w-4 h-4" />
                                                Go to Workflow
                                                <ArrowRight className="w-4 h-4" />
                                            </Link>
                                        )}
                                        
                                        {/* Only Admin can mark alert as resolved */}
                                        {user.role === 'admin' && alert.status === 'Active' && (
                                            <button
                                                onClick={() => updateStatus(alert._id, 'Resolved')}
                                                className="w-full mt-2 bg-green-100 hover:bg-green-200 text-green-700 font-semibold py-2 px-4 rounded-lg transition-colors flex items-center justify-center gap-2"
                                            >
                                                <CheckCircle2 className="w-4 h-4" />
                                                Mark Resolved
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
                {alerts.length === 0 && (
                    <div className="text-center py-12 bg-white rounded-lg border border-gray-200">
                        <AlertTriangle className="mx-auto h-12 w-12 text-gray-300 mb-3" />
                        <p className="text-gray-500">No emergency alerts at this time.</p>
                    </div>
                )}
            </div>
        </div>
    );
};

export default Alerts;
