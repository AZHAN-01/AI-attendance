import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  FileText, Calendar, Upload, CheckCircle2, 
  XCircle, Clock, Plus, AlertCircle, Info
} from 'lucide-react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';

const Leaves = () => {
  const { user } = useAuth();
  const [leaves, setLeaves] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    startDate: '',
    endDate: '',
    reason: '',
    document: null
  });

  useEffect(() => {
    fetchLeaves();
  }, []);

  const fetchLeaves = async () => {
    try {
      const { data } = await axios.get(`http://localhost:5000/api/leaves/student/${user.studentId}`, {
        headers: { Authorization: `Bearer ${user.token}` }
      });
      setLeaves(data);
    } catch (err) { console.error(err); }
  };

  const handleFileChange = (e) => {
    setFormData({ ...formData, document: e.target.files[0] });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    
    const data = new FormData();
    data.append('studentId', user.studentId);
    data.append('startDate', formData.startDate);
    data.append('endDate', formData.endDate);
    data.append('reason', formData.reason);
    data.append('document', formData.document);

    try {
      await axios.post('http://localhost:5000/api/leaves/apply', data, {
        headers: { 
          'Content-Type': 'multipart/form-data',
          Authorization: `Bearer ${user.token}` 
        }
      });
      setShowModal(false);
      setFormData({ startDate: '', endDate: '', reason: '', document: null });
      fetchLeaves();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to submit leave request');
    } finally { setLoading(false); }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'Approved': return <CheckCircle2 className="w-5 h-5 text-green-400" />;
      case 'Rejected': return <XCircle className="w-5 h-5 text-red-400" />;
      default: return <Clock className="w-5 h-5 text-amber-400" />;
    }
  };

  return (
    <div className="space-y-8">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gradient">Leave Management</h1>
          <p className="text-slate-400">Apply for medical or personal leave with AI verification</p>
        </div>
        
        <button 
          onClick={() => setShowModal(true)}
          className="flex items-center gap-2 px-6 py-3 bg-primary-600 hover:bg-primary-500 text-white font-bold rounded-xl transition-all shadow-lg"
        >
          <Plus className="w-5 h-5" />
          Apply for Leave
        </button>
      </header>

      <div className="grid grid-cols-1 gap-6">
        {leaves.map((leave) => (
          <motion.div 
            key={leave.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="glass p-6 rounded-2xl border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-6"
          >
            <div className="flex items-start gap-4">
              <div className={`p-3 rounded-xl ${
                leave.status === 'Approved' ? 'bg-green-500/10' : 
                leave.status === 'Rejected' ? 'bg-red-500/10' : 'bg-amber-500/10'
              }`}>
                <FileText className={`w-6 h-6 ${
                  leave.status === 'Approved' ? 'text-green-400' : 
                  leave.status === 'Rejected' ? 'text-red-400' : 'text-amber-400'
                }`} />
              </div>
              <div>
                <h3 className="font-bold text-slate-100">{leave.reason || 'Medical Leave'}</h3>
                <div className="flex items-center gap-4 mt-1 text-sm text-slate-400">
                  <div className="flex items-center gap-1">
                    <Calendar className="w-4 h-4" />
                    {leave.startDate} to {leave.endDate}
                  </div>
                </div>
                {leave.aiResponse && (
                  <p className="mt-3 text-xs text-slate-500 flex items-center gap-1.5 bg-slate-900/50 p-2 rounded-lg border border-slate-800">
                    <Info className="w-3.5 h-3.5 text-primary-400" />
                    AI Note: {leave.aiResponse}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-4">
              <div className={`px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 border ${
                leave.status === 'Approved' ? 'bg-green-500/10 text-green-400 border-green-500/20' : 
                leave.status === 'Rejected' ? 'bg-red-500/10 text-red-400 border-red-500/20' : 
                'bg-amber-500/10 text-amber-400 border-amber-500/20'
              }`}>
                {getStatusIcon(leave.status)}
                {leave.status}
              </div>
            </div>
          </motion.div>
        ))}

        {leaves.length === 0 && (
          <div className="py-20 text-center border-2 border-dashed border-slate-800 rounded-3xl">
             <AlertCircle className="w-12 h-12 text-slate-700 mx-auto mb-4" />
             <p className="text-slate-500 font-medium">No leave requests found.</p>
             <p className="text-sm text-slate-600 mt-1">Apply for leave if you're unable to attend classes.</p>
          </div>
        )}
      </div>

      {/* Modal */}
      <AnimatePresence>
        {showModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm"
              onClick={() => setShowModal(false)}
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative w-full max-w-lg bg-slate-900 border border-slate-800 rounded-3xl p-8 shadow-2xl"
            >
              <h2 className="text-2xl font-bold mb-2">Apply for Leave</h2>
              <p className="text-slate-400 text-sm mb-6">AI will verify your document and update your attendance.</p>
              
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-500 uppercase">Start Date</label>
                    <input 
                      type="date" required
                      value={formData.startDate}
                      onChange={(e) => setFormData({...formData, startDate: e.target.value})}
                      className="w-full px-4 py-3 bg-slate-950 border border-slate-800 rounded-xl outline-none focus:ring-2 focus:ring-primary-500"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-500 uppercase">End Date</label>
                    <input 
                      type="date" required
                      value={formData.endDate}
                      onChange={(e) => setFormData({...formData, endDate: e.target.value})}
                      className="w-full px-4 py-3 bg-slate-950 border border-slate-800 rounded-xl outline-none focus:ring-2 focus:ring-primary-500"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-500 uppercase">Reason / Notes</label>
                  <textarea 
                    rows="3"
                    value={formData.reason}
                    onChange={(e) => setFormData({...formData, reason: e.target.value})}
                    className="w-full px-4 py-3 bg-slate-950 border border-slate-800 rounded-xl outline-none focus:ring-2 focus:ring-primary-500 resize-none"
                    placeholder="Briefly explain the reason for leave..."
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-500 uppercase">Medical Certificate / Document</label>
                  <label className="w-full flex flex-col items-center justify-center p-6 border-2 border-dashed border-slate-800 rounded-2xl hover:border-primary-500/50 hover:bg-primary-500/5 transition-all cursor-pointer group">
                    <Upload className="w-8 h-8 text-slate-500 group-hover:text-primary-400 mb-2" />
                    <span className="text-sm text-slate-400 group-hover:text-slate-200">
                      {formData.document ? formData.document.name : 'Click to upload certificate'}
                    </span>
                    <input type="file" className="hidden" accept="image/*,.pdf" onChange={handleFileChange} required />
                  </label>
                </div>

                <button 
                  type="submit"
                  disabled={loading}
                  className="w-full py-4 bg-primary-600 hover:bg-primary-500 text-white font-bold rounded-xl transition-all shadow-lg mt-4 flex items-center justify-center gap-2"
                >
                  {loading ? 'Processing with AI...' : 'Submit Leave Request'}
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Leaves;
