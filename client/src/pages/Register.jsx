import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { motion, AnimatePresence } from 'framer-motion';
import * as faceapi from 'face-api.js';
import { 
  UserPlus, Mail, Lock, User, Shield, Camera, Upload, 
  CheckCircle, XCircle, Loader2, Scan, Hash, School
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';

const Register = () => {
  const navigate = useNavigate();
  const { register } = useAuth();
  const videoRef = useRef();
  
  const [formData, setFormData] = useState({
    name: '', email: '', password: '', role: 'Student', rollNo: '', semester: '',
  });

  const [modelsLoaded, setModelsLoaded] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [faceData, setFaceData] = useState(null);
  const [previewImg, setPreviewImg] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [camLoading, setCamLoading] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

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

  const startCamera = () => {
    setCapturing(true);
    setError('');
  };

  useEffect(() => {
    let currentStream = null;
    const startCam = async () => {
      if (capturing) {
        setCamLoading(true);
        // Wait for DOM
        await new Promise(resolve => setTimeout(resolve, 300));
        if (!videoRef.current) {
          setCamLoading(false);
          return;
        }

        try {
          currentStream = await navigator.mediaDevices.getUserMedia({ 
            video: { facingMode: 'user', width: 640, height: 480, frameRate: { max: 15 } } 
          });
          if (videoRef.current) {
            videoRef.current.srcObject = currentStream;
            videoRef.current.muted = true;
            await videoRef.current.play();
            setCamLoading(false);
          }
        } catch (err) {
          console.error("Camera error:", err);
          setCamLoading(false);
          setError("Camera access denied. Please allow camera in browser settings.");
          setCapturing(false);
        }
      }
    };
    startCam();
    return () => {
      if (currentStream) currentStream.getTracks().forEach(track => track.stop());
    };
  }, [capturing]);

  const stopCamera = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      videoRef.current.srcObject.getTracks().forEach(track => track.stop());
    }
    setCapturing(false);
  };

  const checkDuplicateFace = async (descriptor) => {
    try {
      const { data: students } = await axios.get('http://localhost:5000/api/students/faces');
      
      for (const student of students) {
        if (!student.faceData) continue;
        const storedDescriptors = student.faceData.map(d => new Float32Array(d));
        const labeledDescriptors = new faceapi.LabeledFaceDescriptors(student.name, storedDescriptors);
        const faceMatcher = new faceapi.FaceMatcher([labeledDescriptors], 0.5);
        const bestMatch = faceMatcher.findBestMatch(descriptor);
        
        if (bestMatch.label !== 'unknown') {
          return { exists: true, name: student.name, rollNo: student.rollNo };
        }
      }
      return { exists: false };
    } catch (err) {
      console.error("Error checking duplicates", err);
      return { exists: false };
    }
  };

  const captureImage = () => {
    if (!videoRef.current) return;
    setIsProcessing(true);
    setError('');

    // Yield to the event loop to ensure React renders the "Analyzing Face..." state instantly
    setTimeout(async () => {
      try {
        const detections = await faceapi.detectSingleFace(videoRef.current, new faceapi.SsdMobilenetv1Options({ minConfidence: 0.7 }))
          .withFaceLandmarks().withFaceDescriptor();
        
        if (!detections) { 
          setError("No face detected. Look clearly at camera."); 
          setIsProcessing(false); 
          return; 
        }

        // Check for duplicate face
        const duplicate = await checkDuplicateFace(detections.descriptor);
        if (duplicate.exists) {
          setError(`Student already registered: ${duplicate.name} (${duplicate.rollNo})`);
          setIsProcessing(false);
          return;
        }

        const canvas = document.createElement('canvas');
        canvas.width = videoRef.current.videoWidth;
        canvas.height = videoRef.current.videoHeight;
        canvas.getContext('2d').drawImage(videoRef.current, 0, 0);
        setPreviewImg(canvas.toDataURL('image/jpeg'));
        setFaceData(Array.from(detections.descriptor));
        stopCamera();
      } catch (err) { 
        setError("Error processing face data"); 
      }
      finally { setIsProcessing(false); }
    }, 50);
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setIsProcessing(true);
    setError('');
    const reader = new FileReader();
    reader.onload = async (event) => {
      const img = new Image();
      img.onload = async () => {
        try {
          const detections = await faceapi.detectSingleFace(img, new faceapi.TinyFaceDetectorOptions())
            .withFaceLandmarks().withFaceDescriptor();
          
          if (!detections) { 
            setError("No face detected in image."); 
            setPreviewImg(null); 
            setIsProcessing(false); 
            return; 
          }

          // Check for duplicate face
          const duplicate = await checkDuplicateFace(detections.descriptor);
          if (duplicate.exists) {
            setError(`Student already registered: ${duplicate.name} (${duplicate.rollNo})`);
            setIsProcessing(false);
            return;
          }

          setPreviewImg(event.target.result);
          setFaceData(Array.from(detections.descriptor));
        } catch (err) { 
          setError("Error processing image"); 
        }
        finally { setIsProcessing(false); }
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (formData.role === 'Student' && !faceData) { setError("Capture or upload face first."); return; }
    setLoading(true);
    setError('');
    try {
      const submitData = { ...formData };
      if (formData.role === 'Student') {
        submitData.faceData = JSON.stringify([faceData]);
      }
      await register(submitData);
      navigate('/');
    } catch (err) {
      console.error("Full Registration Error:", err);
      const serverMsg = err.response?.data?.message;
      const axiosMsg = err.message;
      setError(serverMsg || `Error: ${axiosMsg} (Check server console)`);
    } finally { setLoading(false); }
  };

  const isStudent = formData.role === 'Student';

  return (
    <div className="flex items-center justify-center min-h-screen p-4 py-12">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-2xl p-8 glass rounded-2xl">
        <div className="flex flex-col items-center mb-8">
          <div className="p-4 bg-primary-500/20 rounded-full mb-4">
            <UserPlus className="w-8 h-8 text-primary-400" />
          </div>
          <h1 className="text-3xl font-bold text-gradient">Create Account</h1>
          <p className="text-slate-400 mt-2">Join the Smart Attendance System</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {error && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
              className="p-3 bg-red-500/10 border border-red-500/20 text-red-400 rounded-lg text-sm flex items-center gap-2">
              <XCircle className="w-4 h-4 shrink-0" />{error}
            </motion.div>
          )}
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              {/* Role selector */}
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-300">Register As</label>
                <div className="relative">
                  <Shield className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
                  <select value={formData.role}
                    onChange={(e) => setFormData({...formData, role: e.target.value})}
                    className="w-full pl-10 pr-4 py-3 bg-slate-900/50 border border-slate-700 rounded-xl focus:ring-2 focus:ring-primary-500 outline-none appearance-none">
                    <option value="Student">Student</option>
                    <option value="Teacher">Teacher</option>
                    <option value="Admin">Admin (HOD)</option>
                  </select>
                </div>
              </div>

              {/* Full Name */}
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-300">Full Name</label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
                  <input type="text" value={formData.name}
                    onChange={(e) => setFormData({...formData, name: e.target.value})}
                    className="w-full pl-10 pr-4 py-3 bg-slate-900/50 border border-slate-700 rounded-xl focus:ring-2 focus:ring-primary-500 outline-none"
                    placeholder="John Doe" required />
                </div>
              </div>

              {/* Email */}
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-300">Email Address</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
                  <input type="email" value={formData.email}
                    onChange={(e) => setFormData({...formData, email: e.target.value})}
                    className="w-full pl-10 pr-4 py-3 bg-slate-900/50 border border-slate-700 rounded-xl focus:ring-2 focus:ring-primary-500 outline-none"
                    placeholder="student@college.com" required />
                </div>
              </div>

              {/* Password - Only for non-students (students use face login) */}
              {/* Password */}
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-300">Password</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
                  <input type="password" value={formData.password}
                    onChange={(e) => setFormData({...formData, password: e.target.value})}
                    className="w-full pl-10 pr-4 py-3 bg-slate-900/50 border border-slate-700 rounded-xl focus:ring-2 focus:ring-primary-500 outline-none"
                    placeholder="••••••••" required />
                </div>
              </div>

              {/* Roll No + Semester for Student */}
              {isStudent && (
                <>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-slate-300">Roll Number</label>
                    <div className="relative">
                      <Hash className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
                      <input type="text" value={formData.rollNo}
                        onChange={(e) => setFormData({...formData, rollNo: e.target.value})}
                        className="w-full pl-10 pr-4 py-3 bg-slate-900/50 border border-slate-700 rounded-xl focus:ring-2 focus:ring-primary-500 outline-none"
                        placeholder="e.g. 21BCA042" required />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-slate-300">Semester</label>
                    <div className="relative">
                      <School className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
                      <select value={formData.semester}
                        onChange={(e) => setFormData({...formData, semester: e.target.value})}
                        className="w-full pl-10 pr-4 py-3 bg-slate-900/50 border border-slate-700 rounded-xl focus:ring-2 focus:ring-primary-500 outline-none appearance-none"
                        required>
                        <option value="">Select Semester</option>
                        {['1st Sem','2nd Sem','3rd Sem','4th Sem','5th Sem','6th Sem','7th Sem','8th Sem'].map(s => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Face capture for students */}
            <AnimatePresence mode="wait">
              {isStudent && (
                <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }}
                  className="space-y-2">
                  <label className="text-sm font-medium text-slate-300">Face Registration (Face Only)</label>
                  <div className="relative glass border-dashed border-2 border-slate-700 rounded-2xl overflow-hidden aspect-square flex flex-col items-center justify-center group">
                    {capturing ? (
                      <>
                        <div className="w-full h-[400px] bg-black relative">
                          <video 
                            ref={videoRef} 
                            autoPlay 
                            muted 
                            playsInline
                            style={{ 
                              width: '100%', 
                              height: '100%', 
                              objectFit: 'cover',
                              transform: 'scaleX(-1)'
                            }}
                          />
                          {camLoading && (
                            <div className="absolute inset-0 bg-slate-900 flex flex-col items-center justify-center space-y-3">
                              <Loader2 className="w-8 h-8 text-primary-500 animate-spin" />
                              <p className="text-xs text-slate-400">Initializing...</p>
                            </div>
                          )}
                        </div>
                        <div className="absolute inset-x-0 bottom-4 flex justify-center">
                          <button type="button" onClick={captureImage} disabled={isProcessing}
                            className="px-6 py-2 bg-primary-600 text-white rounded-full font-bold shadow-lg flex items-center gap-2">
                            {isProcessing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Camera className="w-4 h-4" />}
                            Capture Face
                          </button>
                        </div>
                      </>
                    ) : previewImg ? (
                      <div className="relative w-full h-full">
                        <img src={previewImg} className="w-full h-full object-cover" alt="Preview" />
                        <div className="absolute inset-0 bg-green-500/20 flex items-center justify-center">
                          <CheckCircle className="w-16 h-16 text-green-400 drop-shadow-lg" />
                        </div>
                        <button type="button" onClick={() => { setPreviewImg(null); setFaceData(null); }}
                          className="absolute top-2 right-2 p-1 bg-red-500 text-white rounded-full">
                          <XCircle className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center space-y-4 p-4 text-center">
                        <Scan className="w-12 h-12 text-slate-600 group-hover:text-primary-400 transition-colors" />
                        <p className="text-xs text-slate-500">Upload or capture your face photo</p>
                        <div className="flex gap-2">
                          <button type="button" onClick={startCamera}
                            className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-xs font-medium flex items-center gap-2 border border-slate-700">
                            <Camera className="w-3.5 h-3.5" />Use Camera
                          </button>
                          <label className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-xs font-medium flex items-center gap-2 border border-slate-700 cursor-pointer">
                            <Upload className="w-3.5 h-3.5" />Upload
                            <input type="file" className="hidden" accept="image/*" onChange={handleFileUpload} />
                          </label>
                        </div>
                      </div>
                    )}
                    {isProcessing && (
                      <div className="absolute inset-0 bg-slate-900/80 backdrop-blur-sm flex flex-col items-center justify-center space-y-3 z-10">
                        <Loader2 className="w-8 h-8 text-primary-500 animate-spin" />
                        <p className="text-xs font-medium text-primary-400">Analyzing Face...</p>
                      </div>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <button type="submit"
            disabled={loading || (isStudent && (!modelsLoaded || !faceData))}
            className="w-full py-4 bg-primary-600 hover:bg-primary-500 disabled:opacity-50 text-white font-bold rounded-xl shadow-lg transition-all flex items-center justify-center gap-3">
            {loading ? <Loader2 className="w-6 h-6 animate-spin" /> : <UserPlus className="w-6 h-6" />}
            {loading ? 'Creating Account...' : 'Complete Registration'}
          </button>
        </form>

        <p className="mt-8 text-center text-slate-400 text-sm">
          Already have an account?{' '}
          <Link to="/login" className="text-primary-400 hover:text-primary-300 font-medium">Login</Link>
        </p>
      </motion.div>
    </div>
  );
};

export default Register;
