import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { 
  FileText, Calendar, CheckCircle2, 
  XCircle, Clock, User, ExternalLink, Filter, Search
} from 'lucide-react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';

const AdminLeaves = () => {
  const { user } = useAuth();
  const [leaves, setLeaves] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('All');
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    fetchAllLeaves();
  }, []);

  const fetchAllLeaves = async () => {
    try {
      const { data } = await axios.get('http://localhost:5000/api/leaves/all', {
        headers: { Authorization: `Bearer ${user.token}` }
      });
      setLeaves(data);
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  const filteredLeaves = leaves.filter(leave => {
    const matchesFilter = filter === 'All' || leave.status === filter;
    const matchesSearch = leave.Student?.name?.toLowerCase().includes(searchTerm.toLowerCase()) || 
                         leave.Student?.rollNo?.includes(searchTerm);
    return matchesFilter && matchesSearch;
  });

  return (
    <div className="space-y-8">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gradient">Leave Management</h1>
          <p className="text-slate-400">Review and track all student leave applications</p>
        </div>
        
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            <input 
              type="text" 
              placeholder="Search student or roll no..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 pr-4 py-2 bg-slate-900 border border-slate-800 rounded-xl outline-none focus:ring-2 focus:ring-primary-500 text-sm"
            />
          </div>
          <div className="flex bg-slate-900 p-1 rounded-xl border border-slate-800">
            {['All', 'Pending', 'Approved', 'Rejected'].map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  filter === f ? 'bg-primary-600 text-white shadow-lg' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>
      </header>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Clock className="w-10 h-10 text-primary-500 animate-spin" />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filteredLeaves.map((leave) => (
            <motion.div 
              key={leave.id}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              className="glass p-5 rounded-2xl border border-slate-800 hover:border-slate-700 transition-all flex flex-col lg:flex-row lg:items-center justify-between gap-6"
            >
              <div className="flex items-start gap-4">
                <div className="p-3 rounded-xl bg-slate-800 text-slate-400">
                  <User className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-slate-100">{leave.Student.name}</h3>
                    <span className="px-2 py-0.5 bg-slate-800 rounded-md text-[10px] font-bold text-slate-400 uppercase">
                      {leave.Student.rollNo}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">{leave.Student.semester} • {leave.reason || 'Medical Leave'}</p>
                  
                  <div className="flex items-center gap-4 mt-3">
                    <div className="flex items-center gap-1.5 text-xs text-slate-400">
                      <Calendar className="w-3.5 h-3.5" />
                      {leave.startDate} to {leave.endDate}
                    </div>
                    <a 
                      href={`${window.API_URL || 'http://localhost:5000'}/${leave.documentPath}`} 
                      target="_blank" rel="noreferrer"
                      className="flex items-center gap-1.5 text-xs text-primary-400 hover:underline"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      View Certificate
                    </a>
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 border-t lg:border-t-0 lg:border-l border-slate-800 pt-4 lg:pt-0 lg:pl-6">
                <div className="flex-1">
                  <p className="text-[10px] font-bold text-slate-500 uppercase mb-1">AI Analysis Result</p>
                  <p className="text-xs text-slate-400 leading-relaxed max-w-xs italic">
                    "{leave.aiResponse || 'No AI analysis available'}"
                  </p>
                </div>
                
                <div className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 border ${
                  leave.status === 'Approved' ? 'bg-green-500/10 text-green-400 border-green-500/20' : 
                  leave.status === 'Rejected' ? 'bg-red-500/10 text-red-400 border-red-500/20' : 
                  'bg-amber-500/10 text-amber-400 border-amber-500/20'
                }`}>
                  {leave.status === 'Approved' ? <CheckCircle2 className="w-4 h-4" /> : 
                   leave.status === 'Rejected' ? <XCircle className="w-4 h-4" /> : 
                   <Clock className="w-4 h-4" />}
                  {leave.status}
                </div>
              </div>
            </motion.div>
          ))}

          {filteredLeaves.length === 0 && (
            <div className="py-20 text-center border-2 border-dashed border-slate-800 rounded-3xl">
              <FileText className="w-12 h-12 text-slate-700 mx-auto mb-4" />
              <p className="text-slate-500 font-medium">No leave requests found.</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default AdminLeaves;
