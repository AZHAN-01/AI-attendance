import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { BookMarked, Plus, Trash2, School, Code, GraduationCap, CheckCircle, Minus } from 'lucide-react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';

const Subjects = () => {
  const { user } = useAuth();

  if (user?.role === 'Teacher') return <TeacherSubjects user={user} />;
  return <AdminSubjects user={user} />;
};

// ========== ADMIN / HOD VIEW ==========
const AdminSubjects = ({ user }) => {
  const [subjects, setSubjects] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState({ 
    name: '', 
    code: '', 
    semester: '',
    startTime: '',
    endTime: ''
  });
  const [loading, setLoading] = useState(false);

  const semesters = ['1st Sem','2nd Sem','3rd Sem','4th Sem','5th Sem','6th Sem','7th Sem','8th Sem'];

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    try {
      const { data } = await axios.get(`http://localhost:5000/api/subjects?t=${Date.now()}`, {
        headers: { Authorization: `Bearer ${user.token}` }
      });
      setSubjects(data);
    } catch (err) { console.error(err); }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await axios.post('http://localhost:5000/api/subjects', formData, {
        headers: { Authorization: `Bearer ${user.token}` }
      });
      setShowModal(false);
      setFormData({ name: '', code: '', semester: '', startTime: '', endTime: '' });
      fetchData();
    } catch (err) { 
      console.error(err);
      alert(err.response?.data?.message || 'Failed to create subject');
    }
    finally { setLoading(false); }
  };

  const deleteSubject = async (id) => {
    if (!window.confirm('Delete this subject?')) return;
    try {
      await axios.delete(`http://localhost:5000/api/subjects/${id}`, {
        headers: { Authorization: `Bearer ${user.token}` }
      });
      alert('Subject deleted successfully');
      fetchData();
    } catch (err) { 
      console.error(err);
      alert(err.response?.data?.message || 'Failed to delete subject');
    }
  };

  return (
    <div className="space-y-8">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gradient">Subject Management</h1>
          <p className="text-slate-400">Create and assign subjects to semesters</p>
        </div>
        <button onClick={() => setShowModal(true)}
          className="flex items-center gap-2 px-6 py-3 bg-primary-600 hover:bg-primary-500 text-white font-bold rounded-xl transition-all shadow-lg">
          <Plus className="w-5 h-5" />Add Subject
        </button>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {subjects.map((sub) => (
          <motion.div key={sub.id} whileHover={{ y: -5 }}
            className="glass p-6 rounded-2xl border border-slate-800 relative group overflow-hidden">
            <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity pointer-events-none">
              <GraduationCap className="w-20 h-20" />
            </div>
            <div className="flex items-start justify-between mb-4">
              <div className="p-3 bg-primary-500/10 rounded-xl"><BookMarked className="w-6 h-6 text-primary-400" /></div>
              <button onClick={() => deleteSubject(sub.id)}
                className="p-2 text-slate-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-all"
                title="Delete Subject">
                <Trash2 className="w-5 h-5" />
              </button>
            </div>
            <h3 className="text-xl font-bold text-slate-100">{sub.name}</h3>
            <p className="text-sm text-slate-500 font-mono mb-1">{sub.code}</p>
            <p className="text-xs text-primary-400 mt-3 flex items-center gap-1">
              <School className="w-3 h-3" />{sub.Class?.className} {sub.Class?.section && `(${sub.Class.section})`}
            </p>
            {sub.Schedules && sub.Schedules.length > 0 && (
              <div className="mt-3 pt-3 border-t border-slate-800/50">
                <p className="text-[10px] text-slate-500 uppercase font-bold mb-1">Weekly Schedule</p>
                <p className="text-xs text-slate-300 flex items-center gap-2">
                  <span className="px-1.5 py-0.5 bg-slate-800 rounded text-primary-400 font-mono">{sub.Schedules[0].dayOfWeek}</span>
                  <span>{sub.Schedules[0].startTime.substring(0, 5)} - {sub.Schedules[0].endTime.substring(0, 5)}</span>
                </p>
              </div>
            )}
          </motion.div>
        ))}
        {subjects.length === 0 && (
          <div className="col-span-full py-20 text-center border-2 border-dashed border-slate-800 rounded-3xl">
            <BookMarked className="w-12 h-12 text-slate-700 mx-auto mb-4" />
            <p className="text-slate-500">No subjects created yet.</p>
          </div>
        )}
      </div>

      {/* Modal */}
      <AnimatePresence>
        {showModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm" onClick={() => setShowModal(false)} />
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
              className="relative w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-8 shadow-2xl">
              <h2 className="text-2xl font-bold mb-6">Add New Subject</h2>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-slate-400 uppercase tracking-wider">Subject Name</label>
                  <input type="text" required value={formData.name}
                    onChange={(e) => setFormData({...formData, name: e.target.value})}
                    className="w-full px-4 py-3 bg-slate-950 border border-slate-800 rounded-xl focus:ring-2 focus:ring-primary-500 outline-none"
                    placeholder="e.g., Data Structures" />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium text-slate-400 uppercase tracking-wider">Subject Code</label>
                  <input type="text" required value={formData.code}
                    onChange={(e) => setFormData({...formData, code: e.target.value})}
                    className="w-full px-4 py-3 bg-slate-950 border border-slate-800 rounded-xl focus:ring-2 focus:ring-primary-500 outline-none"
                    placeholder="e.g., CS301" />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium text-slate-400 uppercase tracking-wider">Semester</label>
                  <select required value={formData.semester}
                    onChange={(e) => setFormData({...formData, semester: e.target.value})}
                    className="w-full px-4 py-3 bg-slate-950 border border-slate-800 rounded-xl focus:ring-2 focus:ring-primary-500 outline-none appearance-none">
                    <option value="">Select Semester</option>
                    {semesters.map(s => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-4 mt-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-slate-400 uppercase tracking-wider">Start Time</label>
                    <input type="time" required value={formData.startTime}
                      onChange={(e) => setFormData({...formData, startTime: e.target.value})}
                      className="w-full px-4 py-3 bg-slate-950 border border-slate-800 rounded-xl focus:ring-2 focus:ring-primary-500 outline-none" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-slate-400 uppercase tracking-wider">End Time</label>
                    <input type="time" required value={formData.endTime}
                      onChange={(e) => setFormData({...formData, endTime: e.target.value})}
                      className="w-full px-4 py-3 bg-slate-950 border border-slate-800 rounded-xl focus:ring-2 focus:ring-primary-500 outline-none" />
                  </div>
                </div>
                <button type="submit" disabled={loading}
                  className="w-full py-4 bg-primary-600 hover:bg-primary-500 text-white font-bold rounded-xl transition-all shadow-lg mt-4">
                  {loading ? 'Creating...' : 'Create Subject'}
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

// ========== TEACHER VIEW ==========
const TeacherSubjects = ({ user }) => {
  const [allSubjects, setAllSubjects] = useState([]);
  const [mySubjects, setMySubjects] = useState([]);
  const [message, setMessage] = useState(null);

  useEffect(() => {
    fetchAllSubjects();
    fetchMySubjects();
  }, []);

  const fetchAllSubjects = async () => {
    try {
      const { data } = await axios.get('http://localhost:5000/api/subjects', {
        headers: { Authorization: `Bearer ${user.token}` }
      });
      setAllSubjects(data);
    } catch (err) { console.error(err); }
  };

  const fetchMySubjects = async () => {
    try {
      const { data } = await axios.get(`http://localhost:5000/api/subjects/teacher/${user.id}`, {
        headers: { Authorization: `Bearer ${user.token}` }
      });
      setMySubjects(data);
    } catch (err) { console.error(err); }
  };

  const isAssigned = (subjectId) => mySubjects.some(s => s.id === subjectId);

  const assignSubject = async (subjectId) => {
    try {
      await axios.post('http://localhost:5000/api/subjects/teacher/assign',
        { teacherId: user.id, subjectId },
        { headers: { Authorization: `Bearer ${user.token}` } }
      );
      fetchMySubjects();
      setMessage({ type: 'success', text: 'Subject added to your list!' });
      setTimeout(() => setMessage(null), 2000);
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.message || 'Failed to assign' });
      setTimeout(() => setMessage(null), 3000);
    }
  };

  const unassignSubject = async (subjectId) => {
    try {
      await axios.post('http://localhost:5000/api/subjects/teacher/unassign',
        { teacherId: user.id, subjectId },
        { headers: { Authorization: `Bearer ${user.token}` } }
      );
      fetchMySubjects();
      setMessage({ type: 'success', text: 'Subject removed.' });
      setTimeout(() => setMessage(null), 2000);
    } catch (err) {
      setMessage({ type: 'error', text: 'Failed to remove subject' });
      setTimeout(() => setMessage(null), 3000);
    }
  };

  const toggleAttendance = async (subjectId, currentStatus) => {
    try {
      await axios.put('http://localhost:5000/api/subjects/teacher/toggle-attendance',
        { teacherId: user.id, subjectId, isAttendanceActive: !currentStatus },
        { headers: { Authorization: `Bearer ${user.token}` } }
      );
      fetchMySubjects();
      setMessage({ type: 'success', text: `Attendance ${!currentStatus ? 'enabled' : 'disabled'}` });
      setTimeout(() => setMessage(null), 2000);
    } catch (err) {
      console.error(err);
      setMessage({ type: 'error', text: 'Failed to update status' });
      setTimeout(() => setMessage(null), 3000);
    }
  };

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-3xl font-bold text-gradient">My Subjects</h1>
        <p className="text-slate-400">Pick subjects from the HOD's list to manage attendance</p>
      </header>

      {message && (
        <div className={`p-3 rounded-lg text-sm font-medium flex items-center gap-2 ${
          message.type === 'success' 
            ? 'bg-green-500/10 border border-green-500/20 text-green-400' 
            : 'bg-red-500/10 border border-red-500/20 text-red-400'
        }`}>
          {message.type === 'success' ? <CheckCircle className="w-4 h-4" /> : null}
          {message.text}
        </div>
      )}

      {/* My assigned subjects */}
      {mySubjects.length > 0 && (
        <div>
          <h2 className="text-lg font-bold text-slate-200 mb-4">Your Assigned Subjects</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {mySubjects.map((sub) => (
              <div key={sub.id} className="glass p-5 rounded-2xl border border-green-500/20 relative group">
                <div className="flex items-start justify-between mb-3">
                  <div className="p-2 bg-green-500/10 rounded-xl"><BookMarked className="w-5 h-5 text-green-400" /></div>
                  <button onClick={() => unassignSubject(sub.id)}
                    className="p-2 text-slate-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-all opacity-0 group-hover:opacity-100"
                    title="Remove from my subjects">
                    <Minus className="w-4 h-4" />
                  </button>
                </div>
                <h3 className="text-lg font-bold text-slate-100">{sub.name}</h3>
                <p className="text-xs text-slate-500 font-mono">{sub.code}</p>
                <p className="text-xs text-green-400 mt-2 flex items-center gap-1">
                  <School className="w-3 h-3" />{sub.Class?.className}
                </p>
                
                <div className="mt-4 pt-4 border-t border-slate-800/50 flex items-center justify-between">
                  <div className="flex flex-col">
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-tighter">Attendance Marking</span>
                    <span className={`text-[10px] font-bold ${sub.isAttendanceActive ? 'text-primary-400' : 'text-slate-500'}`}>
                      {sub.isAttendanceActive ? 'ACTIVE' : 'INACTIVE'}
                    </span>
                  </div>
                  <button onClick={() => toggleAttendance(sub.id, sub.isAttendanceActive)}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-all focus:outline-none ${
                      sub.isAttendanceActive ? 'bg-primary-500 shadow-[0_0_10px_rgba(56,189,248,0.4)]' : 'bg-slate-800'
                    }`}>
                    <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform duration-200 ease-in-out ${
                      sub.isAttendanceActive ? 'translate-x-6' : 'translate-x-1'
                    }`} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* All available subjects from HOD */}
      <div>
        <h2 className="text-lg font-bold text-slate-200 mb-4">Available Subjects (from HOD)</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {allSubjects.map((sub) => {
            const assigned = isAssigned(sub.id);
            return (
              <div key={sub.id} className={`glass p-5 rounded-2xl border transition-all ${
                assigned ? 'border-green-500/30 opacity-60' : 'border-slate-800 hover:border-primary-500/30'
              }`}>
                <div className="flex items-start justify-between mb-3">
                  <div className="p-2 bg-primary-500/10 rounded-xl"><BookMarked className="w-5 h-5 text-primary-400" /></div>
                  {assigned ? (
                    <span className="text-xs bg-green-500/10 text-green-400 px-2 py-1 rounded-full font-bold">Assigned</span>
                  ) : (
                    <button onClick={() => assignSubject(sub.id)}
                      className="flex items-center gap-1 px-3 py-1.5 bg-primary-600 hover:bg-primary-500 text-white rounded-lg text-xs font-bold transition-all">
                      <Plus className="w-3 h-3" />Add
                    </button>
                  )}
                </div>
                <h3 className="text-lg font-bold text-slate-100">{sub.name}</h3>
                <p className="text-xs text-slate-500 font-mono">{sub.code}</p>
                <p className="text-xs text-primary-400 mt-2 flex items-center gap-1">
                  <School className="w-3 h-3" />{sub.Class?.className}
                </p>
              </div>
            );
          })}
          {allSubjects.length === 0 && (
            <div className="col-span-full py-16 text-center border-2 border-dashed border-slate-800 rounded-3xl">
              <BookMarked className="w-12 h-12 text-slate-700 mx-auto mb-4" />
              <p className="text-slate-500">No subjects available. Ask the HOD to create subjects first.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Subjects;
