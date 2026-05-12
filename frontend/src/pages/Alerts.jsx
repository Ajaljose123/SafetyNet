import { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Link } from 'react-router-dom';
import { AlertOctagon, CheckCircle2, Shield, Users, MapPin, Phone, Clock, Check, AlertCircle, FileText, ArrowRight, Briefcase, UserCircle, AlertTriangle, Activity, Trash2 } from 'lucide-react';
import { toast } from 'react-toastify';

const Alerts = () => {
    const { user } = useAuth();
    const location = useLocation();
    const [alerts, setAlerts] = useState([]);
    const [resolvedAlerts, setResolvedAlerts] = useState([]);
    const [highlightedAlertId, setHighlightedAlertId] = useState(null);

    const [countdowns, setCountdowns] = useState({});
    const [acceptedIncidents, setAcceptedIncidents] = useState({});
    const [locationDetails, setLocationDetails] = useState({});
    const [incidentStatuses, setIncidentStatuses] = useState({});
    const [reviewedAlerts, setReviewedAlerts] = useState({});

    const fetchAlerts = async () => {
        try {
            const { data } = await api.get('/alerts');

            // Filter: separate active and resolved alerts
            const activeAlerts = data.filter(alert => alert.status === 'Active');
            const resolved = data.filter(alert => alert.status === 'Resolved');

            // Sort: newer alerts come first
            const sortFn = (a, b) => new Date(b.createdAt) - new Date(a.createdAt);

            setAlerts(activeAlerts.sort(sortFn));
            setResolvedAlerts(resolved.sort(sortFn));

            // Fetch location details for each alert
            data.forEach(async (alert) => {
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

            // Fetch incident statuses for accepted alerts (efficiency: fetch all once)
            try {
                const { data: incidentsData } = await api.get('/incidents');
                const statuses = {};
                data.forEach(alert => {
                    // Find incidents related to this alert
                    const relatedIncidents = incidentsData.filter(inc => inc.emergencyAlertId === alert._id);

                    if (relatedIncidents.length > 0) {
                        let incidentToShow;

                        if (user?.role === 'authority') {
                            // For authority, prioritize THEIR assigned incident
                            incidentToShow = relatedIncidents.find(inc =>
                                (inc.assignedAuthority?._id || inc.assignedAuthority) === user._id
                            );
                        }

                        // Fallback to the first incident for admins/citizens or if no specific assignment found
                        if (!incidentToShow) {
                            incidentToShow = relatedIncidents[0];
                        }

                        if (incidentToShow) {
                            statuses[alert._id] = {
                                status: incidentToShow.status,
                                updatedAt: incidentToShow.updatedAt,
                                _id: incidentToShow._id,
                                authorityReport: incidentToShow.authorityReport,
                                finalResolutionReport: incidentToShow.finalResolutionReport,
                                targetDepartment: incidentToShow.targetDepartment
                            };
                        }
                    }
                });
                setIncidentStatuses(statuses);
            } catch (error) {
                console.error('Error fetching incident status:', error);
            }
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
        
        const params = new URLSearchParams(location.search);
        setHighlightedAlertId(params.get('alertId'));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [location.search]);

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

    const deleteAlert = async (alertId) => {
        if (!window.confirm('Are you sure you want to delete this alert and all related incidents? This action cannot be undone.')) {
            return;
        }

        try {
            await api.delete(`/alerts/${alertId}`);
            toast.success('Alert deleted successfully');
            fetchAlerts();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to delete alert');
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

    const renderAlertTile = (alert) => {
        const userAssignment = getCurrentUserAssignment(alert);
        const isAssigned = !!userAssignment;
        const isAccepted = userAssignment?.accepted;
        const assignmentIndex = alert.assignedAuthorities?.findIndex(
            a => a.authority?._id === user?._id || a.authority === user?._id
        );
        const countdownKey = `${alert._id}-${assignmentIndex}`;
        const countdown = countdowns[countdownKey];

        // NEW: Check if anyone else in the same department has already accepted
        const isDeptTaken = alert.assignedAuthorities?.some(
            a => a.department === userAssignment?.department && a.accepted === true
        );

        // Find the incident for this alert. Prioritize the one just accepted, then the one from our status map.
        const createdIncident = acceptedIncidents[alert._id] || (incidentStatuses[alert._id] ? { _id: incidentStatuses[alert._id]._id } : null);
        const isResolvedStatus = incidentStatuses[alert._id]?.status === 'Resolved';

        return (
            <div
                key={alert._id}
                id={`alert-${alert._id}`}
                className={`bg-white rounded-lg shadow-md hover:shadow-lg transition-all transform hover:-translate-y-1 cursor-pointer overflow-hidden border-2 
                    ${highlightedAlertId === alert._id ? 'ring-4 ring-indigo-500 border-indigo-500 scale-105 z-10 shadow-2xl' : (alert.status === 'Active' ? 'border-red-300 hover:border-red-400' : 'border-green-200 opacity-90')}`}
            >
                <div className="p-6">
                    {/* Header with type and status */}
                    <div className="flex justify-between items-start mb-4">
                        <div className="flex flex-col gap-1">
                            <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${alert.status === 'Active' ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'}`}>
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
                    <p className="text-gray-700 mb-4 line-clamp-3 font-medium">{alert.description}</p>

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
                                                width: `${Math.min((([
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
                                        <span>Final report submitted, awaiting evaluation</span>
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
                    {alert.status === 'Active' && (
                        <div className="border-t border-gray-200 pt-4 mt-4">
                            {isAssigned && !isAccepted && !isDeptTaken && countdown && !countdown.expired && (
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
                                    className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded-lg transition-colors flex items-center justify-center gap-2 mb-3"
                                >
                                    <Briefcase className="w-4 h-4" />
                                    Go to Workflow
                                    <ArrowRight className="w-4 h-4" />
                                </Link>
                            )}

                            {/* Admin Report Review Section */}
                            {user.role === 'admin' && incidentStatuses[alert._id] && (incidentStatuses[alert._id].status === 'Report Submitted' || incidentStatuses[alert._id].status === 'Resolved') && (
                                <div className="mb-4 bg-slate-50 border border-slate-200 rounded-lg p-3">
                                    <h6 className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2 flex items-center gap-1">
                                        <FileText className="w-3 h-3" />
                                        Authority Report Review
                                    </h6>
                                    
                                    {incidentStatuses[alert._id].authorityReport?.summary ? (
                                        <div className="space-y-2">
                                            <div>
                                                <p className="text-[11px] font-semibold text-slate-700">Summary:</p>
                                                <p className="text-xs text-slate-600 line-clamp-2">{incidentStatuses[alert._id].authorityReport.summary}</p>
                                            </div>
                                            {incidentStatuses[alert._id].authorityReport.document && (
                                                <a 
                                                    href={`${api.defaults.baseURL.replace('/api', '')}/${incidentStatuses[alert._id].authorityReport.document}`}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="inline-flex items-center gap-1 text-[10px] text-blue-600 font-bold hover:underline"
                                                >
                                                    <FileText className="w-3 h-3" />
                                                    View Full Document
                                                </a>
                                            )}
                                        </div>
                                    ) : (
                                        <p className="text-[11px] text-slate-500 italic">No detailed report content provided yet.</p>
                                    )}

                                    <Link
                                        to={`/incident/${incidentStatuses[alert._id]._id}/workflow`}
                                        className="mt-3 w-full inline-flex items-center justify-center gap-1 text-[11px] font-bold text-indigo-600 py-1.5 border border-indigo-100 rounded bg-indigo-50 hover:bg-indigo-100 transition-colors"
                                    >
                                        Inspect Full Workflow & Evidence
                                        <ArrowRight className="w-3 h-3" />
                                    </Link>

                                    <div className="mt-3 pt-3 border-t border-slate-200">
                                        <label className="flex items-center gap-2 cursor-pointer group">
                                            <div className="relative flex items-center justify-center">
                                                <input 
                                                    type="checkbox" 
                                                    id={`review-${alert._id}`}
                                                    checked={!!reviewedAlerts[alert._id]} 
                                                    onChange={(e) => setReviewedAlerts(prev => ({...prev, [alert._id]: e.target.checked}))}
                                                    className="peer h-4 w-4 cursor-pointer appearance-none rounded border border-slate-300 bg-white transition-all checked:border-blue-600 checked:bg-blue-600 focus:outline-none"
                                                />
                                                <Check className="pointer-events-none absolute h-3 w-3 text-white opacity-0 transition-opacity peer-checked:opacity-100" />
                                            </div>
                                            <span className="text-[11px] font-bold text-slate-700 group-hover:text-blue-600 transition-colors">
                                                Confirm report review completed
                                            </span>
                                        </label>
                                    </div>
                                </div>
                            )}

                            {/* Only Admin can mark alert as resolved, but only if incident is resolved */}
                            {user.role === 'admin' && (
                                <div className="mt-2">
                                    <button
                                        disabled={!isResolvedStatus || (incidentStatuses[alert._id].status === 'Report Submitted' && !reviewedAlerts[alert._id]) || (isResolvedStatus && !reviewedAlerts[alert._id])}
                                        onClick={() => updateStatus(alert._id, 'Resolved')}
                                        className={`w-full py-2 px-4 rounded-lg transition-all flex items-center justify-center gap-2 font-bold
                                            ${(isResolvedStatus && reviewedAlerts[alert._id])
                                                ? 'bg-green-600 hover:bg-green-700 text-white shadow-md'
                                                : 'bg-gray-100 text-gray-400 cursor-not-allowed border border-gray-200'}`}
                                    >
                                        <CheckCircle2 className="w-4 h-4" />
                                        Mark Resolved
                                    </button>
                                    {!isResolvedStatus && (
                                        <p className="text-[10px] text-center mt-1 text-red-500 font-medium italic">
                                            Wait for authority to resolve the case
                                        </p>
                                    )}
                                </div>
                            )}

                            {/* Admin Delete Alert */}
                            {user.role === 'admin' && (
                                <button
                                    onClick={() => deleteAlert(alert._id)}
                                    className="w-full mt-2 py-2 px-4 rounded-lg transition-all flex items-center justify-center gap-2 font-bold bg-red-100 hover:bg-red-200 text-red-700 border border-red-300"
                                >
                                    <Trash2 className="w-4 h-4" />
                                    Delete Alert
                                </button>
                            )}
                        </div>
                    )}

                    {/* Link to reports for resolved alerts */}
                    {alert.status === 'Resolved' && createdIncident && (
                        <div className="border-t border-gray-200 pt-4 mt-4">
                            <Link
                                to={`/incident/${createdIncident._id}/workflow`}
                                className="w-full bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold py-2 px-4 rounded-lg transition-colors flex items-center justify-center gap-2 text-sm"
                            >
                                <FileText className="w-4 h-4" />
                                View Full Report
                            </Link>
                        </div>
                    )}
                </div>
            </div>
        );
    };

    return (
        <div className="space-y-12 pb-12">
            {/* Active Alerts Section */}
            <div>
                <div className="flex items-center gap-3 mb-6">
                    <div className="h-8 w-1 bg-red-500 rounded-full"></div>
                    <h3 className="text-2xl font-bold text-gray-900">Active Emergency Alerts</h3>
                    <span className="px-2.5 py-0.5 rounded-full text-sm font-medium bg-red-100 text-red-800">
                        {alerts.length}
                    </span>
                </div>

                {alerts.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {alerts.map(alert => renderAlertTile(alert))}
                    </div>
                ) : (
                    <div className="text-center py-16 bg-white rounded-2xl border-2 border-dashed border-gray-200 shadow-sm">
                        <AlertTriangle className="mx-auto h-16 w-16 text-gray-200 mb-4" />
                        <p className="text-gray-500 text-lg font-medium">No active emergency alerts at this time.</p>
                    </div>
                )}
            </div>

            {/* Resolved Alerts Section */}
            {resolvedAlerts.length > 0 && (
                <div>
                    <div className="flex items-center gap-3 mb-6">
                        <div className="h-8 w-1 bg-green-500 rounded-full"></div>
                        <h3 className="text-2xl font-bold text-gray-900">Resolved Emergency Alerts</h3>
                        <span className="px-2.5 py-0.5 rounded-full text-sm font-medium bg-green-100 text-green-800">
                            {resolvedAlerts.length}
                        </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                        {resolvedAlerts.filter(alert => incidentStatuses[alert._id]).map(alert => renderAlertTile(alert))}
                    </div>
                </div>
            )}
        </div>
    );
};

export default Alerts;
