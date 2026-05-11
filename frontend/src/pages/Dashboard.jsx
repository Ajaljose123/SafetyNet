import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { MapPin, Clock, CheckCircle, UserCircle, Upload, X, Shield, ShieldAlert, ShieldCheck, Search, Filter, Activity, AlertTriangle, FileText, Navigation, ArrowRight, ArrowLeft, AlertOctagon, Star, Phone, Building2 } from 'lucide-react';
import { toast } from 'react-toastify';
import { MapContainer, TileLayer, Marker, useMap, Popup } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';

// Fix Leaflet default marker icon issue
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
    iconRetinaUrl: markerIcon2x,
    iconUrl: markerIcon,
    shadowUrl: markerShadow,
});

// District data with approximate center coordinates
const DISTRICTS = [
    { name: 'Thiruvananthapuram', lat: 8.5241, lng: 76.9366, places: ['Kowdiar', 'Palayam', 'Statue', 'East Fort', 'Thampanoor', 'Pettah', 'Thycaud', 'Vazhuthacaud', 'Kesavadasapuram', 'Ulloor', 'Medical College', 'Kumarapuram', 'Pattom', 'Ambalamukku', 'Karamana', 'Nemom', 'Balaramapuram', 'Neyyattinkara', 'Parassala'] },
    { name: 'Kollam', lat: 8.8932, lng: 76.6141, places: ['Chinnakada', 'Kollam Beach', 'Thangassery', 'Eravipuram', 'Kilikollur', 'Kottiyam', 'Chavara', 'Paravur', 'Punalur', 'Karunagappally', 'Oachira', 'Sasthamkotta'] },
    { name: 'Pathanamthitta', lat: 9.2648, lng: 76.7872, places: ['Pathanamthitta Town', 'Thiruvalla', 'Chengannur', 'Adoor', 'Pandalam', 'Konni', 'Ranni', 'Mallappally', 'Kozhencherry', 'Aranmula'] },
    { name: 'Alappuzha', lat: 9.4981, lng: 76.3388, places: ['Alappuzha Beach', 'Kuttanad', 'Ambalappuzha', 'Cherthala', 'Kayamkulam', 'Mavelikkara', 'Chengannur', 'Haripad', 'Thiruvanvandoor', 'Punnapra'] },
    { name: 'Kottayam', lat: 9.5916, lng: 76.5222, places: ['Kottayam Town', 'Kumarakom', 'Changanassery', 'Pala', 'Vaikom', 'Ettumanoor', 'Kaduthuruthy', 'Ramapuram', 'Kanjirappally', 'Erattupetta'] },
    { name: 'Idukki', lat: 9.8498, lng: 76.9314, places: ['Munnar', 'Thekkady', 'Kumily', 'Thodupuzha', 'Kattappana', 'Nedumkandam', 'Adimali', 'Rajakkad', 'Vagamon', 'Peermade'] },
    { name: 'Ernakulam', lat: 9.9816, lng: 76.2999, places: ['MG Road', 'Marine Drive', 'Kakkanad', 'Edappally', 'Aluva', 'Angamaly', 'Perumbavoor', 'Kothamangalam', 'Muvattupuzha', 'Tripunithura', 'Fort Kochi', 'Mattancherry', 'Vyttila', 'Palarivattom'] },
    { name: 'Thrissur', lat: 10.5276, lng: 76.2144, places: ['Swaraj Round', 'Punkunnam', 'Guruvayur', 'Chalakudy', 'Kodungallur', 'Irinjalakuda', 'Kunnamkulam', 'Wadakkanchery', 'Ollur', 'Mannuthy', 'Athani'] },
    { name: 'Palakkad', lat: 10.7867, lng: 76.6548, places: ['Palakkad Town', 'Ottapalam', 'Shoranur', 'Chittur', 'Mannarkkad', 'Pattambi', 'Cherpulassery', 'Kongad', 'Malampuzha', 'Nemmara'] },
    { name: 'Malappuram', lat: 11.0732, lng: 76.0740, places: ['Malappuram Town', 'Manjeri', 'Perinthalmanna', 'Tirur', 'Ponnani', 'Nilambur', 'Kondotty', 'Kottakkal', 'Valanchery', 'Tanur'] },
    { name: 'Kozhikode', lat: 11.2588, lng: 75.7804, places: ['Beach Road', 'Mananchira', 'Palayam', 'Calicut Medical College', 'Kunnamangalam', 'Ramanattukara', 'Feroke', 'Payyoli', 'Vadakara', 'Koyilandy', 'Mukkom'] },
    { name: 'Wayanad', lat: 11.6854, lng: 76.1320, places: ['Kalpetta', 'Sultan Bathery', 'Mananthavady', 'Vythiri', 'Meppadi', 'Panamaram', 'Kambalakkad', 'Padinjarathara', 'Pulpally'] },
    { name: 'Kannur', lat: 11.8745, lng: 75.3704, places: ['Kannur Town', 'Thalassery', 'Payyannur', 'Taliparamba', 'Mattannur', 'Iritty', 'Kuthuparamba', 'Panoor', 'Chakkarakkal', 'Azhikode'] },
    { name: 'Kasaragod', lat: 12.5000, lng: 74.9973, places: ['Kasaragod Town', 'Nileshwar', 'Uppala', 'Badiadka', 'Cheruvathur', 'Neeleswaram', 'Manjeshwar', 'Udma', 'Vellarikundu', 'Kumbala'] }
];

// Map component to update view when location changes
function MapUpdater({ center }) {
    const map = useMap();
    useEffect(() => {
        map.setView(center, 13);
    }, [center, map]);
    return null;
}

const Dashboard = () => {
    const { user, updateUser } = useAuth(); // getting updateUser to update context user if needed
    const navigate = useNavigate();
    const location = useLocation();
    const [incidents, setIncidents] = useState([]);
    const [statusFilter, setStatusFilter] = useState(() => {
        const params = new URLSearchParams(window.location.search);
        return params.get('status') || '';
    });
    const [activeTab, setActiveTab] = useState(() => {
        const params = new URLSearchParams(window.location.search);
        const tab = params.get('tab');
        if (tab) return tab;
        return user?.role === 'authority' ? 'assigned' : 'emergency';
    });

    useEffect(() => {
        const params = new URLSearchParams(location.search);
        const tab = params.get('tab');
        if (tab && ['emergency', 'normal', 'assigned', 'department', 'resolved', 'workers'].includes(tab)) {
            setActiveTab(tab);
        }

        const status = params.get('status');
        setStatusFilter(status || '');
    }, [location.search]);
    const [searchTerm, setSearchTerm] = useState('');
    const [typeFilter, setTypeFilter] = useState(''); // eslint-disable-line no-unused-vars
    const [authorities, setAuthorities] = useState([]);
    const [nearbyAuthorities, setNearbyAuthorities] = useState([]);
    const [loadingNearby, setLoadingNearby] = useState(false);
    const [selectedIncident, setSelectedIncident] = useState(null);
    const [currentUser, setCurrentUser] = useState(user); // Local state for fresh user data
    const [departmentWorkers, setDepartmentWorkers] = useState([]);
    const lastUrlIncidentId = useRef(null);


    // Emergency Alert State
    const [alertType, setAlertType] = useState('Immediate Threat');
    const [alertDescription, setAlertDescription] = useState('');

    // Assistance response state
    const [assistanceResponse, setAssistanceResponse] = useState(null); // 'accept' or 'reject'
    const [rejectionReason, setRejectionReason] = useState('');
    const [isResponding, setIsResponding] = useState(false);
    const [showRejectionModal, setShowRejectionModal] = useState(false);

    // Revocation state
    const [showRevokeModal, setShowRevokeModal] = useState(false);
    const [revocationReason, setRevocationReason] = useState('');
    const [isRevoking, setIsRevoking] = useState(false);

    // Call for Assistance state
    const [isCallingAssistance, setIsCallingAssistance] = useState(false);
    const [selectedWorkerId, setSelectedWorkerId] = useState('');

    // Rating state for admin
    const [rating, setRating] = useState(0);
    const [hover, setHover] = useState(0);
    const [ratingComment, setRatingComment] = useState('');
    const [isRating, setIsRating] = useState(false);

    // Fetch fresh user data to get updated verification status
    useEffect(() => {
        const fetchCurrentUser = async () => {
            try {
                const { data } = await api.get('/auth/me');
                setCurrentUser(data);
                // Also update the auth context to keep everything in sync
                updateUser(data);
            } catch (error) {
                console.error('Failed to fetch current user', error);
            }
        };
        fetchCurrentUser();
    }, [updateUser]);

    const stats = {
        total: incidents.length,
        reported: incidents.filter(i => i.status === 'Reported' && !i.assignedAuthority).length,
        assigned: incidents.filter(i => i.status === 'Assigned' || (i.status === 'Reported' && i.assignedAuthority)).length,
        inProgress: incidents.filter(i => i.status === 'In Progress').length,
        visitPlace: incidents.filter(i => i.status === 'Visit Place').length,
        reportSubmitted: incidents.filter(i => i.status === 'Report Submitted').length,
        resolved: incidents.filter(i => i.status === 'Resolved').length,
        revoked: incidents.filter(i => i.status === 'Revoked').length
    };

    const filteredIncidents = incidents.filter(incident => {
        const matchesSearch = incident.description?.toLowerCase().includes(searchTerm.toLowerCase()) || incident.type?.toLowerCase().includes(searchTerm.toLowerCase());
        const matchesType = typeFilter ? incident.type === typeFilter : true;
        const matchesStatus = statusFilter ? incident.status === statusFilter : true;
        return matchesSearch && matchesType && matchesStatus;
    });

    const sortedFilteredIncidents = [...filteredIncidents].sort((a, b) => {
        // Priority 1: Resolved status (non-resolved first)
        const aResolved = a.status === 'Resolved';
        const bResolved = b.status === 'Resolved';
        if (aResolved !== bResolved) return aResolved ? 1 : -1;

        // Priority 2: Emergency Alert status (emergency alerts first)
        const aIsEmergency = a.description?.includes('[EMERGENCY ALERT]');
        const bIsEmergency = b.description?.includes('[EMERGENCY ALERT]');
        if (aIsEmergency !== bIsEmergency) return aIsEmergency ? -1 : 1;

        // Priority 3: Timestamp (newest first)
        return new Date(b.createdAt) - new Date(a.createdAt);
    });

    // Verification Modal State
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [phoneNumber, setPhoneNumber] = useState('');
    const [idCardFile, setIdCardFile] = useState(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [department, setDepartment] = useState(''); // eslint-disable-line no-unused-vars
    const fileInputRef = useRef(null);

    // Department options for authority users
    const DEPARTMENTS = ['Police', 'Fire Station', 'Food', 'Social Worker', 'Medical'];

    // Location State
    const [selectedDistrict, setSelectedDistrict] = useState('');
    const [selectedPlace, setSelectedPlace] = useState('');
    const [locationQuery, setLocationQuery] = useState('');
    const [mapCenter, setMapCenter] = useState([10.8505, 76.2711]); // Default Kerala center
    const [markerPosition, setMarkerPosition] = useState([10.8505, 76.2711]);
    const [showPlaceSuggestions, setShowPlaceSuggestions] = useState(false);

    // Filtered places based on search query
    const filteredPlaces = useMemo(() => {
        if (!selectedDistrict) return [];
        const district = DISTRICTS.find(d => d.name === selectedDistrict);
        if (!district) return [];
        if (!locationQuery.trim()) return district.places;
        return district.places.filter(place =>
            place.toLowerCase().includes(locationQuery.toLowerCase())
        );
    }, [selectedDistrict, locationQuery]);

    // Handle district selection
    const handleDistrictChange = (districtName) => {
        setSelectedDistrict(districtName);
        setSelectedPlace('');
        setLocationQuery('');
        const district = DISTRICTS.find(d => d.name === districtName);
        if (district) {
            setMapCenter([district.lat, district.lng]);
            setMarkerPosition([district.lat, district.lng]);
        }
    };

    // Handle place selection
    const handlePlaceSelect = (place) => {
        setSelectedPlace(place);
        setLocationQuery(place);
        setShowPlaceSuggestions(false);
        // Slightly offset marker for visual feedback
        const district = DISTRICTS.find(d => d.name === selectedDistrict);
        if (district) {
            // Add small random offset to show it's a specific place within district
            const offset = 0.02;
            setMarkerPosition([
                district.lat + (Math.random() - 0.5) * offset,
                district.lng + (Math.random() - 0.5) * offset
            ]);
        }
    };

    // Handle map click
    // eslint-disable-next-line no-unused-vars
    const handleMapClick = (e) => {
        setMarkerPosition([e.latlng.lat, e.latlng.lng]);
    };

    // Pre-fill form data when modal opens - only run once when modal opens
    useEffect(() => {
        if (isEditModalOpen && currentUser) {
            setPhoneNumber(currentUser.phoneNumber || '');
            setDepartment(currentUser.department || '');
            setSelectedDistrict(currentUser.district || '');
            setSelectedPlace(currentUser.place || '');
            setLocationQuery(currentUser.place || '');
            if (currentUser.location && currentUser.location.lat && currentUser.location.lng) {
                setMapCenter([currentUser.location.lat, currentUser.location.lng]);
                setMarkerPosition([currentUser.location.lat, currentUser.location.lng]);
            } else if (currentUser.district) {
                const district = DISTRICTS.find(d => d.name === currentUser.district);
                if (district) {
                    setMapCenter([district.lat, district.lng]);
                    setMarkerPosition([district.lat, district.lng]);
                }
            }
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isEditModalOpen]);

    const fetchIncidents = useCallback(async () => {
        try {
            const query = statusFilter ? `?status=${statusFilter}` : '';
            const { data } = await api.get(`/incidents${query}`);
            setIncidents(data);
        } catch (error) {
            console.error(error);
        }
    }, [statusFilter]);

    useEffect(() => {
        const load = async () => {
            await fetchIncidents();
        };
        load();
    }, [fetchIncidents]);

    const fetchDepartmentWorkers = useCallback(async () => {
        try {
            const { data } = await api.get('/users/department/workers');
            setDepartmentWorkers(data);
        } catch (error) {
            console.error('Failed to fetch department workers', error);
        }
    }, []);

    useEffect(() => {
        if (activeTab === 'workers' && currentUser?.role === 'authority') {
            fetchDepartmentWorkers();
        }
    }, [activeTab, currentUser, fetchDepartmentWorkers]);

    // Auto-select incident from URL parameter
    useEffect(() => {
        const params = new URLSearchParams(location.search);
        const incidentId = params.get('incidentId');
        
        if (incidentId && incidentId !== lastUrlIncidentId.current) {
            const findAndSelect = async () => {
                let incident = incidents.find(i => i._id === incidentId);
                
                // If not in local list, fetch it
                if (!incident) {
                    try {
                        const { data } = await api.get(`/incidents/${incidentId}`);
                        incident = data;
                    } catch (error) {
                        console.error('Failed to fetch specific incident', error);
                        return;
                    }
                }

                if (incident) {
                    lastUrlIncidentId.current = incidentId;
                    setSelectedIncident(incident);
                    // Clear status filter to ensure context is clear
                    if (statusFilter) setStatusFilter('');
                    
                    // Set appropriate tab
                    if (incident.isEmergency) {
                        setActiveTab('emergency');
                    } else if (currentUser.role === 'authority' && incident.assignedAuthority?._id === currentUser._id) {
                        setActiveTab('assigned');
                    } else if (currentUser.role === 'authority' && incident.targetDepartment === currentUser.department) {
                        setActiveTab('department');
                    } else if (incident.status === 'Resolved') {
                        setActiveTab('resolved');
                    } else {
                        setActiveTab('normal');
                    }
                }
            };
            findAndSelect();
        } else if (!incidentId && lastUrlIncidentId.current) {
            // URL parameter cleared, so clear local state
            lastUrlIncidentId.current = null;
            setSelectedIncident(null);
        }
    }, [location.search, incidents, currentUser, statusFilter]);


    useEffect(() => {
        if (currentUser.role === 'admin') {
            const fetchAuthorities = async () => {
                try {
                    const { data } = await api.get('/users');
                    const auths = data.filter(u => u.role === 'authority');
                    setAuthorities(auths);
                } catch (error) {
                    console.error('Failed to fetch authorities', error);
                }
            };
            fetchAuthorities();
        }
    }, [currentUser.role]);

    const handleAssignAuthority = async (incidentId, authorityId) => {
        if (!authorityId) return;

        const isConfirmed = window.confirm('Are you sure you want to assign this incident to the selected worker? This action cannot be undone immediately.');
        if (!isConfirmed) {
            // Reset select value if user cancels
            // We can do this by forcing a re-render of nearbyAuthorities or selectedIncident
            return;
        }

        try {
            await api.put(`/incidents/${incidentId}/assign`, { authorityId });
            toast.success('Authority assigned successfully');
            fetchIncidents();
            // Update selected incident if open
            if (selectedIncident && selectedIncident._id === incidentId) {
                const authority = nearbyAuthorities.find(a => a._id === authorityId) || authorities.find(a => a._id === authorityId);
                setSelectedIncident({ ...selectedIncident, assignedAuthority: authority });
            }
            // Refresh nearby authorities after assignment
            fetchNearbyAuthorities(incidentId);
        } catch (error) {
            console.error(error);
            toast.error(error.response?.data?.message || 'Failed to assign authority');
        }
    };

    const fetchNearbyAuthorities = async (incidentId) => {
        if (!incidentId) return;
        setLoadingNearby(true);
        try {
            const { data } = await api.get(`/incidents/${incidentId}/nearby-authorities`);
            setNearbyAuthorities(data);
        } catch (error) {
            console.error('Failed to fetch nearby authorities', error);
            toast.error('Failed to load nearby authorities');
        } finally {
            setLoadingNearby(false);
        }
    };

    const handleStatusUpdate = async (id, status) => {
        try {
            await api.put(`/incidents/${id}/status`, { status });
            fetchIncidents();
            if (selectedIncident && selectedIncident._id === id) {
                const { data } = await api.get(`/incidents/${id}`);
                setSelectedIncident(data);
            }
        } catch (error) {
            console.error(error);
        }
    };

    // Handle incident rejection by authority
    const handleRejectIncident = async (reason) => {
        if (!selectedIncident) return;

        setIsResponding(true);
        try {
            await api.put(`/incidents/${selectedIncident._id}/reject`, { reason });
            toast.success('Incident rejected successfully');

            // Refresh incidents and close modal
            await fetchIncidents();
            const { data } = await api.get(`/incidents/${selectedIncident._id}`);
            setSelectedIncident(data);
            setShowRejectionModal(false);
            setRejectionReason('');
        } catch (error) {
            console.error(error);
            toast.error(error.response?.data?.message || 'Failed to reject incident');
        } finally {
            setIsResponding(false);
        }
    };

    // Handle assistance response (accept/reject)
    const handleAssistanceResponse = async (response, reason = '') => {
        if (!selectedIncident) return;

        setIsResponding(true);
        try {
            let requestBody = { response };

            if (response === 'rejected') {
                if (!reason.trim()) {
                    toast.error('Please provide a reason for rejection');
                    setIsResponding(false);
                    return;
                }
                requestBody.rejectionReason = reason;
            }

            await api.put(`/incidents/${selectedIncident._id}/assistance-response`, requestBody);
            toast.success(`Assistance request ${response === 'accepted' ? 'accepted' : 'rejected'} successfully`);

            // Refresh incidents and selected incident
            await fetchIncidents();
            const { data } = await api.get(`/incidents/${selectedIncident._id}`);
            setSelectedIncident(data);

            // Reset state
            setAssistanceResponse(null);
            setRejectionReason('');
            setShowRejectionModal(false);
        } catch (error) {
            console.error(error);
            toast.error(error.response?.data?.message || `Failed to ${response} assistance request`);
        } finally {
            setIsResponding(false);
        }
    };

    const handleRevokeIncident = async (reason) => {
        if (!selectedIncident) return;
        setIsRevoking(true);
        try {
            const { data } = await api.put(`/incidents/${selectedIncident._id}/revoke`, { reason });
            toast.success('Incident revoked successfully');
            fetchIncidents();
            setSelectedIncident(data);
            setShowRevokeModal(false);
            setRevocationReason('');
        } catch (error) {
            console.error(error);
            toast.error(error.response?.data?.message || 'Failed to revoke incident');
        } finally {
            setIsRevoking(false);
        }
    };


    // Handle authority rating by admin
    const handleRateAuthority = async (starRating) => {
        if (!selectedIncident) return;

        setIsRating(true);
        try {
            const requestBody = {
                rating: starRating,
                comment: ratingComment.trim()
            };

            await api.put(`/incidents/${selectedIncident._id}/rate-authority`, requestBody);
            toast.success(`Successfully rated authority ${starRating} stars!`);

            // Refresh the incident data to show updated rating
            const { data } = await api.get(`/incidents/${selectedIncident._id}`);
            setSelectedIncident(data);

            // Reset rating state
            setRating(0);
            setHover(0);
            setRatingComment('');
        } catch (error) {
            console.error(error);
            toast.error(error.response?.data?.message || 'Failed to submit rating');
        } finally {
            setIsRating(false);
        }
    };

    const handleCallForAssistance = async () => {
        if (!selectedIncident || !selectedWorkerId) {
            toast.error('Please select a worker to call');
            return;
        }

        setIsCallingAssistance(true);
        try {
            await api.post(`/incidents/${selectedIncident._id}/call-authority`, {
                authorityId: selectedWorkerId,
                notes: 'Requested assistance from dashboard'
            });
            toast.success('Assistance requested successfully');
            
            // Refresh incident data
            const { data } = await api.get(`/incidents/${selectedIncident._id}`);
            setSelectedIncident(data);
            setSelectedWorkerId('');
        } catch (error) {
            console.error(error);
            toast.error(error.response?.data?.message || 'Failed to call for assistance');
        } finally {
            setIsCallingAssistance(false);
        }
    };

    const statusColors = {
        'Reported': 'bg-red-100 text-red-800',
        'Assigned': 'bg-orange-100 text-orange-800',
        'In Progress': 'bg-yellow-100 text-yellow-800',
        'Visit Place': 'bg-purple-100 text-purple-800',
        'Report Submitted': 'bg-blue-100 text-blue-800',
        'Resolved': 'bg-green-100 text-green-800',
        'Revoked': 'bg-gray-100 text-gray-800'
    };

    const handleProfileSubmit = async (e) => {
        e.preventDefault();

        // Only require ID document for unverified users
        if (!currentUser.isVerified && !idCardFile && !currentUser.idCardDocument) {
            toast.error('Please provide an ID document for verification');
            return;
        }

        // Location is required for all users (especially authority)
        if (!selectedDistrict || !selectedPlace) {
            toast.error('Please select your district and location');
            return;
        }

        // Validate phone number for authority users
        if (currentUser.role === 'authority' && !phoneNumber) {
            toast.error('Please enter your phone number');
            return;
        }

        // Validate phone number format (exactly 10 digits)
        if (currentUser.role === 'authority' && phoneNumber) {
            const digitsOnly = phoneNumber.replace(/\D/g, '');
            if (digitsOnly.length !== 10) {
                toast.error('Phone number must contain exactly 10 digits');
                return;
            }
        }

        setIsSubmitting(true);
        console.log('Submitting profile update...', { phoneNumber, selectedDistrict, selectedPlace, markerPosition });
        try {
            const formData = new FormData();
            formData.append('district', selectedDistrict);
            formData.append('place', selectedPlace);
            formData.append('locationLat', markerPosition[0]);
            formData.append('locationLng', markerPosition[1]);
            if (phoneNumber) {
                formData.append('phoneNumber', phoneNumber);
            }
            // Only append ID file if provided (verified users can't change it)
            if (idCardFile) {
                formData.append('idCardDocument', idCardFile);
            }

            console.log('Sending request to /users/profile');
            const { data } = await api.put('/users/profile', formData, {
                headers: {
                    'Content-Type': 'multipart/form-data',
                },
            });
            console.log('Profile update response:', data);

            // Update user in context
            updateUser(data);

            // Show appropriate success message
            if (currentUser.isVerified) {
                toast.success('Profile updated successfully');
            } else {
                toast.success('Profile details submitted successfully. Awaiting admin verification.');
            }
            setIsEditModalOpen(false);
        } catch (error) {
            console.error('Profile update error:', error);
            console.error('Error response:', error.response);
            toast.error(error.response?.data?.message || 'Failed to update profile');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleFileChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            if (file.size > 5 * 1024 * 1024) { // 5MB limit
                toast.error('File size must be less than 5MB');
                e.target.value = null;
                return;
            }
            setIdCardFile(file);
        }
    };

    const handleCreateAlert = async (e) => {
        e.preventDefault();
        try {
            if ('geolocation' in navigator) {
                navigator.geolocation.getCurrentPosition(async (pos) => {
                    await api.post('/alerts', {
                        type: alertType,
                        description: alertDescription,
                        lat: pos.coords.latitude,
                        lng: pos.coords.longitude
                    });
                    toast.success('Emergency alert sent! Authorities have been notified.');
                    setAlertDescription('');
                    setAlertType('Immediate Threat');
                }, () => {
                    toast.error('Location required for emergency alerts');
                });
            } else {
                toast.error('Geolocation is not supported by your browser');
            }
        } catch (error) {
            console.error('Error creating alert:', error);
            toast.error(error.response?.data?.message || 'Failed to send emergency alert');
        }
    };

    return (
        <div className="relative">
            <div className={`space-y-6 ${selectedIncident ? 'hidden' : 'block'}`}>
                {/* Header */}
                <div className="flex justify-between items-center bg-white p-6 rounded-lg shadow-sm">
                    <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-3">
                    {currentUser.role === 'citizen' ? 'My Dashboard' : 'All Incidents'}
                    {currentUser.role === 'authority' && (
                        <span className="flex items-center text-sm ml-2">
                            {currentUser.isVerified ? (
                                <span className="flex items-center text-green-600 bg-green-50 px-2 py-1 rounded-full border border-green-200">
                                    <ShieldCheck className="w-4 h-4 mr-1" />
                                    Verified Authority
                                </span>
                            ) : currentUser.idCardDocument ? (
                                <span className="flex items-center text-yellow-600 bg-yellow-50 px-2 py-1 rounded-full border border-yellow-200">
                                    <ShieldAlert className="w-4 h-4 mr-1" />
                                    Verification Pending
                                </span>
                            ) : (
                                <span className="flex items-center text-gray-500 bg-gray-50 px-2 py-1 rounded-full border border-gray-200">
                                    <Shield className="w-4 h-4 mr-1" />
                                    Unverified
                                </span>
                            )}
                        </span>
                    )}
                </h1>
                <div className="flex items-center gap-4">
                    {currentUser.role === 'authority' && (
                        <button
                            onClick={() => setIsEditModalOpen(true)}
                            className="flex items-center justify-center px-4 py-2 border border-blue-600 text-blue-600 rounded-md hover:bg-blue-50 transition-colors"
                        >
                            <UserCircle className="w-5 h-5 mr-2" />
                            Edit Details
                        </button>
                    )}
                    {(user.role === 'authority' || user.role === 'admin') && (
                        <select
                            className="border-gray-300 rounded-md shadow-sm p-2 bg-white"
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value)}
                        >
                            <option value="">All Statuses</option>
                            <option value="Reported">Reported</option>
                            <option value="Assigned">Assigned</option>
                            <option value="In Progress">In Progress</option>
                            <option value="Visit Place">Visit Place</option>
                            <option value="Report Submitted">Report Submitted</option>
                            <option value="Resolved">Resolved</option>
                        </select>
                    )}
                </div>
            </div>

            {/* Authority Rating Stats - Show for verified authorities */}
            {currentUser.role === 'authority' && currentUser.isVerified && (
                <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-xl p-6 border border-blue-200 shadow-sm">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                            <div className="bg-white p-3 rounded-full shadow-md">
                                <Star className="w-8 h-8 text-yellow-400 fill-yellow-400" />
                            </div>
                            <div>
                                <h3 className="text-lg font-bold text-gray-900">Your Performance Rating</h3>
                                <div className="flex items-center gap-2 mt-1">
                                    <div className="flex">
                                        {[1, 2, 3, 4, 5].map((star) => (
                                            <Star
                                                key={star}
                                                className={`w-5 h-5 ${star <= Math.round(currentUser.averageRating || 0)
                                                    ? 'fill-yellow-400 text-yellow-400'
                                                    : 'fill-gray-300 text-gray-300'
                                                    }`}
                                            />
                                        ))}
                                    </div>
                                    <span className="text-2xl font-bold text-blue-700">
                                        {(currentUser.averageRating || 0).toFixed(1)}
                                    </span>
                                    <span className="text-sm text-gray-600">
                                        out of 5 ({currentUser.ratingCount || 0} ratings)
                                    </span>
                                </div>
                            </div>
                        </div>
                        <div className="text-right">
                            <div className="text-sm text-gray-600">Total Ratings</div>
                            <div className="text-2xl font-bold text-blue-700">{currentUser.totalRatings || 0}</div>
                        </div>
                    </div>
                    {currentUser.ratingCount === 0 && (
                        <p className="text-sm text-gray-600 mt-3 italic">
                            You haven't received any ratings yet. Complete more incidents to get rated!
                        </p>
                    )}
                </div>
            )}

            {/* Trigger Emergency Alert - Citizen Only */}
            {currentUser.role === 'citizen' && (
                <div className="relative overflow-hidden bg-gradient-to-br from-red-600 via-red-700 to-red-800 rounded-2xl p-8 shadow-2xl border-2 border-red-400">
                    {/* Animated background pattern */}
                    <div className="absolute inset-0 opacity-10">
                        <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(circle_at_20%_80%,_rgba(255,255,255,0.3)_0%,_transparent_50%)]"></div>
                        <div className="absolute top-0 right-0 w-full h-full bg-[radial-gradient(circle_at_80%_20%,_rgba(255,255,255,0.2)_0%,_transparent_50%)]"></div>
                    </div>

                    {/* Emergency badge */}
                    <div className="absolute top-4 right-4 bg-yellow-400 text-red-900 text-xs font-extrabold px-3 py-1 rounded-full uppercase tracking-wider animate-pulse shadow-lg">
                        EMERGENCY
                    </div>

                    <div className="relative z-10">
                        <div className="flex items-center mb-6">
                            <div className="bg-white/20 p-3 rounded-full mr-4 backdrop-blur-sm">
                                <AlertOctagon className="h-8 w-8 text-white" />
                            </div>
                            <div>
                                <h2 className="text-3xl font-black text-white tracking-tight">
                                    Trigger Emergency Alert
                                </h2>
                                <p className="text-red-100 text-sm mt-1">
                                    Use only in life-threatening situations
                                </p>
                            </div>
                        </div>

                        <form onSubmit={handleCreateAlert} className="space-y-5">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="relative">
                                    <label className="block text-red-100 text-xs font-semibold uppercase tracking-wider mb-2">
                                        Emergency Type
                                    </label>
                                    <select
                                        className="w-full bg-white/95 border-0 rounded-lg p-4 text-gray-800 font-medium shadow-lg focus:ring-4 focus:ring-yellow-400/50 focus:outline-none transition-all"
                                        value={alertType}
                                        onChange={(e) => setAlertType(e.target.value)}
                                    >
                                        <option value="Active Shooter">Active Shooter</option>
                                        <option value="Natural Disaster">Natural Disaster</option>
                                        <option value="Severe Weather">Severe Weather</option>
                                        <option value="Immediate Threat">Immediate Threat</option>
                                    </select>
                                </div>
                                <div className="relative">
                                    <label className="block text-red-100 text-xs font-semibold uppercase tracking-wider mb-2">
                                        Description
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        placeholder="Brief description of the emergency..."
                                        className="w-full bg-white/95 border-0 rounded-lg p-4 text-gray-800 font-medium shadow-lg placeholder-gray-400 focus:ring-4 focus:ring-yellow-400/50 focus:outline-none transition-all"
                                        value={alertDescription}
                                        onChange={(e) => setAlertDescription(e.target.value)}
                                    />
                                </div>
                            </div>
                            <button
                                type="submit"
                                className="w-full bg-gradient-to-r from-yellow-400 via-yellow-500 to-yellow-400 text-red-900 font-black text-lg py-4 px-6 rounded-xl hover:from-yellow-300 hover:via-yellow-400 hover:to-yellow-300 transition-all shadow-xl hover:shadow-2xl transform hover:scale-[1.02] active:scale-[0.98] uppercase tracking-wider"
                            >
                                <span className="flex items-center justify-center gap-2">
                                    <AlertOctagon className="h-6 w-6" />
                                    Send Emergency Alert Now
                                    <AlertOctagon className="h-6 w-6" />
                                </span>
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* Edit Details Modal */}
            {isEditModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 p-4">
                    <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl relative max-h-[90vh] flex flex-col">
                        {/* Header */}
                        <div className="p-6 border-b border-gray-200 flex items-center justify-between">
                            <h2 className="text-xl font-bold text-gray-900 flex items-center">
                                <UserCircle className="w-6 h-6 mr-2 text-blue-600" />
                                Edit Identity Details
                            </h2>
                            <button
                                onClick={() => setIsEditModalOpen(false)}
                                className="text-gray-400 hover:text-gray-600"
                            >
                                <X className="w-6 h-6" />
                            </button>
                        </div>

                        {/* Scrollable Form Content */}
                        <form onSubmit={handleProfileSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
                            {!currentUser.isVerified && (
                                <div className="bg-blue-50 text-blue-800 p-3 rounded-md text-sm mb-4 border border-blue-100">
                                    Submit your details to get verified by an administrator.
                                </div>
                            )}

                            {currentUser.isVerified && (
                                <div className="bg-green-50 text-green-800 p-3 rounded-md text-sm mb-4 border border-green-100 flex items-center">
                                    <ShieldCheck className="w-4 h-4 mr-2" />
                                    Your account is verified. You can update your details below (ID document cannot be changed).
                                </div>
                            )}

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {/* Phone Number field for authority users */}
                                {currentUser.role === 'authority' && (
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            Phone Number <span className="text-red-500">*</span>
                                        </label>
                                        <input
                                            type="tel"
                                            value={phoneNumber}
                                            onChange={(e) => {
                                                const value = e.target.value;
                                                setPhoneNumber(value);
                                                // Real-time validation
                                                if (value && value.replace(/\D/g, '').length !== 10) {
                                                    e.target.setCustomValidity('Phone number must contain exactly 10 digits');
                                                } else {
                                                    e.target.setCustomValidity('');
                                                }
                                            }}
                                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                                            placeholder="Enter 10 digit phone number"
                                            required
                                        />
                                        {phoneNumber && phoneNumber.replace(/\D/g, '').length !== 10 && (
                                            <p className="text-red-500 text-xs mt-1">
                                                Phone number must contain exactly 10 digits
                                            </p>
                                        )}
                                    </div>
                                )}

                                {/* ID Document - Show but disabled for verified users */}
                                <div className={currentUser.role === 'authority' ? 'md:col-span-2' : ''}>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                        ID Card Document (Image)
                                    </label>
                                    {!currentUser.isVerified ? (
                                        <>
                                            <div
                                                onClick={() => fileInputRef.current?.click()}
                                                className={`mt-1 flex justify-center px-6 pt-5 pb-6 border-2 border-dashed rounded-md cursor-pointer transition-colors ${idCardFile ? 'border-blue-400 bg-blue-50' : 'border-gray-300 hover:border-blue-400'
                                                    }`}
                                            >
                                                <div className="space-y-1 text-center">
                                                    <Upload className="mx-auto h-12 w-12 text-gray-400" />
                                                    <div className="flex text-sm text-gray-600 justify-center">
                                                        <span className="relative rounded-md font-medium text-blue-600 hover:text-blue-500 focus-within:outline-none focus-within:ring-2 focus-within:ring-offset-2 focus-within:ring-blue-500">
                                                            {idCardFile ? idCardFile.name : 'Upload a file'}
                                                        </span>
                                                    </div>
                                                    <p className="text-xs text-gray-500">PNG, JPG up to 5MB</p>
                                                </div>
                                            </div>
                                            <input
                                                type="file"
                                                className="hidden"
                                                ref={fileInputRef}
                                                onChange={handleFileChange}
                                                accept="image/jpeg,image/png,image/jpg"
                                                required={!currentUser.idCardDocument}
                                            />
                                        </>
                                    ) : (
                                        <div className="mt-1 border rounded-md p-4 bg-gray-50">
                                            {currentUser.idCardDocument ? (
                                                <div className="flex items-center gap-3">
                                                    <img
                                                        src={`${import.meta.env.VITE_API_URL?.replace('/api', '') || 'http://localhost:5000'}/${currentUser.idCardDocument}`}
                                                        alt="ID Document"
                                                        className="w-16 h-16 object-cover rounded border"
                                                        onError={(e) => { e.target.style.display = 'none'; }}
                                                    />
                                                    <div>
                                                        <p className="text-sm text-gray-600">ID Document uploaded</p>
                                                        <p className="text-xs text-gray-400">Cannot be changed after verification</p>
                                                    </div>
                                                </div>
                                            ) : (
                                                <p className="text-sm text-gray-500 italic">No ID document on file</p>
                                            )}
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Location Section */}
                            <div className="border-t border-gray-200 pt-4 mt-4">
                                <label className="block text-sm font-medium text-gray-700 mb-3 flex items-center">
                                    <Navigation className="w-4 h-4 mr-2" />
                                    Location Details
                                </label>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    {/* District Dropdown */}
                                    <div className="mb-3">
                                        <label className="block text-xs text-gray-500 mb-1">Select District</label>
                                        <select
                                            value={selectedDistrict}
                                            onChange={(e) => handleDistrictChange(e.target.value)}
                                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                                            required
                                        >
                                            <option value="">-- Select District --</option>
                                            {DISTRICTS.map(district => (
                                                <option key={district.name} value={district.name}>
                                                    {district.name}
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    {/* Place Search with Autocomplete */}
                                    <div className="mb-3 relative">
                                        <label className="block text-xs text-gray-500 mb-1">Search Place/Area</label>
                                        <input
                                            type="text"
                                            value={locationQuery}
                                            onChange={(e) => {
                                                setLocationQuery(e.target.value);
                                                setShowPlaceSuggestions(true);
                                            }}
                                            onFocus={() => setShowPlaceSuggestions(true)}
                                            disabled={!selectedDistrict}
                                            placeholder={selectedDistrict ? "Type to search places..." : "Select district first"}
                                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
                                        />
                                        {showPlaceSuggestions && selectedDistrict && filteredPlaces.length > 0 && (
                                            <div className="absolute z-[1000] w-full mt-1 bg-white border border-gray-300 rounded-md shadow-lg max-h-40 overflow-y-auto">
                                                {filteredPlaces.map((place, index) => (
                                                    <button
                                                        key={index}
                                                        type="button"
                                                        onClick={() => handlePlaceSelect(place)}
                                                        className="w-full text-left px-3 py-2 hover:bg-blue-50 text-sm"
                                                    >
                                                        {place}
                                                    </button>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {/* Map */}
                                {selectedDistrict && (
                                    <div className="mt-3">
                                        <label className="block text-xs text-gray-500 mb-1">Pin your location on map</label>
                                        <div className="h-64 rounded-md overflow-hidden border border-gray-300" style={{ minHeight: '256px' }}>
                                            <MapContainer
                                                center={mapCenter}
                                                zoom={13}
                                                scrollWheelZoom={false}
                                                style={{ height: '256px', width: '100%' }}
                                            >
                                                <TileLayer
                                                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                                                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                                                />
                                                <Marker position={markerPosition}>
                                                    <Popup>
                                                        {selectedPlace || 'Selected Location'}
                                                    </Popup>
                                                </Marker>
                                                <MapUpdater center={mapCenter} />
                                            </MapContainer>
                                        </div>
                                        <p className="text-xs text-gray-500 mt-1">
                                            Coordinates: {markerPosition[0].toFixed(4)}, {markerPosition[1].toFixed(4)}
                                        </p>
                                    </div>
                                )}
                            </div>

                            {/* Footer with buttons */}
                            <div className="border-t border-gray-200 pt-4 mt-4 flex justify-end">
                                <button
                                    type="button"
                                    onClick={() => setIsEditModalOpen(false)}
                                    className="mr-3 px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={isSubmitting}
                                    className="px-4 py-2 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md hover:bg-blue-700 disabled:opacity-50"
                                >
                                    {isSubmitting ? 'Saving...' : 'Save Changes'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Stats Section */}
            {currentUser.role !== 'citizen' && (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mb-6">
                    <div
                        onClick={() => setStatusFilter('')}
                        className={`p-6 rounded-2xl shadow-sm border flex items-center justify-between cursor-pointer transition-all duration-300 transform hover:-translate-y-1 hover:shadow-lg ${statusFilter === '' ? 'border-blue-500 bg-blue-50' : 'bg-white border-slate-100'}`}
                    >
                        <div>
                            <p className="text-sm text-slate-500 font-medium uppercase tracking-wider mb-1">Total Incidents</p>
                            <p className="text-3xl font-black text-slate-900">{stats.total}</p>
                        </div>
                        <div className={`p-4 rounded-xl ${statusFilter === '' ? 'bg-blue-200' : 'bg-blue-50 text-blue-600'}`}>
                            <FileText className="w-6 h-6" />
                        </div>
                    </div>
                    <div
                        onClick={() => setStatusFilter('Reported')}
                        className={`p-6 rounded-2xl shadow-sm border flex items-center justify-between cursor-pointer transition-all duration-300 transform hover:-translate-y-1 hover:shadow-lg ${statusFilter === 'Reported' ? 'border-red-500 bg-red-50' : 'bg-white border-slate-100'}`}
                    >
                        <div>
                            <p className="text-sm text-slate-500 font-medium uppercase tracking-wider mb-1">Reported</p>
                            <p className="text-3xl font-black text-slate-900">{stats.reported}</p>
                        </div>
                        <div className={`p-4 rounded-xl ${statusFilter === 'Reported' ? 'bg-red-200' : 'bg-red-50 text-red-600'}`}>
                            <AlertTriangle className="w-6 h-6" />
                        </div>
                    </div>
                    <div
                        onClick={() => setStatusFilter('In Progress')}
                        className={`p-6 rounded-2xl shadow-sm border flex items-center justify-between cursor-pointer transition-all duration-300 transform hover:-translate-y-1 hover:shadow-lg ${statusFilter === 'In Progress' ? 'border-yellow-500 bg-yellow-50' : 'bg-white border-slate-100'}`}
                    >
                        <div>
                            <p className="text-sm text-slate-500 font-medium uppercase tracking-wider mb-1">In Progress</p>
                            <p className="text-3xl font-black text-slate-900">{stats.inProgress}</p>
                        </div>
                        <div className={`p-4 rounded-xl ${statusFilter === 'In Progress' ? 'bg-yellow-200' : 'bg-yellow-50 text-yellow-600'}`}>
                            <Activity className="w-6 h-6" />
                        </div>
                    </div>
                    <div
                        onClick={() => setStatusFilter('Resolved')}
                        className={`p-6 rounded-2xl shadow-sm border flex items-center justify-between cursor-pointer transition-all duration-300 transform hover:-translate-y-1 hover:shadow-lg ${statusFilter === 'Resolved' ? 'border-green-500 bg-green-50' : 'bg-white border-slate-100'}`}
                    >
                        <div>
                            <p className="text-sm text-slate-500 font-medium uppercase tracking-wider mb-1">Resolved</p>
                            <p className="text-3xl font-black text-slate-900">{stats.resolved}</p>
                        </div>
                        <div className={`p-4 rounded-xl ${statusFilter === 'Resolved' ? 'bg-green-200' : 'bg-green-50 text-green-600'}`}>
                            <CheckCircle className="w-6 h-6" />
                        </div>
                    </div>
                </div>
            )}

            {/* Search & Filters Section */}
            <div className="flex flex-col md:flex-row gap-4 bg-white p-4 rounded-lg shadow-sm mb-6 border border-gray-100">
                <div className="flex-1 relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
                    <input
                        type="text"
                        placeholder="Search incidents by description or type..."
                        className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 bg-gray-50 tracking-wide text-sm"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
                <div className="flex items-center gap-4">
                    {statusFilter && (
                        <div className="flex items-center gap-2 px-3 py-1.5 bg-blue-100 text-blue-800 rounded-md text-sm">
                            <span className="font-medium">Status: {statusFilter}</span>
                            <button
                                onClick={() => setStatusFilter('')}
                                className="hover:text-blue-600"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                    )}
                    {/* <div className="flex items-center gap-2">
                        <Filter className="w-4 h-4 text-gray-500" />
                        <select
                            className="border border-gray-300 rounded-md shadow-sm p-2 bg-gray-50 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                            value={typeFilter}
                            onChange={(e) => setTypeFilter(e.target.value)}
                        >
                            <option value="">All Types</option>
                            <option value="Theft">Theft</option>
                            <option value="Assault">Assault</option>
                            <option value="Accident">Accident</option>
                            <option value="Fire">Fire</option>
                            <option value="Medical">Medical</option>
                            <option value="Food">Food</option>
                        </select>
                    </div> */}
                </div>
            </div>

            {/* Dashboard Tabs for all roles */}
            <div className="flex flex-wrap gap-4 mb-8 bg-white p-2 rounded-xl shadow-sm border border-gray-100">
                {currentUser?.role === 'authority' ? (
                    <>
                        <button
                            onClick={() => navigate('/dashboard?tab=assigned')}
                            className={`flex-1 flex items-center justify-center gap-3 px-4 py-3 rounded-xl font-bold transition-all duration-300 ${activeTab === 'assigned'
                                ? 'bg-blue-600 text-white shadow-lg shadow-blue-200 translate-y-[-2px]'
                                : 'bg-white text-gray-600 hover:bg-gray-50 border border-gray-100'
                                }`}
                        >
                            <FileText className="w-5 h-5" />
                            <span className="text-md">Assigned to Me</span>
                        </button>
                        <button
                            onClick={() => navigate('/dashboard?tab=department')}
                            className={`flex-1 flex items-center justify-center gap-3 px-4 py-3 rounded-xl font-bold transition-all duration-300 ${activeTab === 'department'
                                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-200 translate-y-[-2px]'
                                : 'bg-white text-gray-600 hover:bg-gray-50 border border-gray-100'
                                }`}
                        >
                            <Building2 className="w-5 h-5" />
                            <span className="text-md">Dept Incidents</span>
                        </button>
                    </>
                ) : null}
                <button
                    onClick={() => navigate('/dashboard?tab=emergency')}
                    className={`flex-1 flex items-center justify-center gap-3 px-4 py-3 rounded-xl font-bold transition-all duration-300 ${activeTab === 'emergency'
                        ? 'bg-red-600 text-white shadow-lg shadow-red-200 translate-y-[-2px]'
                        : 'bg-white text-gray-600 hover:bg-gray-50 border border-gray-100'
                        }`}
                >
                    <AlertOctagon className={`w-5 h-5 ${activeTab === 'emergency' ? 'animate-pulse' : ''}`} />
                    <span className="text-md">Emergency Cases</span>
                </button>
                <button
                    onClick={() => navigate('/dashboard?tab=normal')}
                    className={`flex-1 flex items-center justify-center gap-3 px-4 py-3 rounded-xl font-bold transition-all duration-300 ${activeTab === 'normal'
                        ? 'bg-slate-800 text-white shadow-lg translate-y-[-2px]'
                        : 'bg-white text-gray-600 hover:bg-gray-50 border border-gray-100'
                        }`}
                >
                    <Shield className="w-5 h-5" />
                    <span className="text-md">Normal Cases</span>
                </button>
            </div>

            <div className="flex flex-col gap-4">
                {sortedFilteredIncidents
                        .filter(incident => {
                            if (activeTab === 'assigned') return (incident.assignedAuthority?._id || incident.assignedAuthority) === (currentUser?._id || currentUser?.id) || incident.calledAuthorities?.some(ca => (ca.authority?._id || ca.authority) === (currentUser?._id || currentUser?.id));
                            if (activeTab === 'department') return incident.targetDepartment === currentUser?.department;
                            if (activeTab === 'resolved') return incident.status === 'Resolved';
                            return activeTab === 'emergency' ? incident.isEmergency : !incident.isEmergency;
                        })
                        .map((incident) => {
                            const isAssignedAuthority = currentUser.role === 'authority' && (incident.assignedAuthority?._id || incident.assignedAuthority) === (currentUser._id || currentUser.id);
                            const isCalledAuthority = incident.calledAuthorities?.some(ca => (ca.authority?._id || ca.authority) === (currentUser?._id || currentUser?.id));
                            const isAcceptedCalledAuthority = isCalledAuthority && incident.calledAuthorities?.some(ca => (ca.authority?._id || ca.authority) === (currentUser._id || currentUser.id) && ca.status === 'accepted');
                            
                            const assignedDeptId = incident.assignedAuthority?.assignedDepartment?._id || incident.assignedAuthority?.assignedDepartment;
                            // A case belongs to another user if current user is not assigned, not a called authority, and not the parent station
                            const isOtherUserCase = currentUser.role === 'authority' && 
                                                    incident.assignedAuthority && 
                                                    !isAssignedAuthority && 
                                                    !isCalledAuthority && 
                                                    assignedDeptId !== (currentUser._id || currentUser.id);

                            return (
                                <div
                                    key={incident._id}
                                    onClick={() => {
                                        if (isOtherUserCase) return; // Prevent selection for other users' cases

                                        if (isAssignedAuthority && ['In Progress', 'Visit Place', 'Report Submitted'].includes(incident.status)) {
                                            navigate(`/incident/${incident._id}/workflow`);
                                        } else {
                                            setSelectedIncident(incident);
                                            if (currentUser.role === 'admin' || currentUser.role === 'authority') {
                                                fetchNearbyAuthorities(incident._id);
                                            }
                                        }
                                    }}
                                    className={`bg-white rounded-2xl shadow-sm hover:shadow-xl transition-all duration-300 border border-slate-100 hover:border-blue-300 p-5 group ${isOtherUserCase ? 'cursor-not-allowed opacity-75' : 'cursor-pointer'}`}
                                >
                                    <div className="flex flex-col lg:flex-row lg:items-center gap-6">
                                        {/* Left Section: Type, Title & Metadata */}
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center gap-3 mb-3">
                                                <div className="flex flex-wrap gap-2">
                                                    <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-black bg-blue-50 text-blue-700 border border-blue-100 uppercase tracking-wider">
                                                        {incident.type}
                                                    </span>
                                                    {incident.isEmergency && (
                                                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-black bg-red-100 text-red-700 border border-red-100 uppercase tracking-wider animate-pulse">
                                                            Emergency
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="flex items-center gap-1.5 ml-auto lg:ml-0">
                                                    <span className={`inline-flex items-center px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${incident.status === 'Reported' ? 'bg-red-50 text-red-700 border border-red-100' :
                                                        incident.status === 'Assigned' ? 'bg-orange-50 text-orange-700 border border-orange-100' :
                                                            incident.status === 'In Progress' ? 'bg-blue-50 text-blue-700 border border-blue-100' :
                                                                incident.status === 'Visit Place' ? 'bg-indigo-50 text-indigo-700 border border-indigo-100' :
                                                                    incident.status === 'Resolved' ? 'bg-green-50 text-green-700 border-green-100' :
                                                                        'bg-slate-50 text-slate-700 border border-slate-100'
                                                        }`}>
                                                        {incident.status}
                                                    </span>
                                                    {['Reported', 'Assigned'].includes(incident.status) && (
                                                        <span className="w-2 h-2 rounded-full bg-red-500 animate-ping"></span>
                                                    )}
                                                </div>
                                            </div>

                                            <h3 className="text-base font-bold text-slate-900 mb-3 truncate group-hover:text-blue-600 transition-colors leading-tight">
                                                {incident.description}
                                            </h3>

                                            <div className="flex flex-wrap items-center gap-y-3 gap-x-5 text-xs text-slate-500 font-medium">
                                                <div className="flex items-center gap-1.5">
                                                    <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
                                                    <span className="truncate max-w-[200px]">
                                                        {incident.place || incident.district || `Lat: ${incident.location.lat.toFixed(2)}`}
                                                    </span>
                                                </div>
                                                <div className="flex items-center gap-1.5 border-l border-slate-200 pl-5">
                                                    <UserCircle className="w-4 h-4 text-slate-400 shrink-0" />
                                                    <span>{incident.reporter?.name || 'Unknown'}</span>
                                                </div>
                                                <div className="flex items-center gap-1.5 border-l border-slate-200 pl-5">
                                                    <Clock className="w-4 h-4 text-blue-500 shrink-0" />
                                                    <span>{new Date(incident.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Right Section: Authority & Action */}
                                        <div className="flex flex-wrap items-center gap-6 shrink-0 pt-4 lg:pt-0 border-t lg:border-t-0 border-slate-100">
                                            <div className="flex items-center gap-3 bg-slate-50 px-4 py-2 rounded-2xl border border-slate-100 min-w-[160px]">
                                                <div className="w-9 h-9 rounded-xl bg-white flex items-center justify-center border border-slate-200 text-slate-500 group-hover:text-blue-600 transition-colors shadow-sm">
                                                    <Shield className="w-5 h-5" />
                                                </div>
                                                <div className="flex flex-col">
                                                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none mb-1">Assigned To</span>
                                                    <span className="text-sm font-black text-slate-700 truncate max-w-[250px]">
                                                        {incident.assignedAuthority ? incident.assignedAuthority.name : 'Unassigned'}
                                                    </span>
                                                </div>
                                            </div>

                                            <div className="flex gap-2 ml-auto lg:ml-0">
                                                {(isAssignedAuthority || isAcceptedCalledAuthority) && ['In Progress', 'Visit Place', 'Report Submitted'].includes(incident.status) ? (
                                                    <button className="flex items-center justify-center bg-blue-600 text-white px-6 py-3 rounded-xl hover:bg-blue-700 transition-all shadow-lg shadow-blue-500/20 font-black text-sm group/btn">
                                                        <span>Workflow</span>
                                                        <ArrowRight className="w-4 h-4 ml-2 group-hover/btn:translate-x-1 transition-transform" />
                                                    </button>
                                                ) : (
                                                    <button className={`px-6 py-3 rounded-xl transition-all font-black text-sm ${isOtherUserCase ? 'bg-slate-50 text-slate-400' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}>
                                                        Details
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    {isAssignedAuthority && incident.status === 'Assigned' && (
                                        <div className="mt-2 w-full text-center bg-orange-50 text-orange-600 text-[10px] font-black py-2 rounded-xl border border-orange-100 tracking-widest animate-pulse">
                                            ACTION REQUIRED: PLEASE ACCEPT OR REJECT THIS ASSIGNMENT
                                        </div>
                                    )}
                                </div>
                            );
                        })
                }
            </div>
            {sortedFilteredIncidents.length === 0 && (
                <div className="text-center py-12 bg-white rounded-lg shadow-sm">
                    <MapPin className="mx-auto h-12 w-12 text-gray-400" />
                    <h3 className="mt-2 text-lg font-medium text-gray-900">No incidents found</h3>
                    <p className="mt-1 text-gray-500">There are no incidents matching your criteria.</p>
                </div>
            )}
            
            </div>

            {/* Incident Details Inline View */}
            {selectedIncident && (
                <div className="bg-slate-50 animate-in fade-in slide-in-from-bottom-4 duration-300 min-h-screen flex flex-col">
                        {/* Sticky Header */}
                        <div className="sticky top-0 z-50 bg-white/95 backdrop-blur-lg border-b border-slate-200 shadow-sm px-4 md:px-8 py-4 flex items-center justify-between">
                            <div className="flex items-center gap-4 w-full">
                                <button
                                    onClick={() => {
                                        setSelectedIncident(null);
                                        navigate('/dashboard', { replace: true });
                                    }}
                                    className="flex items-center gap-2 text-slate-500 hover:text-slate-800 transition-colors font-semibold"
                                >
                                    <ArrowLeft className="w-5 h-5" />
                                    <span className="hidden sm:inline">Back to Dashboard</span>
                                </button>
                                <div className="h-6 w-px bg-slate-300 hidden sm:block"></div>
                                <h2 className="text-xl md:text-2xl font-black text-slate-900 tracking-tight flex-1">
                                    Incident Details
                                </h2>
                                <span className={`inline-flex items-center px-4 py-1.5 rounded-full text-xs font-black uppercase tracking-widest shadow-sm border ${statusColors[selectedIncident.status] || 'bg-slate-100 text-slate-800 border-slate-200'}`}>
                                    {selectedIncident.status}
                                </span>
                            </div>
                        </div>

                        <div className="flex-1 w-full p-4 md:p-8 pb-20 pt-8">
                            <div className="space-y-8">
                                {/* Core Info */}
                                <div className="bg-white p-6 md:p-8 rounded-2xl shadow-sm border border-slate-100">
                                    <div className="flex gap-2 mb-6 flex-wrap">
                                        <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-blue-50 text-blue-700 border border-blue-100">
                                            {selectedIncident.type}
                                        </span>
                                        <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-purple-50 text-purple-700 border border-purple-100">
                                            {selectedIncident.targetDepartment || 'Police'} Department
                                        </span>
                                    </div>
                                    <h1 className="text-3xl md:text-4xl font-black text-slate-900 mb-6 leading-tight">
                                        {selectedIncident.description}
                                    </h1>
                                    {/* Highlighted Timestamp */}
                                    <div className="bg-slate-50 border border-slate-100 rounded-xl p-5 flex items-center shadow-inner">
                                        <Clock className="w-6 h-6 text-slate-400 mr-4" />
                                        <div>
                                            <p className="text-[10px] text-slate-500 font-black uppercase tracking-widest mb-1">Reported On</p>
                                            <p className="text-lg font-bold text-slate-800">
                                                {new Date(selectedIncident.createdAt).toLocaleString('en-US', {
                                                    weekday: 'long',
                                                    year: 'numeric',
                                                    month: 'long',
                                                    day: 'numeric',
                                                    hour: '2-digit',
                                                    minute: '2-digit',
                                                    second: '2-digit'
                                                })}
                                            </p>
                                        </div>
                                    </div>
                                </div>

                                {/* Location & Place Name Grid */}
                                <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
                                    {/* Map Section */}
                                    <div className="lg:col-span-3 bg-white p-6 md:p-8 rounded-2xl shadow-sm border border-slate-100">
                                        <h3 className="text-base font-bold text-slate-900 mb-4 flex items-center">
                                            <MapPin className="w-5 h-5 mr-2 text-blue-600" />
                                            Incident Location
                                        </h3>
                                        {/* Map */}
                                        <div className="h-80 md:h-[400px] rounded-xl overflow-hidden border border-slate-200 mb-4 shadow-inner relative z-0">
                                            <MapContainer
                                                center={[selectedIncident.location.lat, selectedIncident.location.lng]}
                                                zoom={15}
                                                style={{ height: '100%', width: '100%' }}
                                                scrollWheelZoom={false}
                                            >
                                                <TileLayer
                                                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                                                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                                                />
                                                <Marker position={[selectedIncident.location.lat, selectedIncident.location.lng]}>
                                                    <Popup>
                                                        Incident Location<br />
                                                        Lat: {selectedIncident.location.lat.toFixed(6)}<br />
                                                        Lng: {selectedIncident.location.lng.toFixed(6)}
                                                    </Popup>
                                                </Marker>
                                            </MapContainer>
                                        </div>
                                        <div className="text-xs font-mono bg-slate-50 border border-slate-100 p-3 rounded-lg text-slate-600 flex items-center justify-center font-medium tracking-wider">
                                            LAT: {selectedIncident.location.lat.toFixed(6)} &nbsp;|&nbsp; LNG: {selectedIncident.location.lng.toFixed(6)}
                                        </div>
                                    </div>

                                    {/* Place Name & Assignment Section */}
                                    <div className="lg:col-span-2 space-y-6">
                                        {/* Location Name */}
                                        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
                                            <div className="flex items-center justify-between mb-2">
                                                <h3 className="text-sm font-semibold text-gray-500 flex items-center">
                                                    <Navigation className="w-4 h-4 mr-2" />
                                                    Location
                                                </h3>
                                                <a
                                                    href={`https://www.google.com/maps?q=${selectedIncident.location.lat},${selectedIncident.location.lng}`}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="text-gray-400 hover:text-blue-600 transition-colors"
                                                    title="Open in Google Maps"
                                                >
                                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                                                    </svg>
                                                </a>
                                            </div>
                                            {selectedIncident.place || selectedIncident.district ? (
                                                <>
                                                    <div className="text-lg font-bold text-gray-900">
                                                        {selectedIncident.place && selectedIncident.district
                                                            ? `${selectedIncident.place}, ${selectedIncident.district}`
                                                            : selectedIncident.place || selectedIncident.district
                                                        }
                                                    </div>
                                                    <div className="flex items-center mt-1 text-sm text-gray-500">
                                                        <MapPin className="w-3 h-3 mr-1" />
                                                        {selectedIncident.location.lat.toFixed(4)}, {selectedIncident.location.lng.toFixed(4)}
                                                    </div>
                                                </>
                                            ) : selectedIncident.locationName ? (
                                                <>
                                                    <div className="text-base font-semibold text-gray-900 line-clamp-2">
                                                        {selectedIncident.locationName.split(',')[0]}
                                                    </div>
                                                    <div className="flex items-center mt-1 text-sm text-gray-500">
                                                        <MapPin className="w-3 h-3 mr-1" />
                                                        {selectedIncident.location.lat.toFixed(4)}, {selectedIncident.location.lng.toFixed(4)}
                                                    </div>
                                                </>
                                            ) : (
                                                <>
                                                    <div className="text-base font-semibold text-gray-900">
                                                        Unknown Location
                                                    </div>
                                                    <div className="flex items-center mt-1 text-sm text-gray-500">
                                                        <MapPin className="w-3 h-3 mr-1" />
                                                        {selectedIncident.location.lat.toFixed(4)}, {selectedIncident.location.lng.toFixed(4)}
                                                    </div>
                                                </>
                                            )}
                                        </div>

                                        {/* Department Authority Assignment - Only for admin or main station authority */}
                                        {(currentUser.role === 'admin' || (currentUser.role === 'authority' && !currentUser.assignedDepartment)) && selectedIncident.status !== 'Revoked' && (
                                            <div className="border border-blue-200 p-6 rounded-2xl bg-blue-50/50 shadow-sm">
                                                <h3 className="text-sm font-bold text-blue-900 mb-4 flex items-center tracking-wide uppercase">
                                                    <Shield className="w-4 h-4 mr-2" />
                                                    Assign to Department Authority
                                                </h3>

                                                <div className="mb-3">
                                                    <span className="text-xs font-medium text-blue-600 uppercase tracking-wide">
                                                        Target Department
                                                    </span>
                                                    <div className="text-md font-bold text-blue-900">
                                                        {selectedIncident.targetDepartment || 'Police'} Department
                                                    </div>
                                                </div>

                                                {/* Show message if reassignment is disabled */}
                                                {(['In Progress', 'Visit Place', 'Report Submitted', 'Resolved'].includes(selectedIncident.status)) && selectedIncident.assignedAuthority ? (
                                                    <div className="mb-2 p-3 bg-yellow-50 border border-yellow-200 rounded-md">
                                                        <p className="text-sm text-yellow-800">
                                                            <span className="font-semibold">Authority Locked</span>
                                                            <br />
                                                            Cannot reassign when incident is {selectedIncident.status.toLowerCase()}.
                                                        </p>
                                                    </div>
                                                ) : (
                                                    <div className="mb-2">
                                                        <span className="text-xs text-gray-600 block mb-1">
                                                            Select Authority (sorted by proximity):
                                                        </span>
                                                        {loadingNearby ? (
                                                            <div className="text-sm text-gray-500 py-2">Loading nearby authorities...</div>
                                                        ) : (
                                                            <select
                                                                className="w-full border border-gray-300 rounded-md shadow-sm p-2 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                                                                value={selectedIncident.assignedAuthority?._id || ''}
                                                                onChange={(e) => handleAssignAuthority(selectedIncident._id, e.target.value)}
                                                            >
                                                                <option value="">-- Select Authority --</option>
                                                                {nearbyAuthorities.length > 0 ? (
                                                                    nearbyAuthorities.map((auth, index) => (
                                                                        <option
                                                                            key={auth._id}
                                                                            value={auth._id}
                                                                            disabled={!auth.isAvailable}
                                                                            className={auth.isAvailable ? '' : 'text-gray-400'}
                                                                        >
                                                                            {index + 1}. {auth.name}
                                                                            {auth.distance !== null ? ` (${auth.distance} km)` : ''}
                                                                            {auth.isAvailable ? ' - Available' : ' - Busy'}
                                                                        </option>
                                                                    ))
                                                                ) : (
                                                                    authorities
                                                                        .filter(auth =>
                                                                            auth.department === selectedIncident.targetDepartment
                                                                        )
                                                                        .map(auth => (
                                                                            <option key={auth._id} value={auth._id}>
                                                                                {auth.name} ({auth.department})
                                                                            </option>
                                                                        ))
                                                                )}
                                                            </select>
                                                        )}
                                                    </div>
                                                )}

                                                {/* Legend - only show when assignment is possible */}
                                                {nearbyAuthorities.length > 0 && !(['In Progress', 'Visit Place', 'Report Submitted', 'Resolved'].includes(selectedIncident.status)) && (
                                                    <div className="flex gap-4 text-xs mt-2 mb-2">
                                                        <div className="flex items-center">
                                                            <span className="w-2 h-2 bg-green-500 rounded-full mr-1"></span>
                                                            <span className="text-gray-600">Available</span>
                                                        </div>
                                                        <div className="flex items-center">
                                                            <span className="w-2 h-2 bg-yellow-500 rounded-full mr-1"></span>
                                                            <span className="text-gray-600">In Progress</span>
                                                        </div>
                                                    </div>
                                                )}

                                                {nearbyAuthorities.length === 0 && !loadingNearby && !(['In Progress', 'Visit Place', 'Report Submitted', 'Resolved'].includes(selectedIncident.status)) && (
                                                    <div className="text-xs text-red-600 bg-red-50 p-2 rounded mt-2">
                                                        No verified authorities available in this department.
                                                        <br />
                                                        <span className="text-red-500">Please verify authorities for {selectedIncident.targetDepartment} department.</span>
                                                    </div>
                                                )}

                                                {selectedIncident.assignedAuthority && (
                                                    <div className="mt-3 p-2 bg-green-100 rounded border border-green-200">
                                                        <span className="text-xs text-green-700">Primary Assigned Authority:</span>
                                                        <div className="font-semibold text-green-900">
                                                            {selectedIncident.assignedAuthority.name || 'Assigned Authority'}
                                                        </div>
                                                    </div>
                                                )}

                                                {selectedIncident.calledAuthorities?.length > 0 && (
                                                    <div className="mt-3 p-2 bg-indigo-50 rounded border border-indigo-200">
                                                        <span className="text-xs text-indigo-700">Called for Assistance:</span>
                                                        <div className="space-y-1.5 mt-1">
                                                            {selectedIncident.calledAuthorities.map((ca, idx) => (
                                                                <div key={idx} className="flex items-center justify-between bg-white/50 p-1.5 rounded border border-indigo-100">
                                                                    <div className="text-xs font-semibold text-indigo-900">
                                                                        {ca.authority?.name || 'Authority'}
                                                                    </div>
                                                                    <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold uppercase ${
                                                                        ca.status === 'accepted' ? 'bg-green-100 text-green-700' :
                                                                        ca.status === 'rejected' ? 'bg-red-100 text-red-700' :
                                                                        'bg-yellow-100 text-yellow-700'
                                                                    }`}>
                                                                        {ca.status}
                                                                    </span>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>
                                                )}

                                                {/* Show existing rating if already rated */}
                                                {currentUser.role === 'admin' && selectedIncident.authorityRating?.rating && (
                                                    <div className="mt-4 border border-green-200 p-4 rounded-lg bg-green-50">
                                                        <h3 className="text-sm font-semibold text-green-900 mb-3 flex items-center gap-2">
                                                            <CheckCircle className="w-4 h-4" />
                                                            Authority Rated
                                                        </h3>
                                                        <div className="flex items-center gap-2 mb-2">
                                                            <div className="flex">
                                                                {[1, 2, 3, 4, 5].map((star) => (
                                                                    <Star
                                                                        key={star}
                                                                        className={`w-6 h-6 ${star <= selectedIncident.authorityRating.rating
                                                                            ? 'fill-yellow-400 text-yellow-400'
                                                                            : 'fill-gray-300 text-gray-300'
                                                                            }`}
                                                                    />
                                                                ))}
                                                            </div>
                                                            <span className="text-lg font-bold text-green-800">
                                                                {selectedIncident.authorityRating.rating}/5
                                                            </span>
                                                        </div>
                                                        {selectedIncident.authorityRating.comment && (
                                                            <p className="text-sm text-green-700 italic">
                                                                "{selectedIncident.authorityRating.comment}"
                                                            </p>
                                                        )}
                                                        <p className="text-xs text-green-600 mt-2">
                                                            Rated on {new Date(selectedIncident.authorityRating.ratedAt).toLocaleDateString()}
                                                        </p>
                                                    </div>
                                                )}
                                            </div>
                                        )}

                                        {/* Citizen Rating Section - Show when incident is resolved and not yet rated */}
                                        {currentUser.role === 'citizen' && selectedIncident.status === 'Resolved' &&
                                            selectedIncident.assignedAuthority &&
                                            (!selectedIncident.authorityRating || !selectedIncident.authorityRating.rating) && (
                                                <div className="border border-blue-200 p-4 rounded-lg bg-blue-50">
                                                    <h3 className="text-sm font-semibold text-blue-900 mb-3 flex items-center gap-2">
                                                        <Star className="w-4 h-4" />
                                                        Rate Authority Performance
                                                    </h3>
                                                    <p className="text-xs text-blue-700 mb-3">
                                                        Your feedback helps improve our emergency response system. Please rate the authority who handled your incident.
                                                    </p>
                                                    <div className="space-y-3">
                                                        <div className="flex items-center gap-4">
                                                            <span className="text-sm text-blue-800 font-medium">Rating:</span>
                                                            <div className="flex gap-1">
                                                                {[1, 2, 3, 4, 5].map((star) => (
                                                                    <button
                                                                        key={star}
                                                                        type="button"
                                                                        onClick={() => setRating(star)}
                                                                        className={`transition-all hover:scale-110 ${star <= rating
                                                                            ? 'text-yellow-400'
                                                                            : 'text-gray-300'
                                                                            }`}
                                                                        onMouseEnter={() => setHover(star)}
                                                                        onMouseLeave={() => setHover(0)}
                                                                    >
                                                                        <Star
                                                                            className={`w-8 h-8 ${star <= (hover || rating)
                                                                                ? 'fill-yellow-400'
                                                                                : 'fill-gray-300'
                                                                                }`}
                                                                        />
                                                                    </button>
                                                                ))}
                                                            </div>
                                                        </div>
                                                        {rating > 0 && (
                                                            <div className="mt-3">
                                                                <textarea
                                                                    placeholder="Add a comment (optional)..."
                                                                    value={ratingComment}
                                                                    onChange={(e) => setRatingComment(e.target.value)}
                                                                    className="w-full border border-blue-300 rounded-md p-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                                                                    rows="2"
                                                                />
                                                                <button
                                                                    onClick={() => handleRateAuthority(rating)}
                                                                    disabled={isRating}
                                                                    className="mt-2 w-full bg-blue-600 text-white px-4 py-2 rounded-md font-medium hover:bg-blue-700 disabled:opacity-50 transition-colors"
                                                                >
                                                                    {isRating ? 'Submitting Rating...' : `Submit ${rating}-Star Rating`}
                                                                </button>
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            )}

                                        {/* Show existing rating if already rated by citizen */}
                                        {currentUser.role === 'citizen' && selectedIncident.authorityRating?.rating && (
                                            <div className="border border-green-200 p-4 rounded-lg bg-green-50">
                                                <h3 className="text-sm font-semibold text-green-900 mb-3 flex items-center gap-2">
                                                    <CheckCircle className="w-4 h-4" />
                                                    Thank You for Your Feedback!
                                                </h3>
                                                <div className="flex items-center gap-2 mb-2">
                                                    <div className="flex">
                                                        {[1, 2, 3, 4, 5].map((star) => (
                                                            <Star
                                                                key={star}
                                                                className={`w-6 h-6 ${star <= selectedIncident.authorityRating.rating
                                                                    ? 'fill-yellow-400 text-yellow-400'
                                                                    : 'fill-gray-300 text-gray-300'
                                                                    }`}
                                                            />
                                                        ))}
                                                    </div>
                                                    <span className="text-lg font-bold text-green-800">
                                                        {selectedIncident.authorityRating.rating}/5
                                                    </span>
                                                </div>
                                                {selectedIncident.authorityRating.comment && (
                                                    <p className="text-sm text-green-700 italic">
                                                        "{selectedIncident.authorityRating.comment}"
                                                    </p>
                                                )}
                                                <p className="text-xs text-green-600 mt-2">
                                                    Rated on {new Date(selectedIncident.authorityRating.ratedAt).toLocaleDateString()}
                                                </p>
                                            </div>
                                        )}

                                        {/* Reporter Info */}

                                        {currentUser.role === 'citizen' &&
                                            !selectedIncident.isEmergency &&
                                            selectedIncident.status === 'Reported' &&
                                            !selectedIncident.assignedAuthority && (
                                                <div className="border-t border-gray-200 pt-4 mt-6">
                                                    <button
                                                        onClick={() => setShowRevokeModal(true)}
                                                        className="w-full bg-gray-50 text-gray-600 px-4 py-2 rounded-md font-medium hover:bg-red-50 hover:text-red-700 transition-all flex items-center justify-center gap-2 border border-gray-200"
                                                    >
                                                        <X className="w-4 h-4" />
                                                        Revoke This Incident
                                                    </button>
                                                    <p className="text-xs text-gray-500 mt-2 text-center">
                                                        Only normal cases can be revoked. Revoking will stop all authority actions.
                                                    </p>
                                                </div>
                                            )}

                                        {selectedIncident.status === 'Revoked' && selectedIncident.revocationReason && (
                                            <div className="border-t border-gray-200 pt-4 mt-6">
                                                <div className="p-4 bg-gray-50 rounded-lg border border-gray-200">
                                                    <h4 className="text-sm font-semibold text-gray-700 mb-2 flex items-center">
                                                        <X className="w-4 h-4 mr-2" />
                                                        Incident Revoked
                                                    </h4>
                                                    <p className="text-sm text-gray-600 mb-2">
                                                        <span className="font-medium">Reason:</span> {selectedIncident.revocationReason}
                                                    </p>
                                                    {selectedIncident.revokedAt && (
                                                        <p className="text-xs text-gray-500">
                                                            Revoked on: {new Date(selectedIncident.revokedAt).toLocaleString()}
                                                        </p>
                                                    )}
                                                </div>
                                            </div>
                                        )}

                                        {/* Reporter Info */}
                                        {(currentUser.role === 'admin' || currentUser.role === 'authority') && selectedIncident.reporter && (
                                            <div className="border border-gray-200 p-4 rounded-lg">
                                                <h3 className="text-sm font-semibold text-gray-500 mb-2 flex items-center">
                                                    <UserCircle className="w-4 h-4 mr-2" />
                                                    Reported By
                                                </h3>
                                                <div className="text-sm">
                                                    <p className="font-medium text-gray-900 flex items-center">
                                                        {selectedIncident.reporter.name}
                                                        {selectedIncident.reporter.isVerified && (
                                                            <ShieldCheck className="w-4 h-4 ml-1 text-green-600" title="Verified Citizen" />
                                                        )}
                                                    </p>
                                                    <p className="text-gray-500">{selectedIncident.reporter.email}</p>
                                                    {selectedIncident.reporter.phoneNumber && (
                                                        <p className="text-gray-500">{selectedIncident.reporter.phoneNumber}</p>
                                                    )}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {/* Evidence */}
                                {selectedIncident.evidence && (
                                    <div>
                                        <h3 className="text-sm font-semibold text-gray-500 mb-2">Attached Evidence</h3>
                                        <div className="border border-gray-200 rounded-lg overflow-hidden flex justify-center bg-gray-50 max-h-64">
                                            <img
                                                src={`${import.meta.env.VITE_API_URL?.replace('/api', '') || 'http://localhost:5000'}/${selectedIncident.evidence}`}
                                                alt="Incident Evidence"
                                                className="object-contain w-full h-full"
                                                onError={(e) => {
                                                    e.target.onerror = null;
                                                    e.target.src = 'https://via.placeholder.com/400x300?text=Evidence+Image+Not+Found';
                                                }}
                                            />
                                        </div>
                                        <a href={`${import.meta.env.VITE_API_URL?.replace('/api', '') || 'http://localhost:5000'}/${selectedIncident.evidence}`} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline text-sm font-medium mt-2 inline-block">
                                            View Full Evidence / Download
                                        </a>
                                    </div>
                                )}

                                {/* Called Authority Response Section */}
                                {currentUser.role === 'authority' &&
                                    selectedIncident.calledAuthorities?.some(ca => (ca.authority?._id || ca.authority) === (currentUser._id || currentUser.id)) &&
                                    (selectedIncident.assignedAuthority?._id || selectedIncident.assignedAuthority) !== (currentUser._id || currentUser.id) && (
                                        <div className="border-t border-gray-200 pt-4 mt-6">
                                            {(() => {
                                                const myAssistance = selectedIncident.calledAuthorities.find(
                                                    ca => (ca.authority?._id || ca.authority) === (currentUser._id || currentUser.id)
                                                );

                                                if (myAssistance?.status === 'pending') {
                                                    return (
                                                        <div className="p-4 bg-indigo-50 border border-indigo-200 rounded-lg">
                                                            <h3 className="text-lg font-medium text-indigo-900 mb-2 flex items-center">
                                                                <UserCircle className="w-5 h-5 mr-2" />
                                                                Assistance Request
                                                            </h3>
                                                            <p className="text-indigo-700 text-sm mb-4">
                                                                You have been called to assist with this incident by {selectedIncident.assignedAuthority?.name}.
                                                                Please accept or reject this request.
                                                            </p>
                                                            <div className="flex gap-3">
                                                                <button
                                                                    onClick={() => handleAssistanceResponse('accepted')}
                                                                    disabled={isResponding}
                                                                    className="flex-1 bg-green-600 text-white px-4 py-2 rounded-md font-medium hover:bg-green-700 disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
                                                                >
                                                                    {isResponding && assistanceResponse === 'accept' ? (
                                                                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                                                                    ) : (
                                                                        <CheckCircle className="w-4 h-4" />
                                                                    )}
                                                                    Accept
                                                                </button>
                                                                <button
                                                                    onClick={() => setShowRejectionModal(true)}
                                                                    disabled={isResponding}
                                                                    className="flex-1 bg-red-600 text-white px-4 py-2 rounded-md font-medium hover:bg-red-700 disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
                                                                >
                                                                    <X className="w-4 h-4" />
                                                                    Reject
                                                                </button>
                                                            </div>
                                                        </div>
                                                    );
                                                } else if (myAssistance?.status === 'accepted') {
                                                    return (
                                                        <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
                                                            <h3 className="text-lg font-medium text-green-900 mb-2 flex items-center">
                                                                <CheckCircle className="w-5 h-5 mr-2" />
                                                                Assistance Accepted
                                                            </h3>
                                                            <p className="text-green-700 text-sm mb-3">
                                                                You have accepted to assist with this incident by {selectedIncident.assignedAuthority?.name}.
                                                            </p>
                                                            <div className="flex gap-3">
                                                                {selectedIncident.assignedAuthority?.phoneNumber && (
                                                                    <a
                                                                        href={`tel:${selectedIncident.assignedAuthority.phoneNumber}`}
                                                                        className="inline-flex items-center px-4 py-2 bg-green-600 text-white rounded-md text-sm font-medium hover:bg-green-700"
                                                                    >
                                                                        <Phone className="w-4 h-4 mr-2" />
                                                                        Call Assigned Authority
                                                                    </a>
                                                                )}
                                                                {['In Progress', 'Visit Place', 'Report Submitted'].includes(selectedIncident.status) && (
                                                                    <button
                                                                        onClick={() => {
                                                                            setSelectedIncident(null);
                                                                            navigate(`/incident/${selectedIncident._id}/workflow`);
                                                                        }}
                                                                        className="inline-flex items-center px-4 py-2 bg-blue-600 text-white rounded-md text-sm font-medium hover:bg-blue-700"
                                                                    >
                                                                        <ArrowRight className="w-4 h-4 mr-2" />
                                                                        View Workflow
                                                                    </button>
                                                                )}
                                                            </div>
                                                        </div>
                                                    );
                                                } else if (myAssistance?.status === 'rejected') {
                                                    return (
                                                        <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
                                                            <h3 className="text-lg font-medium text-red-900 mb-2 flex items-center">
                                                                <X className="w-5 h-5 mr-2" />
                                                                Assistance Rejected
                                                            </h3>
                                                            <p className="text-red-700 text-sm">
                                                                You have rejected this assistance request.
                                                            </p>
                                                            {myAssistance.rejectionReason && (
                                                                <p className="text-xs text-red-600 mt-2">
                                                                    Reason: {myAssistance.rejectionReason}
                                                                </p>
                                                            )}
                                                        </div>
                                                    );
                                                }
                                                return null;
                                            })()}
                                        </div>
                                    )}

                                 {/* Authority Status Update & Assistance Section - Only for assigned authority */}
                                 {currentUser.role === 'authority' &&
                                     (selectedIncident.assignedAuthority?._id || selectedIncident.assignedAuthority) === (currentUser._id || currentUser.id) &&
                                     !['Resolved', 'Report Submitted'].includes(selectedIncident.status) && (
                                         <div className="border-t border-gray-200 pt-4 mt-6 space-y-6">
                                             <div>
                                                 <h3 className="text-sm font-bold text-slate-900 mb-4">Update Incident Status</h3>
                                                 <div className="flex gap-3 flex-wrap">
                                                     {['Reported', 'Assigned'].includes(selectedIncident.status) && (
                                                         <>
                                                             <button
                                                                 onClick={() => handleStatusUpdate(selectedIncident._id, 'In Progress')}
                                                                 className="flex-1 bg-yellow-500 text-white px-4 py-2 rounded-md font-medium hover:bg-yellow-600 transition-colors shadow-sm"
                                                             >
                                                                 Accept & Start Investigation
                                                             </button>
                                                             <button
                                                                 onClick={() => setShowRejectionModal(true)}
                                                                 className="flex-1 bg-red-500 text-white px-4 py-2 rounded-md font-medium hover:bg-red-600 transition-colors shadow-sm"
                                                             >
                                                                 Reject Incident
                                                             </button>
                                                         </>
                                                     )}
                                                     {['In Progress', 'Visit Place'].includes(selectedIncident.status) && (
                                                         <button
                                                             onClick={() => {
                                                                 setSelectedIncident(null);
                                                                 navigate(`/incident/${selectedIncident._id}/workflow`);
                                                             }}
                                                             className="flex-1 bg-blue-600 text-white px-4 py-2 rounded-md font-medium hover:bg-blue-700 transition-colors flex items-center justify-center gap-2 shadow-sm"
                                                         >
                                                             <ArrowRight className="h-5 w-5" /> Open Workflow
                                                         </button>
                                                     )}
                                                 </div>
                                             </div>
                                         </div>
                                     )}

                                {/* Show rejection history if incident was previously rejected */}
                                {selectedIncident.rejectionReason && (
                                    <div className="border-t border-gray-200 pt-4 mt-6">
                                        <div className="p-4 bg-red-50 rounded-lg border border-red-200">
                                            <h4 className="text-sm font-semibold text-red-900 mb-2 flex items-center">
                                                <AlertTriangle className="w-4 h-4 mr-2" />
                                                Previous Rejection
                                            </h4>
                                            <p className="text-sm text-red-800 mb-2">
                                                <span className="font-medium">Reason:</span> {selectedIncident.rejectionReason}
                                            </p>
                                            {selectedIncident.rejectedAt && (
                                                <p className="text-xs text-red-600">
                                                    Rejected on: {new Date(selectedIncident.rejectedAt).toLocaleString()}
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                )}

                                {/* Final Resolution Report - Admin and Authority View */}
                                {(selectedIncident.status === 'Report Submitted' || selectedIncident.status === 'Resolved') &&
                                    selectedIncident.finalResolutionReport && (
                                        <div className="border-t border-gray-200 pt-4 mt-6">
                                            <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
                                                <h4 className="text-lg font-semibold text-blue-900 mb-4 flex items-center">
                                                    <FileText className="w-5 h-5 mr-2" />
                                                    Final Resolution Report
                                                </h4>

                                                {selectedIncident.finalResolutionReport.summary && (
                                                    <div className="mb-4">
                                                        <h5 className="text-sm font-semibold text-blue-800 mb-1">Report Summary</h5>
                                                        <p className="text-sm text-gray-700 bg-white p-3 rounded border">
                                                            {selectedIncident.finalResolutionReport.summary}
                                                        </p>
                                                    </div>
                                                )}

                                                {selectedIncident.finalResolutionReport.actionsTaken && (
                                                    <div className="mb-4">
                                                        <h5 className="text-sm font-semibold text-blue-800 mb-1">Actions Taken</h5>
                                                        <p className="text-sm text-gray-700 bg-white p-3 rounded border">
                                                            {selectedIncident.finalResolutionReport.actionsTaken}
                                                        </p>
                                                    </div>
                                                )}

                                                {selectedIncident.finalResolutionReport.outcome && (
                                                    <div className="mb-4">
                                                        <h5 className="text-sm font-semibold text-blue-800 mb-1">Outcome</h5>
                                                        <p className="text-sm text-gray-700 bg-white p-3 rounded border">
                                                            {selectedIncident.finalResolutionReport.outcome}
                                                        </p>
                                                    </div>
                                                )}

                                                {selectedIncident.authorityReport?.document && (
                                                    <div className="mb-4">
                                                        <h5 className="text-sm font-semibold text-blue-800 mb-1">Supporting Document</h5>
                                                        <a
                                                            href={`${import.meta.env.VITE_API_URL?.replace('/api', '') || 'http://localhost:5000'}/${selectedIncident.authorityReport.document}`}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className="inline-flex items-center px-4 py-2 bg-blue-600 text-white rounded-md text-sm font-medium hover:bg-blue-700"
                                                        >
                                                            <FileText className="w-4 h-4 mr-2" />
                                                            View Document
                                                        </a>
                                                    </div>
                                                )}

                                                <div className="text-xs text-gray-500 mt-4 pt-3 border-t border-blue-200">
                                                    <p>Submitted by: {selectedIncident.assignedAuthority?.name || 'Authority'}</p>
                                                    {selectedIncident.finalResolutionReport.submittedAt && (
                                                        <p>Date: {new Date(selectedIncident.finalResolutionReport.submittedAt).toLocaleString()}</p>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    )}
                            </div>
                        </div>
                    </div>
            )}
            {/* Rejection Reason Modal */}
            {showRejectionModal && selectedIncident && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 p-4">
                    <div className="bg-white rounded-lg shadow-xl w-full max-w-md p-6">
                        <h3 className="text-lg font-semibold text-gray-900 mb-4">
                            {selectedIncident.assignedAuthority?._id === currentUser._id && ['Reported', 'Assigned'].includes(selectedIncident.status)
                                ? 'Reject Incident'
                                : 'Reject Assistance Request'
                            }
                        </h3>
                        <p className="text-gray-600 text-sm mb-4">
                            {selectedIncident.assignedAuthority?._id === currentUser._id && ['Reported', 'Assigned'].includes(selectedIncident.status)
                                ? 'Please provide a reason for rejecting this incident. The incident will be returned to the admin for reassignment.'
                                : 'Please provide a reason for rejecting this assistance request.'
                            }
                        </p>
                        <textarea
                            value={rejectionReason}
                            onChange={(e) => setRejectionReason(e.target.value)}
                            rows={4}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-red-500 focus:border-red-500 mb-4"
                            placeholder="Enter your reason..."
                        />
                        <div className="flex justify-end gap-3">
                            <button
                                onClick={() => {
                                    setShowRejectionModal(false);
                                    setRejectionReason('');
                                }}
                                className="px-4 py-2 text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={() => {
                                    if (selectedIncident.assignedAuthority?._id === currentUser._id && ['Reported', 'Assigned'].includes(selectedIncident.status)) {
                                        handleRejectIncident(rejectionReason);
                                    } else {
                                        handleAssistanceResponse('rejected', rejectionReason);
                                    }
                                }}
                                disabled={isResponding || !rejectionReason.trim()}
                                className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 disabled:opacity-50"
                            >
                                {isResponding ? 'Submitting...' : 'Reject'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Revocation Reason Modal */}
            {showRevokeModal && selectedIncident && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 p-4">
                    <div className="bg-white rounded-lg shadow-xl w-full max-w-md p-6">
                        <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                            <X className="text-red-600" />
                            Revoke Incident Report
                        </h3>
                        <p className="text-gray-600 text-sm mb-4">
                            Are you sure you want to revoke this incident report? Please provide a valid reason for revocation. This action cannot be undone.
                        </p>
                        <textarea
                            value={revocationReason}
                            onChange={(e) => setRevocationReason(e.target.value)}
                            rows={4}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-red-500 focus:border-red-500 mb-4"
                            placeholder="Why are you revoking this report? (e.g., Resolved personally, reported by mistake...)"
                        />
                        <div className="flex justify-end gap-3">
                            <button
                                onClick={() => {
                                    setShowRevokeModal(false);
                                    setRevocationReason('');
                                }}
                                className="px-4 py-2 text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={() => handleRevokeIncident(revocationReason)}
                                disabled={isRevoking || !revocationReason.trim()}
                                className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 disabled:opacity-50"
                            >
                                {isRevoking ? 'Revoking...' : 'Confirm Revocation'}
                            </button>
                        </div>
                    </div>
                </div>
            )}


        </div>
    );
};

export default Dashboard;
