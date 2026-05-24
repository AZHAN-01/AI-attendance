import React, { createContext, useState, useEffect, useContext } from 'react';
import axios from 'axios';

const AuthContext = createContext();

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    try {
      const storedUser = localStorage.getItem('user');
      if (storedUser) {
        setUser(JSON.parse(storedUser));
      }
    } catch (e) {
      console.error('Failed to parse user from local storage:', e);
      localStorage.removeItem('user');
    }
    setLoading(false);
  }, []);

  // Teacher/HOD login (email + password)
  const login = async (email, password) => {
    const { data } = await axios.post('http://localhost:5000/api/auth/login', { email, password });
    setUser(data);
    localStorage.setItem('user', JSON.stringify(data));
    return data;
  };

  // Student login step 1: get face data by rollNo
  const getStudentFaceData = async (rollNo) => {
    const { data } = await axios.post('http://localhost:5000/api/auth/student-login', { rollNo });
    return data; // { studentId, name, rollNo, semester, faceData }
  };

  // Student login step 2: after face matched on client, issue token
  const studentVerify = async (rollNo) => {
    const { data } = await axios.post('http://localhost:5000/api/auth/student-verify', { rollNo });
    setUser(data);
    localStorage.setItem('user', JSON.stringify(data));
    return data;
  };

  // Register (works for all roles)
  const register = async (userData) => {
    const { data } = await axios.post('http://localhost:5000/api/auth/register', userData);
    setUser(data);
    localStorage.setItem('user', JSON.stringify(data));
    return data;
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem('user');
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, getStudentFaceData, studentVerify }}>
      {children}
    </AuthContext.Provider>
  );
};
