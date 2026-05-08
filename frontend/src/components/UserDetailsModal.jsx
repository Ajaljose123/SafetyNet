import { X, ShieldCheck, FileText, UserCircle, Phone, Mail, ShieldAlert, XCircle, Building, MapPin, Navigation, MessageSquare, ExternalLink, Star } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'react-toastify';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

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

const UserDetailsModal = ({ user, subAuthorities, onClose, onUserVerified }) => {
    const { user: currentUser } = useAuth();
    const [showRejectReason, setShowRejectReason] = useState(false);
    const [rejectReason, setRejectReason] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [showMapModal, setShowMapModal] = useState(false);

    const isSubAuthority = user.role === 'authority' && user.assignedDepartment;
    const canVerify = !user.isVerified && (user.idCardDocument || user.role === 'citizen') && !showRejectReason && (
        (currentUser?.role === 'admin' && !isSubAuthority) ||
        (currentUser?.role === 'authority' && isSubAuthority && (user.assignedDepartment._id === currentUser._id || user.assignedDepartment === currentUser._id))
    );

    if (!user) return null;

    const verifyUser = async () => {
        try {
            await api.put(`/users/${user._id}/verify`);
            toast.success('User verified successfully');
            onUserVerified();
            onClose();
        } catch {
            toast.error('Failed to verify user');
        }
    };

    const handleRejectClick = () => {
        setShowRejectReason(true);
    };

    const rejectUser = async () => {
        if (!rejectReason.trim()) {
            toast.error('Please provide a reason for rejection');
            return;
        }

        setIsSubmitting(true);
        try {
            await api.put(`/users/${user._id}/reject`, { reason: rejectReason });
            toast.success('User rejected successfully');
            onUserVerified();
            onClose();
        } catch {
            toast.error('Failed to reject user');
        } finally {
            setIsSubmitting(false);
        }
    };

    const cancelReject = () => {
        setShowRejectReason(false);
        setRejectReason('');
    };

    return (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black bg-opacity-50 blur-backdrop">
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-hidden animate-fade-in flex flex-col">
                {/* Header */}
                <div className="bg-gradient-to-r from-blue-600 to-indigo-700 p-6 relative">
                    <button
                        onClick={onClose}
                        className="absolute top-4 right-4 text-white/80 hover:text-white transition-colors"
                    >
                        <X className="w-6 h-6" />
                    </button>
                    <div className="flex items-center gap-4 text-white">
                        <div className="bg-white/20 p-3 rounded-full">
                            <UserCircle className="w-10 h-10" />
                        </div>
                        <div>
                            <h2 className="text-2xl font-bold">{user.name}</h2>
                            <p className="text-blue-100 flex items-center">
                                <span className="capitalize">{user.role}</span>
                                <span className="mx-2">•</span>
                                {user.isVerified ? (
                                    <span className="flex items-center text-green-300 font-medium">
                                        <ShieldCheck className="w-4 h-4 mr-1" /> Verified
                                    </span>
                                ) : (
                                    <span className="flex items-center text-yellow-300 font-medium">
                                        <ShieldAlert className="w-4 h-4 mr-1" /> Pending Verification
                                    </span>
                                )}
                            </p>
                        </div>
                    </div>
                </div>

                {/* Content */}
                <div className="p-6 space-y-6 overflow-y-auto flex-1">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="bg-gray-50 p-4 rounded-lg">
                            <div className="flex items-center text-gray-500 mb-1">
                                <Mail className="w-4 h-4 mr-2" />
                                <span className="text-sm font-medium">Email Address</span>
                            </div>
                            <p className="text-gray-900 font-medium">{user.email}</p>
                        </div>

                        <div className="bg-gray-50 p-4 rounded-lg">
                            <div className="flex items-center text-gray-500 mb-1">
                                <Phone className="w-4 h-4 mr-2" />
                                <span className="text-sm font-medium">Phone Number</span>
                            </div>
                            <p className="text-gray-900 font-medium">{user.phoneNumber || 'Not provided'}</p>
                        </div>

                        {user.role === 'authority' && (
                            <>
                                <div className="bg-gray-50 p-4 rounded-lg">
                                    <div className="flex items-center text-gray-500 mb-1">
                                        <Building className="w-4 h-4 mr-2" />
                                        <span className="text-sm font-medium">Department</span>
                                    </div>
                                    <p className="text-gray-900 font-medium">
                                        {user.assignedDepartment ? user.assignedDepartment.name : user.department || 'Not provided'}
                                    </p>
                                </div>
                                <div className="bg-gray-50 p-4 rounded-lg">
                                    <div className="flex items-center text-gray-500 mb-1">
                                        <ShieldCheck className="w-4 h-4 mr-2" />
                                        <span className="text-sm font-medium">Verification Status</span>
                                    </div>
                                    <p className={`font-medium ${user.isVerified ? 'text-green-600' : user.idCardDocument ? 'text-yellow-600' : 'text-gray-500'}`}>
                                        {user.isVerified ? 'Verified' : user.idCardDocument ? 'Pending Verification' : 'Unverified'}
                                    </p>
                                </div>
                            </>
                        )}

                        {/* Location Information */}
                        {(user.district || user.place) && (
                            <div
                                className="bg-gray-50 p-4 rounded-lg md:col-span-2 cursor-pointer hover:bg-blue-50 transition-colors border border-transparent hover:border-blue-200 group"
                                onClick={() => user.location && user.location.lat && user.location.lng && setShowMapModal(true)}
                            >
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center text-gray-500 mb-1">
                                        <Navigation className="w-4 h-4 mr-2" />
                                        <span className="text-sm font-medium">Location</span>
                                    </div>
                                    {user.location && user.location.lat && user.location.lng && (
                                        <ExternalLink className="w-4 h-4 text-gray-400 group-hover:text-blue-500" />
                                    )}
                                </div>
                                <p className="text-gray-900 font-medium">
                                    {user.place && user.district
                                        ? `${user.place}, ${user.district}`
                                        : user.place || user.district}
                                </p>
                                {user.location && user.location.lat && user.location.lng && (
                                    <p className="text-gray-500 text-sm mt-1 flex items-center">
                                        <MapPin className="w-3 h-3 mr-1" />
                                        {user.location.lat.toFixed(4)}, {user.location.lng.toFixed(4)}
                                    </p>
                                )}
                            </div>
                        )}

                        {/* Rejection Reason (if previously rejected) */}
                        {user.rejectionReason && (
                            <div className="bg-red-50 p-4 rounded-lg md:col-span-2 border border-red-200">
                                <div className="flex items-center text-red-600 mb-1">
                                    <MessageSquare className="w-4 h-4 mr-2" />
                                    <span className="text-sm font-medium">Previous Rejection Reason</span>
                                </div>
                                <p className="text-red-800 text-sm">{user.rejectionReason}</p>
                                {user.rejectedAt && (
                                    <p className="text-red-500 text-xs mt-1">
                                        Rejected on: {new Date(user.rejectedAt).toLocaleDateString()}
                                    </p>
                                )}
                            </div>
                        )}

                        {/* Authority Rating Statistics (for authorities) */}
                        {user.role === 'authority' && (
                            <div className="bg-gradient-to-r from-yellow-50 to-orange-50 p-5 rounded-lg md:col-span-2 border border-yellow-200">
                                <div className="flex items-center justify-between mb-4">
                                    <div className="flex items-center gap-3">
                                        <div className="bg-white p-2 rounded-full shadow-md">
                                            <Star className="w-6 h-6 text-yellow-400 fill-yellow-400" />
                                        </div>
                                        <div>
                                            <h4 className="font-bold text-gray-900">Performance Rating</h4>
                                            <p className="text-xs text-gray-600">Authority Performance Metrics</p>
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <div className="text-3xl font-bold text-yellow-700">
                                            {(user.averageRating || 0).toFixed(2)}
                                        </div>
                                        <div className="text-xs text-gray-600">out of 5</div>
                                    </div>
                                </div>

                                <div className="flex items-center gap-2 mb-3">
                                    <div className="flex">
                                        {[1, 2, 3, 4, 5].map((star) => (
                                            <Star
                                                key={star}
                                                className={`w-5 h-5 ${star <= Math.round(user.averageRating || 0)
                                                        ? 'fill-yellow-400 text-yellow-400'
                                                        : 'fill-gray-300 text-gray-300'
                                                    }`}
                                            />
                                        ))}
                                    </div>
                                    <span className="text-sm font-medium text-gray-700">
                                        Average Rating
                                    </span>
                                </div>

                                <div className="grid grid-cols-3 gap-3 mt-4">
                                    <div className="bg-white p-3 rounded-lg border border-yellow-100 text-center">
                                        <div className="text-2xl font-bold text-blue-600">
                                            {user.ratingCount || 0}
                                        </div>
                                        <div className="text-xs text-gray-600 mt-1">Total Ratings</div>
                                    </div>
                                    <div className="bg-white p-3 rounded-lg border border-yellow-100 text-center">
                                        <div className="text-2xl font-bold text-green-600">
                                            {user.totalRatings || 0}
                                        </div>
                                        <div className="text-xs text-gray-600 mt-1">Rating Points</div>
                                    </div>
                                    <div className="bg-white p-3 rounded-lg border border-yellow-100 text-center">
                                        <div className="text-2xl font-bold text-purple-600">
                                            {user.ratingCount > 0 ? ((user.totalRatings || 0) / user.ratingCount).toFixed(2) : '0.00'}
                                        </div>
                                        <div className="text-xs text-gray-600 mt-1">Avg per Rating</div>
                                    </div>
                                </div>

                                {user.ratingCount === 0 && (
                                    <p className="text-sm text-gray-600 mt-3 italic text-center">
                                        This authority hasn't received any ratings yet.
                                    </p>
                                )}
                            </div>
                        )}
                    </div>

                    <div className="bg-gray-50 p-4 rounded-lg">
                        <div className="flex items-center text-gray-500 mb-2">
                            <FileText className="w-4 h-4 mr-2" />
                            <span className="text-sm font-medium">ID Document</span>
                        </div>
                        {user.idCardDocument ? (
                            <div className="mt-2 border rounded-lg overflow-hidden bg-gray-100 relative group">
                                <a
                                    href={`${import.meta.env.VITE_API_URL?.replace('/api', '') || 'http://localhost:5000'}/${user.idCardDocument}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="block"
                                    title="Click to view full image"
                                >
                                    <img
                                        src={`${import.meta.env.VITE_API_URL?.replace('/api', '') || 'http://localhost:5000'}/${user.idCardDocument}`}
                                        alt="User ID Document"
                                        className="w-full h-48 object-cover group-hover:opacity-90 transition-opacity"
                                        onError={(e) => { e.target.src = 'https://via.placeholder.com/400x200?text=Image+Not+Found'; }}
                                    />
                                    <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black bg-opacity-30">
                                        <span className="bg-white text-gray-900 px-3 py-1 rounded-full text-sm font-medium shadow-md">Click to view full size</span>
                                    </div>
                                </a>
                            </div>
                        ) : (
                            <p className="text-gray-500 text-sm italic">No ID document uploaded yet.</p>
                        )}
                    </div>

                    {/* Sub Authorities List for Admin viewing Station Authority */}
                    {currentUser?.role === 'admin' && subAuthorities && subAuthorities.length > 0 && (
                        <div className="bg-gray-50 p-4 rounded-lg">
                            <div className="flex items-center text-gray-500 mb-3">
                                <UserCircle className="w-4 h-4 mr-2" />
                                <span className="text-sm font-medium">Sub-Authorities (Workers)</span>
                            </div>
                            <div className="grid grid-cols-1 gap-3">
                                {subAuthorities.map(worker => (
                                    <div key={worker._id} className="bg-white border border-gray-200 rounded-lg p-3 flex justify-between items-center">
                                        <div>
                                            <p className="font-medium text-gray-900 text-sm">{worker.name}</p>
                                            <p className="text-xs text-gray-500">{worker.email}</p>
                                        </div>
                                        <div className="text-right">
                                            <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider ${worker.isVerified ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'
                                                }`}>
                                                {worker.isVerified ? 'Verified' : 'Pending'}
                                            </span>
                                            {worker.availabilityStatus && (
                                                <div className="text-xs font-medium text-gray-600 mt-1">
                                                    {worker.availabilityStatus}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>

                {/* Footer Actions */}
                <div className="bg-gray-50 p-6 border-t border-gray-100">
                    {/* Rejection Reason Input */}
                    {showRejectReason && (
                        <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg">
                            <label className="block text-sm font-medium text-red-700 mb-2 flex items-center">
                                <MessageSquare className="w-4 h-4 mr-2" />
                                Reason for Rejection
                            </label>
                            <textarea
                                value={rejectReason}
                                onChange={(e) => setRejectReason(e.target.value)}
                                placeholder="Please provide a reason for rejecting this user..."
                                className="w-full px-3 py-2 border border-red-300 rounded-md focus:outline-none focus:ring-red-500 focus:border-red-500 text-sm"
                                rows={3}
                                required
                            />
                            <div className="mt-3 flex justify-end gap-2">
                                <button
                                    onClick={cancelReject}
                                    className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={rejectUser}
                                    disabled={isSubmitting || !rejectReason.trim()}
                                    className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 transition-colors shadow-sm flex items-center disabled:opacity-50"
                                >
                                    <XCircle className="w-4 h-4 mr-2" />
                                    {isSubmitting ? 'Submitting...' : 'Confirm Reject'}
                                </button>
                            </div>
                        </div>
                    )}

                    <div className="flex justify-end gap-3">
                        <button
                            onClick={onClose}
                            className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                        >
                            Close
                        </button>
                        {canVerify && (
                            <div className="flex gap-2">
                                <button
                                    onClick={handleRejectClick}
                                    className="px-6 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 transition-colors shadow-sm flex items-center"
                                >
                                    <XCircle className="w-4 h-4 mr-2" /> Reject
                                </button>
                                <button
                                    onClick={verifyUser}
                                    className="px-6 py-2 text-sm font-medium text-white bg-green-600 rounded-lg hover:bg-green-700 transition-colors shadow-sm flex items-center"
                                >
                                    <ShieldCheck className="w-4 h-4 mr-2" /> Accept
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Map Modal */}
            {showMapModal && user.location && user.location.lat && user.location.lng && (
                <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black bg-opacity-50">
                    <div className="bg-white rounded-xl shadow-2xl w-full max-w-3xl m-4 overflow-hidden">
                        <div className="bg-gradient-to-r from-blue-600 to-indigo-700 p-4 flex justify-between items-center">
                            <h3 className="text-white font-bold flex items-center">
                                <MapPin className="w-5 h-5 mr-2" />
                                Location Map - {user.place || user.district}
                            </h3>
                            <button
                                onClick={() => setShowMapModal(false)}
                                className="text-white/80 hover:text-white transition-colors"
                            >
                                <X className="w-6 h-6" />
                            </button>
                        </div>
                        <div className="h-96">
                            <MapContainer
                                center={[user.location.lat, user.location.lng]}
                                zoom={15}
                                style={{ height: '100%', width: '100%' }}
                            >
                                <TileLayer
                                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                                />
                                <Marker position={[user.location.lat, user.location.lng]}>
                                    <Popup>
                                        <div className="text-center">
                                            <p className="font-medium">{user.name}</p>
                                            <p className="text-sm text-gray-600">{user.place}, {user.district}</p>
                                            <p className="text-xs text-gray-500">
                                                {user.location.lat.toFixed(6)}, {user.location.lng.toFixed(6)}
                                            </p>
                                        </div>
                                    </Popup>
                                </Marker>
                            </MapContainer>
                        </div>
                        <div className="bg-gray-50 p-4 border-t border-gray-200">
                            <p className="text-sm text-gray-600 text-center">
                                <MapPin className="w-4 h-4 inline mr-1" />
                                Exact Location: {user.location.lat.toFixed(6)}, {user.location.lng.toFixed(6)}
                            </p>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default UserDetailsModal;
