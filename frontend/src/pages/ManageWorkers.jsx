import { useState, useEffect, useCallback } from 'react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Users, UserCircle, Search } from 'lucide-react';
import UserDetailsModal from '../components/UserDetailsModal';

const ManageWorkers = () => {
    const { user } = useAuth();
    const [departmentWorkers, setDepartmentWorkers] = useState([]);
    const [selectedWorker, setSelectedWorker] = useState(null);
    const [searchTerm, setSearchTerm] = useState('');

    const fetchDepartmentWorkers = useCallback(async () => {
        try {
            const { data } = await api.get('/users/department/workers');
            setDepartmentWorkers(data);
        } catch (error) {
            console.error('Failed to fetch department workers', error);
        }
    }, []);

    useEffect(() => {
        fetchDepartmentWorkers();
    }, [fetchDepartmentWorkers]);

    const filteredWorkers = departmentWorkers.filter(worker =>
        worker.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        worker.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        worker.availabilityStatus?.toLowerCase().includes(searchTerm.toLowerCase())
    );

    if (user?.role !== 'authority') {
        return (
            <div className="flex justify-center items-center h-full">
                <p className="text-gray-500">You are not authorized to view this page.</p>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
                <div className="p-6 border-b border-gray-200 flex flex-col sm:flex-row justify-between items-center gap-4">
                    <h2 className="text-2xl font-bold text-gray-900 flex items-center">
                        <Users className="w-6 h-6 mr-3 text-blue-600" />
                        Manage Workers
                    </h2>
                    <div className="relative w-full sm:w-64">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                            <Search className="h-5 w-5 text-gray-400" />
                        </div>
                        <input
                            type="text"
                            placeholder="Search workers..."
                            className="pl-10 pr-4 py-2 w-full border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                </div>
            </div>

            {/* Workers List */}
            <div className="flex flex-col gap-4">
                {filteredWorkers.length > 0 ? (
                    filteredWorkers.map(worker => (
                        <div
                            key={worker._id}
                            onClick={() => setSelectedWorker(worker)}
                            className="bg-white rounded-2xl shadow-sm hover:shadow-xl transition-all duration-300 border border-slate-100 hover:border-blue-300 p-5 group cursor-pointer"
                        >
                            <div className="flex flex-col md:flex-row md:items-center gap-6">
                                {/* Left Section: Avatar & Details */}
                                <div className="flex flex-1 items-center gap-4">
                                    <div className="w-14 h-14 rounded-full bg-slate-50 border border-slate-200 shadow-sm flex items-center justify-center text-xl font-black text-blue-600 shrink-0">
                                        {worker.name?.charAt(0).toUpperCase()}
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-center gap-3 mb-1">
                                            <h3 className="text-base font-bold text-slate-900 group-hover:text-blue-600 transition-colors truncate">
                                                {worker.name}
                                            </h3>
                                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider shrink-0 ${worker.availabilityStatus === 'Available' ? 'bg-green-100 text-green-700 border border-green-200' :
                                                    worker.availabilityStatus === 'Busy' ? 'bg-red-100 text-red-700 border border-red-200' :
                                                        'bg-gray-100 text-gray-700 border border-gray-200'
                                                }`}>
                                                {worker.availabilityStatus || 'Offline'}
                                            </span>
                                        </div>
                                        <div className="flex items-center gap-2 text-sm text-slate-500 font-medium">
                                            <span className="truncate">{worker.department} Department</span>
                                            {worker.phoneNumber && (
                                                <>
                                                    <span className="w-1 h-1 rounded-full bg-slate-300"></span>
                                                    <span>{worker.phoneNumber}</span>
                                                </>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                {/* Right Section: Current Case */}
                                <div className="flex md:items-center gap-4 md:w-[40%] shrink-0 border-t md:border-t-0 md:border-l border-slate-100 pt-4 md:pt-0 md:pl-6">
                                    {worker.availabilityStatus === 'Busy' && worker.currentIncident ? (
                                        <div className="w-full bg-orange-50/50 border border-orange-100 rounded-xl p-3">
                                            <div className="flex items-center gap-2 mb-1">
                                                <span className="w-2 h-2 rounded-full bg-orange-500 animate-pulse"></span>
                                                <p className="text-[10px] font-black text-orange-600 uppercase tracking-widest">Active Case</p>
                                            </div>
                                            <p className="text-sm font-bold text-slate-800 truncate mb-2">{worker.currentIncident.description}</p>
                                            <div className="flex items-center gap-2">
                                                <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-black bg-white border border-slate-200 text-slate-600 uppercase tracking-wider">
                                                    {worker.currentIncident.type}
                                                </span>
                                                <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-black bg-blue-50 border border-blue-100 text-blue-700 uppercase tracking-wider">
                                                    {worker.currentIncident.status}
                                                </span>
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="flex items-center justify-center w-full h-full text-slate-400 text-sm font-medium italic">
                                            No active assignments
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    ))
                ) : (
                    <div className="col-span-full py-12 text-center bg-white rounded-xl shadow-sm border border-gray-100">
                        <UserCircle className="w-16 h-16 mx-auto text-slate-300 mb-4" />
                        <h3 className="text-lg font-bold text-slate-900 mb-1">No Workers Found</h3>
                        <p className="text-slate-500 font-medium">There are no workers matching your search criteria.</p>
                    </div>
                )}
            </div>

            {selectedWorker && (
                <UserDetailsModal
                    user={selectedWorker}
                    onClose={() => setSelectedWorker(null)}
                    onUserVerified={fetchDepartmentWorkers}
                />
            )}
        </div>
    );
};

export default ManageWorkers;
