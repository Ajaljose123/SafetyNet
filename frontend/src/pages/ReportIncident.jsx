import { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { toast } from 'react-toastify';
import { MapPin, Upload, AlertCircle, Building2, Navigation } from 'lucide-react';

const ReportIncident = () => {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(false);
    const [formData, setFormData] = useState({
        type: 'Other',
        description: '',
        lat: '',
        lng: ''
    });
    const [file, setFile] = useState(null);
    const [gettingLocation, setGettingLocation] = useState(false);
    const [detectedLocation, setDetectedLocation] = useState('');
    const [locationError, setLocationError] = useState('');

    const incidentTypes = ['Theft', 'Assault', 'Accident', 'Fire', 'Medical', 'Food', 'Other'];

    // Map incident types to departments
    const INCIDENT_TYPE_TO_DEPARTMENT = {
        'Theft': 'Police',
        'Assault': 'Police',
        'Accident': 'Police',
        'Fire': 'Fire Station',
        'Medical': 'Medical',
        'Food': 'Food',
        'Other': 'General'
    };

    // Get target department for current selected type
    const targetDepartment = useMemo(() => {
        return INCIDENT_TYPE_TO_DEPARTMENT[formData.type] || 'General';
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [formData.type]);

    // Automatically get location on component mount
    useEffect(() => {
        getLocation();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const getLocation = async () => {
        setGettingLocation(true);
        setLocationError('');
        
        if (!navigator.geolocation) {
            setLocationError('Geolocation is not supported by your browser. Please use a modern browser to report incidents.');
            setGettingLocation(false);
            toast.error('Geolocation is not supported by your browser');
            return;
        }

        navigator.geolocation.getCurrentPosition(
            async (position) => {
                const lat = position.coords.latitude;
                const lng = position.coords.longitude;
                
                setFormData({
                    ...formData,
                    lat: lat,
                    lng: lng
                });

                // Fetch location name from coordinates
                try {
                    const response = await fetch(
                        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`,
                        { headers: { 'User-Agent': 'SafetyNet-App/1.0' } }
                    );
                    const data = await response.json();
                    if (data && data.display_name) {
                        setDetectedLocation(data.display_name);
                        toast.success('Location detected successfully');
                    }
                } catch (error) {
                    console.error('Error fetching location name:', error);
                }
                
                setGettingLocation(false);
            },
            (error) => {
                let errorMsg = 'Unable to retrieve your location. ';
                
                if (error.code === 1) {
                    errorMsg += 'Please allow location access in your browser settings.';
                } else if (error.code === 2) {
                    errorMsg += 'Location services are unavailable. Please enable GPS/location on your device.';
                } else {
                    errorMsg += 'Please ensure location services are enabled and try again.';
                }
                
                setLocationError(errorMsg);
                setGettingLocation(false);
                toast.error('Location access required to report incidents');
            },
            {
                enableHighAccuracy: true,
                timeout: 10000,
                maximumAge: 0
            }
        );
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        
        // Validate that location has been obtained
        if (!formData.lat || !formData.lng) {
            toast.error('Current location is required to submit a report. Please allow location access.');
            return;
        }

        setLoading(true);

        const uploadData = new FormData();
        uploadData.append('type', formData.type);
        uploadData.append('description', formData.description);
        uploadData.append('lat', formData.lat);
        uploadData.append('lng', formData.lng);
        if (file) {
            uploadData.append('evidence', file);
        }

        try {
            await api.post('/incidents', uploadData, {
                headers: {
                    'Content-Type': 'multipart/form-data',
                },
            });
            toast.success('Incident reported successfully');
            navigate('/dashboard');
        } catch (error) {
            toast.error(error.response?.data?.message || 'Error occurred');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="max-w-3xl mx-auto bg-white rounded-xl shadow-md overflow-hidden">
            <div className="bg-blue-600 px-6 py-4">
                <h2 className="text-xl font-bold text-white flex items-center">
                    <AlertCircle className="mr-2" /> Report an Incident
                </h2>
                <p className="text-blue-100 text-sm mt-1">Please provide accurate details to help authorities.</p>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-6">
                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Incident Type</label>
                    <select
                        className="w-full border-gray-300 rounded-md shadow-sm p-3 bg-gray-50 focus:ring-blue-500 focus:border-blue-500"
                        value={formData.type}
                        onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                    >
                        {incidentTypes.map((type) => (
                            <option key={type} value={type}>{type}</option>
                        ))}
                    </select>
                    <div className="mt-2 flex items-center text-sm text-blue-700 bg-blue-50 p-2 rounded-md border border-blue-100">
                        <Building2 className="w-4 h-4 mr-2" />
                        <span>This incident will be handled by: <strong>{targetDepartment} Department</strong></span>
                    </div>
                </div>

                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Description</label>
                    <textarea
                        required
                        rows="4"
                        className="w-full border-gray-300 rounded-md shadow-sm p-3 bg-gray-50 focus:ring-blue-500 focus:border-blue-500"
                        placeholder="Describe what happened..."
                        value={formData.description}
                        onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    />
                </div>

                {/* Location Status - Auto-detected only */}
                <div className="bg-blue-50 border border-blue-200 rounded-md p-4">
                    <div className="flex items-start">
                        <MapPin className="h-5 w-5 text-blue-600 mr-3 mt-0.5 flex-shrink-0" />
                        <div className="flex-1">
                            <p className="text-sm font-semibold text-blue-900 mb-2">Current Location Required</p>
                            {gettingLocation ? (
                                <div className="flex items-center text-blue-700">
                                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600 mr-2"></div>
                                    <span>Detecting your location...</span>
                                </div>
                            ) : locationError ? (
                                <div className="text-red-700 bg-red-50 p-3 rounded border border-red-200">
                                    <p className="font-medium mb-1">Location Access Required</p>
                                    <p className="text-sm">{locationError}</p>
                                    <button
                                        onClick={getLocation}
                                        className="mt-2 text-sm bg-red-600 text-white px-4 py-2 rounded hover:bg-red-700"
                                    >
                                        Try Again
                                    </button>
                                </div>
                            ) : formData.lat && formData.lng ? (
                                <div>
                                    <div className="flex items-center text-green-700 mb-2">
                                        <svg className="h-5 w-5 mr-2" fill="currentColor" viewBox="0 0 20 20">
                                            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                                        </svg>
                                        <span className="font-medium">Location detected successfully!</span>
                                    </div>
                                    <div className="text-xs text-blue-600 bg-white p-2 rounded border border-blue-100">
                                        <p className="font-mono">Lat: {Number(formData.lat).toFixed(6)}, Lng: {Number(formData.lng).toFixed(6)}</p>
                                        {detectedLocation && (
                                            <p className="mt-1 text-blue-800">{detectedLocation}</p>
                                        )}
                                    </div>
                                </div>
                            ) : (
                                <div className="text-orange-700">
                                    <p>Waiting for location access...</p>
                                    <button
                                        type="button"
                                        onClick={getLocation}
                                        className="mt-2 text-sm bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700"
                                    >
                                        Enable Location
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Upload Evidence (Optional)</label>
                    <div className="mt-1 flex justify-center px-6 pt-5 pb-6 border-2 border-gray-300 border-dashed rounded-md hover:border-blue-400 transition-colors">
                        <div className="space-y-1 text-center">
                            <Upload className="mx-auto h-12 w-12 text-gray-400" />
                            <div className="flex text-sm text-gray-600 justify-center">
                                <label className="relative cursor-pointer bg-white rounded-md font-medium text-blue-600 hover:text-blue-500 focus-within:outline-none">
                                    <span>Upload a file</span>
                                    <input
                                        type="file"
                                        className="sr-only"
                                        onChange={(e) => setFile(e.target.files[0])}
                                        accept="image/*,video/*"
                                    />
                                </label>
                            </div>
                            <p className="text-xs text-gray-500">PNG, JPG, MP4 up to 10MB</p>
                            {file && <p className="text-sm text-green-600 font-medium">{file.name}</p>}
                        </div>
                    </div>
                </div>

                <div className="flex justify-end pt-4">
                    <button
                        type="button"
                        onClick={() => navigate('/dashboard')}
                        className="bg-white py-2 px-4 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 hover:bg-gray-50 focus:outline-none mr-3"
                    >
                        Cancel
                    </button>
                    <button
                        type="submit"
                        disabled={loading}
                        className="bg-blue-600 py-2 px-6 border border-transparent rounded-md shadow-sm text-sm font-medium text-white hover:bg-blue-700 focus:outline-none disabled:opacity-50"
                    >
                        {loading ? 'Submitting...' : 'Submit Report'}
                    </button>
                </div>
            </form>
        </div>
    );
};

export default ReportIncident;
