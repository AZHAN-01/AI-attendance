import React, { useState, useEffect, useRef } from 'react';
import * as faceapi from 'face-api.js';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Camera, CheckCircle, XCircle, Loader2, Scan, BookMarked, 
  MapPin, Clock, ScanFace, Plus, Minus, Sparkles, Zap, ShieldAlert
} from 'lucide-react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';

const Attendance = () => {
  const { user } = useAuth();
  if (!user) return <div className="p-8 text-center text-slate-400">Loading user profile...</div>;
  const isStudent = user?.role === 'Student';
  if (isStudent) return <StudentAttendance user={user} />;
  return <TeacherAttendance user={user} />;
};

// ========== STUDENT ATTENDANCE (BULLETPROOF AUTO-MARK) ==========
const StudentAttendance = ({ user }) => {
  const videoRef = useRef(null);
  const [enrolledSubjects, setEnrolledSubjects] = useState([]);
  const [availableSubjects, setAvailableSubjects] = useState([]);
  const [selectedSubject, setSelectedSubject] = useState(null);
  const [modelsLoaded, setModelsLoaded] = useState(false);
  const [step, setStep] = useState('select'); // select, camera, verifying, success, error
  const [message, setMessage] = useState(null);
  const [location, setLocation] = useState({ lat: null, lng: null });
  const [camLoading, setCamLoading] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isLatestSuspended, setIsLatestSuspended] = useState(false);
  const [latestSuspendedUntil, setLatestSuspendedUntil] = useState(null);

  useEffect(() => {
    loadModels(); fetchEnrolledSubjects(); fetchAvailableSubjects(); getLocation();
    checkLatestSuspension();
  }, []);

  const checkLatestSuspension = async () => {
    if (!user?.studentId) return;
    try {
      const { data } = await axios.get(`http://localhost:5000/api/students/${user.studentId}`, {
        headers: { Authorization: `Bearer ${user.token}` }
      });
      if (data.suspendedUntil) {
        const today = new Date().toISOString().split('T')[0];
        if (today <= data.suspendedUntil) {
          setIsLatestSuspended(true);
          setLatestSuspendedUntil(data.suspendedUntil);
        }
      }
    } catch (err) { console.error("Suspension check error:", err); }
  };

  const isSuspended = () => {
    if (isLatestSuspended) return true;
    if (!user?.suspendedUntil) return false;
    const today = new Date().toISOString().split('T')[0];
    return today <= user.suspendedUntil;
  };

  const getLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        (err) => console.error("Location error:", err)
      );
    }
  };

  const loadModels = async () => {
    try {
      const MODEL_URL = '/models';
      await Promise.all([
        faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
        faceapi.nets.ssdMobilenetv1.loadFromUri(MODEL_URL),
        faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
        faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
      ]);
      setModelsLoaded(true);
    } catch (err) { console.error("Model load error:", err); }
  };

  const fetchEnrolledSubjects = async () => {
    try {
      const { data } = await axios.get(`http://localhost:5000/api/subjects/student/${user.studentId}`, { headers: { Authorization: `Bearer ${user.token}` } });
      setEnrolledSubjects(data);
    } catch (err) { console.error(err); }
  };

  const fetchAvailableSubjects = async () => {
    try {
      const { data } = await axios.get(`http://localhost:5000/api/subjects/semester/${user.semester}`, { headers: { Authorization: `Bearer ${user.token}` } });
      setAvailableSubjects(data);
    } catch (err) { console.error(err); }
  };

  const selectSubject = (subject) => {
    if (!subject.isEnrolled) {
      handleEnroll(subject.id);
      return;
    }
    setSelectedSubject(subject); setStep('camera'); setMessage(null); setIsVerifying(false);
  };

  const handleEnroll = async (subjectId) => {
    try {
      await axios.post('http://localhost:5000/api/subjects/enroll', {
        studentId: user.studentId, subjectId
      }, { headers: { Authorization: `Bearer ${user.token}` } });
      setMessage({ type: 'success', text: 'Subject added successfully!' });
      fetchEnrolledSubjects();
      setTimeout(() => setMessage(null), 3000);
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.message || 'Enrollment failed' });
    }
  };

  const handleUnenroll = async (subjectId) => {
    if (!window.confirm("Remove this subject from your list?")) return;
    try {
      await axios.post('http://localhost:5000/api/subjects/unenroll', {
        studentId: user.studentId, subjectId
      }, { headers: { Authorization: `Bearer ${user.token}` } });
      setMessage({ type: 'success', text: 'Subject removed.' });
      fetchEnrolledSubjects();
      setTimeout(() => setMessage(null), 3000);
    } catch (err) {
      setMessage({ type: 'error', text: 'Failed to remove subject.' });
    }
  };

  // Robust Camera Initialization
  useEffect(() => {
    let currentStream = null;
    if (step === 'camera') {
      setCamLoading(true);
      const startCam = async () => {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ 
            video: { 
              facingMode: 'user', 
              width: { ideal: 640 }, 
              height: { ideal: 480 },
              frameRate: { max: 15 }
            } 
          });
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
            videoRef.current.onloadedmetadata = () => {
              videoRef.current.play();
              setCamLoading(false);
            };
          }
          currentStream = stream;
        } catch (err) {
          console.error(err);
          setCamLoading(false);
          setStep('select');
          setMessage({ type: 'error', text: 'Camera access denied.' });
        }
      };
      startCam();
    }
    return () => currentStream?.getTracks().forEach(t => t.stop());
  }, [step]);

  const handleManualCapture = () => {
    if (!videoRef.current || isVerifying || !modelsLoaded) return;
    
    setIsVerifying(true);
    setMessage(null);

    // Yield to the event loop to ensure React renders the "VERIFYING..." button state instantly
    setTimeout(async () => {
      try {
        const detection = await faceapi.detectSingleFace(videoRef.current, new faceapi.SsdMobilenetv1Options({ minConfidence: 0.7 })).withFaceLandmarks().withFaceDescriptor();
        
        if (detection && user.faceData) {
          const storedDescriptors = user.faceData.map(d => new Float32Array(d));
          const faceMatcher = new faceapi.FaceMatcher([new faceapi.LabeledFaceDescriptors(user.name, storedDescriptors)], 0.5);
          const match = faceMatcher.findBestMatch(detection.descriptor);

          if (match.label !== 'unknown' && match.distance < 0.5) {
            await markAttendance();
          } else {
            setIsVerifying(false);
            setMessage({ type: 'error', text: 'Face not recognized. Please try again.' });
          }
        } else {
          setIsVerifying(false);
          setMessage({ type: 'error', text: 'No face detected. Please look at the camera.' });
        }
      } catch (err) {
        setIsVerifying(false);
        setMessage({ type: 'error', text: 'Recognition error. Try again.' });
      }
    }, 50);
  };

  const markAttendance = async () => {
    setStep('verifying');
    try {
      const now = new Date();
      await axios.post('http://localhost:5000/api/attendance/mark', {
        studentId: user.studentId, subjectId: selectedSubject.id,
        date: now.toISOString().split('T')[0], time: now.toTimeString().split(' ')[0],
        latitude: location.lat, longitude: location.lng,
      }, { headers: { Authorization: `Bearer ${user.token}` } });
      setStep('success');
    } catch (err) {
      setStep('camera');
      setIsVerifying(false);
      const errorMsg = err.response?.data?.message || 'Cloud marking failed. Try again.';
      setMessage({ type: 'error', text: errorMsg });
    }
  };

  const resetFlow = () => {
    setStep('select'); setSelectedSubject(null); setMessage(null); setIsVerifying(false);
    if (videoRef.current?.srcObject) videoRef.current.srcObject.getTracks().forEach(t => t.stop());
  };

  if (!modelsLoaded) return <div className="flex flex-col items-center justify-center min-h-[50vh]"><Loader2 className="w-10 h-10 text-primary-500 animate-spin" /><p className="text-slate-500 mt-4 font-bold tracking-widest uppercase">Syncing Neural Core...</p></div>;

  return (
    <div className="space-y-8">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-gradient tracking-tighter">AI ATTENDANCE</h1>
          <p className="text-slate-400 text-[10px] font-black tracking-[0.3em] uppercase">{user.semester} • Secure Gateway</p>
        </div>
        <button onClick={resetFlow} className="px-6 py-2 bg-slate-800 text-slate-400 rounded-xl font-bold text-xs tracking-widest border border-slate-700">SUBJECT LIST</button>
      </header>

      {isSuspended() && (
        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
          className="bg-red-500/10 border-2 border-red-500/20 rounded-[2rem] p-12 text-center space-y-4">
          <div className="w-20 h-20 bg-red-500/20 rounded-full flex items-center justify-center mx-auto mb-6">
            <ShieldAlert className="w-10 h-10 text-red-400" />
          </div>
          <h2 className="text-3xl font-black text-white uppercase tracking-tighter">Account Suspended</h2>
          <p className="text-slate-400 max-w-md mx-auto font-medium">
            Your attendance marking privilege has been suspended by the HOD. 
            You will be able to mark attendance again after <span className="text-red-400 font-bold">{latestSuspendedUntil || user.suspendedUntil}</span>.
          </p>
          <div className="inline-block px-4 py-1 bg-red-500/20 text-red-400 text-[10px] font-black uppercase tracking-widest rounded-full border border-red-500/30">
            Action Restricted
          </div>
        </motion.div>
      )}

      {message && (
        <div className={`p-4 rounded-xl border flex items-center gap-3 ${message.type === 'success' ? 'bg-green-500/10 border-green-500/20 text-green-400' : 'bg-red-500/10 border-red-500/20 text-red-400'}`}>
          {message.type === 'success' ? <CheckCircle className="w-5 h-5" /> : <XCircle className="w-5 h-5" />}
          <p className="text-xs font-bold uppercase tracking-widest">{message.text}</p>
        </div>
      )}

      <AnimatePresence mode="wait">
        {!isSuspended() && step === 'select' && (
          <div className="space-y-12">
            <section>
              <h2 className="text-xs font-black text-slate-500 tracking-[0.4em] uppercase mb-6 flex items-center gap-3">
                <div className="w-8 h-px bg-slate-800" /> My Active Subjects
              </h2>
              <motion.div key="select" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {enrolledSubjects.map((sub) => (
                  <div key={sub.id} className="group relative">
                    <button onClick={() => selectSubject({...sub, isEnrolled: true})} className="w-full p-8 rounded-[2rem] glass border border-slate-800 hover:border-primary-500/50 transition-all text-left overflow-hidden">
                      <div className="relative z-10 space-y-4">
                        <div className="p-3 bg-primary-500/10 rounded-2xl w-fit group-hover:scale-110 transition-transform"><BookMarked className="w-6 h-6 text-primary-400" /></div>
                        <div>
                          <h3 className="text-xl font-black text-white leading-none">{sub.name}</h3>
                          <p className="text-[10px] text-slate-500 font-mono tracking-widest uppercase mt-1">{sub.code}</p>
                          <p className="text-[9px] text-primary-400/70 font-bold uppercase mt-2">Lecturer: {sub.teacherName}</p>
                        </div>
                        <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-[10px] font-black ${sub.isAttendanceActive ? 'bg-green-500/10 text-green-400' : 'bg-red-500/10 text-red-400'}`}>
                          {sub.isAttendanceActive ? 'MARK NOW' : 'CLOSED'}
                        </div>
                      </div>
                    </button>
                    <button 
                      onClick={(e) => { e.stopPropagation(); handleUnenroll(sub.id); }}
                      className="absolute top-4 right-4 p-2 text-slate-600 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <XCircle className="w-4 h-4" />
                    </button>
                  </div>
                ))}
                {enrolledSubjects.length === 0 && (
                  <div className="col-span-full py-12 text-center glass border-dashed border-2 border-slate-800 rounded-[2rem]">
                    <p className="text-slate-500 font-black text-[10px] uppercase tracking-widest">No subjects enrolled yet</p>
                  </div>
                )}
              </motion.div>
            </section>

            <section>
              <h2 className="text-xs font-black text-slate-500 tracking-[0.4em] uppercase mb-6 flex items-center gap-3">
                <div className="w-8 h-px bg-slate-800" /> Available to Add
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {availableSubjects
                  .filter(as => !enrolledSubjects.some(es => es.id === as.id))
                  .map((sub) => (
                    <button key={sub.id} onClick={() => handleEnroll(sub.id)} className="group p-6 rounded-[2rem] border-2 border-dashed border-slate-800 hover:border-primary-500/30 hover:bg-primary-500/5 transition-all text-left flex items-center justify-between">
                      <div>
                        <h4 className="text-sm font-black text-slate-300 uppercase leading-none">{sub.name}</h4>
                        <p className="text-[9px] text-slate-600 font-mono mt-1">{sub.code}</p>
                        <p className="text-[8px] text-primary-400/50 font-bold uppercase mt-1">Lecturer: {sub.teacherName}</p>
                      </div>
                      <div className="p-2 bg-slate-800 group-hover:bg-primary-600 rounded-xl transition-colors">
                        <Plus className="w-4 h-4 text-white" />
                      </div>
                    </button>
                  ))}
                {availableSubjects.filter(as => !enrolledSubjects.some(es => es.id === as.id)).length === 0 && (
                   <p className="col-span-full text-center text-slate-600 text-[10px] font-bold uppercase tracking-widest py-4">No more subjects available for your semester</p>
                )}
              </div>
            </section>
          </div>
        )}

        {(step === 'camera' || step === 'verifying') && !isSuspended() && (
          <motion.div key="camera" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="max-w-xl mx-auto space-y-6">
            <div className="relative aspect-square rounded-[3rem] overflow-hidden bg-black border-4 border-slate-900 shadow-2xl">
              <video ref={videoRef} autoPlay muted playsInline className="w-full h-full object-cover" style={{ transform: 'scaleX(-1)' }} />
              
              {camLoading && <div className="absolute inset-0 bg-slate-950 flex flex-col items-center justify-center z-50"><Loader2 className="w-12 h-12 text-primary-500 animate-spin" /><p className="text-slate-500 mt-4 font-black tracking-widest text-[10px] uppercase">Opening Live Stream...</p></div>}
              {step === 'verifying' && <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-md flex flex-col items-center justify-center z-50"><Zap className="w-16 h-16 text-primary-500 animate-bounce" /><p className="text-primary-400 mt-4 font-black tracking-[0.4em] text-[10px] uppercase">Recognized! Marking Presence...</p></div>}
              
              <div className="absolute bottom-6 left-1/2 -translate-x-1/2 w-full px-8 z-30 space-y-4">
                <button 
                  onClick={handleManualCapture}
                  disabled={camLoading || isVerifying}
                  className="w-full py-4 bg-primary-600 hover:bg-primary-500 text-white rounded-2xl font-black tracking-widest shadow-xl shadow-primary-900/40 uppercase text-xs flex items-center justify-center gap-3 transition-all transform active:scale-95 disabled:opacity-50"
                >
                  {isVerifying ? <Loader2 className="w-5 h-5 animate-spin" /> : <Camera className="w-5 h-5" />}
                  {isVerifying ? 'VERIFYING...' : 'CAPTURE & MARK'}
                </button>
                <div className="bg-black/50 backdrop-blur-xl px-4 py-2 rounded-xl border border-white/5 flex flex-col items-center gap-1">
                   <p className="text-[9px] text-slate-400 font-bold uppercase">Manual Biometric Verification</p>
                </div>
              </div>
            </div>
            <button onClick={resetFlow} className="w-full py-4 text-slate-600 hover:text-slate-400 text-[10px] font-black uppercase tracking-[0.3em] transition-colors">Abort Scan</button>
          </motion.div>
        )}

        {step === 'success' && (
          <motion.div key="success" initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="max-w-md mx-auto text-center py-20 space-y-8">
            <div className="relative inline-block"><div className="absolute inset-0 bg-green-500 blur-3xl opacity-20 animate-pulse" /><CheckCircle className="w-32 h-32 text-green-400 relative z-10 mx-auto" /></div>
            <div className="space-y-3"><h2 className="text-4xl font-black text-white tracking-tighter">IDENTIFIED</h2><p className="text-slate-400 font-medium">Your attendance has been recorded successfully.</p></div>
            <button onClick={resetFlow} className="w-full py-5 bg-primary-600 text-white rounded-3xl font-black tracking-widest shadow-xl shadow-primary-900/20 uppercase text-[10px]">Back to Subject List</button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

// ========== TEACHER ATTENDANCE (MULTIPLE STUDENT RECOGNITION) ==========
const TeacherAttendance = ({ user }) => {
  const videoRef = useRef(null);
  const [subjects, setSubjects] = useState([]);
  const [selectedSubject, setSelectedSubject] = useState(null);
  const [enrolledStudents, setEnrolledStudents] = useState([]);
  const [modelsLoaded, setModelsLoaded] = useState(false);
  const [step, setStep] = useState('select'); // select, terminal
  const [camLoading, setCamLoading] = useState(false);
  const [lastMarked, setLastMarked] = useState(null);
  const [markingInProgress, setMarkingInProgress] = useState(false);
  const [faceMatcher, setFaceMatcher] = useState(null);
  const [statusMessage, setStatusMessage] = useState({ type: '', text: '' });

  useEffect(() => {
    loadModels();
    fetchTeacherSubjects();
  }, []);

  const loadModels = async () => {
    try {
      const MODEL_URL = '/models';
      await Promise.all([
        faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
        faceapi.nets.ssdMobilenetv1.loadFromUri(MODEL_URL),
        faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
        faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
      ]);
      setModelsLoaded(true);
    } catch (err) { console.error("Model load error:", err); }
  };

  const fetchTeacherSubjects = async () => {
    try {
      const { data } = await axios.get(`http://localhost:5000/api/subjects/teacher/${user.id}`, {
        headers: { Authorization: `Bearer ${user.token}` }
      });
      setSubjects(data);
    } catch (err) { console.error(err); }
  };

  const startTerminal = async (subject) => {
    setSelectedSubject(subject);
    setStep('terminal');
    setCamLoading(true);
    
    try {
      // Fetch all enrolled students with face data
      const { data: students } = await axios.get(`http://localhost:5000/api/subjects/${subject.id}/enrolled`, {
        headers: { Authorization: `Bearer ${user.token}` }
      });
      
      setEnrolledStudents(students);

      // Prepare FaceMatcher
      const labeledDescriptors = students
        .filter(s => s.faceData && s.faceData.length > 0)
        .map(s => {
          const descriptors = s.faceData.map(d => new Float32Array(d));
          return new faceapi.LabeledFaceDescriptors(s.id, descriptors);
        });

      if (labeledDescriptors.length > 0) {
        setFaceMatcher(new faceapi.FaceMatcher(labeledDescriptors, 0.5));
      }
    } catch (err) {
      console.error("Error loading students:", err);
      setStatusMessage({ type: 'error', text: 'Failed to load students face data.' });
    }
  };

  // Camera handling for Teacher
  useEffect(() => {
    let currentStream = null;
    if (step === 'terminal') {
      const initCam = async () => {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ 
            video: { 
              facingMode: 'user', 
              width: 640, 
              height: 480,
              frameRate: { max: 15 }
            } 
          });
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
            videoRef.current.onloadedmetadata = () => {
              videoRef.current.play();
              setCamLoading(false);
            };
          }
          currentStream = stream;
        } catch (err) {
          console.error(err);
          setCamLoading(false);
          setStep('select');
          setStatusMessage({ type: 'error', text: 'Camera access required for terminal mode.' });
        }
      };
      initCam();
    }
    return () => currentStream?.getTracks().forEach(t => t.stop());
  }, [step]);

  const handleManualCapture = () => {
    if (!videoRef.current || markingInProgress || !faceMatcher) return;
    
    setMarkingInProgress(true);
    setStatusMessage({ type: '', text: 'Analyzing face...' });

    // Yield to the event loop to ensure React renders the "SCANNING..." button state instantly
    setTimeout(async () => {
      try {
        const detection = await faceapi.detectSingleFace(videoRef.current, new faceapi.SsdMobilenetv1Options({ minConfidence: 0.7 }))
          .withFaceLandmarks().withFaceDescriptor();
        
        if (detection) {
          const match = faceMatcher.findBestMatch(detection.descriptor);
          if (match.label !== 'unknown') {
            const student = enrolledStudents.find(s => s.id === match.label);
            if (student) {
              await markStudentAttendance(student);
            }
          } else {
            setMarkingInProgress(false);
            setStatusMessage({ type: 'error', text: 'Face not recognized in database.' });
          }
        } else {
          setMarkingInProgress(false);
          setStatusMessage({ type: 'error', text: 'No face detected.' });
        }
      } catch (err) {
        setMarkingInProgress(false);
        setStatusMessage({ type: 'error', text: 'Recognition error.' });
      }
    }, 50);
  };

  const markStudentAttendance = async (student) => {
    setMarkingInProgress(true);
    try {
      const now = new Date();
      await axios.post('http://localhost:5000/api/attendance/mark', {
        studentId: student.id,
        subjectId: selectedSubject.id,
        date: now.toISOString().split('T')[0],
        time: now.toTimeString().split(' ')[0],
      }, { headers: { Authorization: `Bearer ${user.token}` } });

      setLastMarked(student);
      setStatusMessage({ type: 'success', text: `Attendance Marked: ${student.name}` });
      
      // Keep showing "Marked" for 3 seconds before next recognition
      setTimeout(() => {
        setMarkingInProgress(false);
        setLastMarked(null);
        setStatusMessage({ type: '', text: '' });
      }, 3000);

    } catch (err) {
      console.error(err);
      setStatusMessage({ type: 'error', text: err.response?.data?.message || 'Marking failed' });
      setMarkingInProgress(false);
      setTimeout(() => setStatusMessage({ type: '', text: '' }), 3000);
    }
  };

  if (!modelsLoaded) return (
    <div className="flex flex-col items-center justify-center min-h-[50vh]">
      <Loader2 className="w-10 h-10 text-primary-500 animate-spin" />
      <p className="text-slate-500 mt-4 font-bold tracking-widest uppercase">Initializing AI Terminal...</p>
    </div>
  );

  return (
    <div className="space-y-8">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-gradient tracking-tighter uppercase">Subject Terminal</h1>
          <p className="text-slate-400 text-[10px] font-black tracking-[0.3em] uppercase">Teacher: {user.name} • Recognition Mode</p>
        </div>
        {step === 'terminal' && (
          <button onClick={() => setStep('select')} className="px-6 py-2 bg-slate-800 text-slate-400 rounded-xl font-bold text-xs tracking-widest border border-slate-700">EXIT TERMINAL</button>
        )}
      </header>

      {statusMessage.text && (
        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}
          className={`p-4 rounded-xl border flex items-center gap-3 ${statusMessage.type === 'success' ? 'bg-green-500/10 border-green-500/20 text-green-400' : 'bg-red-500/10 border-red-500/20 text-red-400'}`}>
          {statusMessage.type === 'success' ? <CheckCircle className="w-5 h-5" /> : <XCircle className="w-5 h-5" />}
          <p className="text-xs font-black uppercase tracking-widest">{statusMessage.text}</p>
        </motion.div>
      )}

      <AnimatePresence mode="wait">
        {step === 'select' && (
          <motion.div key="select" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {subjects.map((sub) => (
              <button key={sub.id} onClick={() => startTerminal(sub)} className="group relative p-8 rounded-[2rem] glass border border-slate-800 hover:border-primary-500/50 transition-all text-left overflow-hidden">
                <div className="relative z-10 space-y-4">
                  <div className="p-3 bg-primary-500/10 rounded-2xl w-fit group-hover:scale-110 transition-transform"><BookMarked className="w-6 h-6 text-primary-400" /></div>
                  <div><h3 className="text-xl font-black text-white leading-none">{sub.name}</h3><p className="text-[10px] text-slate-500 font-mono tracking-widest uppercase mt-1">{sub.code}</p></div>
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[10px] font-black bg-primary-500/10 text-primary-400">OPEN TERMINAL</div>
                </div>
              </button>
            ))}
            {subjects.length === 0 && (
              <div className="col-span-full py-20 text-center border-2 border-dashed border-slate-800 rounded-[2rem]">
                <Zap className="w-10 h-10 text-slate-700 mx-auto mb-4" />
                <p className="text-slate-500 font-black uppercase tracking-widest text-xs">No subjects assigned</p>
              </div>
            )}
          </motion.div>
        )}

        {step === 'terminal' && (
          <motion.div key="terminal" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="max-w-3xl mx-auto">
            <div className="relative aspect-video rounded-[3rem] overflow-hidden bg-black border-4 border-slate-900 shadow-2xl">
              <video ref={videoRef} autoPlay muted playsInline className="w-full h-full object-cover" style={{ transform: 'scaleX(-1)' }} />
              
              {camLoading && <div className="absolute inset-0 bg-slate-950 flex flex-col items-center justify-center z-50"><Loader2 className="w-12 h-12 text-primary-500 animate-spin" /><p className="text-slate-500 mt-4 font-black tracking-widest text-[10px] uppercase">Booting Recognition Core...</p></div>}
              
              {markingInProgress && lastMarked && (
                <div className="absolute inset-0 bg-green-500/20 backdrop-blur-sm flex flex-col items-center justify-center z-40 border-8 border-green-500 animate-pulse">
                  <div className="bg-slate-950/90 p-8 rounded-[2rem] border border-green-500/50 flex flex-col items-center text-center space-y-4">
                    <CheckCircle className="w-16 h-16 text-green-400" />
                    <div>
                      <h2 className="text-2xl font-black text-white uppercase tracking-tighter">{lastMarked.name}</h2>
                      <p className="text-green-400 text-[10px] font-black tracking-[0.3em] uppercase">Attendance Recorded</p>
                    </div>
                  </div>
                </div>
              )}

              <div className="absolute bottom-10 left-1/2 -translate-x-1/2 w-full px-12 z-30 flex flex-col items-center gap-4">
                <button 
                  onClick={handleManualCapture}
                  disabled={camLoading || markingInProgress}
                  className="px-8 py-4 bg-primary-600 hover:bg-primary-500 text-white rounded-2xl font-black tracking-widest shadow-xl shadow-primary-900/40 uppercase text-xs flex items-center justify-center gap-3 transition-all transform active:scale-95 disabled:opacity-50"
                >
                  {markingInProgress && !lastMarked ? <Loader2 className="w-5 h-5 animate-spin" /> : <ScanFace className="w-5 h-5" />}
                  {markingInProgress && !lastMarked ? 'SCANNING...' : 'CAPTURE & RECOGNIZE'}
                </button>
                <div className="bg-black/50 backdrop-blur-xl px-6 py-3 rounded-xl border border-white/5 flex items-center gap-6">
                   <div className="flex items-center gap-2"><div className="w-1.5 h-1.5 rounded-full bg-primary-500" /><p className="text-[9px] text-primary-400 font-black tracking-[0.2em] uppercase">Manual Mode</p></div>
                   <div className="w-px h-3 bg-white/10" />
                   <p className="text-[9px] text-slate-300 font-bold uppercase">{selectedSubject.name}</p>
                </div>
              </div>

              {/* Scanning HUD overlay */}
              <div className="absolute inset-0 pointer-events-none">
                <div className="absolute top-10 left-10 w-10 h-10 border-t-2 border-l-2 border-primary-500/50" />
                <div className="absolute top-10 right-10 w-10 h-10 border-t-2 border-r-2 border-primary-500/50" />
                <div className="absolute bottom-10 left-10 w-10 h-10 border-b-2 border-l-2 border-primary-500/50" />
                <div className="absolute bottom-10 right-10 w-10 h-10 border-b-2 border-r-2 border-primary-500/50" />
              </div>
            </div>
            <div className="mt-6 flex items-center justify-between px-8">
              <div className="text-[10px] text-slate-500 font-bold uppercase tracking-[0.2em]">Enrolled: {enrolledStudents.length} Students</div>
              <div className="text-[10px] text-slate-500 font-bold uppercase tracking-[0.2em]">Face DB: {enrolledStudents.filter(s => s.faceData).length} Registered</div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Attendance;
