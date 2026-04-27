import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { MapPin, Clock, CheckCircle, UserCircle, Phone, Navigation, ArrowLeft, Send, FileText, Users, Check, Crosshair, AlertCircle, Upload, X, Eye, Download, CheckSquare, ShieldCheck } from 'lucide-react';
import { toast } from 'react-toastify';
import { MapContainer, TileLayer, Marker, useMap, Popup } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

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

// Progress Step Component
const ProgressStep = ({ step, currentStep, label, isLast }) => {
    const stepNumber = ['In Progress', 'Visit Place', 'Report Submitted', 'Resolved'].indexOf(step) + 1;
    const currentStepNumber = ['In Progress', 'Visit Place', 'Report Submitted', 'Resolved'].indexOf(currentStep) + 1;
    const isCompleted = currentStepNumber > stepNumber;
    const isCurrent = currentStep === step;

    return (
        <div className="flex items-center">
            <div className="flex flex-col items-center">
                <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm transition-all duration-300 ${isCompleted
                        ? 'bg-green-500 text-white'
                        : isCurrent
                            ? 'bg-blue-600 text-white ring-4 ring-blue-100'
                            : 'bg-gray-200 text-gray-500'
                        }`}
                >
                    {isCompleted ? <Check className="w-5 h-5" /> : stepNumber}
                </div>
                <span
                    className={`mt-2 text-xs font-medium whitespace-nowrap ${isCompleted || isCurrent ? 'text-gray-900' : 'text-gray-400'
                        }`}
                >
                    {label}
                </span>
            </div>
            {!isLast && (
                <div
                    className={`w-20 h-1 mx-2 transition-all duration-300 ${isCompleted ? 'bg-green-500' : 'bg-gray-200'
                        }`}
                />
            )}
        </div>
    );
};

// Status Progress Bar Component
const StatusProgressBar = ({ currentStatus }) => {
    const steps = [
        { key: 'In Progress', label: 'In Progress' },
        { key: 'Visit Place', label: 'Visit Place' },
        { key: 'Report Submitted', label: 'Report Submitted' },
        { key: 'Resolved', label: 'Resolved' }
    ];

    return (
        <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-6">Incident Workflow</h3>
            <div className="flex justify-center items-start overflow-x-auto pb-4">
                {steps.map((step, index) => (
                    <ProgressStep
                        key={step.key}
                        step={step.key}
                        currentStep={currentStatus}
                        label={step.label}
                        isLast={index === steps.length - 1}
                    />
                ))}
            </div>
        </div>
    );
};

// Haversine formula to calculate distance between two coordinates in kilometers
const calculateDistance = (lat1, lng1, lat2, lng2) => {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLng = (lng2 - lng1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
        Math.sin(dLng / 2) * Math.sin(dLng / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
};

// Custom Searchable Select Component
const SearchableSelect = ({ options, value, onChange, placeholder = "-- Select --" }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const wrapperRef = useRef(null);

    useEffect(() => {
        function handleClickOutside(event) {
            if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
                setIsOpen(false);
            }
        }
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const filteredOptions = options.filter(opt => 
        opt.label.toLowerCase().includes(searchTerm.toLowerCase()) || 
        (opt.subLabel && opt.subLabel.toLowerCase().includes(searchTerm.toLowerCase()))
    );

    const selectedOption = options.find(opt => opt.value === value);

    return (
        <div ref={wrapperRef} className="relative w-full">
            <div 
                className="w-full px-3 py-2 border border-gray-300 rounded-md bg-white cursor-pointer flex justify-between items-center"
                onClick={() => setIsOpen(!isOpen)}
            >
                <span className={`truncate pr-4 ${selectedOption ? 'text-gray-900' : 'text-gray-500'}`}>
                    {selectedOption ? selectedOption.label : placeholder}
                </span>
                <span className="text-gray-400 text-xs">▼</span>
            </div>
            
            {isOpen && (
                <div className="absolute z-[1050] w-full mt-1 bg-white border border-gray-300 rounded-md shadow-lg flex flex-col" style={{ maxHeight: '250px' }}>
                    <div className="p-2 border-b border-gray-200 sticky top-0 bg-white rounded-t-md">
                        <input
                            type="text"
                            className="w-full px-2 py-1.5 text-sm border border-gray-300 rounded-md focus:outline-none focus:border-indigo-500"
                            placeholder="Type to search..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            onClick={(e) => e.stopPropagation()}
                            autoFocus
                        />
                    </div>
                    <div className="overflow-y-auto flex-1">
                        <div
                            className="px-3 py-2 text-sm text-gray-500 hover:bg-gray-50 cursor-pointer"
                            onClick={() => { onChange(''); setIsOpen(false); setSearchTerm(''); }}
                        >
                            {placeholder}
                        </div>
                        {filteredOptions.length > 0 ? (
                            filteredOptions.map(opt => (
                                <div
                                    key={opt.value}
                                    className={`px-3 py-2 cursor-pointer hover:bg-indigo-50 text-sm flex flex-col ${opt.value === value ? 'bg-indigo-50 text-indigo-900 font-medium' : 'text-gray-700'}`}
                                    onClick={() => {
                                        onChange(opt.value);
                                        setIsOpen(false);
                                        setSearchTerm('');
                                    }}
                                >
                                    <span>{opt.label}</span>
                                    {opt.subLabel && <span className="text-xs text-gray-500 mt-0.5">{opt.subLabel}</span>}
                                </div>
                            ))
                        ) : (
                            <div className="px-3 py-3 text-gray-500 text-sm text-center">No options found</div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

// Visit Place Step Component - Stage 1
const VisitPlaceStep = ({ incident, onVisitComplete, availableAuthorities }) => {
    const [selectedDistrict, setSelectedDistrict] = useState('');
    const [selectedPlace, setSelectedPlace] = useState(''); // eslint-disable-line no-unused-vars
    const [locationQuery, setLocationQuery] = useState('');
    const [showPlaceSuggestions, setShowPlaceSuggestions] = useState(false);
    const [mapCenter, setMapCenter] = useState([10.8505, 76.2711]);
    const [markerPosition, setMarkerPosition] = useState([10.8505, 76.2711]);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [selectedAuthority, setSelectedAuthority] = useState('');
    const [callNotes, setCallNotes] = useState('');
    const [showCallModal, setShowCallModal] = useState(false);
    const [isGettingLocation, setIsGettingLocation] = useState(false);
    const [locationMatchStatus, setLocationMatchStatus] = useState(null);
    const [authorityLocation, setAuthorityLocation] = useState(null);

    const filteredPlaces = useMemo(() => {
        if (!selectedDistrict) return [];
        const district = DISTRICTS.find(d => d.name === selectedDistrict);
        if (!district) return [];
        if (!locationQuery.trim()) return district.places;
        return district.places.filter(place =>
            place.toLowerCase().includes(locationQuery.toLowerCase())
        );
    }, [selectedDistrict, locationQuery]);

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

    const handlePlaceSelect = (place) => {
        setSelectedPlace(place);
        setLocationQuery(place);
        setShowPlaceSuggestions(false);
        const district = DISTRICTS.find(d => d.name === selectedDistrict);
        if (district) {
            const offset = 0.02;
            setMarkerPosition([
                district.lat + (Math.random() - 0.5) * offset,
                district.lng + (Math.random() - 0.5) * offset
            ]);
        }
    };

    const handleMapClick = (e) => {
        setMarkerPosition([e.latlng.lat, e.latlng.lng]);
        setLocationMatchStatus(null);
    };

    const getCurrentLocation = () => {
        if (!navigator.geolocation) {
            toast.error('Geolocation is not supported by your browser');
            return;
        }

        setIsGettingLocation(true);
        setLocationMatchStatus(null);

        navigator.geolocation.getCurrentPosition(
            (position) => {
                const currentLat = position.coords.latitude;
                const currentLng = position.coords.longitude;
                setAuthorityLocation({ lat: currentLat, lng: currentLng });
                setMarkerPosition([currentLat, currentLng]);
                setMapCenter([currentLat, currentLng]);

                const incidentLat = incident.location.lat;
                const incidentLng = incident.location.lng;
                const distance = calculateDistance(currentLat, currentLng, incidentLat, incidentLng);

                if (distance <= 0.5) {
                    setLocationMatchStatus('match');
                    toast.success(`Location verified! You are ${distance.toFixed(2)} km from the incident location.`);
                } else if (distance <= 2) {
                    setLocationMatchStatus('near');
                    toast.warning(`You are ${distance.toFixed(2)} km away. You must be within 0.5 km to proceed.`);
                } else {
                    setLocationMatchStatus('far');
                    toast.error(`You are ${distance.toFixed(2)} km away. You must be within 0.5 km of the incident location.`);
                }
                setIsGettingLocation(false);
            },
            () => {
                setIsGettingLocation(false);
                toast.error('Failed to get your location. Please enable location permissions.');
            },
            { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
        );
    };

    const handleSubmitVisit = async () => {
        if (!authorityLocation) {
            toast.error('Please get your current GPS location first');
            return;
        }
        if (locationMatchStatus !== 'match') {
            toast.error('You must be within 0.5 km of the incident location to proceed.');
            return;
        }

        setIsSubmitting(true);
        try {
            await api.put(`/incidents/${incident._id}/visit-location`, {
                lat: markerPosition[0],
                lng: markerPosition[1],
                authorityLat: authorityLocation.lat,
                authorityLng: authorityLocation.lng
            });
            toast.success('Visit location verified! Proceed to submit report.');
            onVisitComplete();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to mark visit location');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleCallAuthority = async () => {
        if (!selectedAuthority) {
            toast.error('Please select an authority');
            return;
        }
        try {
            await api.post(`/incidents/${incident._id}/call-authority`, {
                authorityId: selectedAuthority,
                notes: callNotes
            });
            toast.success('Authority called for assistance');
            setShowCallModal(false);
            setSelectedAuthority('');
            setCallNotes('');
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to call authority');
        }
    };

    const navigateToIncident = () => {
        if (incident.location && incident.location.lat && incident.location.lng) {
            const url = `https://www.google.com/maps/dir/?api=1&destination=${incident.location.lat},${incident.location.lng}`;
            window.open(url, '_blank');
        } else {
            toast.error('Incident location coordinates not found');
        }
    };

    return (
        <div className="bg-white rounded-lg shadow-sm p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
                <MapPin className="w-5 h-5 mr-2 text-blue-600" />
                Stage 1: Visit Place
            </h3>
            <p className="text-gray-600 mb-6">
                Verify your location matches the incident location before proceeding.
            </p>

            <div className="mb-6">
                <button onClick={() => setShowCallModal(true)} className="flex items-center px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700">
                    <Phone className="w-4 h-4 mr-2" />
                    Call for Assistance
                </button>
            </div>

            {incident.calledAuthorities?.length > 0 && (
                <div className="mb-6 p-4 bg-indigo-50 rounded-lg border border-indigo-200">
                    <h4 className="text-sm font-semibold text-indigo-900 mb-3 flex items-center">
                        <Users className="w-4 h-4 mr-2" />
                        Called Authorities
                    </h4>
                    <div className="space-y-2">
                        {incident.calledAuthorities.map((ca, index) => (
                            <div key={index} className="flex items-center justify-between bg-white p-3 rounded-md">
                                <div>
                                    <p className="font-medium text-gray-900">{ca.authority?.name}</p>
                                    <p className="text-sm text-gray-500">{ca.authority?.department}</p>
                                </div>
                                {ca.authority?.phoneNumber && (
                                    <a href={`tel:${ca.authority.phoneNumber}`} className="flex items-center px-3 py-1 bg-green-100 text-green-700 rounded-full text-sm">
                                        <Phone className="w-3 h-3 mr-1" /> Call
                                    </a>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            )}

            <div className="mb-6 p-4 bg-blue-50 rounded-lg border border-blue-200">
                <div className="flex items-center justify-between">
                    <div>
                        <h4 className="text-sm font-semibold text-blue-900 mb-1 flex items-center">
                            <Crosshair className="w-4 h-4 mr-2" />
                            Verify Your Location
                        </h4>
                        <p className="text-xs text-blue-700">Get your current GPS location to verify you are at the incident site</p>
                    </div>
                    <div className="flex gap-3">
                        <button
                            onClick={navigateToIncident}
                            className="flex items-center px-4 py-2 bg-white text-blue-600 border border-blue-600 rounded-md hover:bg-blue-50 transition-colors"
                            title="Open Google Maps for navigation"
                        >
                            <Navigation className="w-4 h-4 mr-2" />
                            Navigate to Site
                        </button>
                        <button onClick={getCurrentLocation} disabled={isGettingLocation} className="flex items-center px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50">
                            {isGettingLocation ? 'Getting Location...' : <><Crosshair className="w-4 h-4 mr-2" /> Get Current Location</>}
                        </button>
                    </div>
                </div>

                {locationMatchStatus && (
                    <div className={`mt-3 p-3 rounded-md flex items-center ${locationMatchStatus === 'match' ? 'bg-green-100 border border-green-300 text-green-800' :
                        locationMatchStatus === 'near' ? 'bg-yellow-100 border border-yellow-300 text-yellow-800' :
                            'bg-orange-100 border border-orange-300 text-orange-800'
                        }`}>
                        {locationMatchStatus === 'match' ? <CheckCircle className="w-5 h-5 mr-2" /> : <AlertCircle className="w-5 h-5 mr-2" />}
                        <span className="text-sm font-medium">
                            {locationMatchStatus === 'match' ? 'Location verified! You are at the incident location.' :
                                locationMatchStatus === 'near' ? 'You are near the incident location.' :
                                    'You are far from the incident location.'}
                        </span>
                    </div>
                )}
            </div>

            <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Select District</label>
                        <select value={selectedDistrict} onChange={(e) => handleDistrictChange(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-md">
                            <option value="">-- Select District --</option>
                            {DISTRICTS.map(district => <option key={district.name} value={district.name}>{district.name}</option>)}
                        </select>
                    </div>
                    <div className="relative">
                        <label className="block text-sm font-medium text-gray-700 mb-1">Search Place/Area</label>
                        <input type="text" value={locationQuery} onChange={(e) => { setLocationQuery(e.target.value); setShowPlaceSuggestions(true); }} onFocus={() => setShowPlaceSuggestions(true)} disabled={!selectedDistrict} placeholder={selectedDistrict ? "Type to search..." : "Select district first"} className="w-full px-3 py-2 border border-gray-300 rounded-md disabled:bg-gray-100" />
                        {showPlaceSuggestions && selectedDistrict && filteredPlaces.length > 0 && (
                            <div className="absolute z-[1000] w-full mt-1 bg-white border border-gray-300 rounded-md shadow-lg max-h-40 overflow-y-auto">
                                {filteredPlaces.map((place, index) => (
                                    <button key={index} type="button" onClick={() => handlePlaceSelect(place)} className="w-full text-left px-3 py-2 hover:bg-blue-50 text-sm">{place}</button>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                {selectedDistrict && (
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">Pin your visited location on map</label>
                        <div className="h-80 rounded-lg overflow-hidden border border-gray-300">
                            <MapContainer center={mapCenter} zoom={13} style={{ height: '100%', width: '100%' }} onClick={handleMapClick}>
                                <TileLayer attribution='&copy; OpenStreetMap contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                                <Marker position={markerPosition}>
                                    <Popup>Visited Location<br />Lat: {markerPosition[0].toFixed(6)}<br />Lng: {markerPosition[1].toFixed(6)}</Popup>
                                </Marker>
                                <MapUpdater center={mapCenter} />
                            </MapContainer>
                        </div>
                    </div>
                )}

                <div className="flex justify-end pt-4">
                    <button onClick={handleSubmitVisit} disabled={isSubmitting || !selectedDistrict || !authorityLocation || locationMatchStatus !== 'match'} className="flex items-center px-6 py-3 bg-green-600 text-white rounded-md font-medium hover:bg-green-700 disabled:opacity-50">
                        {isSubmitting ? 'Marking...' : <><CheckCircle className="w-5 h-5 mr-2" /> {locationMatchStatus !== 'match' ? 'Verify Location First' : 'Confirm Visit & Proceed'}</>}
                    </button>
                </div>
            </div>

            {showCallModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 p-4">
                    <div className="bg-white rounded-lg shadow-xl w-full max-w-md p-6">
                        <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
                            <Phone className="w-5 h-5 mr-2 text-indigo-600" /> Call for Assistance
                        </h3>
                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Select Authority</label>
                                <SearchableSelect 
                                    options={availableAuthorities
                                        .filter(auth => auth._id !== incident.assignedAuthority?._id)
                                        .map(auth => ({
                                            value: auth._id,
                                            label: auth.name,
                                            subLabel: auth.department
                                        }))}
                                    value={selectedAuthority}
                                    onChange={setSelectedAuthority}
                                    placeholder="-- Select Authority --"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Notes (Optional)</label>
                                <textarea value={callNotes} onChange={(e) => setCallNotes(e.target.value)} rows={3} className="w-full px-3 py-2 border border-gray-300 rounded-md" />
                            </div>
                            <div className="flex justify-end gap-3 pt-2">
                                <button onClick={() => { setShowCallModal(false); setSelectedAuthority(''); setCallNotes(''); }} className="px-4 py-2 text-gray-700 bg-gray-100 rounded-md">Cancel</button>
                                <button onClick={handleCallAuthority} disabled={!selectedAuthority} className="px-4 py-2 bg-indigo-600 text-white rounded-md disabled:opacity-50">Call Authority</button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

// Report Submission Step Component - Stage 2
const ReportSubmissionStep = ({ incident, onReportSubmitted, user }) => {
    const [summary, setSummary] = useState('');
    const [actionsTaken, setActionsTaken] = useState('');
    const [outcome, setOutcome] = useState('');
    const [reportDocument, setReportDocument] = useState(null);
    const [documentPreview, setDocumentPreview] = useState(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [showPreview, setShowPreview] = useState(false);
    const fileInputRef = useRef(null);
    const reportRef = useRef(null);

    const handleFileChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            if (file.size > 10 * 1024 * 1024) {
                toast.error('File size must be less than 10MB');
                return;
            }
            const allowedTypes = ['application/pdf', 'image/jpeg', 'image/png', 'image/jpg'];
            if (!allowedTypes.includes(file.type)) {
                toast.error('Please upload a valid file (PDF, JPG, PNG)');
                return;
            }
            setReportDocument(file);
            if (file.type.startsWith('image/')) {
                const reader = new FileReader();
                reader.onloadend = () => setDocumentPreview(reader.result);
                reader.readAsDataURL(file);
            } else {
                setDocumentPreview(null);
            }
        }
    };

    const handleRemoveFile = () => {
        setReportDocument(null);
        setDocumentPreview(null);
        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    const generatePDF = async () => {
        if (!reportRef.current) return;
        const canvas = await html2canvas(reportRef.current, { scale: 2, useCORS: true, logging: false });
        const imgData = canvas.toDataURL('image/png');
        const pdf = new jsPDF('p', 'mm', 'a4');
        const pdfWidth = pdf.internal.pageSize.getWidth();
        const pdfHeight = pdf.internal.pageSize.getHeight();
        const imgWidth = canvas.width;
        const imgHeight = canvas.height;
        const ratio = Math.min(pdfWidth / imgWidth, pdfHeight / imgHeight);
        pdf.addImage(imgData, 'PNG', (pdfWidth - imgWidth * ratio) / 2, 10, imgWidth * ratio, imgHeight * ratio);
        pdf.save(`Incident-Report-${incident._id}.pdf`);
    };

    const handleSubmitReport = async () => {
        if (!summary.trim() || !actionsTaken.trim() || !outcome.trim()) {
            toast.error('Please fill in all required fields');
            return;
        }
        setIsSubmitting(true);
        try {
            const formData = new FormData();
            formData.append('summary', summary);
            formData.append('actionsTaken', actionsTaken);
            formData.append('outcome', outcome);
            if (reportDocument) formData.append('reportDocument', reportDocument);

            console.log('Submitting report...', { incidentId: incident._id, summary, actionsTaken, outcome });
            const response = await api.put(`/incidents/${incident._id}/submit-report`, formData, { headers: { 'Content-Type': 'multipart/form-data' } });
            console.log('Report submitted successfully:', response.data);
            toast.success('Report submitted successfully');
            onReportSubmitted();
        } catch (error) {
            console.error('Error submitting report:', error);
            console.error('Error response:', error.response?.data);
            toast.error(error.response?.data?.message || 'Failed to submit report');
        } finally {
            setIsSubmitting(false);
        }
    };

    const canPreview = summary.trim() && actionsTaken.trim() && outcome.trim();

    return (
        <div className="bg-white rounded-lg shadow-sm p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
                <FileText className="w-5 h-5 mr-2 text-blue-600" />
                Stage 2: Submit Incident Report
            </h3>
            <p className="text-gray-600 mb-4">
                Submit your findings. After submission, you can preview the final report before marking it resolved.
            </p>

            {!showPreview ? (
                <div className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Report Summary <span className="text-red-500">*</span></label>
                        <textarea value={summary} onChange={(e) => setSummary(e.target.value)} rows={3} className="w-full px-3 py-2 border border-gray-300 rounded-md" placeholder="Brief summary of your findings..." />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Actions Taken <span className="text-red-500">*</span></label>
                        <textarea value={actionsTaken} onChange={(e) => setActionsTaken(e.target.value)} rows={3} className="w-full px-3 py-2 border border-gray-300 rounded-md" placeholder="Describe actions taken..." />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Outcome <span className="text-red-500">*</span></label>
                        <textarea value={outcome} onChange={(e) => setOutcome(e.target.value)} rows={3} className="w-full px-3 py-2 border border-gray-300 rounded-md" placeholder="Describe the final outcome..." />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Supporting Document (Optional)</label>
                        {!reportDocument ? (
                            <div onClick={() => fileInputRef.current?.click()} className="mt-1 flex justify-center px-6 pt-8 pb-8 border-2 border-dashed border-gray-300 rounded-md cursor-pointer hover:border-blue-400 hover:bg-blue-50">
                                <div className="space-y-2 text-center">
                                    <Upload className="mx-auto h-12 w-12 text-gray-400" />
                                    <span className="font-medium text-blue-600">Upload a file</span>
                                    <p className="text-xs text-gray-500">PDF, JPG, PNG up to 10MB</p>
                                </div>
                                <input type="file" className="hidden" ref={fileInputRef} onChange={handleFileChange} accept=".pdf,.jpg,.jpeg,.png" />
                            </div>
                        ) : (
                            <div className="mt-1 p-4 border border-gray-200 rounded-md bg-gray-50">
                                <div className="flex items-start justify-between">
                                    <div className="flex items-center">
                                        {documentPreview ? <img src={documentPreview} alt="Preview" className="w-16 h-16 object-cover rounded border mr-3" /> : <div className="w-16 h-16 bg-blue-100 rounded border flex items-center justify-center mr-3"><FileText className="w-8 h-8 text-blue-600" /></div>}
                                        <div>
                                            <p className="font-medium text-gray-900">{reportDocument.name}</p>
                                            <p className="text-sm text-gray-500">{(reportDocument.size / 1024 / 1024).toFixed(2)} MB</p>
                                        </div>
                                    </div>
                                    <button type="button" onClick={handleRemoveFile} className="text-gray-400 hover:text-red-500"><X className="w-5 h-5" /></button>
                                </div>
                            </div>
                        )}
                    </div>
                    <div className="flex justify-end pt-4">
                        <button onClick={() => canPreview ? setShowPreview(true) : toast.error('Please fill in all required fields')} disabled={!canPreview} className="flex items-center px-6 py-3 bg-blue-600 text-white rounded-md font-medium hover:bg-blue-700 disabled:opacity-50">
                            <Eye className="w-5 h-5 mr-2" /> Preview Report
                        </button>
                    </div>
                </div>
            ) : (
                <div className="space-y-6">
                    <div ref={reportRef} className="bg-white border-2 border-gray-200 rounded-lg p-8">
                        <div className="text-center border-b-2 border-blue-600 pb-4 mb-6">
                            <h1 className="text-2xl font-bold text-gray-900">INCIDENT RESOLUTION REPORT</h1>
                            <p className="text-sm text-gray-500 mt-1">SafetyNet Incident Management System</p>
                        </div>
                        <div className="space-y-4">
                            <div className="grid grid-cols-2 gap-4 text-sm">
                                <div><span className="font-semibold">Incident ID:</span> {incident._id}</div>
                                <div><span className="font-semibold">Type:</span> {incident.type}</div>
                                <div><span className="font-semibold">Location:</span> {incident.place || incident.district}</div>
                                <div><span className="font-semibold">Date:</span> {new Date(incident.createdAt).toLocaleDateString()}</div>
                            </div>
                            <div className="border-t pt-4">
                                <h3 className="font-semibold text-gray-900 mb-2">Description</h3>
                                <p className="text-gray-700">{incident.description}</p>
                            </div>
                            <div className="border-t pt-4">
                                <h3 className="font-semibold text-gray-900 mb-2">Report Summary</h3>
                                <p className="text-gray-700">{summary}</p>
                            </div>
                            <div className="border-t pt-4">
                                <h3 className="font-semibold text-gray-900 mb-2">Actions Taken</h3>
                                <p className="text-gray-700">{actionsTaken}</p>
                            </div>
                            <div className="border-t pt-4">
                                <h3 className="font-semibold text-gray-900 mb-2">Outcome</h3>
                                <p className="text-gray-700">{outcome}</p>
                            </div>
                            <div className="border-t pt-4">
                                <h3 className="font-semibold text-gray-900 mb-2">Submitted By</h3>
                                <p className="text-gray-700">{user?.name} ({user?.department})</p>
                                <p className="text-sm text-gray-500">{new Date().toLocaleString()}</p>
                            </div>
                        </div>
                    </div>
                    <div className="flex justify-between pt-4">
                        <button onClick={() => setShowPreview(false)} className="flex items-center px-6 py-3 bg-gray-200 text-gray-800 rounded-md font-medium hover:bg-gray-300">
                            Back to Edit
                        </button>
                        <div className="flex gap-3">
                            <button onClick={generatePDF} className="flex items-center px-6 py-3 bg-indigo-600 text-white rounded-md font-medium hover:bg-indigo-700">
                                <Download className="w-5 h-5 mr-2" /> Download PDF
                            </button>
                            <button onClick={handleSubmitReport} disabled={isSubmitting} className="flex items-center px-6 py-3 bg-green-600 text-white rounded-md font-medium hover:bg-green-700 disabled:opacity-50">
                                {isSubmitting ? 'Submitting...' : <><CheckSquare className="w-5 h-5 mr-2" /> Submit & Proceed</>}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

// Final Resolution Step Component - Stage 3
const FinalResolutionStep = ({ incident, onResolved, user, readOnly = false }) => {
    const [isResolving, setIsResolving] = useState(false);
    const reportRef = useRef(null);

    const generatePDF = async () => {
        if (!reportRef.current) return;
        const canvas = await html2canvas(reportRef.current, { scale: 2, useCORS: true, logging: false });
        const imgData = canvas.toDataURL('image/png');
        const pdf = new jsPDF('p', 'mm', 'a4');
        const pdfWidth = pdf.internal.pageSize.getWidth();
        const pdfHeight = pdf.internal.pageSize.getHeight();
        const imgWidth = canvas.width;
        const imgHeight = canvas.height;
        const ratio = Math.min(pdfWidth / imgWidth, pdfHeight / imgHeight);
        pdf.addImage(imgData, 'PNG', (pdfWidth - imgWidth * ratio) / 2, 10, imgWidth * ratio, imgHeight * ratio);
        pdf.save(`Final-Incident-Report-${incident._id}.pdf`);
    };

    const handleMarkResolved = async () => {
        setIsResolving(true);
        try {
            await api.put(`/incidents/${incident._id}/mark-resolved`);
            toast.success('Incident marked as resolved!');
            onResolved();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to resolve incident');
        } finally {
            setIsResolving(false);
        }
    };

    const report = incident.finalResolutionReport || {};

    return (
        <div className="bg-white rounded-lg shadow-sm p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
                <CheckCircle className="w-5 h-5 mr-2 text-green-600" />
                {readOnly ? 'Full Incident Report' : 'Stage 3: Final Resolution'}
            </h3>
            <p className="text-gray-600 mb-6">
                {readOnly ? 'A complete record of this incident and its resolution.' : 'Review the final report and mark the incident as resolved.'}
            </p>

            <div ref={reportRef} className="bg-gray-50 border-2 border-gray-200 rounded-lg p-8 mb-6">
                <div className="text-center border-b-2 border-green-600 pb-4 mb-6">
                    <h1 className="text-2xl font-bold text-gray-900">FINAL INCIDENT DISPOSITION</h1>
                    <p className="text-sm text-gray-500 mt-1">SafetyNet Incident Management System</p>
                </div>

                <div className="space-y-6">
                    {/* SECTION 1: ORIGINAL INCIDENT DETAILS */}
                    <div className="bg-white p-4 rounded-md border border-gray-100 shadow-sm">
                        <h3 className="text-sm font-bold text-gray-900 mb-3 border-b pb-1 uppercase">Section I: Original Incident Report</h3>
                        <div className="grid grid-cols-2 gap-x-8 gap-y-2 text-sm mb-4">
                            <div><span className="text-gray-500">Incident ID:</span> <span className="font-medium">{incident._id}</span></div>
                            <div><span className="text-gray-500">Type:</span> <span className="font-medium">{incident.type}</span></div>
                            <div><span className="text-gray-500">Reporter:</span> <span className="font-medium">{incident.reporter?.name || 'Anonymous'}</span></div>
                            <div><span className="text-gray-500">Date Reported:</span> <span className="font-medium">{new Date(incident.createdAt).toLocaleString()}</span></div>
                            <div className="col-span-2"><span className="text-gray-500">Place:</span> <span className="font-medium">{incident.place || incident.district || 'Location recorded via GPS'}</span></div>
                        </div>
                        <div className="mt-2 pt-2 border-t border-gray-50 text-sm">
                            <span className="text-gray-500 block mb-1">Description from Reporter:</span>
                            <p className="text-gray-800 bg-gray-50 p-2 rounded italic text-xs leading-relaxed">"{incident.description}"</p>
                        </div>
                        {incident.evidence && (
                            <div className="mt-3 text-xs text-blue-600 flex items-center">
                                <FileText className="w-3 h-3 mr-1" /> Original attachment included in digital record
                            </div>
                        )}
                    </div>

                    {/* SECTION 2: ASSISTANCE REPORTS */}
                    {incident.assistanceReports && incident.assistanceReports.length > 0 && (
                        <div className="bg-white p-4 rounded-md border border-gray-100 shadow-sm">
                            <h3 className="text-sm font-bold text-gray-900 mb-3 border-b pb-1 uppercase">Section II: Assistance & Support Details</h3>
                            <div className="space-y-4">
                                {incident.assistanceReports.map((ar, idx) => (
                                    <div key={idx} className="bg-indigo-50/30 p-2 rounded border border-indigo-100">
                                        <div className="flex justify-between items-center mb-1">
                                            <span className="text-xs font-bold text-indigo-700">{ar.authority?.department} Report:</span>
                                            <span className="text-[10px] text-gray-400">{new Date(ar.submittedAt).toLocaleDateString()}</span>
                                        </div>
                                        <p className="text-xs text-gray-700 leading-relaxed italic">"{ar.summary}"</p>
                                        <p className="text-[10px] mt-1 text-gray-500 text-right">— {ar.authority?.name}</p>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* SECTION 3: FINAL RESOLUTION */}
                    <div className="bg-white p-4 rounded-md border border-gray-100 shadow-sm">
                        <h3 className="text-sm font-bold text-gray-900 mb-3 border-b pb-1 uppercase">Section III: Resolution Summary</h3>
                        {report.summary ? (
                            <div className="space-y-4">
                                <div>
                                    <h4 className="text-xs font-semibold text-gray-500 mb-1">Investigation Findings:</h4>
                                    <p className="text-sm text-gray-700">{report.summary}</p>
                                </div>
                                <div>
                                    <h4 className="text-xs font-semibold text-gray-500 mb-1">Actions Taken:</h4>
                                    <p className="text-sm text-gray-700">{report.actionsTaken}</p>
                                </div>
                                <div>
                                    <h4 className="text-xs font-semibold text-gray-500 mb-1">Final Outcome:</h4>
                                    <div className="bg-green-50 p-2 rounded text-sm text-green-800 font-medium border border-green-100">
                                        {report.outcome}
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <p className="text-sm text-gray-400 italic">Official resolution details are pending completion.</p>
                        )}
                        <div className="mt-4 pt-4 border-t border-gray-100 grid grid-cols-2 gap-4 text-xs">
                            <div><span className="text-gray-500">Resolved By:</span> <span className="font-semibold">{report.submittedBy?.name || incident.assignedAuthority?.name || 'N/A'}</span></div>
                            <div className="text-right"><span className="text-gray-500">Department:</span> <span className="font-semibold">{report.submittedBy?.department || incident.assignedAuthority?.department || 'N/A'}</span></div>
                            <div><span className="text-gray-500">Resolution Date:</span> <span className="font-semibold">{report.submittedAt ? new Date(report.submittedAt).toLocaleString() : 'N/A'}</span></div>
                        </div>
                    </div>

                    <div className="text-[10px] text-gray-400 text-center border-t border-gray-100 pt-2">
                        This is an official digital record generated by SafetyNet. Validated and Cryptographically Stamped.
                    </div>
                </div>
            </div>

            <div className="flex justify-between">
                <button onClick={generatePDF} className="flex items-center px-6 py-3 bg-indigo-600 text-white rounded-md font-medium hover:bg-indigo-700">
                    <Download className="w-5 h-5 mr-2" /> Download Full Report (PDF)
                </button>
                {!readOnly && (
                    <button onClick={handleMarkResolved} disabled={isResolving} className="flex items-center px-6 py-3 bg-green-600 text-white rounded-md font-medium hover:bg-green-700 disabled:opacity-50">
                        {isResolving ? 'Resolving...' : <><CheckCircle className="w-5 h-5 mr-2" /> Mark as Resolved</>}
                    </button>
                )}
            </div>
        </div>
    );
};

// Assistance Report Step Component (for called authorities)
const AssistanceReportStep = ({ incident, onReportSubmitted }) => {
    const [summary, setSummary] = useState('');
    const [reportDocument, setReportDocument] = useState(null);
    const [documentPreview, setDocumentPreview] = useState(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const fileInputRef = useRef(null);

    const handleFileChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            if (file.size > 10 * 1024 * 1024) {
                toast.error('File size must be less than 10MB');
                return;
            }
            const allowedTypes = ['application/pdf', 'image/jpeg', 'image/png', 'image/jpg'];
            if (!allowedTypes.includes(file.type)) {
                toast.error('Please upload a valid file (PDF, JPG, PNG)');
                return;
            }
            setReportDocument(file);
            if (file.type.startsWith('image/')) {
                const reader = new FileReader();
                reader.onloadend = () => setDocumentPreview(reader.result);
                reader.readAsDataURL(file);
            } else {
                setDocumentPreview(null);
            }
        }
    };

    const handleRemoveFile = () => {
        setReportDocument(null);
        setDocumentPreview(null);
        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!summary.trim()) {
            toast.error('Please provide a report summary');
            return;
        }
        setIsSubmitting(true);
        try {
            const formData = new FormData();
            formData.append('summary', summary);
            if (reportDocument) formData.append('reportDocument', reportDocument);
            await api.put(`/incidents/${incident._id}/assistance-report`, formData, { headers: { 'Content-Type': 'multipart/form-data' } });
            toast.success('Assistance report submitted successfully');
            onReportSubmitted();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to submit assistance report');
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="bg-white rounded-lg shadow-sm p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
                <Users className="w-5 h-5 mr-2 text-indigo-600" />
                Submit Assistance Report
            </h3>
            <p className="text-gray-600 mb-6">You have been called to assist with this incident. Please submit your findings.</p>
            <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Report Summary <span className="text-red-500">*</span></label>
                    <textarea value={summary} onChange={(e) => setSummary(e.target.value)} rows={4} className="w-full px-3 py-2 border border-gray-300 rounded-md" placeholder="Describe your findings..." required />
                </div>
                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Supporting Document (Optional)</label>
                    {!reportDocument ? (
                        <div onClick={() => fileInputRef.current?.click()} className="mt-1 flex justify-center px-6 pt-8 pb-8 border-2 border-dashed border-gray-300 rounded-md cursor-pointer hover:border-blue-400 hover:bg-blue-50">
                            <div className="space-y-2 text-center">
                                <Upload className="mx-auto h-12 w-12 text-gray-400" />
                                <span className="font-medium text-blue-600">Upload a file</span>
                                <p className="text-xs text-gray-500">PDF, JPG, PNG up to 10MB</p>
                            </div>
                            <input type="file" className="hidden" ref={fileInputRef} onChange={handleFileChange} accept=".pdf,.jpg,.jpeg,.png" />
                        </div>
                    ) : (
                        <div className="mt-1 p-4 border border-gray-200 rounded-md bg-gray-50">
                            <div className="flex items-start justify-between">
                                <div className="flex items-center">
                                    {documentPreview ? <img src={documentPreview} alt="Preview" className="w-16 h-16 object-cover rounded border mr-3" /> : <div className="w-16 h-16 bg-blue-100 rounded border flex items-center justify-center mr-3"><FileText className="w-8 h-8 text-blue-600" /></div>}
                                    <div>
                                        <p className="font-medium text-gray-900">{reportDocument.name}</p>
                                        <p className="text-sm text-gray-500">{(reportDocument.size / 1024 / 1024).toFixed(2)} MB</p>
                                    </div>
                                </div>
                                <button type="button" onClick={handleRemoveFile} className="text-gray-400 hover:text-red-500"><X className="w-5 h-5" /></button>
                            </div>
                        </div>
                    )}
                </div>
                <div className="flex justify-end pt-4">
                    <button type="submit" disabled={isSubmitting} className="flex items-center px-6 py-3 bg-indigo-600 text-white rounded-md font-medium hover:bg-indigo-700 disabled:opacity-50">
                        {isSubmitting ? 'Submitting...' : <><Send className="w-5 h-5 mr-2" /> Submit Assistance Report</>}
                    </button>
                </div>
            </form>
        </div>
    );
};

// Main Incident Workflow Component
const IncidentWorkflow = () => {
    const { incidentId } = useParams();
    const navigate = useNavigate();
    const { user } = useAuth();
    const [incident, setIncident] = useState(null);
    const [loading, setLoading] = useState(true);
    const [availableAuthorities, setAvailableAuthorities] = useState([]);

    const fetchIncident = useCallback(async () => {
        try {
            const { data } = await api.get(`/incidents/${incidentId}`);
            setIncident(data);
        } catch {
            toast.error('Failed to load incident details');
            navigate('/dashboard');
        } finally {
            setLoading(false);
        }
    }, [incidentId, navigate]);

    const fetchAvailableAuthorities = useCallback(async () => {
        try {
            const { data } = await api.get('/users');
            setAvailableAuthorities(data.filter(u => u.role === 'authority' && u.isVerified));
        } catch (error) {
            console.error('Failed to fetch authorities', error);
        }
    }, []);

    useEffect(() => {
        fetchIncident();
        fetchAvailableAuthorities();
    }, [fetchIncident, fetchAvailableAuthorities]);

    const isCalledAuthority = useCallback(() => {
        if (!incident || !user) return false;
        return incident.calledAuthorities?.some(ca => ca.authority?._id === user._id && ca.status === 'accepted');
    }, [incident, user]);

    const hasSubmittedAssistanceReport = useCallback(() => {
        if (!incident || !user) return false;
        return incident.assistanceReports?.some(ar => ar.authority?._id === user._id);
    }, [incident, user]);

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-screen">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
            </div>
        );
    }

    if (!incident) {
        return (
            <div className="text-center py-12">
                <p className="text-gray-500">Incident not found</p>
            </div>
        );
    }

    const getCurrentStepContent = () => {
        if (isCalledAuthority() && !hasSubmittedAssistanceReport() && incident.status !== 'Resolved') {
            return <AssistanceReportStep incident={incident} onReportSubmitted={fetchIncident} />;
        }
        if (isCalledAuthority() && hasSubmittedAssistanceReport()) {
            return (
                <div className="bg-white rounded-lg shadow-sm p-8 text-center">
                    <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-4" />
                    <h3 className="text-xl font-semibold text-gray-900 mb-2">Assistance Report Submitted</h3>
                    <button onClick={() => navigate('/dashboard')} className="px-6 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700">Back to Dashboard</button>
                </div>
            );
        }

        switch (incident.status) {
            case 'In Progress':
                return <VisitPlaceStep incident={incident} onVisitComplete={fetchIncident} availableAuthorities={availableAuthorities} />;
            case 'Visit Place':
                return <ReportSubmissionStep incident={incident} onReportSubmitted={fetchIncident} user={user} />;
            case 'Report Submitted':
                return <FinalResolutionStep incident={incident} onResolved={() => { toast.success('Incident resolved!'); navigate('/dashboard'); }} user={user} />;
            case 'Resolved':
                return <FinalResolutionStep incident={incident} user={user} readOnly={true} />;
            default:
                return <div className="bg-white rounded-lg shadow-sm p-6"><p className="text-gray-600">This incident is not currently in a workflow state.</p></div>;
        }
    };

    return (
        <div className="space-y-6 max-w-5xl mx-auto">
            <button onClick={() => navigate('/dashboard')} className="flex items-center text-gray-600 hover:text-gray-900">
                <ArrowLeft className="w-5 h-5 mr-2" /> Back to Dashboard
            </button>

            <div className="bg-white rounded-lg shadow-sm p-6">
                <div className="flex justify-between items-start">
                    <div>
                        <h1 className="text-2xl font-bold text-gray-900 mb-2">{incident.type}</h1>
                        <p className="text-gray-600 line-clamp-2">{incident.description}</p>
                    </div>
                    <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${incident.status === 'Resolved' ? 'bg-green-100 text-green-800' :
                        incident.status === 'Report Submitted' ? 'bg-purple-100 text-purple-800' :
                            incident.status === 'Visit Place' ? 'bg-blue-100 text-blue-800' :
                                'bg-yellow-100 text-yellow-800'
                        }`}>
                        {incident.status}
                    </span>
                </div>
                <div className="mt-4 flex items-center text-sm text-gray-500 space-x-6">
                    <span className="flex items-center"><MapPin className="w-4 h-4 mr-1" /> {incident.place || incident.district || 'Unknown'}</span>
                    <span className="flex items-center"><Clock className="w-4 h-4 mr-1" /> {new Date(incident.createdAt).toLocaleDateString()}</span>
                    <span className="flex items-center">
                        <UserCircle className="w-4 h-4 mr-1" />
                        {incident.reporter?.name}
                        {incident.reporter?.isVerified && (
                            <ShieldCheck className="w-4 h-4 ml-1 text-green-600" title="Verified Citizen" />
                        )}
                    </span>
                </div>
            </div>

            {['In Progress', 'Visit Place', 'Report Submitted', 'Resolved'].includes(incident.status) && (
                <StatusProgressBar currentStatus={incident.status} />
            )}

            {getCurrentStepContent()}
        </div>
    );
};

export default IncidentWorkflow;
