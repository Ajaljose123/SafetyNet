import { 
    Shield, 
    Flame, 
    HeartPulse, 
    Utensils, 
    Users, 
    HelpCircle,
    ArrowRight,
    Search
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';

const DEPARTMENTS = [
    { name: 'Police', icon: Shield, color: 'blue', description: 'Law enforcement and public safety units.' },
    { name: 'Fire Station', icon: Flame, color: 'red', description: 'Firefighting and emergency rescue services.' },
    { name: 'Medical', icon: HeartPulse, color: 'green', description: 'Emergency medical services and hospitals.' },
    { name: 'Food', icon: Utensils, color: 'orange', description: 'Food safety and emergency supply distribution.' },
    { name: 'Social Worker', icon: Users, color: 'indigo', description: 'Community support and social welfare services.' },
    { name: 'General', icon: HelpCircle, color: 'slate', description: 'General administrative and auxiliary services.' },
];

const Departments = () => {
    return (
        <div className="space-y-8 pb-12">
            <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                <div>
                    <h1 className="text-3xl font-black text-slate-900 tracking-tight">Department Directory</h1>
                    <p className="text-slate-500 font-medium text-lg">Manage specialized responder units across the system.</p>
                </div>
                <div className="relative w-full md:w-72">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input 
                        type="text" 
                        placeholder="Search departments..." 
                        className="w-full pl-11 pr-4 py-3 bg-white border border-slate-200 rounded-2xl shadow-sm focus:ring-2 focus:ring-blue-500 outline-none transition-all"
                    />
                </div>
            </header>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                {DEPARTMENTS.map((dept, index) => (
                    <motion.div
                        key={dept.name}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: index * 0.1 }}
                    >
                        <Link 
                            to={`/users?role=authority&department=${dept.name}`}
                            className="block group h-full bg-white rounded-3xl border border-slate-100 p-8 hover:shadow-2xl hover:shadow-blue-500/10 hover:border-blue-200 transition-all transform hover:-translate-y-2"
                        >
                            <div className="flex justify-between items-start mb-6">
                                <div className={`p-4 rounded-2xl bg-${dept.color}-50 text-${dept.color}-600 group-hover:scale-110 transition-transform`}>
                                    <dept.icon className="w-8 h-8" />
                                </div>
                                <div className="p-2 rounded-full bg-slate-50 text-slate-400 group-hover:bg-blue-600 group-hover:text-white transition-all">
                                    <ArrowRight className="w-5 h-5" />
                                </div>
                            </div>
                            
                            <h2 className="text-2xl font-black text-slate-900 mb-2 group-hover:text-blue-600 transition-colors">
                                {dept.name}
                            </h2>
                            <p className="text-slate-500 font-medium leading-relaxed">
                                {dept.description}
                            </p>
                            
                            <div className="mt-8 pt-6 border-t border-slate-50 flex items-center justify-between">
                                <span className="text-xs font-black text-slate-400 uppercase tracking-widest">Manage Personnel</span>
                                <span className={`text-[10px] font-black px-2 py-1 rounded-md bg-${dept.color}-50 text-${dept.color}-600 uppercase tracking-widest`}>
                                    Active Units
                                </span>
                            </div>
                        </Link>
                    </motion.div>
                ))}
            </div>
        </div>
    );
};

export default Departments;
