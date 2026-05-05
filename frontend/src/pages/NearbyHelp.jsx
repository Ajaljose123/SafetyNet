import { useState, useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import { MapPin, Phone, Shield, Navigation, Search, Filter } from 'lucide-react';
import api from '../services/api';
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

// Custom icons for different authority types
const createIcon = (color) => new L.Icon({
    iconUrl: `https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-${color}.png`,
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
    shadowSize: [41, 41]
});

const icons = {
    'Police': createIcon('blue'),
    'Fire Station': createIcon('red'),
    'Medical': createIcon('green'),
    'Food': createIcon('orange'),
    'Social Worker': createIcon('gold'),
    'General': createIcon('gold'),
    'user': createIcon('violet')
};

function MapUpdater({ center }) {
    const map = useMap();
    useEffect(() => {
        if (center) map.setView(center, 13);
    }, [center, map]);
    return null;
}

const NearbyHelp = () => {
    const [authorities, setAuthorities] = useState([]);
    const [userLocation, setUserLocation] = useState(null);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [filterType, setFilterType] = useState('All');

    useEffect(() => {
        // Get user location
        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(
                (position) => {
                    setUserLocation([position.coords.latitude, position.coords.longitude]);
                },
                (error) => {
                    console.error('Error getting location:', error);
                    // Default to Kerala center if blocked
                    setUserLocation([10.8505, 76.2711]);
                }
            );
        }

        const fetchAuthorities = async () => {
            try {
                const { data } = await api.get('/users');
                const verifiedAuthorities = data.filter(u => u.role === 'authority' && u.isVerified);
                setAuthorities(verifiedAuthorities);
            } catch (error) {
                console.error('Failed to fetch authorities:', error);
            } finally {
                setLoading(false);
            }
        };

        fetchAuthorities();
    }, []);

    const calculateDistance = (lat1, lon1, lat2, lon2) => {
        if (!lat1 || !lon1 || !lat2 || !lon2) return null;
        const R = 6371; // km
        const dLat = (lat2 - lat1) * Math.PI / 180;
        const dLon = (lon2 - lon1) * Math.PI / 180;
        const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
                  Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
                  Math.sin(dLon / 2) * Math.sin(dLon / 2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        return R * c;
    };

    const sortedAuthorities = authorities
        .map(auth => ({
            ...auth,
            distance: userLocation ? calculateDistance(userLocation[0], userLocation[1], auth.location?.lat, auth.location?.lng) : null
        }))
        .filter(auth => {
            const matchesSearch = auth.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
                                auth.department?.toLowerCase().includes(searchTerm.toLowerCase());
            const matchesFilter = filterType === 'All' || auth.department === filterType;
            return matchesSearch && matchesFilter;
        })
        .sort((a, b) => (a.distance || Infinity) - (b.distance || Infinity));

    if (loading) {
        return (
            <div className="flex items-center justify-center h-full">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
            </div>
        );
    }

    return (
        <div className="flex flex-col lg:flex-row h-[calc(100vh-120px)] gap-6">
            {/* List Section */}
            <div className="w-full lg:w-1/3 flex flex-col gap-4 overflow-hidden">
                <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100">
                    <h2 className="text-xl font-black text-slate-900 mb-4 flex items-center gap-2">
                        <Navigation className="w-5 h-5 text-blue-600" />
                        Nearby Authorities
                    </h2>
                    
                    <div className="space-y-3">
                        <div className="relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                            <input 
                                type="text"
                                placeholder="Search departments..."
                                className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-100 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:bg-white outline-none transition-all"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                            />
                        </div>
                        
                        <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
                            {['All', 'Police', 'Fire Station', 'Medical', 'Food', 'Social Worker'].map(type => (
                                <button
                                    key={type}
                                    onClick={() => setFilterType(type)}
                                    className={`px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-wider transition-all border shrink-0 ${
                                        filterType === type 
                                        ? 'bg-blue-600 text-white border-blue-600 shadow-lg shadow-blue-200' 
                                        : 'bg-white text-slate-500 border-slate-100 hover:bg-slate-50'
                                    }`}
                                >
                                    {type}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto pr-2 space-y-3 custom-scrollbar">
                    {sortedAuthorities.map(auth => (
                        <div 
                            key={auth._id}
                            className="bg-white p-4 rounded-2xl border border-slate-100 hover:border-blue-300 hover:shadow-xl hover:shadow-blue-500/5 transition-all group cursor-pointer"
                        >
                            <div className="flex justify-between items-start mb-2">
                                <div className={`p-2 rounded-lg ${
                                    auth.department === 'Police' ? 'bg-blue-50 text-blue-600' :
                                    auth.department === 'Fire Station' ? 'bg-red-50 text-red-600' :
                                    auth.department === 'Medical' ? 'bg-green-50 text-green-600' :
                                    'bg-slate-50 text-slate-600'
                                }`}>
                                    <Shield className="w-4 h-4" />
                                </div>
                                {auth.distance && (
                                    <span className="text-[10px] font-black text-blue-600 bg-blue-50 px-2 py-1 rounded-md uppercase tracking-tighter">
                                        {auth.distance.toFixed(1)} km away
                                    </span>
                                )}
                            </div>
                            <h3 className="font-bold text-slate-900 group-hover:text-blue-600 transition-colors">{auth.name}</h3>
                            <p className="text-xs text-slate-500 mt-1 mb-3">{auth.address || 'Location information available on map'}</p>
                            
                            <div className="flex items-center gap-2 mt-auto">
                                <a 
                                    href={`tel:${auth.phoneNumber}`}
                                    className="flex-1 flex items-center justify-center gap-2 py-2 bg-slate-50 hover:bg-blue-600 hover:text-white rounded-xl text-xs font-bold transition-all"
                                >
                                    <Phone className="w-3 h-3" />
                                    Call Now
                                </a>
                                <button className="p-2 bg-slate-50 hover:bg-blue-600 hover:text-white rounded-xl transition-all">
                                    <Navigation className="w-4 h-4" />
                                </button>
                            </div>
                        </div>
                    ))}
                    {sortedAuthorities.length === 0 && (
                        <div className="text-center py-12">
                            <MapPin className="w-12 h-12 text-slate-200 mx-auto mb-4" />
                            <p className="text-slate-400 font-bold">No authorities found nearby</p>
                        </div>
                    )}
                </div>
            </div>

            {/* Map Section */}
            <div className="flex-1 bg-white rounded-3xl shadow-sm border border-slate-100 overflow-hidden relative">
                <MapContainer 
                    center={userLocation || [10.8505, 76.2711]} 
                    zoom={13} 
                    className="h-full w-full z-0"
                >
                    <TileLayer
                        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                    />
                    <MapUpdater center={userLocation} />
                    
                    {userLocation && (
                        <Marker position={userLocation} icon={icons.user}>
                            <Popup className="custom-popup">
                                <div className="font-bold">You are here</div>
                            </Popup>
                        </Marker>
                    )}

                    {sortedAuthorities.map(auth => auth.location?.lat && (
                        <Marker 
                            key={auth._id} 
                            position={[auth.location.lat, auth.location.lng]}
                            icon={icons[auth.department] || icons.General}
                        >
                            <Popup>
                                <div className="p-1">
                                    <h4 className="font-black text-slate-900">{auth.name}</h4>
                                    <p className="text-xs text-slate-500 mb-2">{auth.department}</p>
                                    <div className="flex items-center gap-2">
                                        <Phone className="w-3 h-3 text-blue-600" />
                                        <span className="text-xs font-bold text-slate-700">{auth.phoneNumber}</span>
                                    </div>
                                </div>
                            </Popup>
                        </Marker>
                    ))}
                </MapContainer>
                
                {/* Floating Map Controls */}
                <div className="absolute top-4 right-4 z-10 space-y-2">
                    <button 
                        onClick={() => setUserLocation(userLocation)}
                        className="p-3 bg-white hover:bg-slate-50 text-slate-700 rounded-2xl shadow-xl border border-slate-100 transition-all flex items-center justify-center"
                        title="My Location"
                    >
                        <Navigation className="w-5 h-5" />
                    </button>
                </div>
            </div>
        </div>
    );
};

export default NearbyHelp;
