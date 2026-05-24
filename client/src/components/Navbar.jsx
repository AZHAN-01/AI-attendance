import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { 
  LayoutDashboard, Users, BookOpen, Camera, BarChart3, 
  LogOut, ScanFace, BookMarked, FileText
} from 'lucide-react';

const Navbar = () => {
  const { logout, user } = useAuth();
  const location = useLocation();

  const studentNav = [
    { name: 'Dashboard', path: '/', icon: LayoutDashboard },
    { name: 'Attendance', path: '/attendance', icon: Camera },
    { name: 'Leave Request', path: '/leaves', icon: BookOpen },
    { name: 'Reports', path: '/reports', icon: BarChart3 },
  ];

  const adminNav = [
    { name: 'Dashboard', path: '/', icon: LayoutDashboard },
    { name: 'Students', path: '/students', icon: Users },
    { name: 'Semesters', path: '/classes', icon: BookOpen },
    { name: 'Subjects', path: '/subjects', icon: BookMarked },
    { name: 'Leave Requests', path: '/admin-leaves', icon: FileText },
    { name: 'Reports', path: '/reports', icon: BarChart3 },
  ];

  const teacherNav = [
    { name: 'Dashboard', path: '/', icon: LayoutDashboard },
    { name: 'My Subjects', path: '/subjects', icon: BookMarked },
    { name: 'Reports', path: '/reports', icon: BarChart3 },
  ];

  const navItems = user?.role === 'Student' ? studentNav 
    : user?.role === 'Teacher' ? teacherNav 
    : adminNav;

  return (
    <nav className="sticky top-0 z-50 glass border-b border-slate-800 px-4 py-3">
      <div className="container mx-auto flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2 group">
          <div className="p-2 bg-primary-500/20 rounded-xl group-hover:bg-primary-500/30 transition-colors">
            <ScanFace className="w-6 h-6 text-primary-400" />
          </div>
          <span className="text-xl font-bold text-gradient hidden sm:block">Smart AI</span>
        </Link>

        <div className="flex items-center gap-1 sm:gap-4">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.path;
            
            return (
              <Link key={item.name} to={item.path}
                className={`flex items-center gap-2 px-3 py-2 rounded-xl transition-all ${
                  isActive 
                    ? 'bg-primary-500/10 text-primary-400' 
                    : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'
                }`}>
                <Icon className="w-5 h-5" />
                <span className="text-sm font-medium hidden md:block">{item.name}</span>
              </Link>
            );
          })}
        </div>

        <div className="flex items-center gap-4 border-l border-slate-800 pl-4">
          <div className="hidden lg:block text-right">
            <p className="text-sm font-semibold text-slate-200">{user.name}</p>
            <p className="text-xs text-slate-500 capitalize">{user.role}{user.rollNo ? ` • ${user.rollNo}` : ''}</p>
          </div>
          <button onClick={logout}
            className="p-2 text-slate-400 hover:text-red-400 hover:bg-red-500/10 rounded-xl transition-all" title="Logout">
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
