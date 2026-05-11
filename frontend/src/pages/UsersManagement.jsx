import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import api from '../services/api';
import { toast } from 'react-toastify';
import { ShieldAlert, Trash2, Search, Filter, X } from 'lucide-react';
import UserDetailsModal from '../components/UserDetailsModal';

const UsersManagement = () => {
    const navigate = useNavigate();
    const location = useLocation();

    const [users, setUsers] = useState([]);
    const [selectedUser, setSelectedUser] = useState(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [roleFilter, setRoleFilter] = useState('');
    const [departmentFilter, setDepartmentFilter] = useState('');

    useEffect(() => {
        const queryParams = new URLSearchParams(location.search);
        const role = queryParams.get('role');
        const dept = queryParams.get('department');
        
        setRoleFilter(role || '');
        setDepartmentFilter(dept || '');
    }, [location.search]);

    const fetchUsers = async () => {
        try {
            const { data } = await api.get('/users');
            setUsers(data);
        } catch {
            toast.error('Failed to fetch users');
        }
    };

    useEffect(() => {
        fetchUsers();
    }, []);



    const deleteUser = async (id) => {
        if (window.confirm('Are you sure you want to delete this user?')) {
            try {
                await api.delete(`/users/${id}`);
                toast.success('User deleted');
                fetchUsers();
            } catch {
                toast.error('Failed to delete user');
            }
        }
    };

    const roleColors = {
        'citizen': 'bg-gray-100 text-gray-800',
        'authority': 'bg-blue-100 text-blue-800',
        'admin': 'bg-purple-100 text-purple-800'
    };

    const filteredUsers = users.filter(u => {
        const matchesRole = roleFilter ? u.role === roleFilter : true;
        const matchesDept = departmentFilter ? u.department === departmentFilter : true;
        
        // Define authority type filtering
        let matchesAuthorityType = true;
        if (roleFilter === 'authority') {
            if (departmentFilter) {
                // If a department is selected (from Departments page), show only main authorities
                matchesAuthorityType = !u.assignedDepartment;
            } else {
                // If no department is selected (from Worker Management), show only sub-authority workers
                matchesAuthorityType = !!u.assignedDepartment;
            }
        }

        const matchesSearch = u.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            u.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            u.role?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            u.department?.toLowerCase().includes(searchTerm.toLowerCase());
            
        return matchesRole && matchesDept && matchesSearch && matchesAuthorityType;
    });

    return (
        <div className="bg-white rounded-xl shadow-sm overflow-hidden border border-gray-100">
            <div className="p-6 border-b border-gray-200 flex flex-col sm:flex-row justify-between items-center gap-4">
                <h2 className="text-2xl font-bold text-gray-900 flex items-center">
                    <ShieldAlert className="mr-2 text-blue-600" /> User Management
                </h2>
                <div className="flex flex-col sm:flex-row items-center gap-4 w-full sm:w-auto">
                    {roleFilter && (
                        <div className="flex items-center gap-2 px-3 py-1 bg-blue-50 text-blue-700 rounded-full text-sm font-medium border border-blue-100">
                            <Filter className="w-3 h-3" />
                            <span className="capitalize">{roleFilter}s</span>
                            <button
                                onClick={() => {
                                    const params = new URLSearchParams(location.search);
                                    params.delete('role');
                                    navigate({ search: params.toString() });
                                }}
                                className="hover:text-blue-900 transition-colors"
                            >
                                <X className="w-3 h-3" />
                            </button>
                        </div>
                    )}
                    {departmentFilter && (
                        <div className="flex items-center gap-2 px-3 py-1 bg-indigo-50 text-indigo-700 rounded-full text-sm font-medium border border-indigo-100">
                            <ShieldAlert className="w-3 h-3" />
                            <span className="capitalize">{departmentFilter}</span>
                            <button 
                                onClick={() => {
                                    const params = new URLSearchParams(location.search);
                                    params.delete('department');
                                    navigate({ search: params.toString() });
                                }}
                                className="hover:text-indigo-900 transition-colors"
                            >
                                <X className="w-3 h-3" />
                            </button>
                        </div>
                    )}
                    <div className="relative w-full sm:w-64">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                            <Search className="h-5 w-5 text-gray-400" />
                        </div>
                        <input
                            type="text"
                            placeholder="Search users..."
                            className="pl-10 pr-4 py-2 w-full border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                </div>
            </div>
            <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                        <tr>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Name</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Email</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Role</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                            <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                        {filteredUsers.map((u) => (
                            <tr
                                key={u._id}
                                className="hover:bg-gray-50 cursor-pointer transition-colors"
                                onClick={() => setSelectedUser(u)}
                            >
                                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{u.name}</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{u.email}</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm">
                                    <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${roleColors[u.role]}`}>
                                        {u.role}
                                    </span>
                                </td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm">
                                    {u.isVerified ? (
                                        <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-green-100 text-green-800">
                                            Verified
                                        </span>
                                    ) : u.idCardDocument ? (
                                        <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-yellow-100 text-yellow-800">
                                            Pending
                                        </span>
                                    ) : (
                                        <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-gray-100 text-gray-800">
                                            Unverified
                                        </span>
                                    )}
                                </td>
                                <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium" onClick={(e) => e.stopPropagation()}>
                                    <button onClick={() => deleteUser(u._id)} className="text-red-600 hover:text-red-900 bg-red-50 p-1.5 rounded-full inline-flex items-center" title="Delete User">
                                        <Trash2 className="w-4 h-4" />
                                    </button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {selectedUser && (
                <UserDetailsModal
                    user={selectedUser}
                    subAuthorities={users.filter(u => u.assignedDepartment && (u.assignedDepartment._id === selectedUser._id || u.assignedDepartment === selectedUser._id))}
                    onClose={() => setSelectedUser(null)}
                    onUserVerified={fetchUsers}
                />
            )}
        </div>
    );
};

export default UsersManagement;
