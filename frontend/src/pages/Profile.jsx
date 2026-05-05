import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { toast } from 'react-toastify';
import { 
    User, 
    Mail, 
    Phone, 
    Shield, 
    MapPin, 
    Upload, 
    CheckCircle, 
    AlertCircle,
    Save,
    Camera,
    Building
} from 'lucide-react';
import { motion } from 'framer-motion';

const Profile = () => {
    const { user, updateUser } = useAuth();
    const [loading, setLoading] = useState(false);
    const [formData, setFormData] = useState({
        name: user?.name || '',
        email: user?.email || '',
        phoneNumber: user?.phoneNumber || '',
        district: user?.district || '',
        place: user?.place || '',
    });
    const [idCard, setIdCard] = useState(null);
    const [preview, setPreview] = useState(null);

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleFileChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            setIdCard(file);
            setPreview(URL.createObjectURL(file));
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);

        try {
            const data = new FormData();
            Object.keys(formData).forEach(key => {
                data.append(key, formData[key]);
            });
            if (idCard) {
                data.append('idCardDocument', idCard);
            }

            const response = await api.put('/users/profile', data, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });

            updateUser(response.data);
            toast.success('Profile updated successfully!');
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to update profile');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="max-w-4xl mx-auto space-y-8 pb-12">
            <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                <div>
                    <h1 className="text-3xl font-black text-slate-900 tracking-tight">Profile Settings</h1>
                    <p className="text-slate-500 font-medium">Manage your personal information and account security.</p>
                </div>
                <div className={`px-4 py-2 rounded-xl flex items-center gap-2 font-bold text-sm border ${
                    user?.isVerified 
                    ? 'bg-green-50 text-green-700 border-green-100' 
                    : 'bg-orange-50 text-orange-700 border-orange-100'
                }`}>
                    {user?.isVerified ? <CheckCircle className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
                    {user?.isVerified ? 'Verified Account' : 'Verification Pending'}
                </div>
            </header>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Profile Card */}
                <div className="lg:col-span-1 space-y-6">
                    <div className="bg-white rounded-3xl p-8 shadow-sm border border-slate-100 text-center relative overflow-hidden">
                        <div className="absolute top-0 left-0 w-full h-24 bg-gradient-to-br from-blue-600 to-indigo-700"></div>
                        <div className="relative z-10">
                            <div className="relative inline-block mb-4">
                                <div className="w-24 h-24 rounded-full bg-slate-100 border-4 border-white shadow-xl flex items-center justify-center text-3xl font-black text-blue-600">
                                    {user?.name?.charAt(0).toUpperCase()}
                                </div>
                                <label className="absolute bottom-0 right-0 p-2 bg-white rounded-full shadow-lg border border-slate-100 cursor-pointer hover:bg-slate-50 transition-colors">
                                    <Camera className="w-4 h-4 text-blue-600" />
                                    <input type="file" className="hidden" accept="image/*" />
                                </label>
                            </div>
                            <h2 className="text-xl font-black text-slate-900">{user?.name}</h2>
                            <p className="text-sm font-bold text-blue-600 uppercase tracking-widest mt-1">{user?.role}</p>
                            
                            <div className="mt-8 pt-8 border-t border-slate-50 space-y-4">
                                <div className="flex items-center gap-3 text-sm font-medium text-slate-600">
                                    <Mail className="w-4 h-4 text-slate-400" />
                                    {user?.email}
                                </div>
                                <div className="flex items-center gap-3 text-sm font-medium text-slate-600">
                                    <Shield className="w-4 h-4 text-slate-400" />
                                    Account ID: {user?._id?.slice(-8)}
                                </div>
                                {user?.role === 'authority' && (
                                    <div className="flex items-center gap-3 text-sm font-medium text-slate-600">
                                        <Building className="w-4 h-4 text-slate-400" />
                                        Department: {user?.assignedDepartment?.name || user?.department || 'Not Assigned'}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                    <div className="bg-slate-900 rounded-3xl p-6 text-white shadow-xl">
                        <h3 className="font-black mb-4 flex items-center gap-2">
                            <Shield className="w-5 h-5 text-blue-400" />
                            Security Tip
                        </h3>
                        <p className="text-xs text-slate-400 leading-relaxed">
                            Keep your phone number updated to receive critical emergency alerts and verification codes in real-time.
                        </p>
                    </div>
                </div>

                {/* Edit Form */}
                <div className="lg:col-span-2">
                    <form onSubmit={handleSubmit} className="bg-white rounded-3xl shadow-sm border border-slate-100 overflow-hidden">
                        <div className="p-8 space-y-6">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div className="space-y-2">
                                    <label className="text-xs font-black text-slate-500 uppercase tracking-widest ml-1">Full Name</label>
                                    <div className="relative">
                                        <User className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                                        <input 
                                            type="text"
                                            name="name"
                                            value={formData.name}
                                            onChange={handleChange}
                                            className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-blue-500 focus:bg-white outline-none transition-all font-medium"
                                            required
                                        />
                                    </div>
                                </div>
                                <div className="space-y-2">
                                    <label className="text-xs font-black text-slate-500 uppercase tracking-widest ml-1">Phone Number</label>
                                    <div className="relative">
                                        <Phone className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                                        <input 
                                            type="tel"
                                            name="phoneNumber"
                                            value={formData.phoneNumber}
                                            onChange={handleChange}
                                            className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-blue-500 focus:bg-white outline-none transition-all font-medium"
                                            required
                                        />
                                    </div>
                                </div>
                                <div className="space-y-2">
                                    <label className="text-xs font-black text-slate-500 uppercase tracking-widest ml-1">District</label>
                                    <div className="relative">
                                        <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                                        <input 
                                            type="text"
                                            name="district"
                                            value={formData.district}
                                            onChange={handleChange}
                                            className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-blue-500 focus:bg-white outline-none transition-all font-medium"
                                        />
                                    </div>
                                </div>
                                <div className="space-y-2">
                                    <label className="text-xs font-black text-slate-500 uppercase tracking-widest ml-1">Place / Locality</label>
                                    <div className="relative">
                                        <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                                        <input 
                                            type="text"
                                            name="place"
                                            value={formData.place}
                                            onChange={handleChange}
                                            className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-blue-500 focus:bg-white outline-none transition-all font-medium"
                                        />
                                    </div>
                                </div>
                            </div>

                            {user?.role === 'citizen' && (
                                <div className="space-y-4 pt-6 border-t border-slate-50">
                                    <div>
                                        <h3 className="text-sm font-black text-slate-900 mb-1">Identity Verification</h3>
                                        <p className="text-xs text-slate-500 font-medium">Upload a valid ID card to get verified and gain full access to all features.</p>
                                    </div>
                                    
                                    <div className="flex items-center gap-6">
                                        <label className="flex-1 border-2 border-dashed border-slate-200 hover:border-blue-400 hover:bg-blue-50/30 rounded-3xl p-8 transition-all cursor-pointer group text-center">
                                            <Upload className="w-8 h-8 text-slate-300 group-hover:text-blue-500 mx-auto mb-3 transition-colors" />
                                            <span className="text-xs font-bold text-slate-500 group-hover:text-blue-600 block">
                                                {idCard ? idCard.name : 'Click to upload ID Card'}
                                            </span>
                                            <input type="file" className="hidden" onChange={handleFileChange} accept=".jpg,.jpeg,.png,.pdf" />
                                        </label>
                                        
                                        {(preview || user?.idCardDocument) && (
                                            <div className="w-32 h-32 rounded-2xl border border-slate-100 overflow-hidden bg-slate-50 flex items-center justify-center shrink-0">
                                                <img 
                                                    src={preview || `http://localhost:5000/${user.idCardDocument}`} 
                                                    alt="ID Preview" 
                                                    className="w-full h-full object-cover"
                                                />
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="p-8 bg-slate-50 border-t border-slate-100 flex justify-end">
                            <button
                                type="submit"
                                disabled={loading}
                                className="flex items-center gap-2 px-8 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl font-black transition-all shadow-xl shadow-blue-500/20 disabled:opacity-50 disabled:transform-none transform hover:-translate-y-1"
                            >
                                {loading ? (
                                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                                ) : (
                                    <>
                                        <Save className="w-4 h-4" />
                                        Save Changes
                                    </>
                                )}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default Profile;
