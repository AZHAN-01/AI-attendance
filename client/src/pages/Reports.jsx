import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  BarChart3, 
  Calendar, 
  Download, 
  Filter, 
  Search,
  CheckCircle,
  XCircle,
  Clock,
  BookMarked,
  GraduationCap,
  Users,
  Sparkles,
  Send
} from 'lucide-react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';

const Reports = () => {
  const { user } = useAuth();
  const [reports, setReports] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [filters, setFilters] = useState({
    semester: '',
    subjectId: '',
    date: new Date().toISOString().split('T')[0]
  });
  const [loading, setLoading] = useState(false);
  const [sendingAlerts, setSendingAlerts] = useState(false);

  const semesters = ['1st Sem','2nd Sem','3rd Sem','4th Sem','5th Sem','6th Sem','7th Sem','8th Sem'];

  useEffect(() => {
    if (user?.role === 'Teacher') {
      fetchTeacherSubjects();
    } else if (filters.semester) {
      fetchSubjects();
    } else {
      setSubjects([]);
      setFilters(f => ({ ...f, subjectId: '' }));
    }
  }, [filters.semester, user?.role]);

  const fetchTeacherSubjects = async () => {
    try {
      const { data } = await axios.get(`http://localhost:5000/api/subjects/teacher/${user.id}`, {
        headers: { Authorization: `Bearer ${user.token}` }
      });
      // Filter the teacher's assigned subjects by the selected semester if one is selected
      const filtered = filters.semester ? data.filter(s => s.Class?.className === filters.semester) : data;
      setSubjects(filtered);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchSubjects = async () => {
    try {
      const { data } = await axios.get(`http://localhost:5000/api/subjects/semester/${filters.semester}`, {
        headers: { Authorization: `Bearer ${user.token}` }
      });
      setSubjects(data);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchReports = async () => {
    if (!filters.subjectId) {
      alert("Please select a Subject");
      return;
    }
    if (user?.role !== 'Teacher' && !filters.semester) {
      alert("Please select a Semester");
      return;
    }
    setLoading(true);
    try {
      // First, get attendance for this subject and date
      const { data: attendanceData } = await axios.get(`http://localhost:5000/api/attendance/report?subjectId=${filters.subjectId}&date=${filters.date}`, {
        headers: { Authorization: `Bearer ${user.token}` }
      });
      
      // Also get all students enrolled in this subject to show who is absent
      const { data: enrolledStudents } = await axios.get(`http://localhost:5000/api/subjects/${filters.subjectId}/enrolled`, {
        headers: { Authorization: `Bearer ${user.token}` }
      });

      // Merge data
      const mergedReports = enrolledStudents.map(student => {
        const record = attendanceData.find(a => a.studentId === student.id || a.Student?.id === student.id);
        
        let displayStatus = 'Absent';
        if (record) {
          if (record.status === 'Present') displayStatus = 'Present';
          else if (record.status === 'Excused') displayStatus = 'On Leave';
        }

        return {
          id: student.id,
          name: student.name,
          rollNo: student.rollNo,
          status: displayStatus,
          time: record ? record.time : '—',
          location: record ? (record.latitude ? `${Number(record.latitude).toFixed(4)}, ${Number(record.longitude).toFixed(4)}` : 'GPS N/A') : '—'
        };
      });

      setReports(mergedReports);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const exportCSV = () => {
    const selectedSubject = subjects.find(s => s.id === filters.subjectId)?.name || 'Subject';
    const headers = ['Roll No', 'Name', 'Status', 'Time', 'Location'];
    const rows = reports.map(r => [
      r.rollNo,
      r.name,
      r.status,
      r.time,
      r.location
    ]);
    
    let csvContent = "data:text/csv;charset=utf-8," 
      + `Report for ${selectedSubject} - ${filters.semester} - Date: ${filters.date}\n`
      + headers.join(",") + "\n"
      + rows.map(e => e.join(",")).join("\n");
      
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `attendance_${selectedSubject}_${filters.date}.csv`);
    document.body.appendChild(link);
    link.click();
  };

  const sendLowAttendanceAlerts = async () => {
    if (!confirm("Are you sure you want to send email alerts to all students with attendance below 75%?")) return;
    
    setSendingAlerts(true);
    try {
      const { data } = await axios.post('http://localhost:5000/api/attendance/send-alerts', {}, {
        headers: { Authorization: `Bearer ${user.token}` }
      });
      alert(data.message);
    } catch (err) {
      console.error(err);
      alert(err.response?.data?.message || "Failed to send alerts");
    } finally {
      setSendingAlerts(false);
    }
  };

  return (
    <div className="space-y-8">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gradient">Master Attendance Record</h1>
          <p className="text-slate-400">Semester-wise and Subject-wise consolidated reports</p>
        </div>
        
        <div className="flex items-center gap-3">
          {user?.role !== 'Student' && (
            <button 
              onClick={sendLowAttendanceAlerts}
              disabled={sendingAlerts}
              className="flex items-center gap-2 px-6 py-3 bg-primary-600/10 hover:bg-primary-600/20 text-primary-400 font-bold rounded-xl transition-all border border-primary-500/20 disabled:opacity-50 group"
            >
              {sendingAlerts ? (
                <Clock className="w-5 h-5 animate-spin" />
              ) : (
                <Sparkles className="w-5 h-5 text-yellow-500 group-hover:scale-125 transition-transform" />
              )}
              {sendingAlerts ? 'Sending Alerts...' : 'Send Low Attendance Alerts'}
            </button>
          )}

          <button 
            onClick={exportCSV}
            disabled={reports.length === 0}
            className="flex items-center gap-2 px-6 py-3 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold rounded-xl transition-all border border-slate-700 disabled:opacity-50"
          >
            <Download className="w-5 h-5" />
            Export CSV
          </button>
        </div>
      </header>

      {/* Filters */}
      <div className="glass p-6 rounded-2xl flex flex-wrap gap-6 items-end border border-slate-800">
        <div className="space-y-2">
          <label className="text-xs font-semibold text-slate-500 uppercase flex items-center gap-2">
            <Calendar className="w-3 h-3 text-primary-400" />
            Select Date
          </label>
          <input 
            type="date" 
            value={filters.date}
            onChange={(e) => setFilters({...filters, date: e.target.value})}
            className="bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-primary-500 min-w-[180px]"
          />
        </div>

        <div className="space-y-2">
          <label className="text-xs font-semibold text-slate-500 uppercase flex items-center gap-2">
            <GraduationCap className="w-3 h-3 text-primary-400" />
            Semester
          </label>
          <select 
            value={filters.semester}
            onChange={(e) => setFilters({...filters, semester: e.target.value, subjectId: ''})}
            className="bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-primary-500 min-w-[150px] appearance-none"
          >
            <option value="">Choose Semester</option>
            {semesters.map(s => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>

        <div className="space-y-2">
          <label className="text-xs font-semibold text-slate-500 uppercase flex items-center gap-2">
            <BookMarked className="w-3 h-3 text-primary-400" />
            Subject
          </label>
          <select 
            value={filters.subjectId}
            disabled={user?.role !== 'Teacher' && !filters.semester}
            onChange={(e) => setFilters({...filters, subjectId: e.target.value})}
            className="bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-primary-500 min-w-[200px] appearance-none disabled:opacity-50"
          >
            <option value="">{user?.role === 'Teacher' ? 'Select Your Subject' : 'Choose Subject'}</option>
            {subjects.map(s => (
              <option key={s.id} value={s.id}>{s.name} ({s.code})</option>
            ))}
          </select>
        </div>

        <button 
          onClick={fetchReports}
          disabled={!filters.subjectId}
          className="px-8 py-3 bg-primary-600 hover:bg-primary-500 disabled:bg-slate-800 text-white font-bold rounded-xl transition-all shadow-lg shadow-primary-900/20"
        >
          Generate Report
        </button>
      </div>

      {/* Statistics Cards */}
      {reports.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="glass p-6 rounded-2xl border border-slate-800">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-primary-500/10 rounded-xl"><Users className="w-6 h-6 text-primary-400" /></div>
              <div>
                <p className="text-xs text-slate-500 font-bold uppercase">Total Enrolled</p>
                <p className="text-2xl font-black">{reports.length}</p>
              </div>
            </div>
          </div>
          <div className="glass p-6 rounded-2xl border border-slate-800">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-green-500/10 rounded-xl"><CheckCircle className="w-6 h-6 text-green-400" /></div>
              <div>
                <p className="text-xs text-slate-500 font-bold uppercase">Present</p>
                <p className="text-2xl font-black text-green-400">{reports.filter(r => r.status === 'Present').length}</p>
              </div>
            </div>
          </div>
          <div className="glass p-6 rounded-2xl border border-slate-800">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-red-500/10 rounded-xl"><XCircle className="w-6 h-6 text-red-400" /></div>
              <div>
                <p className="text-xs text-slate-500 font-bold uppercase">Absent</p>
                <p className="text-2xl font-black text-red-400">{reports.filter(r => r.status === 'Absent').length}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Report Table */}
      <div className="glass rounded-3xl overflow-hidden border border-slate-800 shadow-2xl">
        {loading ? (
          <div className="p-24 text-center">
            <Clock className="w-12 h-12 text-primary-500 animate-spin mx-auto mb-4" />
            <p className="text-slate-400 font-medium">Processing student records...</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-slate-900/80 border-b border-slate-800">
                  <th className="px-8 py-5 text-xs font-bold text-slate-400 uppercase tracking-widest">Student Details</th>
                  <th className="px-8 py-5 text-xs font-bold text-slate-400 uppercase tracking-widest">Roll Number</th>
                  <th className="px-8 py-5 text-xs font-bold text-slate-400 uppercase tracking-widest">Attendance Status</th>
                  <th className="px-8 py-5 text-xs font-bold text-slate-400 uppercase tracking-widest">Time Marked</th>
                  <th className="px-8 py-5 text-xs font-bold text-slate-400 uppercase tracking-widest">Geo Location</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {reports.map((report) => (
                  <tr key={report.id} className="hover:bg-white/[0.02] transition-colors">
                    <td className="px-8 py-5">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-slate-800 rounded-full flex items-center justify-center text-sm font-bold border border-slate-700">
                          {report.name[0]}
                        </div>
                        <p className="font-bold text-slate-100">{report.name}</p>
                      </div>
                    </td>
                    <td className="px-8 py-5 font-mono text-sm text-slate-400">{report.rollNo}</td>
                    <td className="px-8 py-5">
                      <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-tighter border ${
                        report.status === 'Present' 
                          ? 'bg-green-500/10 text-green-400 border-green-500/20' 
                          : report.status === 'On Leave'
                            ? 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20'
                            : 'bg-red-500/10 text-red-400 border-red-500/20'
                      }`}>
                        {report.status === 'Present' ? <CheckCircle className="w-3 h-3" /> : report.status === 'On Leave' ? <Clock className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                        {report.status}
                      </div>
                    </td>
                    <td className="px-8 py-5 text-sm text-slate-400 font-mono">{report.time}</td>
                    <td className="px-8 py-5 text-xs text-slate-500 font-mono italic">{report.location}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        
        {!loading && reports.length === 0 && (
          <div className="p-24 text-center">
            <div className="p-6 bg-slate-900/50 rounded-full w-fit mx-auto mb-6">
              <Search className="w-12 h-12 text-slate-700" />
            </div>
            <h3 className="text-xl font-bold text-slate-300">No Records to Display</h3>
            <p className="text-slate-500 mt-2 max-w-sm mx-auto">Select a semester and subject above to view the consolidated attendance record for all enrolled students.</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default Reports;
