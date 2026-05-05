import { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { toast } from 'react-toastify';
import { MapPin, Upload, AlertCircle, Building2, Navigation, Search, Check, MousePointer2, Info } from 'lucide-react';
import { MapContainer, TileLayer, Marker, useMapEvents, useMap } from 'react-leaflet';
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

// Map component to handle clicks and update position
function LocationPicker({ onLocationSelect, position }) {
    useMapEvents({
        click(e) {
            onLocationSelect(e.latlng.lat, e.latlng.lng);
        },
    });

    return position ? <Marker position={position} /> : null;
}

// Component to center map when coordinates change
function MapCenterer({ center }) {
    const map = useMap();
    useEffect(() => {
        if (center && center[0] && center[1]) {
            map.setView(center, 15);
        }
    }, [center, map]);
    return null;
}

// India boundaries: [North-East, South-West]
const INDIA_BOUNDS = [
    [35.5137, 97.3994], // North-East
    [6.7445, 68.1766]   // South-West
];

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
    const [locationMode, setLocationMode] = useState('auto'); // 'auto' or 'manual'
    const [mapCenter, setMapCenter] = useState([20.5937, 78.9629]); // Default India center
    const [searchQuery, setSearchQuery] = useState('');
    const [searchResults, setSearchResults] = useState([]);
    const [searching, setSearching] = useState(false);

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
                setMapCenter([lat, lng]);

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

    const handleMapSearch = async (query) => {
        if (!query.trim()) {
            setSearchResults([]);
            return;
        }

        setSearching(true);
        try {
            const response = await fetch(
                `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=5&countrycodes=in`,
                { headers: { 'User-Agent': 'SafetyNet-App/1.0' } }
            );
            const data = await response.json();
            setSearchResults(data);
        } catch (error) {
            console.error('Error searching for location:', error);
            toast.error('Failed to search location');
        } finally {
            setSearching(false);
        }
    };

    const handleSelectSearchResult = (result) => {
        const lat = parseFloat(result.lat);
        const lng = parseFloat(result.lon);
        
        // Validate location is within India bounds
        if (lat >= INDIA_BOUNDS[1][0] && lat <= INDIA_BOUNDS[0][0] && 
            lng >= INDIA_BOUNDS[1][1] && lng <= INDIA_BOUNDS[0][1]) {
            setMapCenter([lat, lng]);
            setSearchQuery('');
            setSearchResults([]);
            setDetectedLocation(result.display_name);
        } else {
            toast.error('Please select a location within India');
        }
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

                {/* Location Selection Section */}
                <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
                    <div className="flex border-b border-gray-200">
                        <button
                            type="button"
                            onClick={() => {
                                setLocationMode('auto');
                                getLocation();
                            }}
                            className={`flex-1 py-3 px-4 text-sm font-medium flex items-center justify-center transition-colors ${locationMode === 'auto'
                                ? 'bg-blue-50 text-blue-700 border-b-2 border-blue-600'
                                : 'text-gray-500 hover:bg-gray-50'
                                }`}
                        >
                            <Navigation className="w-4 h-4 mr-2" />
                            Current Location
                        </button>
                        <button
                            type="button"
                            onClick={() => setLocationMode('manual')}
                            className={`flex-1 py-3 px-4 text-sm font-medium flex items-center justify-center transition-colors ${locationMode === 'manual'
                                ? 'bg-blue-50 text-blue-700 border-b-2 border-blue-600'
                                : 'text-gray-500 hover:bg-gray-50'
                                }`}
                        >
                            <MousePointer2 className="w-4 h-4 mr-2" />
                            Select on Map
                        </button>
                    </div>

                    <div className="p-4">
                        {locationMode === 'auto' ? (
                            <div className="space-y-4">
                                {gettingLocation ? (
                                    <div className="flex flex-col items-center justify-center py-6 text-blue-600">
                                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mb-3"></div>
                                        <span className="font-medium">Detecting your location...</span>
                                    </div>
                                ) : locationError ? (
                                    <div className="text-red-700 bg-red-50 p-4 rounded-lg border border-red-200">
                                        <div className="flex items-center mb-2">
                                            <AlertCircle className="w-5 h-5 mr-2" />
                                            <p className="font-semibold text-sm">Location Access Required</p>
                                        </div>
                                        <p className="text-xs mb-3 text-red-600">{locationError}</p>
                                        <button
                                            type="button"
                                            onClick={getLocation}
                                            className="w-full bg-red-600 text-white px-4 py-2 rounded-md text-sm font-medium hover:bg-red-700 transition-colors shadow-sm"
                                        >
                                            Try Again
                                        </button>
                                    </div>
                                ) : formData.lat && formData.lng ? (
                                    <div className="space-y-3">
                                        <div className="flex items-center text-green-700 bg-green-50 p-3 rounded-lg border border-green-100">
                                            <Check className="h-5 w-5 mr-2 flex-shrink-0" />
                                            <span className="text-sm font-medium">Current location detected successfully!</span>
                                        </div>
                                        <div className="bg-gray-50 p-4 rounded-lg border border-gray-200 space-y-2">
                                            <div className="flex items-start">
                                                <MapPin className="h-4 w-4 text-blue-600 mr-2 mt-0.5" />
                                                <p className="text-sm text-gray-800 leading-relaxed">
                                                    {detectedLocation || "Location Name Pending..."}
                                                </p>
                                            </div>
                                            <div className="flex gap-4 text-[10px] font-mono text-gray-400 pl-6">
                                                <span>LAT: {Number(formData.lat).toFixed(6)}</span>
                                                <span>LNG: {Number(formData.lng).toFixed(6)}</span>
                                            </div>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="text-center py-6">
                                        <p className="text-gray-500 mb-4 text-sm">Waiting for location access...</p>
                                        <button
                                            type="button"
                                            onClick={getLocation}
                                            className="bg-blue-600 text-white px-6 py-2 rounded-md text-sm font-medium hover:bg-blue-700 transition-colors shadow-md"
                                        >
                                            Enable Location
                                        </button>
                                    </div>
                                )}
                            </div>
                        ) : (
                            <div className="space-y-4">
                                <div className="space-y-2">
                                    <div className="relative">
                                        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                                        <input
                                            type="text"
                                            placeholder="Search for a location, street, or area..."
                                            value={searchQuery}
                                            onChange={(e) => {
                                                setSearchQuery(e.target.value);
                                                handleMapSearch(e.target.value);
                                            }}
                                            className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                                        />
                                    </div>
                                    {searchResults.length > 0 && (
                                        <div className="border border-gray-200 rounded-lg bg-white shadow-lg z-10 max-h-48 overflow-y-auto">
                                            {searchResults.map((result, idx) => (
                                                <button
                                                    key={idx}
                                                    type="button"
                                                    onClick={() => handleSelectSearchResult(result)}
                                                    className="w-full text-left px-4 py-2 hover:bg-blue-50 transition-colors border-b border-gray-100 last:border-b-0 text-xs sm:text-sm"
                                                >
                                                    <div className="flex items-start gap-2">
                                                        <MapPin className="w-3 h-3 sm:w-4 sm:h-4 text-blue-600 mt-0.5 flex-shrink-0" />
                                                        <div className="min-w-0 flex-1">
                                                            <p className="font-medium text-gray-800 truncate">{result.name || result.display_name?.split(',')[0]}</p>
                                                            <p className="text-gray-500 text-xs truncate">{result.display_name}</p>
                                                        </div>
                                                    </div>
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </div>
                                <p className="text-xs text-gray-500 flex items-center">
                                    <Info className="w-3 h-3 mr-1" />
                                    Click on the map to mark the incident location precisely.
                                </p>
                                <div className="h-[300px] rounded-lg overflow-hidden border border-gray-200 shadow-inner z-0">
                                    <MapContainer
                                        center={mapCenter}
                                        zoom={5}
                                        style={{ height: '100%', width: '100%' }}
                                        minZoom={5}
                                        maxZoom={18}
                                        maxBounds={INDIA_BOUNDS}
                                        maxBoundsViscosity={1.0}
                                    >
                                        <TileLayer
                                            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                                            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                                        />
                                        <MapCenterer center={mapCenter} />
                                        <LocationPicker
                                            position={formData.lat && formData.lng ? [formData.lat, formData.lng] : null}
                                            onLocationSelect={async (lat, lng) => {
                                                setFormData({ ...formData, lat, lng });
                                                // Reverse geocode
                                                try {
                                                    const response = await fetch(
                                                        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`,
                                                        { headers: { 'User-Agent': 'SafetyNet-App/1.0' } }
                                                    );
                                                    const data = await response.json();
                                                    if (data && data.display_name) {
                                                        setDetectedLocation(data.display_name);
                                                    }
                                                } catch (error) {
                                                    console.error('Error fetching location:', error);
                                                }
                                            }}
                                        />
                                    </MapContainer>
                                </div>
                                {formData.lat && formData.lng && (
                                    <div className="bg-blue-50 p-3 rounded-lg border border-blue-100">
                                        <div className="flex items-start">
                                            <MapPin className="h-4 w-4 text-blue-600 mr-2 mt-0.5" />
                                            <div>
                                                <p className="text-xs font-semibold text-blue-900 mb-1">Selected Location:</p>
                                                <p className="text-xs text-blue-800 leading-tight">
                                                    {detectedLocation || `${Number(formData.lat).toFixed(6)}, ${Number(formData.lng).toFixed(6)}`}
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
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
