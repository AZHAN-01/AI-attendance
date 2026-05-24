import React, { useState, useRef, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { motion, AnimatePresence } from 'framer-motion';
import * as faceapi from 'face-api.js';
import { LogIn, Mail, Lock, Hash, Camera, Loader2, CheckCircle, XCircle, ScanFace, UserCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import axios from 'axios';

const Login = () => {
  const { login, getStudentFaceData, studentVerify } = useAuth();
  const videoRef = useRef();

  const [loginMode, setLoginMode] = useState('student'); // 'student' or 'staff'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rollNo, setRollNo] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [modelsLoaded, setModelsLoaded] = useState(false);
  const [showForgot, setShowForgot] = useState(false);

  // Face login states
  const [faceStep, setFaceStep] = useState('idle'); // idle, camera, matching, success, failed
  const [studentData, setStudentData] = useState(null);

  useEffect(() => { loadModels(); }, []);

  const loadModels = async () => {
    try {
      const MODEL_URL = '/models';
      await Promise.all([
        faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
        faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
        faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
        faceapi.nets.ssdMobilenetv1.loadFromUri(MODEL_URL),
      ]);
      setModelsLoaded(true);
    } catch (err) { console.error("Error loading models", err); }
  };

  // Staff login
  const handleStaffLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await login(email, password);
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed');
    } finally { setLoading(false); }
  };

  // Student login: Step 1 - fetch face data
  const handleStudentSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const data = await getStudentFaceData(rollNo);
      setStudentData(data);
      setFaceStep('camera');
      // Start camera
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: 'user', width: 640, height: 480, frameRate: { max: 15 } } 
      });
      if (videoRef.current) videoRef.current.srcObject = stream;
    } catch (err) {
      setError(err.response?.data?.message || 'Student not found');
    } finally { setLoading(false); }
  };

  const verifyFace = () => {
    if (!videoRef.current || !studentData) return;
    setFaceStep('matching');
    setError('');

    // Yield to the event loop to ensure React renders the "Matching face..." state instantly
    setTimeout(async () => {
      try {
        const liveFace = await faceapi.detectSingleFace(videoRef.current, new faceapi.SsdMobilenetv1Options({ minConfidence: 0.7 }))
          .withFaceLandmarks().withFaceDescriptor();

        if (!liveFace) {
          setError("No face detected. Look at the camera.");
          setFaceStep('camera');
          return;
        }

        // Compare against stored face descriptors
        const storedDescriptors = studentData.faceData.map(d => new Float32Array(d));
        const labeledDescriptors = new faceapi.LabeledFaceDescriptors(studentData.name, storedDescriptors);
        const faceMatcher = new faceapi.FaceMatcher([labeledDescriptors], 0.5);
        const result = faceMatcher.findBestMatch(liveFace.descriptor);

        if (result.label !== 'unknown' && result.distance < 0.5) {
          setFaceStep('success');
          // Stop camera
          if (videoRef.current?.srcObject) {
            videoRef.current.srcObject.getTracks().forEach(t => t.stop());
          }
          // Verify with backend and get JWT
          await studentVerify(rollNo);
        } else {
          setFaceStep('failed');
          setError('Face does not match! Unauthorized user.');
          if (videoRef.current?.srcObject) {
            videoRef.current.srcObject.getTracks().forEach(t => t.stop());
          }
        }
      } catch (err) {
        console.error(err);
        setError("Error during face verification");
        setFaceStep('camera');
      }
    }, 50);
  };

  const resetStudentLogin = () => {
    setFaceStep('idle');
    setStudentData(null);
    setError('');
    if (videoRef.current?.srcObject) {
      videoRef.current.srcObject.getTracks().forEach(t => t.stop());
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen p-4">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md p-8 glass rounded-2xl">
        
        <div className="flex flex-col items-center mb-6">
          <div className="p-4 bg-primary-500/20 rounded-full mb-4">
            <ScanFace className="w-8 h-8 text-primary-400" />
          </div>
          <h1 className="text-3xl font-bold text-gradient">Welcome Back</h1>
          <p className="text-slate-400 mt-2">Smart AI Attendance System</p>
        </div>

        {/* Toggle: Student vs Staff */}
        <div className="flex bg-slate-900/50 rounded-xl p-1 mb-6 border border-slate-800">
          <button onClick={() => { setLoginMode('student'); setError(''); resetStudentLogin(); }}
            className={`flex-1 py-2.5 rounded-lg text-sm font-semibold transition-all flex items-center justify-center gap-2 ${
              loginMode === 'student' ? 'bg-primary-600 text-white shadow-lg' : 'text-slate-400 hover:text-slate-200'
            }`}>
            <UserCircle className="w-4 h-4" />Student
          </button>
          <button onClick={() => { setLoginMode('staff'); setError(''); resetStudentLogin(); }}
            className={`flex-1 py-2.5 rounded-lg text-sm font-semibold transition-all flex items-center justify-center gap-2 ${
              loginMode === 'staff' ? 'bg-primary-600 text-white shadow-lg' : 'text-slate-400 hover:text-slate-200'
            }`}>
            <LogIn className="w-4 h-4" />Teacher / HOD
          </button>
        </div>

        {error && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            className="p-3 bg-red-500/10 border border-red-500/20 text-red-400 rounded-lg text-sm flex items-center gap-2 mb-4">
            <XCircle className="w-4 h-4 shrink-0" />{error}
          </motion.div>
        )}

        <AnimatePresence mode="wait">
          {loginMode === 'staff' ? (
            <motion.form key="staff" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}
              onSubmit={handleStaffLogin} className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-300">Email</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
                  <input type="email" value={email} onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-10 pr-4 py-3 bg-slate-900/50 border border-slate-700 rounded-xl focus:ring-2 focus:ring-primary-500 outline-none"
                    placeholder="admin@college.com" required />
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-300">Password</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
                  <input type="password" value={password} onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-10 pr-4 py-3 bg-slate-900/50 border border-slate-700 rounded-xl focus:ring-2 focus:ring-primary-500 outline-none"
                    placeholder="••••••••" required />
                </div>
                <button type="button" onClick={() => setShowForgot(true)}
                  className="text-xs text-primary-400 hover:text-primary-300 font-medium block ml-auto transition-colors">
                  Forgot Password?
                </button>
              </div>
              <button type="submit" disabled={loading}
                className="w-full py-3 bg-primary-600 hover:bg-primary-500 text-white font-semibold rounded-xl shadow-lg transition-all flex items-center justify-center gap-2">
                {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <LogIn className="w-5 h-5" />}
                {loading ? 'Logging in...' : 'Login'}
              </button>
            </motion.form>
          ) : (
            <motion.div key="student" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }}>
              {faceStep === 'idle' && (
                <form onSubmit={handleStudentSubmit} className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-slate-300">Roll Number</label>
                    <div className="relative">
                      <Hash className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
                      <input type="text" value={rollNo} onChange={(e) => setRollNo(e.target.value)}
                        className="w-full pl-10 pr-4 py-3 bg-slate-900/50 border border-slate-700 rounded-xl focus:ring-2 focus:ring-primary-500 outline-none"
                        placeholder="e.g. 21BCA042" required />
                    </div>
                  </div>
                  <button type="submit" disabled={loading || !modelsLoaded}
                    className="w-full py-3 bg-primary-600 hover:bg-primary-500 disabled:opacity-50 text-white font-semibold rounded-xl shadow-lg transition-all flex items-center justify-center gap-2">
                    {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <ScanFace className="w-5 h-5" />}
                    {loading ? 'Finding...' : 'Verify with Face'}
                  </button>
                </form>
              )}

              {(faceStep === 'camera' || faceStep === 'matching') && (
                <div className="space-y-4">
                  <p className="text-sm text-slate-400 text-center">Welcome <span className="text-primary-400 font-bold">{studentData?.name}</span>. Look at the camera.</p>
                  <div className="relative rounded-2xl overflow-hidden aspect-square bg-slate-950 border border-slate-800">
                    <video ref={videoRef} autoPlay muted className="w-full h-full object-cover" />
                    {faceStep === 'matching' && (
                      <div className="absolute inset-0 bg-slate-900/70 flex flex-col items-center justify-center">
                        <Loader2 className="w-10 h-10 text-primary-500 animate-spin" />
                        <p className="text-sm text-primary-400 mt-2 font-medium">Matching face...</p>
                      </div>
                    )}
                    <div className="absolute top-3 left-3 flex items-center gap-2 px-3 py-1 bg-green-500/20 text-green-400 rounded-full text-xs font-bold border border-green-500/30">
                      <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />LIVE
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={verifyFace} disabled={faceStep === 'matching'}
                      className="flex-1 py-3 bg-green-600 hover:bg-green-500 text-white font-bold rounded-xl flex items-center justify-center gap-2">
                      <Camera className="w-5 h-5" />Verify Now
                    </button>
                    <button onClick={resetStudentLogin}
                      className="px-4 py-3 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl">Cancel</button>
                  </div>
                </div>
              )}

              {faceStep === 'success' && (
                <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
                  className="text-center py-8 space-y-4">
                  <CheckCircle className="w-20 h-20 text-green-400 mx-auto" />
                  <h2 className="text-2xl font-bold text-green-400">Face Verified!</h2>
                  <p className="text-slate-400">Logging you in...</p>
                </motion.div>
              )}

              {faceStep === 'failed' && (
                <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
                  className="text-center py-8 space-y-4">
                  <XCircle className="w-20 h-20 text-red-400 mx-auto" />
                  <h2 className="text-2xl font-bold text-red-400">Verification Failed</h2>
                  <p className="text-slate-400">Face does not match the registered profile.</p>
                  <button onClick={resetStudentLogin}
                    className="px-6 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl">Try Again</button>
                </motion.div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        <p className="mt-8 text-center text-slate-400 text-sm">
          Don't have an account?{' '}
          <Link to="/register" className="text-primary-400 hover:text-primary-300 font-medium">Sign up</Link>
        </p>
      </motion.div>

      {/* Forgot Password Modal */}
      <AnimatePresence>
        {showForgot && (
          <ForgotPasswordModal onClose={() => setShowForgot(false)} />
        )}
      </AnimatePresence>
    </div>
  );
};

const ForgotPasswordModal = ({ onClose }) => {
  const [step, setStep] = useState(1); // 1: email, 2: otp, 3: reset
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleSendOTP = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await axios.post('http://localhost:5000/api/auth/forgot-password', { email });
      setStep(2);
    } catch (err) {
      console.error('OTP Send Error:', err);
      setError(err.response?.data?.message || err.message || 'Failed to send OTP');
    } finally { setLoading(false); }
  };

  const handleVerifyOTP = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await axios.post('http://localhost:5000/api/auth/verify-otp', { email, otp });
      setStep(3);
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid OTP');
    } finally { setLoading(false); }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await axios.post('http://localhost:5000/api/auth/reset-password', { email, otp, newPassword });
      setSuccess('Password reset successful! You can now login.');
      setTimeout(() => onClose(), 3000);
    } catch (err) {
      setError(err.response?.data?.message || 'Reset failed');
    } finally { setLoading(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm" onClick={onClose} />
      <motion.div initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 20 }}
        className="relative w-full max-w-sm bg-slate-900 border border-slate-800 rounded-3xl p-8 shadow-2xl overflow-hidden">
        
        {/* Background glow */}
        <div className="absolute -top-24 -right-24 w-48 h-48 bg-primary-500/10 rounded-full blur-3xl pointer-events-none" />
        
        <div className="relative">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-xl font-bold text-white">Reset Password</h2>
            <button onClick={onClose} className="text-slate-500 hover:text-slate-300">
              <LogIn className="w-5 h-5 rotate-180" />
            </button>
          </div>

          {error && <div className="p-3 bg-red-500/10 border border-red-500/20 text-red-400 rounded-lg text-xs mb-4 flex items-center gap-2"><XCircle className="w-4 h-4" />{error}</div>}
          {success && <div className="p-3 bg-green-500/10 border border-green-500/20 text-green-400 rounded-lg text-xs mb-4 flex items-center gap-2"><CheckCircle className="w-4 h-4" />{success}</div>}

          {step === 1 && (
            <form onSubmit={handleSendOTP} className="space-y-4">
              <p className="text-sm text-slate-400">Enter your registered email to receive a 6-digit OTP.</p>
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-500 uppercase">Email Address</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                  <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-9 pr-4 py-2.5 bg-slate-950 border border-slate-800 rounded-xl outline-none focus:ring-2 focus:ring-primary-500 transition-all text-sm"
                    placeholder="name@college.com" />
                </div>
              </div>
              <button type="submit" disabled={loading}
                className="w-full py-3 bg-primary-600 hover:bg-primary-500 text-white font-bold rounded-xl transition-all shadow-lg flex items-center justify-center gap-2 text-sm">
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                {loading ? 'Sending...' : 'Send OTP'}
              </button>
            </form>
          )}

          {step === 2 && (
            <form onSubmit={handleVerifyOTP} className="space-y-4">
              <p className="text-sm text-slate-400">Enter the 6-digit code sent to <span className="text-primary-400 font-medium">{email}</span></p>
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-500 uppercase">One-Time Password</label>
                <div className="relative">
                  <Hash className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                  <input type="text" required maxLength="6" value={otp} onChange={(e) => setOtp(e.target.value)}
                    className="w-full pl-9 pr-4 py-2.5 bg-slate-950 border border-slate-800 rounded-xl outline-none focus:ring-2 focus:ring-primary-500 transition-all text-sm tracking-[0.5em] font-bold"
                    placeholder="000000" />
                </div>
              </div>
              <button type="submit" disabled={loading}
                className="w-full py-3 bg-primary-600 hover:bg-primary-500 text-white font-bold rounded-xl transition-all shadow-lg flex items-center justify-center gap-2 text-sm">
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                {loading ? 'Verifying...' : 'Verify OTP'}
              </button>
              <button type="button" onClick={() => setStep(1)} className="w-full text-xs text-slate-500 hover:text-slate-300">Change Email</button>
            </form>
          )}

          {step === 3 && (
            <form onSubmit={handleResetPassword} className="space-y-4">
              <p className="text-sm text-slate-400">Create a new secure password for your account.</p>
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-500 uppercase">New Password</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                  <input type="password" required value={newPassword} onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full pl-9 pr-4 py-2.5 bg-slate-950 border border-slate-800 rounded-xl outline-none focus:ring-2 focus:ring-primary-500 transition-all text-sm"
                    placeholder="••••••••" />
                </div>
              </div>
              <button type="submit" disabled={loading}
                className="w-full py-3 bg-green-600 hover:bg-green-500 text-white font-bold rounded-xl transition-all shadow-lg flex items-center justify-center gap-2 text-sm">
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                {loading ? 'Resetting...' : 'Update Password'}
              </button>
            </form>
          )}
        </div>
      </motion.div>
    </div>
  );
};

export default Login;
