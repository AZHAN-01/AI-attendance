import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Search, Trash2, Eye, XCircle, BookMarked, TrendingUp,
  Clock, Calendar, MapPin, ChevronRight, ArrowLeft, Scan,
  AlertTriangle, ShieldAlert
} from 'lucide-react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';

const Students = () => {
  const { user } = useAuth();
  const [students, setStudents] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [studentAttendance, setStudentAttendance] = useState(null);
  const [recentLogs, setRecentLogs] = useState([]);
  const [loadingDetail, setLoadingDetail] = useState(false);

  useEffect(() => { fetchStudents(); }, []);

  const fetchStudents = async () => {
    try {
      const { data } = await axios.get('http://localhost:5000/api/students', {
        headers: { Authorization: `Bearer ${user.token}` }
      });
      setStudents(data);
    } catch (err) { console.error(err); }
  };

  const [studentToDelete, setStudentToDelete] = useState(null);

  const executeDelete = async (id) => {
    try {
      const { data } = await axios.delete(`http://localhost:5000/api/students/${id}`, {
        headers: { Authorization: `Bearer ${user.token}` }
      });
      alert(data.message || 'Student deleted successfully');
      fetchStudents();
      if (selectedStudent?.id === id) {
        setSelectedStudent(null);
        setStudentAttendance(null);
      }
    } catch (err) {
      console.error(err);
      alert(err.response?.data?.message || 'Failed to delete student. Please try again.');
    }
  };

  const deleteStudent = (id) => {
    setStudentToDelete(id);
  };

  const viewStudentDetails = async (student) => {
    setSelectedStudent(student);
    setLoadingDetail(true);
    try {
      const [attRes, logRes] = await Promise.all([
        axios.get(`http://localhost:5000/api/attendance/student/${student.id}`, {
          headers: { Authorization: `Bearer ${user.token}` }
        }),
        axios.get(`http://localhost:5000/api/attendance/student/${student.id}/log`, {
          headers: { Authorization: `Bearer ${user.token}` }
        })
      ]);
      setStudentAttendance(attRes.data);
      setRecentLogs(logRes.data);
    } catch (err) { console.error(err); }
    finally { setLoadingDetail(false); }
  };

  const suspendStudent = async (studentId, days) => {
    try {
      await axios.post(`http://localhost:5000/api/students/${studentId}/suspend`, { days }, {
        headers: { Authorization: `Bearer ${user.token}` }
      });
      alert('Student suspended successfully.');
      fetchStudents();
      if (selectedStudent?.id === studentId) {
        const updatedStudent = { ...selectedStudent };
        const date = new Date();
        date.setDate(date.getDate() + parseInt(days));
        updatedStudent.suspendedUntil = date.toISOString().split('T')[0];
        setSelectedStudent(updatedStudent);
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Suspension failed');
    }
  };

  const unsuspendStudent = async (studentId) => {
    if (!window.confirm('Unsuspend this student?')) return;
    try {
      await axios.post(`http://localhost:5000/api/students/${studentId}/unsuspend`, {}, {
        headers: { Authorization: `Bearer ${user.token}` }
      });
      alert('Student unsuspended.');
      fetchStudents();
      if (selectedStudent?.id === studentId) {
        setSelectedStudent({ ...selectedStudent, suspendedUntil: null });
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Unsuspend failed');
    }
  };

  const isSuspended = (date) => {
    if (!date) return false;
    const today = new Date().toISOString().split('T')[0];
    return today <= date;
  };

  const filteredStudents = students.filter(s =>
    s.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    s.rollNo.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-3xl font-bold text-gradient">Student Management</h1>
        <p className="text-slate-400">View students and their attendance details</p>
      </header>

      <AnimatePresence mode="wait">
        {!selectedStudent ? (
          <motion.div key="list" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, x: -20 }}>
            {/* Search */}
            <div className="relative max-w-md mb-6">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
              <input type="text" placeholder="Search by name or roll number..."
                value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-12 pr-4 py-3 glass border border-slate-700 rounded-xl focus:ring-2 focus:ring-primary-500 outline-none" />
            </div>

            {/* Students Table */}
            <div className="glass rounded-2xl overflow-hidden border border-slate-800">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-slate-900/50 border-b border-slate-800">
                    <th className="px-6 py-4 text-sm font-semibold text-slate-400 uppercase tracking-wider">Student</th>
                    <th className="px-6 py-4 text-sm font-semibold text-slate-400 uppercase tracking-wider">Roll No</th>
                    <th className="px-6 py-4 text-sm font-semibold text-slate-400 uppercase tracking-wider">Semester</th>
                    <th className="px-6 py-4 text-sm font-semibold text-slate-400 uppercase tracking-wider">Biometrics</th>
                    <th className="px-6 py-4 text-sm font-semibold text-slate-400 uppercase tracking-wider text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {filteredStudents.map((student) => (
                    <tr key={student.id} className="hover:bg-white/5 transition-colors group cursor-pointer"
                      onClick={() => viewStudentDetails(student)}>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-primary-500/10 rounded-lg flex items-center justify-center text-primary-400 font-bold border border-primary-500/20">
                            {student.name[0]}
                          </div>
                          <div>
                            <p className="font-medium text-slate-200">{student.name}</p>
                            <p className="text-xs text-slate-500">Click to view details</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-slate-300 font-mono text-sm">{student.rollNo}</td>
                      <td className="px-6 py-4">
                        <span className="px-3 py-1 bg-slate-800 rounded-full text-xs text-slate-400 border border-slate-700">
                          {student.semester || 'N/A'}
                        </span>
                        {isSuspended(student.suspendedUntil) && (
                          <span className="ml-2 px-2 py-1 bg-red-500/10 text-red-400 rounded-lg text-[10px] font-black uppercase border border-red-500/20">
                            Suspended
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-1 text-xs text-green-400 font-medium">
                          <Scan className="w-3 h-3" />
                          {student.faceData?.length || 0} Samples
                        </div>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button onClick={(e) => { e.stopPropagation(); viewStudentDetails(student); }}
                            className="p-2 text-slate-500 hover:text-primary-400 hover:bg-primary-500/10 rounded-lg transition-all">
                            <Eye className="w-5 h-5" />
                          </button>
{user?.role === 'Admin' && (
  <button onClick={(e) => { e.stopPropagation(); deleteStudent(student.id); }}
    className="p-2 text-slate-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-all"
    title="Delete Student">
    <Trash2 className="w-5 h-5" />
  </button>
)}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {filteredStudents.length === 0 && (
                <div className="p-12 text-center"><p className="text-slate-500">No students found.</p></div>
              )}
            </div>
          </motion.div>
        ) : (
          /* ===== STUDENT DETAIL VIEW ===== */
          <motion.div key="detail" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }}>
            <button onClick={() => { setSelectedStudent(null); setStudentAttendance(null); setRecentLogs([]); }}
              className="flex items-center gap-2 text-slate-400 hover:text-slate-200 mb-6 transition-colors">
              <ArrowLeft className="w-5 h-5" />Back to Students
            </button>

            {/* Student Header */}
            <div className="glass p-6 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 bg-primary-500/10 rounded-2xl flex items-center justify-center text-3xl font-bold text-primary-400 border border-primary-500/20">
                  {selectedStudent.name[0]}
                </div>
                <div>
                  <h2 className="text-2xl font-bold">{selectedStudent.name}</h2>
                  <p className="text-slate-400 font-mono">{selectedStudent.rollNo} • {selectedStudent.semester || 'N/A'}</p>
                </div>
              </div>
              {studentAttendance && (
                <div className="flex items-center gap-6">
                  {isSuspended(selectedStudent.suspendedUntil) ? (
                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <p className="text-xs text-red-400 uppercase font-bold flex items-center gap-1 justify-end">
                          <ShieldAlert className="w-3 h-3" /> Suspended
                        </p>
                        <p className="text-sm font-black text-slate-300">Until {selectedStudent.suspendedUntil}</p>
                      </div>
                      <button 
                        onClick={() => unsuspendStudent(selectedStudent.id)}
                        className="px-4 py-2 bg-green-500 hover:bg-green-600 text-white text-[10px] font-black uppercase tracking-widest rounded-xl transition-all shadow-lg shadow-green-900/20"
                      >
                        Unsuspend
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <select 
                        onChange={(e) => suspendStudent(selectedStudent.id, e.target.value)}
                        className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-1 text-xs text-slate-400 outline-none hover:border-red-500/50 transition-colors cursor-pointer"
                        value=""
                      >
                        <option value="" disabled>Suspend Student</option>
                        {[1,2,3,4,5,6,7].map(d => <option key={d} value={d}>{d} Day{d>1?'s':''}</option>)}
                      </select>
                    </div>
                  )}
                  {user?.role === 'Admin' && (
                    <button 
                      onClick={() => deleteStudent(selectedStudent.id)}
                      className="px-4 py-2 bg-red-500 hover:bg-red-600 text-white text-[10px] font-black uppercase tracking-widest rounded-xl transition-all shadow-lg shadow-red-900/20 flex items-center gap-1"
                      title="Delete Student"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Delete
                    </button>
                  )}
                  <div className="text-right">
                    <p className="text-xs text-slate-500 uppercase font-semibold">Overall Attendance</p>
                    <p className={`text-3xl font-black ${studentAttendance.overall.percentage >= 75 ? 'text-green-400' : 'text-red-400'}`}>
                      {studentAttendance.overall.percentage}%
                    </p>
                  </div>
                </div>
              )}
            </div>

            {loadingDetail ? (
              <div className="text-center py-16"><p className="text-slate-400">Loading attendance data...</p></div>
            ) : studentAttendance ? (
              <div className="space-y-6">
                {/* Subject-wise cards */}
                <h3 className="text-lg font-semibold flex items-center gap-2">
                  <BookMarked className="w-5 h-5 text-primary-400" />Subject-wise Attendance
                </h3>
                {studentAttendance.subjects.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {studentAttendance.subjects.map((sub) => (
                      <div key={sub.subjectId} className="glass p-5 rounded-2xl border border-slate-800">
                        <div className="flex items-start justify-between mb-3">
                          <div>
                            <h4 className="font-bold">{sub.subjectName}</h4>
                            <p className="text-xs text-slate-500 font-mono">{sub.subjectCode}</p>
                          </div>
                          <span className={`text-2xl font-black ${sub.percentage >= 75 ? 'text-green-400' : sub.percentage >= 50 ? 'text-yellow-400' : 'text-red-400'}`}>
                            {sub.percentage}%
                          </span>
                        </div>
                        <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden mb-2">
                          <div className={`h-full rounded-full ${sub.percentage >= 75 ? 'bg-green-500' : sub.percentage >= 50 ? 'bg-yellow-500' : 'bg-red-500'}`}
                            style={{ width: `${sub.percentage}%` }} />
                        </div>
                        <p className="text-xs text-slate-500">{sub.attended} / {sub.totalClasses} classes attended</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="glass p-8 rounded-2xl text-center border border-slate-800">
                    <p className="text-slate-500">No enrolled subjects found for this student.</p>
                  </div>
                )}

                {/* Recent Attendance Log */}
                <h3 className="text-lg font-semibold flex items-center gap-2 mt-8">
                  <Clock className="w-5 h-5 text-primary-400" />Recent Attendance Log
                </h3>
                {recentLogs.length > 0 ? (
                  <div className="glass rounded-2xl overflow-hidden border border-slate-800">
                    <table className="w-full text-left">
                      <thead>
                        <tr className="bg-slate-900/50 border-b border-slate-800">
                          <th className="px-6 py-3 text-xs font-semibold text-slate-400 uppercase">Subject</th>
                          <th className="px-6 py-3 text-xs font-semibold text-slate-400 uppercase">Date</th>
                          <th className="px-6 py-3 text-xs font-semibold text-slate-400 uppercase">Time</th>
                          <th className="px-6 py-3 text-xs font-semibold text-slate-400 uppercase">Location</th>
                          <th className="px-6 py-3 text-xs font-semibold text-slate-400 uppercase">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800">
                        {recentLogs.map((log) => (
                          <tr key={log.id} className="hover:bg-white/5">
                            <td className="px-6 py-3">
                              <p className="text-sm font-medium">{log.Subject?.name || 'N/A'}</p>
                              <p className="text-xs text-slate-500 font-mono">{log.Subject?.code}</p>
                            </td>
                            <td className="px-6 py-3 text-sm text-slate-400 flex items-center gap-1">
                              <Calendar className="w-3 h-3" />{log.date}
                            </td>
                            <td className="px-6 py-3 text-sm text-slate-400 font-mono">{log.time}</td>
                            <td className="px-6 py-3 text-xs text-slate-500">
                              {log.latitude && log.longitude ? (
                                <span className="flex items-center gap-1">
                                  <MapPin className="w-3 h-3 text-green-400" />
                                  {Number(log.latitude).toFixed(4)}°, {Number(log.longitude).toFixed(4)}°
                                </span>
                              ) : '—'}
                            </td>
                            <td className="px-6 py-3">
                              <span className="px-2 py-1 bg-green-500/10 text-green-400 rounded-full text-xs font-bold border border-green-500/20">
                                {log.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="glass p-8 rounded-2xl text-center border border-slate-800">
                    <p className="text-slate-500">No attendance records yet.</p>
                  </div>
                )}
              </div>
            ) : null}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Premium Glassmorphic Delete Confirmation Modal */}
      <AnimatePresence>
        {studentToDelete && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={{ duration: 0.2 }}
              className="glass p-6 rounded-3xl max-w-md w-full border border-slate-700 mx-4 shadow-2xl relative overflow-hidden"
            >
              {/* Alert Icon & Header */}
              <div className="flex items-center gap-3 text-red-400 mb-4">
                <div className="w-10 h-10 rounded-full bg-red-500/10 flex items-center justify-center border border-red-500/20">
                  <AlertTriangle className="w-5 h-5 text-red-400" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-100">Delete Student?</h3>
                  <p className="text-xs text-red-400 font-semibold tracking-wider uppercase">Permanent Action</p>
                </div>
              </div>

              {/* Message */}
              <p className="text-slate-300 text-sm mb-6 leading-relaxed">
                Are you sure you want to permanently delete this student? This action cannot be undone and will immediately remove:
                <span className="block mt-2 pl-3 border-l-2 border-slate-600 text-xs text-slate-400">
                  • The student record & profile<br />
                  • All associated attendance logs<br />
                  • Subject enrollments<br />
                  • Student user credentials (login access)
                </span>
              </p>

              {/* Action Buttons */}
              <div className="flex justify-end gap-3">
                <button 
                  onClick={() => setStudentToDelete(null)}
                  className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-black uppercase tracking-wider transition-all border border-slate-700"
                >
                  Cancel
                </button>
                <button 
                  onClick={() => {
                    const id = studentToDelete;
                    setStudentToDelete(null);
                    executeDelete(id);
                  }}
                  className="px-5 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-black uppercase tracking-wider transition-all shadow-lg shadow-red-950/40"
                >
                  Delete
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Students;
