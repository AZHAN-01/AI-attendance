import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Users, BookOpen, UserCheck, UserX, TrendingUp, BrainCircuit, 
  Sparkles, Clock, MapPin, Calendar, BookMarked, ArrowUpRight
} from 'lucide-react';
import { 
  Chart as ChartJS, CategoryScale, LinearScale, BarElement, 
  Title, Tooltip, Legend, ArcElement, PointElement, LineElement
} from 'chart.js';
import { Bar, Doughnut } from 'react-chartjs-2';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend, ArcElement, PointElement, LineElement);

const Dashboard = () => {
  const { user } = useAuth();
  
  if (user?.role === 'Student') return <StudentDashboard user={user} />;
  if (user?.role === 'Teacher') return <TeacherDashboard user={user} />;
  return <AdminDashboard user={user} />;
};

// ========== STUDENT DASHBOARD ==========
const StudentDashboard = ({ user }) => {
  const [attendance, setAttendance] = useState(null);
  const [insight, setInsight] = useState('');
  const [loadingAI, setLoadingAI] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [location, setLocation] = useState({ lat: null, lng: null });

  useEffect(() => {
    fetchAttendance();
    getLocation();
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const fetchAttendance = async () => {
    try {
      const { data } = await axios.get(`http://localhost:5000/api/attendance/student/${user.studentId}`, {
        headers: { Authorization: `Bearer ${user.token}` }
      });
      setAttendance(data);
    } catch (err) { console.error(err); }
  };

  const getLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        () => setLocation({ lat: 'N/A', lng: 'N/A' })
      );
    }
  };

  const getAIInsights = async () => {
    setLoadingAI(true);
    try {
      const { data } = await axios.post('http://localhost:5000/api/ai/insights',
        { studentId: user.studentId, query: "Analyze my attendance across all subjects. Which subjects need improvement?" },
        { headers: { Authorization: `Bearer ${user.token}` } }
      );
      setInsight(data.insight);
    } catch (err) { console.error(err); }
    finally { setLoadingAI(false); }
  };

  const subjectChartData = {
    labels: attendance?.subjects?.map(s => s.subjectCode) || [],
    datasets: [{
      label: 'Attendance %',
      data: attendance?.subjects?.map(s => s.percentage) || [],
      backgroundColor: attendance?.subjects?.map((_, i) => {
        const colors = ['rgba(56,189,248,0.5)', 'rgba(168,85,247,0.5)', 'rgba(34,197,94,0.5)', 'rgba(251,191,36,0.5)', 'rgba(239,68,68,0.5)', 'rgba(236,72,153,0.5)'];
        return colors[i % colors.length];
      }) || [],
      borderRadius: 8,
    }]
  };

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-3xl font-bold text-gradient">Welcome, {user.name}!</h1>
        <p className="text-slate-400">{user.semester} • Roll No: {user.rollNo}</p>
      </header>

      {/* Info Cards: Time, Date, Location */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <motion.div whileHover={{ scale: 1.02 }} className="glass p-6 rounded-2xl flex items-center gap-4">
          <div className="p-3 rounded-xl bg-blue-500/10 text-blue-400"><Clock className="w-6 h-6" /></div>
          <div>
            <p className="text-slate-400 text-sm">Current Time</p>
            <p className="text-2xl font-bold font-mono">{currentTime.toLocaleTimeString()}</p>
          </div>
        </motion.div>
        <motion.div whileHover={{ scale: 1.02 }} className="glass p-6 rounded-2xl flex items-center gap-4">
          <div className="p-3 rounded-xl bg-purple-500/10 text-purple-400"><Calendar className="w-6 h-6" /></div>
          <div>
            <p className="text-slate-400 text-sm">Today's Date</p>
            <p className="text-2xl font-bold">{currentTime.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}</p>
          </div>
        </motion.div>
        <motion.div whileHover={{ scale: 1.02 }} className="glass p-6 rounded-2xl flex items-center gap-4">
          <div className="p-3 rounded-xl bg-green-500/10 text-green-400"><MapPin className="w-6 h-6" /></div>
          <div>
            <p className="text-slate-400 text-sm">Location</p>
            <p className="text-sm font-mono font-bold">
              {location.lat !== null ? `${Number(location.lat).toFixed(4)}°, ${Number(location.lng).toFixed(4)}°` : 'Fetching...'}
            </p>
          </div>
        </motion.div>
      </div>

      {/* Overall Attendance */}
      {attendance && (
        <div className="space-y-6">
          {attendance.overall.percentage < 75 && attendance.overall.total > 0 && (
            <motion.div 
              initial={{ opacity: 0, y: -20 }} 
              animate={{ opacity: 1, y: 0 }}
              className="bg-red-500/10 border border-red-500/20 p-5 rounded-2xl flex items-start gap-4"
            >
              <div className="p-2.5 bg-red-500/20 text-red-400 rounded-xl mt-0.5">
                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-6 h-6"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
              </div>
              <div>
                <h3 className="text-red-400 font-bold text-lg">Attention: Low Attendance Warning</h3>
                <p className="text-slate-400 text-sm mt-1 leading-relaxed">
                  Your cumulative attendance is currently <strong className="text-red-400">{attendance.overall.percentage}%</strong>, which is below the mandatory university threshold of <strong className="text-slate-200">75%</strong>. Please attend your upcoming classes regularly to improve your record and avoid being barred from final examinations.
                </p>
              </div>
            </motion.div>
          )}

          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="glass p-6 rounded-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold flex items-center gap-2"><TrendingUp className="w-5 h-5 text-primary-400" />Overall Attendance</h2>
              <span className={`text-3xl font-black ${attendance.overall.percentage >= 75 ? 'text-green-400' : 'text-red-400'}`}>
                {attendance.overall.percentage}%
              </span>
            </div>
            <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
              <motion.div initial={{ width: 0 }} animate={{ width: `${attendance.overall.percentage}%` }}
                transition={{ duration: 1 }}
                className={`h-full rounded-full ${attendance.overall.percentage >= 75 ? 'bg-green-500' : 'bg-red-500'}`} />
            </div>
            <p className="text-xs text-slate-500 mt-2">{attendance.overall.attended} of {attendance.overall.total} total classes attended</p>
          </motion.div>
        </div>
      )}

      {/* Subject-wise cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {attendance?.subjects?.map((sub, i) => (
          <motion.div key={sub.subjectId} whileHover={{ y: -5 }}
            className="glass p-6 rounded-2xl border border-slate-800 relative overflow-hidden">
            <div className="flex items-start justify-between mb-3">
              <div className="p-2 bg-primary-500/10 rounded-lg"><BookMarked className="w-5 h-5 text-primary-400" /></div>
              <span className={`text-2xl font-black ${sub.percentage >= 75 ? 'text-green-400' : sub.percentage >= 50 ? 'text-yellow-400' : 'text-red-400'}`}>
                {sub.percentage}%
              </span>
            </div>
            <h3 className="font-bold text-lg">{sub.subjectName}</h3>
            <p className="text-xs text-slate-500 font-mono mb-3">{sub.subjectCode}</p>
            <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
              <div className={`h-full rounded-full ${sub.percentage >= 75 ? 'bg-green-500' : sub.percentage >= 50 ? 'bg-yellow-500' : 'bg-red-500'}`}
                style={{ width: `${sub.percentage}%` }} />
            </div>
            <p className="text-xs text-slate-500 mt-2">{sub.attended} / {sub.totalClasses} classes</p>
          </motion.div>
        ))}
      </div>

      {/* Chart + AI */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="glass p-6 rounded-2xl">
          <h3 className="text-lg font-semibold mb-4 flex items-center gap-2"><TrendingUp className="w-5 h-5 text-primary-400" />Subject-wise Overview</h3>
          <div className="h-[300px]">
            <Bar data={subjectChartData} options={{ maintainAspectRatio: false, scales: { y: { beginAtZero: true, max: 100, grid: { color: 'rgba(255,255,255,0.05)' } } } }} />
          </div>
        </div>

        <div className="glass p-6 rounded-2xl flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold flex items-center gap-2 text-primary-400"><BrainCircuit className="w-5 h-5" />AI Insights</h3>
            <Sparkles className="w-5 h-5 text-yellow-500 animate-pulse" />
          </div>
          <div className="flex-1">
            {!insight ? (
              <div className="flex flex-col items-center justify-center h-full text-center space-y-4 p-4 border-2 border-dashed border-slate-800 rounded-xl">
                <p className="text-slate-500 text-sm">Get AI-powered analysis of your attendance using Gemini.</p>
                <button onClick={getAIInsights} disabled={loadingAI}
                  className="px-4 py-2 bg-primary-600/20 text-primary-400 border border-primary-500/30 rounded-lg hover:bg-primary-600/30 text-sm font-medium flex items-center gap-2">
                  {loadingAI ? 'Analyzing...' : 'Generate Insights'}
                </button>
              </div>
            ) : (
              <div className="bg-slate-900/50 p-4 rounded-xl text-slate-300 text-sm leading-relaxed border border-slate-800 whitespace-pre-line">
                {insight}
              </div>
            )}
          </div>
          {insight && (
            <button onClick={getAIInsights} className="mt-4 text-xs text-primary-400 hover:underline text-center">Regenerate</button>
          )}
        </div>
      </div>
    </div>
  );
};

// ========== TEACHER DASHBOARD ==========
const TeacherDashboard = ({ user }) => {
  const [subjectStats, setSubjectStats] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchTeacherStats();
  }, []);

  const fetchTeacherStats = async () => {
    try {
      const { data } = await axios.get(`http://localhost:5000/api/attendance/teacher/stats/${user.id}`, {
        headers: { Authorization: `Bearer ${user.token}` }
      });
      setSubjectStats(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const toggleAttendance = async (subjectId, currentStatus) => {
    try {
      await axios.put('http://localhost:5000/api/subjects/teacher/toggle-attendance',
        { teacherId: user.id, subjectId, isAttendanceActive: !currentStatus },
        { headers: { Authorization: `Bearer ${user.token}` } }
      );
      fetchTeacherStats();
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-3xl font-bold text-gradient">Teacher Dashboard</h1>
        <p className="text-slate-400">Real-time attendance overview for your subjects</p>
      </header>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Clock className="w-10 h-10 text-primary-500 animate-spin" />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {subjectStats.map((sub) => (
            <motion.div key={sub.subjectId} whileHover={{ y: -5 }} className="glass p-6 rounded-2xl border border-slate-800 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-bold">{sub.subjectName}</h3>
                  <p className="text-xs text-slate-500 font-mono">{sub.subjectCode} • {sub.className}</p>
                </div>
                <div className="p-2 bg-primary-500/10 rounded-lg">
                  <BookMarked className="w-5 h-5 text-primary-400" />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 py-2">
                <div className="text-center">
                  <p className="text-[10px] text-slate-500 uppercase font-bold">Enrolled</p>
                  <p className="text-xl font-bold text-slate-200">{sub.totalEnrolled}</p>
                </div>
                <div className="text-center">
                  <p className="text-[10px] text-green-500 uppercase font-bold">Present</p>
                  <p className="text-xl font-bold text-green-400">{sub.presentToday}</p>
                </div>
                <div className="text-center">
                  <p className="text-[10px] text-red-500 uppercase font-bold">Absent</p>
                  <p className="text-xl font-bold text-red-400">{sub.absentToday}</p>
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-[10px] font-bold">
                  <span className="text-slate-500 uppercase">Today's Attendance</span>
                  <span className="text-primary-400">{sub.totalEnrolled > 0 ? Math.round((sub.presentToday / sub.totalEnrolled) * 100) : 0}%</span>
                </div>
                <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                  <div className="h-full bg-primary-500 rounded-full" style={{ width: `${sub.totalEnrolled > 0 ? (sub.presentToday / sub.totalEnrolled) * 100 : 0}%` }} />
                </div>
              </div>

              <div className="pt-4 border-t border-slate-800/50 flex items-center justify-between">
                <span className="text-[10px] font-bold text-slate-500 uppercase">Marking Status</span>
                <button onClick={() => toggleAttendance(sub.subjectId, sub.isAttendanceActive)}
                  className={`relative inline-flex h-5 w-9 items-center rounded-full transition-all focus:outline-none ${
                    sub.isAttendanceActive ? 'bg-primary-500' : 'bg-slate-800'
                  }`}>
                  <span className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform ${
                    sub.isAttendanceActive ? 'translate-x-5' : 'translate-x-1'
                  }`} />
                </button>
              </div>
            </motion.div>
          ))}

          {subjectStats.length === 0 && (
            <div className="col-span-full py-20 text-center border-2 border-dashed border-slate-800 rounded-3xl">
              <BookMarked className="w-12 h-12 text-slate-700 mx-auto mb-4" />
              <p className="text-slate-500 font-medium">No subjects assigned to you yet.</p>
              <p className="text-xs text-slate-600 mt-1">Go to 'My Subjects' to pick your subjects from the HOD list.</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

// ========== ADMIN DASHBOARD ==========
const AdminDashboard = ({ user }) => {
  const [stats, setStats] = useState({ totalStudents: 0, presentToday: 0, absentToday: 0, trend: [] });
  const [insight, setInsight] = useState('');
  const [loadingAI, setLoadingAI] = useState(false);

  useEffect(() => { fetchStats(); }, []);

  const fetchStats = async () => {
    try {
      const { data } = await axios.get('http://localhost:5000/api/attendance/stats', {
        headers: { Authorization: `Bearer ${user.token}` }
      });
      setStats(data);
    } catch (err) { console.error(err); }
  };

  const getAIInsights = async () => {
    setLoadingAI(true);
    try {
      const { data } = await axios.post('http://localhost:5000/api/ai/insights',
        { query: "Give me a summary of today's attendance and highlights." },
        { headers: { Authorization: `Bearer ${user.token}` } }
      );
      setInsight(data.insight);
    } catch (err) { console.error(err); }
    finally { setLoadingAI(false); }
  };

  const barData = {
    labels: stats.trend.map(s => s._id),
    datasets: [{
      label: 'Present Students', data: stats.trend.map(s => s.count),
      backgroundColor: 'rgba(56, 189, 248, 0.5)', borderColor: '#38bdf8', borderWidth: 1, borderRadius: 8,
    }],
  };

  const doughnutData = {
    labels: ['Present', 'Absent'],
    datasets: [{
      data: [stats.presentToday, stats.absentToday],
      backgroundColor: ['rgba(34, 197, 94, 0.2)', 'rgba(239, 68, 68, 0.2)'],
      borderColor: ['#22c55e', '#ef4444'], borderWidth: 1,
    }],
  };

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-3xl font-bold text-gradient">Admin Dashboard</h1>
        <p className="text-slate-400">Overview of the Smart AI Attendance System</p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <StatCard title="Total Students" value={stats.totalStudents} icon={Users} color="blue" />
        <StatCard title="Present Today" value={stats.presentToday} icon={UserCheck} color="green" />
        <StatCard title="Absent Today" value={stats.absentToday} icon={UserX} color="red" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 glass p-6 rounded-2xl">
          <h3 className="text-lg font-semibold mb-6 flex items-center gap-2"><TrendingUp className="w-5 h-5 text-primary-400" />Attendance Trends (Last 7 Days)</h3>
          <div className="h-[300px]"><Bar data={barData} options={{ maintainAspectRatio: false, scales: { y: { beginAtZero: true, grid: { color: 'rgba(255,255,255,0.05)' } } } }} /></div>
        </div>
        <div className="glass p-6 rounded-2xl flex flex-col">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-semibold flex items-center gap-2 text-primary-400"><BrainCircuit className="w-5 h-5" />AI Insights</h3>
            <Sparkles className="w-5 h-5 text-yellow-500 animate-pulse" />
          </div>
          <div className="flex-1">
            {!insight ? (
              <div className="flex flex-col items-center justify-center h-full text-center space-y-4 p-4 border-2 border-dashed border-slate-800 rounded-xl">
                <p className="text-slate-500 text-sm">Generate smart summaries using Gemini AI.</p>
                <button onClick={getAIInsights} disabled={loadingAI}
                  className="px-4 py-2 bg-primary-600/20 text-primary-400 border border-primary-500/30 rounded-lg hover:bg-primary-600/30 text-sm font-medium">
                  {loadingAI ? 'Analyzing...' : 'Generate Insights'}
                </button>
              </div>
            ) : (
              <div className="bg-slate-900/50 p-4 rounded-xl text-slate-300 text-sm leading-relaxed border border-slate-800">{insight}</div>
            )}
          </div>
          {insight && <button onClick={getAIInsights} className="mt-4 text-xs text-primary-400 hover:underline text-center">Regenerate</button>}
        </div>
      </div>

      <div className="glass p-6 rounded-2xl">
        <h3 className="text-lg font-semibold mb-6">Real-time Stats</h3>
        <div className="h-[250px] flex items-center justify-center">
          <Doughnut data={doughnutData} options={{ cutout: '70%' }} />
        </div>
      </div>
    </div>
  );
};

const StatCard = ({ title, value, icon: Icon, color }) => {
  const colors = { blue: 'text-blue-400 bg-blue-500/10', green: 'text-green-400 bg-green-500/10', red: 'text-red-400 bg-red-500/10' };
  return (
    <motion.div whileHover={{ scale: 1.02 }} className="glass p-6 rounded-2xl">
      <div className={`p-3 rounded-xl inline-block mb-4 ${colors[color]}`}><Icon className="w-6 h-6" /></div>
      <p className="text-slate-400 text-sm font-medium">{title}</p>
      <h2 className="text-3xl font-bold mt-1">{value}</h2>
    </motion.div>
  );
};

export default Dashboard;
