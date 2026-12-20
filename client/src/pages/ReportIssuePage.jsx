import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useLanguage } from '../context/LanguageContext';
import { checkAiHealth, classifyCivicImage } from '../services/aiService';
import {
  supabase,
  isSupabaseConfigured,
  parseWardNumber,
  saveComplaintForCitizen,
  checkDuplicateComplaints,
  supportParentIssue,
  getDepartmentForCategory
} from '../services/supabase';
import { identifyWardByGPS, getWardByNameOrNumber } from '../services/wardData';
import { generateComplaintPDF } from '../services/pdfGenerator';
import { dispatchCouncillorNotification } from '../services/notificationService';
import { dispatchCitizenToCouncillorPush } from '../services/fcmDispatchService';
import {
  Camera,
  Upload,
  Image as ImageIcon,
  SwitchCamera,
  RotateCcw,
  Trash2,
  X,
  MapPin,
  Crosshair,
  BrainCircuit,
  Check,
  AlertCircle,
  CheckCircle2,
  Clock,
  RefreshCw,
  ArrowRight,
  Sparkles,
  Info,
  ThumbsUp,
  AlertTriangle,
  Building2,
  ShieldCheck,
  ExternalLink,
  Download,
  Phone,
  UserCheck,
  Wifi,
  WifiOff,
  Sliders,
  ShieldAlert,
  FileSearch
} from 'lucide-react';

// Canonical DB values paired with clear citizen-facing category labels (9 Categories)
const CATEGORY_OPTIONS = [
  {
    value: "Road Damage",
    label: "Road Damage / Pothole",
    knLabel: "ರಸ್ತೆ ಹಾನಿ / ಗುಂಡಿ"
  },
  {
    value: "Garbage Overflow",
    label: "Garbage / Waste Management",
    knLabel: "ಕಸ / ತ್ಯಾಜ್ಯ ನಿರ್ವಹಣೆ"
  },
  {
    value: "Water Leakage",
    label: "Water Leakage",
    knLabel: "ನೀರಿನ ಸೋರಿಕೆ"
  },
  {
    value: "Drainage and Sewage",
    label: "Drainage Problems",
    knLabel: "ಒಳಚರಂಡಿ ಸಮಸ್ಯೆಗಳು"
  },
  {
    value: "Broken Streetlights",
    label: "Damaged Streetlights",
    knLabel: "ಹಾನಿಗೊಳಗಾದ ಬೀದಿದೀಪಗಳು"
  },
  {
    value: "Broken Public Infrastructure",
    label: "Broken Public Infrastructure",
    knLabel: "ಹಾನಿಗೊಳಗಾದ ಸಾರ್ವಜನಿಕ ಮೂಲಸೌಕರ್ಯ"
  },
  {
    value: "Fallen Trees",
    label: "Fallen Trees",
    knLabel: "ಬಿದ್ದ ಮರಗಳು"
  },
  {
    value: "Traffic Signal Problems",
    label: "Traffic Signal Problems",
    knLabel: "ಟ್ರಾಫಿಕ್ ಸಿಗ್ನಲ್ ಸಮಸ್ಯೆಗಳು"
  },
  {
    value: "Other / Uncertain",
    label: "Other Civic Issues",
    knLabel: "ಇತರೆ ನಾಗರಿಕ ಸಮಸ್ಯೆಗಳು"
  }
];

const SHIVAMOGGA_WARDS = [
  "Ward 1 - Gandhi Park & Old Thirthahalli Road",
  "Ward 5 - Park Road & Durgigudi",
  "Ward 8 - Tilak Nagar & Basavanagudi",
  "Ward 10 - Gandhi Bazar & Nehru Road",
  "Ward 12 - Ashoka Circle & B.H. Road",
  "Ward 15 - Jayanagar & Kuvempu Road",
  "Ward 18 - Vinobha Nagar Main & 8th Cross",
  "Ward 21 - Sharavathi Nagar & Police Colony",
  "Ward 24 - Gopal Gowda Extension",
  "Ward 28 - Vidyanagar & Sahyadri College Area",
  "Ward 32 - Alkola Circle & Sagar Road",
  "Ward 35 - Shimoga Railway Station Road"
];

const LOW_CONFIDENCE_PROMPT = "AI could not confidently identify this issue. Please select the category manually.";

const getCategoryDisplayLabel = (canonicalValue, lang = 'en') => {
  const match = CATEGORY_OPTIONS.find((c) => c.value === canonicalValue);
  if (!match) return canonicalValue || 'Unknown';
  return lang === 'kn' ? match.knLabel : match.label;
};

const readFileAsDataURL = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (ev) => resolve(ev.target.result);
    reader.onerror = (err) => reject(err);
    reader.readAsDataURL(file);
  });

export const ReportIssuePage = () => {
  const { user } = useAuth();
  const { success, error, info } = useToast();
  const { language } = useLanguage();
  const navigate = useNavigate();

  // Form states
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [locationName, setLocationName] = useState('');
  const [selectedWard, setSelectedWard] = useState(SHIVAMOGGA_WARDS[4]);
  const [detectedWardInfo, setDetectedWardInfo] = useState(() => getWardByNameOrNumber(SHIVAMOGGA_WARDS[4]));

  // Independent Live GPS Location States
  const [latitude, setLatitude] = useState(null);
  const [longitude, setLongitude] = useState(null);
  const [locationAccuracy, setLocationAccuracy] = useState(null);
  const [gpsTimestamp, setGpsTimestamp] = useState(null);
  const [gpsStatus, setGpsStatus] = useState('idle'); // 'idle' | 'detecting' | 'locked' | 'denied' | 'unavailable' | 'timeout' | 'unsupported'
  const [gpsError, setGpsError] = useState(null);

  // Citizen contact details
  const [citizenMobile] = useState(user?.phone || '+91 98450 12345');
  const [citizenName] = useState(user?.full_name || 'Ramesh Gowda');

  // Shared Photo + AI Classification States
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [imageSource, setImageSource] = useState(null); // 'camera' | 'upload'
  const [isDraggingOver, setIsDraggingOver] = useState(false);

  const [aiHealth, setAiHealth] = useState({ checked: false, online: false, model_loaded: false });
  const [checkingHealth, setCheckingHealth] = useState(false);
  const [aiAnalyzing, setAiAnalyzing] = useState(false);
  const [aiProcessingStage, setAiProcessingStage] = useState('idle'); // 'idle' | 'uploading' | 'analysing' | 'completed' | 'unavailable'
  const [aiResult, setAiResult] = useState(null);
  const [aiAccepted, setAiAccepted] = useState(false);
  const [manualOverrideActive, setManualOverrideActive] = useState(false);

  // Live Camera States (MediaDevices API)
  const [cameraMode, setCameraMode] = useState('idle'); // 'idle' | 'starting' | 'streaming' | 'captured' | 'error'
  const [facingMode, setFacingMode] = useState('environment'); // default rear camera on mobile
  const [hasMultipleCameras, setHasMultipleCameras] = useState(false);
  const [cameraError, setCameraError] = useState(null);
  const [pendingCaptureFile, setPendingCaptureFile] = useState(null);
  const [pendingCapturePreview, setPendingCapturePreview] = useState(null);

  // Duplicate Detection & Parent Issue states
  const [duplicateCheckResult, setDuplicateCheckResult] = useState(null);
  const [isCheckingDuplicates, setIsCheckingDuplicates] = useState(false);
  const [dismissDuplicateWarning, setDismissDuplicateWarning] = useState(false);
  const [supportingIssue, setSupportingIssue] = useState(false);

  // Submission state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createdComplaint, setCreatedComplaint] = useState(null);

  const fileInputRef = useRef(null);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const pendingPreviewUrlRef = useRef(null);
  const aiAnalyzingRef = useRef(false);

  // Department mapping using actual getDepartmentForCategory helper
  const departmentInfo = category ? getDepartmentForCategory(category) : null;

  // ---------------------------------------------------------------------------
  // Helper: Stop all active camera stream tracks cleanly
  // ---------------------------------------------------------------------------
  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch (_) { }
      });
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const revokePendingCaptureUrl = useCallback(() => {
    if (pendingPreviewUrlRef.current) {
      URL.revokeObjectURL(pendingPreviewUrlRef.current);
      pendingPreviewUrlRef.current = null;
    }
  }, []);

  // Cleanup camera stream and temporary object URLs on page leave / unmount
  useEffect(() => {
    return () => {
      stopCameraStream();
      revokePendingCaptureUrl();
    };
  }, [stopCameraStream, revokePendingCaptureUrl]);

  // Attach active stream once <video> mounts into 'streaming' state
  useEffect(() => {
    if (cameraMode === 'streaming' && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch((err) => {
        console.warn("Video element play warning:", err);
      });
    }
  }, [cameraMode]);

  // ---------------------------------------------------------------------------
  // AI Service Health Check on Mount
  // ---------------------------------------------------------------------------
  const refreshAiHealth = useCallback(async () => {
    setCheckingHealth(true);
    const status = await checkAiHealth();
    setAiHealth({ checked: true, ...status });
    setCheckingHealth(false);
    return status;
  }, []);

  useEffect(() => {
    refreshAiHealth();
  }, [refreshAiHealth]);

  // ---------------------------------------------------------------------------
  // Independent Live GPS Location Retrieval (Requested Automatically on Mount)
  // Never fabricates coordinates if permission is denied or unavailable.
  // ---------------------------------------------------------------------------
  const detectCurrentGpsLocation = useCallback(({ isUserRetry = false } = {}) => {
    if (!navigator.geolocation) {
      setGpsStatus('unsupported');
      setGpsError('Geolocation is not supported by your browser. Please select your ward and enter your landmark manually.');
      if (isUserRetry) error('Geolocation is not supported by your browser.');
      return;
    }

    setGpsStatus('detecting');
    setGpsError(null);
    if (isUserRetry) {
      info(language === 'kn' ? 'ನಿಮ್ಮ ಜಿಪಿಎಸ್ ಸ್ಥಳವನ್ನು ಪತ್ತೆ ಮಾಡಲಾಗುತ್ತಿದೆ...' : 'Refreshing your live GPS coordinates...');
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        const accuracy = pos.coords.accuracy ? Math.round(pos.coords.accuracy) : null;
        const capturedAt = new Date(pos.timestamp || Date.now()).toISOString();

        setLatitude(lat);
        setLongitude(lng);
        setLocationAccuracy(accuracy);
        setGpsTimestamp(capturedAt);
        setGpsStatus('locked');
        setGpsError(null);

        const mappedWard = identifyWardByGPS(lat, lng);
        if (mappedWard) {
          setDetectedWardInfo(mappedWard);
          setSelectedWard(mappedWard.ward_name);
          setLocationName((prev) =>
            prev.trim() ? prev : `Near ${mappedWard.ward_name.split(' - ')[1]}, Shivamogga`
          );
          if (isUserRetry) {
            success(
              language === 'kn'
                ? `ವಾರ್ಡ್ ಪತ್ತೆಯಾಗಿದೆ: ${mappedWard.ward_name}`
                : `GPS Locked (±${accuracy || '--'}m)! Mapped to ${mappedWard.ward_name}`
            );
          }
        } else if (isUserRetry) {
          success(`GPS coordinates locked (${lat}, ${lng}).`);
        }
      },
      (err) => {
        // Strictly DO NOT fabricate coordinates when GPS permission is denied or fails
        console.warn('GPS location error:', err.code, err.message);
        if (err.code === 1) {
          setGpsStatus('denied');
          setGpsError(
            'Location permission was denied. Please enable location access in your browser and click "Retry GPS", or select your municipal ward and landmark manually below.'
          );
        } else if (err.code === 3) {
          setGpsStatus('timeout');
          setGpsError(
            'GPS signal timed out while acquiring coordinates. Move outdoors or retry GPS, or enter your location manually.'
          );
        } else {
          setGpsStatus('unavailable');
          setGpsError(
            'Live GPS position is currently unavailable from your device. You can retry GPS or enter your ward and address manually.'
          );
        }
        if (isUserRetry) {
          error('Unable to obtain live GPS location. Please allow location permission or enter your address manually.');
        }
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
  }, [error, info, language, success]);

  useEffect(() => {
    detectCurrentGpsLocation({ isUserRetry: false });
  }, [detectCurrentGpsLocation]);

  // ---------------------------------------------------------------------------
  // Real-time Pre-submission Duplicate Check
  // ---------------------------------------------------------------------------
  useEffect(() => {
    if (!title.trim() && !category) {
      setDuplicateCheckResult(null);
      return;
    }

    const timer = setTimeout(() => {
      setIsCheckingDuplicates(true);
      try {
        const candidate = {
          title: title.trim(),
          description: description.trim(),
          category,
          location_name: `${locationName.trim()} ${selectedWard}`,
          latitude: latitude ?? null,
          longitude: longitude ?? null
        };

        const rawMatches = checkDuplicateComplaints(candidate);
        if (Array.isArray(rawMatches) && rawMatches.length > 0) {
          const top = rawMatches[0];
          const matchedParent = top.parentIssue
            ? {
              ...top.parentIssue,
              issue_number: top.parentIssue.issue_code || top.complaint.complaint_number,
              description: top.complaint.description,
              supports_count: top.parentIssue.supporters_count || top.complaint.supports_count || 1
            }
            : {
              issue_number: top.complaint.complaint_number,
              title: top.complaint.title,
              description: top.complaint.description,
              status: top.complaint.status,
              location_name: top.complaint.location_name,
              supports_count: top.complaint.supports_count || 1
            };

          setDuplicateCheckResult({
            is_duplicate: true,
            match_percentage: top.matchScore,
            distance_meters: top.distanceMeters,
            explanation: top.reasons?.join(' • ') || 'Similar active grievance recorded nearby.',
            matched_parent_issue: matchedParent
          });
          setDismissDuplicateWarning(false);
        } else {
          setDuplicateCheckResult(null);
        }
      } catch (err) {
        console.error('Duplicate check error:', err);
      } finally {
        setIsCheckingDuplicates(false);
      }
    }, 600);

    return () => clearTimeout(timer);
  }, [title, description, category, locationName, selectedWard, latitude, longitude]);

  // Sync ward councillor info if citizen manually selects a ward (no coordinate fabrication)
  const handleWardSelectChange = (wardName) => {
    setSelectedWard(wardName);
    const matched = getWardByNameOrNumber(wardName);
    if (matched) {
      setDetectedWardInfo(matched);
    }
  };

  // ---------------------------------------------------------------------------
  // Shared AI Classification Pipeline (Used identically by Live Camera & File Upload)
  // ---------------------------------------------------------------------------
  const runAiClassification = useCallback(async (fileToClassify) => {
    if (!fileToClassify || aiAnalyzingRef.current) return;

    aiAnalyzingRef.current = true;
    setAiAnalyzing(true);
    setAiProcessingStage('uploading');
    setAiResult(null);
    setAiAccepted(false);
    setManualOverrideActive(false);

    try {
      const result = await classifyCivicImage(fileToClassify, {
        onStageChange: (stage) => setAiProcessingStage(stage)
      });
      aiAnalyzingRef.current = false;
      setAiAnalyzing(false);

      if (result.success && result.predicted_category) {
        setAiProcessingStage('completed');
        setAiResult(result);
        setAiHealth((prev) => ({ ...prev, checked: true, online: true, model_loaded: true, error: null }));

        if (result.uncertain || result.classification_status !== 'confident') {
          setAiAccepted(false);
          info(result.uncertainty_message || LOW_CONFIDENCE_PROMPT);
        } else {
          setCategory(result.predicted_category);
          setAiAccepted(true);
          const displayCat = getCategoryDisplayLabel(result.predicted_category, language);
          success(`AI Detected: ${displayCat} (${result.confidence_percent}% confidence)`);
        }
      } else {
        setAiProcessingStage('unavailable');
        setAiResult({
          error: true,
          offline: Boolean(result.offline),
          timedOut: Boolean(result.timedOut),
          message: result.message || 'AI image analysis failed. Please select the category manually.'
        });
        if (result.offline) {
          setAiHealth((prev) => ({
            ...prev,
            checked: true,
            online: false,
            model_loaded: false,
            error: result.message || prev.error
          }));
        }
        error(result.message || 'AI image analysis failed. Please select the category manually.');
      }
    } catch (err) {
      aiAnalyzingRef.current = false;
      setAiAnalyzing(false);
      setAiProcessingStage('unavailable');
      console.error('AI analysis exception:', err);
      setAiResult({
        error: true,
        offline: false,
        message: 'Unexpected error communicating with the AI vision service. Please select the category manually.'
      });
      error('Unexpected error during AI image analysis.');
    }
  }, [error, info, language, success]);

  // Retry button handler: performs a real /health check first, then retries analysis if an image is attached
  const handleRetryAiService = useCallback(async () => {
    if (aiAnalyzingRef.current) return;
    const status = await refreshAiHealth();
    if (status.online && status.model_loaded) {
      success('AI Service Online (CLIP ViT-B/32 ready).');
      if (imageFile) {
        await runAiClassification(imageFile);
      }
    } else {
      error(status.error || 'AI service is still unreachable. You may continue selecting the category manually.');
    }
  }, [error, imageFile, refreshAiHealth, runAiClassification, success]);

  // Common commit handler when an image comes from EITHER Choose Photo OR Live Camera ("Use This Photo")
  const commitPhotoToForm = useCallback(async (file, previewDataUrl, sourceType) => {
    setImageFile(file);
    setImagePreview(previewDataUrl);
    setImageSource(sourceType);
    await runAiClassification(file);
  }, [runAiClassification]);

  // ---------------------------------------------------------------------------
  // OPTION A: Live Camera Flow (MediaDevices API + Canvas Capture)
  // ---------------------------------------------------------------------------
  const startCameraStream = useCallback(async (requestedFacing = facingMode) => {
    stopCameraStream();
    revokePendingCaptureUrl();
    setPendingCaptureFile(null);
    setPendingCapturePreview(null);
    setCameraError(null);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraMode('error');
      setCameraError({
        code: 'UNSUPPORTED',
        message: 'Live camera access is unavailable in this browser or requires a secure HTTPS / localhost context. Please use "Choose Photo" instead.'
      });
      return;
    }

    setCameraMode('starting');

    try {
      let stream = null;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: requestedFacing },
            width: { ideal: 1920 },
            height: { ideal: 1080 }
          },
          audio: false
        });
      } catch (constraintErr) {
        // Fallback if specific facingMode constraint isn't supported (e.g., some desktop webcams)
        if (constraintErr.name === 'OverconstrainedError' || constraintErr.name === 'ConstraintNotSatisfiedError') {
          stream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false
          });
        } else {
          throw constraintErr;
        }
      }

      streamRef.current = stream;
      setFacingMode(requestedFacing);
      setCameraMode('streaming');

      // Check how many video input cameras are available for switching
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const videoInputs = devices.filter((d) => d.kind === 'videoinput');
        setHasMultipleCameras(videoInputs.length > 1);
      } catch (_) {
        setHasMultipleCameras(false);
      }
    } catch (err) {
      console.error('Camera permission/open error:', err.name, err.message);
      stopCameraStream();
      setCameraMode('error');

      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        setCameraError({
          code: 'PERMISSION_DENIED',
          message: 'Camera permission was denied. Please allow camera access in your browser permissions and click "Retry Camera", or upload an image using "Choose Photo".'
        });
        error('Camera permission denied.');
      } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        setCameraError({
          code: 'NO_CAMERA',
          message: 'No camera device was detected on your device. Please connect a camera or use "Choose Photo".'
        });
        error('No camera device found.');
      } else if (err.name === 'NotReadableError' || err.name === 'TrackStartError') {
        setCameraError({
          code: 'CAMERA_BUSY',
          message: 'Your camera is currently in use by another application or browser tab. Close the other application and try again.'
        });
        error('Camera is currently busy.');
      } else {
        setCameraError({
          code: 'UNKNOWN',
          message: `Unable to start camera (${err.message || err.name}). You can retry or use "Choose Photo".`
        });
      }
    }
  }, [error, facingMode, revokePendingCaptureUrl, stopCameraStream]);

  const handleOpenLiveCamera = () => {
    startCameraStream('environment');
  };

  const handleSwitchCamera = () => {
    const nextFacing = facingMode === 'environment' ? 'user' : 'environment';
    startCameraStream(nextFacing);
  };

  const handleCloseCamera = () => {
    stopCameraStream();
    revokePendingCaptureUrl();
    setPendingCaptureFile(null);
    setPendingCapturePreview(null);
    setCameraError(null);
    setCameraMode('idle');
  };

  const handleCapturePhoto = () => {
    const videoEl = videoRef.current;
    const canvasEl = canvasRef.current;
    if (!videoEl || !canvasEl || !videoEl.videoWidth || !videoEl.videoHeight) {
      error('Camera frame is not ready yet. Please wait a moment and try capturing again.');
      return;
    }

    canvasEl.width = videoEl.videoWidth;
    canvasEl.height = videoEl.videoHeight;
    const ctx = canvasEl.getContext('2d');
    ctx.drawImage(videoEl, 0, 0, canvasEl.width, canvasEl.height);

    canvasEl.toBlob(
      (blob) => {
        if (!blob) {
          error('Failed to capture image from camera canvas.');
          return;
        }
        const capturedFile = new File(
          [blob],
          `civic-camera-${Date.now()}.jpg`,
          { type: 'image/jpeg', lastModified: Date.now() }
        );

        revokePendingCaptureUrl();
        const objectUrl = URL.createObjectURL(blob);
        pendingPreviewUrlRef.current = objectUrl;

        setPendingCaptureFile(capturedFile);
        setPendingCapturePreview(objectUrl);
        stopCameraStream();
        setCameraMode('captured');
      },
      'image/jpeg',
      0.92
    );
  };

  const handleRetakePhoto = () => {
    revokePendingCaptureUrl();
    setPendingCaptureFile(null);
    setPendingCapturePreview(null);
    startCameraStream(facingMode);
  };

  const handleUseCapturedPhoto = async () => {
    if (!pendingCaptureFile) return;

    const chosenFile = pendingCaptureFile;
    let persistentPreview = pendingCapturePreview;
    try {
      persistentPreview = await readFileAsDataURL(chosenFile);
    } catch (_) { }

    stopCameraStream();
    revokePendingCaptureUrl();
    setPendingCaptureFile(null);
    setPendingCapturePreview(null);
    setCameraMode('idle');

    await commitPhotoToForm(chosenFile, persistentPreview, 'camera');
  };

  // ---------------------------------------------------------------------------
  // OPTION B: Choose Existing Photo (File Upload / Gallery / Drag-and-Drop)
  // ---------------------------------------------------------------------------
  const processUploadedFile = async (file) => {
    if (!file) return;
    if (aiAnalyzingRef.current) {
      info('Please wait for the current AI image classification to finish.');
      return;
    }

    const validFormats = ['image/jpeg', 'image/png', 'image/webp', 'image/jpg', 'image/bmp'];
    if (file.type && !validFormats.includes(file.type.toLowerCase()) && !file.type.startsWith('image/')) {
      error('Unsupported file format. Please select a JPEG, PNG, or WebP photograph.');
      return;
    }

    if (file.size > 8 * 1024 * 1024) {
      error('Image file is too large. Maximum allowed size is 8MB.');
      return;
    }

    // Stop live camera if open
    if (cameraMode !== 'idle') {
      handleCloseCamera();
    }

    try {
      const dataUrl = await readFileAsDataURL(file);
      await commitPhotoToForm(file, dataUrl, 'upload');
    } catch (err) {
      console.error('File read error:', err);
      error('Could not read the selected image file.');
    }
  };

  const handleImageInputChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // Allow re-selecting the same filename cleanly
    if (file) {
      await processUploadedFile(file);
    }
  };

  const handleDropPhoto = async (e) => {
    e.preventDefault();
    setIsDraggingOver(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) {
      await processUploadedFile(file);
    }
  };

  const handleRemovePhoto = () => {
    setImageFile(null);
    setImagePreview(null);
    setImageSource(null);
    setAiResult(null);
    setAiAccepted(false);
    setManualOverrideActive(false);
    setAiProcessingStage('idle');
  };

  // Category selection / manual correction handler
  const handleManualCategorySelect = (selectedValue) => {
    setCategory(selectedValue);
    if (aiResult?.success && aiResult.predicted_category && selectedValue !== aiResult.predicted_category) {
      setManualOverrideActive(true);
      setAiAccepted(false);
    } else if (aiResult?.success && selectedValue === aiResult.predicted_category) {
      setManualOverrideActive(false);
      setAiAccepted(true);
    }
  };

  const handleConfirmAiCategory = () => {
    if (aiResult?.predicted_category) {
      setCategory(aiResult.predicted_category);
      setAiAccepted(true);
      setManualOverrideActive(false);
      success(`Confirmed category: ${getCategoryDisplayLabel(aiResult.predicted_category, language)}`);
    }
  };

  // Endorse / Support Existing Parent Issue instead of duplicate filing
  const handleSupportExistingIssue = (parentIssueNumber) => {
    setSupportingIssue(true);
    const userId = user?.id || (user?.email ? `citizen-${user.email.replace(/[^a-zA-Z0-9]/g, '_')}` : "demo-citizen-id-1");

    try {
      const res = supportParentIssue(parentIssueNumber, userId);
      if (res.already_supported) {
        info(language === 'kn' ? "ನೀವು ಈಗಾಗಲೇ ಈ ಸಮಸ್ಯೆಯನ್ನು ಬೆಂಬಲಿಸಿದ್ದೀರಿ." : "You have already endorsed/supported this issue.");
      } else {
        success(language === 'kn'
          ? `ಸಮಸ್ಯೆ ${parentIssueNumber} ಗೆ ನಿಮ್ಮ ಬೆಂಬಲವನ್ನು ಯಶಸ್ವಿಯಾಗಿ ದಾಖಲಿಸಲಾಗಿದೆ! (ಒಟ್ಟು: ${res.supports_count})`
          : `Successfully endorsed issue ${parentIssueNumber}! Total citizen endorsements: ${res.supports_count}`);
      }
      navigate(`/track?ref=${encodeURIComponent(parentIssueNumber)}`);
    } catch (err) {
      error("Failed to endorse issue: " + err.message);
    } finally {
      setSupportingIssue(false);
    }
  };

  // ---------------------------------------------------------------------------
  // Final Submission (Supabase Storage + Database or Isolated Local Store)
  // ---------------------------------------------------------------------------
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!title.trim()) {
      error("Please enter a descriptive complaint title.");
      return;
    }
    if (!description.trim()) {
      error("Please provide description details.");
      return;
    }
    if (!category) {
      error("Please select or confirm an issue category.");
      return;
    }
    if (!locationName.trim()) {
      error("Please enter the specific landmark or street location.");
      return;
    }

    setIsSubmitting(true);

    const safeCitizenId = user?.id || (user?.email ? `citizen-${user.email.replace(/[^a-zA-Z0-9]/g, '_')}` : "demo-citizen-id-1");
    const safeCitizenName = user?.full_name || "Citizen";
    const safeCitizenEmail = user?.email || "citizen@civicconnect.in";

    try {
      const generatedRef = `CC-SHIV-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
      const submissionTimestamp = new Date().toISOString();
      let finalImageUrl = imagePreview || null;

      const matchedParentId = duplicateCheckResult?.is_duplicate && duplicateCheckResult?.matched_parent_issue
        ? duplicateCheckResult.matched_parent_issue.issue_number
        : null;

      const aiPredicted = aiResult?.success ? aiResult.predicted_category : null;
      const aiConf = aiResult?.success && typeof aiResult.confidence === 'number' ? aiResult.confidence : null;
      const aiStatus = aiResult?.success
        ? aiResult.classification_status
        : imageFile
        ? (aiResult?.offline ? 'offline' : 'unclassified')
        : null;
      const isCorrected = Boolean(aiPredicted && category !== aiPredicted);
      const authStatus = aiResult?.authenticity?.status || null;
      const authScore = typeof aiResult?.authenticity?.detector_score === 'number'
        ? aiResult.authenticity.detector_score
        : null;

      // 1. Supabase Cloud Path
      if (isSupabaseConfigured && supabase) {
        const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
        const authenticatedUserId = sessionData?.session?.user?.id;
        if (sessionError || !authenticatedUserId) {
          throw new Error("Active cloud session not found. Please log in with your CivicConnect account before submitting.");
        }

        if (imageFile) {
          const extFromName = imageFile.name?.split('.').pop();
          const fileExt = extFromName && extFromName.length <= 5 ? extFromName : 'jpg';
          const fileName = `${generatedRef}-${Date.now()}.${fileExt}`;
          const { error: uploadError } = await supabase.storage
            .from('complaint-images')
            .upload(fileName, imageFile, {
              contentType: imageFile.type || 'image/jpeg',
              upsert: false
            });

          if (uploadError) {
            console.error('Supabase Storage upload error:', uploadError);
            throw new Error(`Photo upload failed: ${uploadError.message}`);
          }

          const { data: publicUrlData } = supabase.storage
            .from('complaint-images')
            .getPublicUrl(fileName);
          finalImageUrl = publicUrlData.publicUrl;
        }

        const resolvedWardNumber = parseWardNumber(detectedWardInfo?.ward_number ?? selectedWard) ?? 12;
        const resolvedWardName = detectedWardInfo?.ward_name || selectedWard;
        const resolvedCouncillorName = detectedWardInfo?.councillor?.name || "Ward Representative";

        const corePayload = {
          complaint_number: generatedRef,
          citizen_id: authenticatedUserId,
          title: title.trim(),
          description: description.trim(),
          category,
          image_url: finalImageUrl,
          location_name: `${locationName.trim()}, ${selectedWard}`,
          latitude: latitude ?? null,
          longitude: longitude ?? null,
          status: 'Pending',
          ai_predicted_category: aiPredicted,
          ai_confidence: aiConf,
          parent_issue_id: matchedParentId,
          department: departmentInfo?.name || "Shivamogga City Municipal Corporation"
        };

        const extendedPayload = {
          ...corePayload,
          ward_number: resolvedWardNumber,
          ward_name: resolvedWardName,
          councillor_name: resolvedCouncillorName,
          citizen_name: safeCitizenName,
          citizen_mobile: citizenMobile?.trim() || null,
          location_accuracy: locationAccuracy ?? null,
          gps_captured_at: gpsTimestamp ?? null,
          image_source: imageSource || 'upload',
          ai_classification_status: aiStatus,
          is_category_corrected: isCorrected,
          image_authenticity_status: authStatus,
          image_authenticity_score: authScore
        };

        let insertRes = await supabase
          .from('complaints')
          .insert([extendedPayload])
          .select()
          .single();

        // Graceful fallback if optional migration columns or expanded 9-category CHECK constraint haven't been run yet
        if (insertRes.error && (insertRes.error.code === 'PGRST204' || insertRes.error.message?.includes('column'))) {
          console.warn('Extended columns missing in Supabase complaints table; retrying with core schema columns.');
          insertRes = await supabase
            .from('complaints')
            .insert([corePayload])
            .select()
            .single();
        }
        if (insertRes.error && (insertRes.error.code === '23514' || insertRes.error.message?.includes('category_check'))) {
          console.warn('Older 6-category CHECK constraint active in Supabase; mapping to Other / Uncertain while preserving original label.');
          insertRes = await supabase
            .from('complaints')
            .insert([{
              ...corePayload,
              category: 'Other / Uncertain',
              ai_predicted_category: aiPredicted || category,
              admin_remarks: `Reported category: ${category}`
            }])
            .select()
            .single();
        }

        if (insertRes.error) throw insertRes.error;
        const data = insertRes.data;

        setCreatedComplaint({
          id: data?.id,
          complaint_number: generatedRef,
          title: title.trim(),
          description: description.trim(),
          category,
          status: 'Pending',
          citizen_name: safeCitizenName,
          citizen_mobile: citizenMobile,
          image_url: finalImageUrl,
          image_source: imageSource,
          location: `${locationName.trim()}, ${selectedWard}`,
          location_name: `${locationName.trim()}, ${selectedWard}`,
          ward_name: resolvedWardName,
          councillor_name: resolvedCouncillorName,
          latitude: latitude ?? null,
          longitude: longitude ?? null,
          location_accuracy: locationAccuracy ?? null,
          gps_captured_at: gpsTimestamp ?? null,
          ai_predicted_category: aiPredicted,
          ai_confidence: aiConf,
          is_category_corrected: isCorrected,
          sla_hours: departmentInfo?.slaHours || 48,
          parent_issue_id: matchedParentId,
          department: departmentInfo?.name || "Shivamogga City Municipal Corporation",
          ward_number: resolvedWardNumber,
          created_at: data?.created_at || submissionTimestamp
        });

        dispatchCitizenToCouncillorPush({
          id: data?.id,
          complaint_number: generatedRef,
          title: title.trim(),
          category,
          location_name: `${locationName.trim()}, ${selectedWard}`,
          ward_number: detectedWardInfo?.ward_number || 12
        }, detectedWardInfo, departmentInfo);

        success("Grievance and evidence saved to Shivamogga Municipal Portal!");
      } else {
        // 2. Local Resilient Store
        const newComplaint = {
          id: `shiv-cmp-${Date.now()}`,
          complaint_number: generatedRef,
          citizen_id: safeCitizenId,
          citizen_name: citizenName || safeCitizenName,
          citizen_email: safeCitizenEmail,
          citizen_mobile: citizenMobile,
          title: title.trim(),
          description: description.trim(),
          category,
          image_url: finalImageUrl,
          image_source: imageSource || 'upload',
          location_name: `${locationName.trim()}, ${selectedWard}`,
          ward_name: selectedWard,
          ward_number: detectedWardInfo?.ward_number || 12,
          councillor_name: detectedWardInfo?.councillor?.name || "Sri H. C. Yogesh",
          latitude: latitude ?? null,
          longitude: longitude ?? null,
          location_accuracy: locationAccuracy ?? null,
          gps_captured_at: gpsTimestamp ?? null,
          status: "Pending",
          ai_predicted_category: aiPredicted,
          ai_confidence: aiConf,
          ai_classification_status: aiStatus,
          is_category_corrected: isCorrected,
          image_authenticity_status: authStatus,
          image_authenticity_score: authScore,
          parent_issue_id: matchedParentId,
          department: departmentInfo?.name || "Shivamogga City Municipal Corporation",
          sla_hours: departmentInfo?.slaHours || 48,
          admin_remarks: "Complaint received. Ward Councillor and Nodal Officer notified.",
          created_at: submissionTimestamp,
          updated_at: submissionTimestamp,
          history: [
            {
              previous_status: null,
              new_status: "Pending",
              remarks: `Complaint registered (${category})${isCorrected ? ` [manually corrected from AI: ${aiPredicted}]` : ''} & auto-dispatched to ${detectedWardInfo?.councillor?.name || 'Ward Councillor'} & ${departmentInfo?.name || 'Municipal Works'}.`,
              updated_at: submissionTimestamp
            }
          ]
        };

        saveComplaintForCitizen(newComplaint);
        setCreatedComplaint(newComplaint);

        dispatchCouncillorNotification(newComplaint, detectedWardInfo, departmentInfo);
        dispatchCitizenToCouncillorPush(newComplaint, detectedWardInfo, departmentInfo);

        success(`Grievance registered with Reference ID: ${generatedRef}`);
      }
    } catch (err) {
      console.error("Submission failed:", err);
      error(`Submission failed: ${err.message || 'Please check your inputs'}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Hidden canvas for camera capture */}
      <canvas ref={canvasRef} className="hidden" />

      {/* Confirmation Screen */}
      {createdComplaint ? (
        <div className="bg-white rounded-3xl p-8 sm:p-10 shadow-xl border border-gray-200 text-center space-y-6 animate-in fade-in zoom-in-95 duration-200">
          <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 mx-auto flex items-center justify-center border-2 border-emerald-400">
            <CheckCircle2 className="w-10 h-10" />
          </div>

          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-karnataka-gold/20 text-gov-navy text-xs font-bold uppercase tracking-wider mb-2">
              <ShieldCheck className="w-4 h-4 text-gov-red" />
              <span>{language === 'kn' ? 'ದೂರು ಯಶಸ್ವಿಯಾಗಿ ದಾಖಲಾಗಿದೆ' : 'Grievance Acknowledged'}</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-gov-navy mt-1">
              {language === 'kn' ? 'ನಿಮ್ಮ ದೂರು ದಾಖಲಾಗಿದೆ!' : 'Complaint Successfully Submitted!'}
            </h2>
            <p className="text-sm text-gray-600 mt-2 max-w-lg mx-auto">
              {language === 'kn'
                ? `ನಿಮ್ಮ ದೂರನ್ನು ${createdComplaint.department || 'ಶಿವಮೊಗ್ಗ ಮಹಾನಗರ ಪಾಲಿಕೆ'} ಇಲಾಖೆಗೆ ಪರಿಶೀಲನೆಗೆ ರವಾನಿಸಲಾಗಿದೆ.`
                : `Your issue has been routed to ${createdComplaint.department || 'Shivamogga City Municipal Corporation'} for field inspection.`}
            </p>
          </div>

          {/* Evidence & GPS Verification Summary */}
          {(createdComplaint.image_url || createdComplaint.latitude) && (
            <div className="max-w-md mx-auto flex flex-col sm:flex-row items-center gap-4 bg-gray-50 p-4 rounded-2xl border border-gray-200 text-left">
              {createdComplaint.image_url && (
                <img
                  src={createdComplaint.image_url}
                  alt="Submitted grievance evidence"
                  className="w-20 h-20 rounded-xl object-cover border border-gray-300 shrink-0"
                />
              )}
              <div className="text-xs space-y-1 text-gray-700">
                <p className="font-bold text-gov-navy">
                  Category: {getCategoryDisplayLabel(createdComplaint.category, language)}
                </p>
                {createdComplaint.latitude && createdComplaint.longitude ? (
                  <p className="text-[11px] text-emerald-700 font-semibold">
                    GPS Locked: {createdComplaint.latitude}° N, {createdComplaint.longitude}° E
                    {createdComplaint.location_accuracy ? ` (±${createdComplaint.location_accuracy}m)` : ''}
                  </p>
                ) : (
                  <p className="text-[11px] text-gray-500">Manual Ward & Landmark Address Recorded</p>
                )}
                <p className="text-[11px] text-gray-500">
                  Source: {createdComplaint.image_source === 'camera' ? 'Live Camera Capture' : 'Uploaded Photo'}
                </p>
              </div>
            </div>
          )}

          {/* Reference Card with PDF Download Button */}
          <div className="max-w-md mx-auto bg-gov-gray-bg border-2 border-karnataka-gold/60 rounded-2xl p-5 space-y-3 shadow-inner">
            <p className="text-xs text-gray-500 font-bold uppercase tracking-wider">
              {language === 'kn' ? 'ವಿಶಿಷ್ಟ ದೂರು ಸಂಖ್ಯೆ (Reference ID)' : 'Official Reference Ticket Number'}
            </p>
            <div className="font-mono text-2xl font-black text-gov-navy tracking-wider select-all">
              {createdComplaint.complaint_number}
            </div>
            {createdComplaint.parent_issue_id && (
              <div className="pt-2 border-t border-gray-200 text-xs text-gov-navy flex items-center justify-center gap-1.5">
                <span className="font-medium">Linked to Parent Issue:</span>
                <span className="font-mono font-bold text-gov-red">{createdComplaint.parent_issue_id}</span>
              </div>
            )}

            <div className="pt-2 border-t border-gray-200">
              <button
                type="button"
                onClick={() => generateComplaintPDF(createdComplaint)}
                className="w-full py-2.5 px-4 rounded-xl bg-gov-navy hover:bg-gov-navy-light text-karnataka-gold font-bold text-xs flex items-center justify-center gap-2 border border-karnataka-gold/50 shadow transition hover:scale-[1.02]"
              >
                <Download className="w-4 h-4 text-karnataka-gold" />
                <span>{language === 'kn' ? 'ದೂರು ಸ್ವೀಕೃತಿ ಪತ್ರ ಡೌನ್‌ಲೋಡ್ (PDF)' : 'Download Complaint Acknowledgement (PDF)'}</span>
              </button>
            </div>

            <p className="text-[11px] text-gray-500">
              Official computer-generated acknowledgement for citizen records.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row justify-center gap-3 pt-2">
            <Link
              to={`/track?ref=${encodeURIComponent(createdComplaint.complaint_number)}`}
              className="px-6 py-3 rounded-xl bg-gov-navy hover:bg-gov-navy-light text-white font-bold text-sm shadow-md transition flex items-center justify-center gap-2 border border-karnataka-gold/40"
            >
              <span>{language === 'kn' ? 'ನೇರ ಸ್ಥಿತಿ ಪರಿಶೀಲಿಸಿ' : 'Track Resolution Live'}</span>
              <ArrowRight className="w-4 h-4 text-karnataka-gold" />
            </Link>

            <button
              onClick={() => {
                setCreatedComplaint(null);
                setTitle('');
                setDescription('');
                setCategory('');
                setImageFile(null);
                setImagePreview(null);
                setImageSource(null);
                setAiResult(null);
                setAiAccepted(false);
                setManualOverrideActive(false);
                setDuplicateCheckResult(null);
              }}
              className="px-6 py-3 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-800 font-semibold text-sm transition"
            >
              {language === 'kn' ? 'ಮತ್ತೊಂದು ದೂರು ಸಲ್ಲಿಸಿ' : 'Report Another Grievance'}
            </button>
          </div>
        </div>
      ) : (
        /* Submission Form */
        <div className="space-y-8">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-gov-gray-bg border border-gray-300 text-gov-navy text-xs font-semibold mb-3">
              <Camera className="w-3.5 h-3.5 text-gov-red" />
              <span>{language === 'kn' ? 'ನಾಗರಿಕ ದೂರು ಸಲ್ಲಿಕೆ ವಿಭಾಗ' : 'Module 2 • Citizen Grievance Submission'}</span>
            </div>
            <h1 className="text-3xl font-extrabold text-gov-navy tracking-tight flex items-center gap-3">
              <span>{language === 'kn' ? 'ನಾಗರಿಕ ಸಮಸ್ಯೆ ದೂರು ಸಲ್ಲಿಸಿ' : 'Report a Civic Grievance'}</span>
              <span className="bg-karnataka-red text-white text-xs font-bold px-2 py-0.5 rounded-full">
                Shivamogga
              </span>
            </h1>
            <p className="text-sm text-gray-600 mt-1">
              {language === 'kn'
                ? 'ಲೈವ್ ಕ್ಯಾಮೆರಾ ಅಥವಾ ಫೋಟೋ ಅಪ್‌ಲೋಡ್ ಮೂಲಕ ಸಮಸ್ಯೆಯ ಚಿತ್ರ ನೀಡಿ. CLIP ViT-B/32 ಎಐ ತಕ್ಷಣ ವರ್ಗೀಕರಿಸುತ್ತದೆ.'
                : 'Capture a live camera photo or upload from your device. CLIP ViT-B/32 AI analyzes the image, and GPS tags your municipal ward.'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-8">

            {/* =============================================================== */}
            {/* SECTION 1: LIVE CAMERA & CHOOSE PHOTO + CLIP AI CLASSIFICATION */}
            {/* =============================================================== */}
            <div className="bg-white rounded-2xl p-6 sm:p-7 border border-gray-200 shadow-sm space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-gov-navy flex items-center gap-2">
                    <Camera className="w-5 h-5 text-gov-red" />
                    <span>{language === 'kn' ? 'ಸಮಸ್ಯೆಯ ಛಾಯಾಚಿತ್ರ (ಕ್ಯಾಮೆರಾ / ಅಪ್‌ಲೋಡ್)' : 'Capture or Upload Issue Photograph'}</span>
                  </h3>
                  <p className="text-xs text-gray-500 mt-0.5">
                    JPEG, PNG, or WebP up to 8MB. Both options run genuine CLIP ViT-B/32 classification.
                  </p>
                </div>

                {/* Live AI Engine Health Pill (performs real /health check) */}
                <button
                  type="button"
                  onClick={handleRetryAiService}
                  disabled={checkingHealth || aiAnalyzing}
                  title="Check AI Vision Service Health (/health)"
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold border transition self-start sm:self-auto disabled:opacity-60 ${aiHealth.online && aiHealth.model_loaded
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                      : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                    }`}
                >
                  {checkingHealth ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin text-gov-navy" />
                      <span>Checking /health...</span>
                    </>
                  ) : aiHealth.online && aiHealth.model_loaded ? (
                    <>
                      <Wifi className="w-3.5 h-3.5 text-emerald-600" />
                      <span>
                        AI Service Online (CLIP ViT-B/32{aiHealth.authenticity_detector?.loaded ? ' + Authenticity' : ''})
                      </span>
                    </>
                  ) : (
                    <>
                      <WifiOff className="w-3.5 h-3.5 text-amber-600" />
                      <span>{aiHealth.checked ? 'AI Service Offline (Click to Retry)' : 'Checking AI Engine...'}</span>
                    </>
                  )}
                </button>
              </div>

              {aiHealth.checked && (!aiHealth.online || !aiHealth.model_loaded) && aiHealth.error && !aiResult?.error && (
                <div className="bg-amber-50/90 border border-amber-200 rounded-xl px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-amber-900">
                  <span>
                    <strong>AI Classification Notice:</strong> {aiHealth.error} You can continue by selecting the category manually below.
                  </span>
                  <button
                    type="button"
                    onClick={handleRetryAiService}
                    disabled={checkingHealth || aiAnalyzing}
                    className="px-3 py-1 rounded-lg bg-white hover:bg-amber-100 border border-amber-300 text-amber-950 font-bold text-[11px] shrink-0 self-start sm:self-auto transition disabled:opacity-60"
                  >
                    {checkingHealth ? 'Retrying...' : 'Retry'}
                  </button>
                </div>
              )}

              {/* Hidden File Input for Option B */}
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleImageInputChange}
                accept="image/jpeg,image/png,image/webp,image/jpg"
                className="hidden"
              />

              {/* Two Attractive Option Cards: Live Camera & Choose Photo */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* CARD 1: LIVE CAMERA */}
                <div className="rounded-2xl border-2 border-gov-navy/15 bg-gradient-to-br from-slate-50 via-blue-50/40 to-white p-5 flex flex-col justify-between gap-4 hover:border-gov-navy/40 hover:shadow-md transition-all">
                  <div className="flex items-start gap-3.5">
                    <div className="w-12 h-12 rounded-2xl bg-gov-navy text-karnataka-gold flex items-center justify-center shrink-0 shadow-sm">
                      <Camera className="w-6 h-6" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="text-sm font-extrabold text-gov-navy">
                          {language === 'kn' ? 'ಲೈವ್ ಕ್ಯಾಮೆರಾ' : 'Live Camera'}
                        </h4>
                        <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-red-100 text-gov-red">
                          Live
                        </span>
                      </div>
                      <p className="text-xs text-gray-600 mt-1 leading-relaxed">
                        {language === 'kn'
                          ? 'ನಿಮ್ಮ ಸಾಧನದ ಕ್ಯಾಮೆರಾ ಬಳಸಿ ನೇರವಾಗಿ ಸಮಸ್ಯೆಯ ಫೋಟೋ ತೆಗೆಯಿರಿ.'
                          : 'Capture the civic issue directly using your device camera.'}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleOpenLiveCamera}
                    className="w-full py-2.5 px-4 rounded-xl bg-gov-navy hover:bg-gov-navy-light text-white font-bold text-xs shadow-sm transition flex items-center justify-center gap-2 border border-karnataka-gold/30"
                  >
                    <Camera className="w-4 h-4 text-karnataka-gold" />
                    <span>{language === 'kn' ? 'ಲೈವ್ ಕ್ಯಾಮೆರಾ ತೆರೆಯಿರಿ' : 'Open Live Camera'}</span>
                  </button>
                </div>

                {/* CARD 2: CHOOSE PHOTO */}
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDraggingOver(true);
                  }}
                  onDragLeave={() => setIsDraggingOver(false)}
                  onDrop={handleDropPhoto}
                  onClick={() => fileInputRef.current?.click()}
                  className={`rounded-2xl border-2 border-dashed p-5 flex flex-col justify-between gap-4 cursor-pointer transition-all ${isDraggingOver
                      ? 'border-gov-red bg-red-50/40 shadow-md scale-[1.01]'
                      : 'border-gray-300 bg-gray-50/60 hover:border-gov-navy hover:bg-blue-50/20 hover:shadow-md'
                    }`}
                >
                  <div className="flex items-start gap-3.5">
                    <div className="w-12 h-12 rounded-2xl bg-amber-50 text-gov-navy border border-karnataka-gold/60 flex items-center justify-center shrink-0 shadow-xs">
                      <ImageIcon className="w-6 h-6 text-gov-red" />
                    </div>
                    <div>
                      <h4 className="text-sm font-extrabold text-gov-navy">
                        {language === 'kn' ? 'ಫೋಟೋ ಆಯ್ಕೆಮಾಡಿ' : 'Choose Photo'}
                      </h4>
                      <p className="text-xs text-gray-600 mt-1 leading-relaxed">
                        {language === 'kn'
                          ? 'ನಿಮ್ಮ ಸಾಧನದ ಗ್ಯಾಲರಿಯಿಂದ ಅಸ್ತಿತ್ವದಲ್ಲಿರುವ ಫೋಟೋವನ್ನು ಅಪ್‌ಲೋಡ್ ಮಾಡಿ.'
                          : 'Upload an existing photograph from your device.'}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      fileInputRef.current?.click();
                    }}
                    className="w-full py-2.5 px-4 rounded-xl bg-white hover:bg-gray-100 text-gov-navy font-bold text-xs border border-gray-300 shadow-xs transition flex items-center justify-center gap-2"
                  >
                    <Upload className="w-4 h-4 text-gov-red" />
                    <span>{language === 'kn' ? 'ಗ್ಯಾಲರಿಯಿಂದ ಆಯ್ಕೆಮಾಡಿ' : 'Choose Existing Photo'}</span>
                  </button>
                </div>
              </div>

              {/* LIVE CAMERA VIEWPORT / CAPTURE PREVIEW / ERROR PANEL */}
              {cameraMode !== 'idle' && (
                <div className="rounded-2xl border-2 border-gov-navy bg-slate-950 text-white overflow-hidden shadow-xl animate-in fade-in duration-200">
                  {/* Camera Header Bar */}
                  <div className="px-4 py-3 bg-gov-navy flex items-center justify-between border-b border-white/10">
                    <div className="flex items-center gap-2 text-xs font-bold">
                      <span className={`w-2.5 h-2.5 rounded-full ${cameraMode === 'streaming' ? 'bg-red-500 animate-pulse' : 'bg-karnataka-gold'}`}></span>
                      <span>
                        {cameraMode === 'starting' && 'Initializing Device Camera...'}
                        {cameraMode === 'streaming' && `Live Camera (${facingMode === 'environment' ? 'Rear Camera' : 'Front Camera'})`}
                        {cameraMode === 'captured' && 'Captured Photo Preview'}
                        {cameraMode === 'error' && 'Camera Unavailable'}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      {cameraMode === 'streaming' && (
                        <button
                          type="button"
                          onClick={handleSwitchCamera}
                          title={hasMultipleCameras ? 'Switch Front / Rear Camera' : 'Toggle Camera Facing Mode'}
                          className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold flex items-center gap-1.5 transition"
                        >
                          <SwitchCamera className="w-3.5 h-3.5 text-karnataka-gold" />
                          <span>Switch Lens</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={handleCloseCamera}
                        className="p-1.5 rounded-lg bg-white/10 hover:bg-red-600/80 text-white transition"
                        aria-label="Close camera"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Camera Body */}
                  {cameraMode === 'starting' && (
                    <div className="py-16 px-6 text-center space-y-3">
                      <RefreshCw className="w-8 h-8 text-karnataka-gold animate-spin mx-auto" />
                      <p className="text-sm font-bold">Requesting Camera Permission...</p>
                      <p className="text-xs text-gray-300">Allow browser camera access when prompted.</p>
                    </div>
                  )}

                  {cameraMode === 'streaming' && (
                    <div className="relative bg-black">
                      <video
                        ref={videoRef}
                        autoPlay
                        playsInline
                        muted
                        className="w-full max-h-[420px] object-contain mx-auto bg-black"
                      />
                      <div className="p-4 bg-slate-900/95 border-t border-white/10 flex flex-wrap items-center justify-center gap-3">
                        <button
                          type="button"
                          onClick={handleCapturePhoto}
                          className="px-6 py-2.5 rounded-xl bg-karnataka-red hover:bg-red-700 text-white font-extrabold text-xs shadow-lg flex items-center gap-2 border border-karnataka-gold/50 transition hover:scale-[1.02]"
                        >
                          <Camera className="w-4 h-4 text-karnataka-gold" />
                          <span>Capture Photo</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleCloseCamera}
                          className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-gray-200 font-semibold text-xs transition"
                        >
                          Close Camera
                        </button>
                      </div>
                    </div>
                  )}

                  {cameraMode === 'captured' && pendingCapturePreview && (
                    <div className="bg-black">
                      <img
                        src={pendingCapturePreview}
                        alt="Captured civic issue preview"
                        className="w-full max-h-[420px] object-contain mx-auto"
                      />
                      <div className="p-4 bg-slate-900/95 border-t border-white/10 flex flex-wrap items-center justify-center gap-3">
                        <button
                          type="button"
                          onClick={handleRetakePhoto}
                          className="px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs flex items-center gap-2 border border-white/20 transition"
                        >
                          <RotateCcw className="w-4 h-4" />
                          <span>Retake Photo</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleUseCapturedPhoto}
                          className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs shadow-lg flex items-center gap-2 transition"
                        >
                          <Check className="w-4 h-4" />
                          <span>Use This Photo</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {cameraMode === 'error' && cameraError && (
                    <div className="p-6 text-center space-y-4 bg-slate-900">
                      <div className="w-12 h-12 rounded-2xl bg-red-500/20 text-red-400 mx-auto flex items-center justify-center border border-red-500/40">
                        <AlertCircle className="w-6 h-6" />
                      </div>
                      <div className="max-w-md mx-auto space-y-1">
                        <h4 className="text-sm font-bold text-white">Camera Access Issue</h4>
                        <p className="text-xs text-gray-300 leading-relaxed">{cameraError.message}</p>
                      </div>
                      <div className="flex flex-wrap items-center justify-center gap-3">
                        <button
                          type="button"
                          onClick={() => startCameraStream(facingMode)}
                          className="px-4 py-2 rounded-xl bg-karnataka-gold text-gov-navy font-bold text-xs flex items-center gap-1.5 hover:brightness-110 transition"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>Retry Camera</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            handleCloseCamera();
                            fileInputRef.current?.click();
                          }}
                          className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-xs flex items-center gap-1.5 transition"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>Choose Existing Photo</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* SELECTED / CONFIRMED PHOTO PREVIEW (Retained until submitted or removed) */}
              {imagePreview && (
                <div className="rounded-2xl border border-gray-200 bg-gray-50/70 p-4 sm:p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-gov-navy text-karnataka-gold text-[11px] font-bold">
                        {imageSource === 'camera' ? <Camera className="w-3 h-3" /> : <ImageIcon className="w-3 h-3" />}
                        <span>{imageSource === 'camera' ? 'Live Camera Photo Attached' : 'Uploaded Photo Attached'}</span>
                      </span>
                      {imageFile && (
                        <span className="text-xs text-gray-500 font-medium truncate max-w-[220px]">
                          {imageFile.name} ({Math.max(1, Math.round(imageFile.size / 1024))} KB)
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {imageSource === 'camera' && (
                        <button
                          type="button"
                          onClick={handleOpenLiveCamera}
                          className="px-3 py-1.5 rounded-lg bg-white hover:bg-gray-100 text-gov-navy border border-gray-300 text-xs font-bold flex items-center gap-1.5 transition"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Retake with Camera</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="px-3 py-1.5 rounded-lg bg-white hover:bg-gray-100 text-gov-navy border border-gray-300 text-xs font-bold flex items-center gap-1.5 transition"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Replace Photo</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleRemovePhoto}
                        className="px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-bold flex items-center gap-1.5 transition"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </button>
                    </div>
                  </div>

                  <div className="bg-white rounded-xl p-2 border border-gray-200 flex justify-center">
                    <img
                      src={imagePreview}
                      alt="Attached civic grievance evidence"
                      className="max-h-72 rounded-lg object-contain"
                    />
                  </div>
                </div>
              )}

              {/* AI PROCESSING STAGE STEPPER & LOADING INDICATOR */}
              {(aiAnalyzing || aiProcessingStage !== 'idle') && (
                <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <div className="flex flex-wrap items-center gap-2 font-bold">
                    <span className={`px-2.5 py-0.5 rounded-full ${aiProcessingStage === 'uploading' ? 'bg-gov-navy text-white animate-pulse' : 'bg-emerald-100 text-emerald-800'}`}>
                      1. Uploading Image
                    </span>
                    <span className="text-gray-400">&rarr;</span>
                    <span className={`px-2.5 py-0.5 rounded-full ${aiProcessingStage === 'analysing' ? 'bg-gov-navy text-white animate-pulse' : aiProcessingStage === 'completed' ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-200 text-gray-600'}`}>
                      2. Analysing Civic Issue (CLIP)
                    </span>
                    <span className="text-gray-400">&rarr;</span>
                    <span className={`px-2.5 py-0.5 rounded-full ${aiProcessingStage === 'analysing' ? 'bg-indigo-700 text-white animate-pulse' : aiProcessingStage === 'completed' ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-200 text-gray-600'}`}>
                      3. Checking Authenticity
                    </span>
                    <span className="text-gray-400">&rarr;</span>
                    <span className={`px-2.5 py-0.5 rounded-full ${aiProcessingStage === 'completed' ? 'bg-emerald-600 text-white' : aiProcessingStage === 'unavailable' ? 'bg-red-100 text-red-800' : 'bg-gray-200 text-gray-600'}`}>
                      {aiProcessingStage === 'completed' ? '4. Analysis Completed' : aiProcessingStage === 'unavailable' ? 'Service Unavailable' : '4. Pending'}
                    </span>
                  </div>
                  {aiResult?.inference_ms && !aiAnalyzing && (
                    <span className="font-mono text-gray-500">{aiResult.inference_ms} ms</span>
                  )}
                </div>
              )}

              {aiAnalyzing && (
                <div className="bg-indigo-50/90 border border-indigo-200 rounded-xl p-4 flex items-center gap-3.5 animate-pulse">
                  <div className="w-9 h-9 rounded-xl bg-gov-navy text-karnataka-gold flex items-center justify-center shrink-0">
                    <BrainCircuit className="w-5 h-5 animate-spin" />
                  </div>
                  <div>
                    <p className="text-xs font-extrabold text-gov-navy">
                      {language === 'kn' ? 'ಚಿತ್ರವನ್ನು ಪ್ರಕ್ರಿಯೆಗೊಳಿಸಲಾಗುತ್ತಿದೆ (CLIP ViT-B/32)...' : 'Processing Image — Analysing Civic Issue (CLIP ViT-B/32)...'}
                    </p>
                    <p className="text-[11px] text-gray-600">
                      Running neural zero-shot categorization and separate image-origin forensics on your uploaded photograph.
                    </p>
                  </div>
                </div>
              )}

              {/* UNIFIED AI RESULTS: CARD A (CIVIC CLASSIFICATION) + CARD B (IMAGE AUTHENTICITY) */}
              {aiResult && !aiAnalyzing && (
                aiResult.error ? (
                  <div className="bg-red-50/80 border border-red-200 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                      <div className="space-y-1">
                        <span className="text-xs font-extrabold text-red-900">
                          {aiResult.offline ? 'AI Classification Service Offline' : 'AI Classification Failed'}
                        </span>
                        <p className="text-xs text-red-800 leading-relaxed">
                          {aiResult.message}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleRetryAiService}
                      disabled={checkingHealth || aiAnalyzing}
                      className="px-3.5 py-2 rounded-xl bg-white hover:bg-red-100 text-red-800 border border-red-300 text-xs font-bold flex items-center gap-1.5 shrink-0 self-start sm:self-auto transition disabled:opacity-60"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${checkingHealth ? 'animate-spin' : ''}`} />
                      <span>{checkingHealth ? 'Checking /health...' : 'Retry Connection & Analysis'}</span>
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {/* CARD A: CIVIC ISSUE CLASSIFICATION CARD */}
                    {aiResult.uncertain || aiResult.classification_status !== 'confident' ? (
                      <div className="bg-amber-50/90 border border-amber-300 rounded-2xl p-4 sm:p-5 space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-2.5">
                            <div className="w-8 h-8 rounded-xl bg-amber-600 text-white flex items-center justify-center shrink-0 shadow-sm mt-0.5">
                              <AlertCircle className="w-4 h-4" />
                            </div>
                            <div>
                              <span className="text-[10px] font-bold text-amber-800 uppercase tracking-wider">
                                {aiResult.model || 'CLIP ViT-B/32'} • Uncertain
                              </span>
                              <div className="flex flex-wrap items-center gap-2 mt-0.5">
                                <span className="text-sm font-extrabold text-amber-950">
                                  {getCategoryDisplayLabel(aiResult.predicted_category, language)}
                                </span>
                                <span className="text-xs font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full border border-amber-200">
                                  {aiResult.confidence_percent ?? Math.round(aiResult.confidence * 100)}% Match
                                </span>
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={handleConfirmAiCategory}
                            className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold shadow-sm transition flex items-center gap-1 shrink-0"
                          >
                            <Check className="w-3 h-3" />
                            <span>Use Other</span>
                          </button>
                        </div>

                        <p className="text-xs font-semibold text-amber-950 bg-amber-100/80 p-2.5 rounded-xl border border-amber-200 leading-relaxed">
                          {aiResult.uncertainty_message || LOW_CONFIDENCE_PROMPT}
                        </p>

                        {Array.isArray(aiResult.alternative_categories) && aiResult.alternative_categories.length > 0 && (
                          <div className="space-y-1.5 pt-1">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-900">
                              Alternative Matches (Click to Select):
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                              {aiResult.alternative_categories.map((alt) => (
                                <button
                                  key={alt.category}
                                  type="button"
                                  onClick={() => handleManualCategorySelect(alt.category)}
                                  className="px-2.5 py-1 rounded-lg bg-white hover:bg-amber-100 text-amber-950 border border-amber-300 text-[11px] font-bold transition"
                                >
                                  {alt.category_label} ({alt.confidence_percent}%)
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="bg-gradient-to-br from-blue-50 to-indigo-50 border border-blue-200 rounded-2xl p-4 sm:p-5 space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <div className="w-9 h-9 rounded-xl bg-gov-navy text-karnataka-gold flex items-center justify-center shrink-0 shadow-sm">
                              <Sparkles className="w-4 h-4" />
                            </div>
                            <div>
                              <span className="text-[10px] font-bold text-gov-navy uppercase tracking-wider">
                                Civic Issue Classification • {aiResult.model || 'CLIP ViT-B/32'}
                              </span>
                              <div className="flex flex-wrap items-center gap-2 mt-0.5">
                                <span className="text-base font-extrabold text-gov-navy">
                                  {getCategoryDisplayLabel(aiResult.predicted_category, language)}
                                </span>
                                <span className="text-xs font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-full border border-emerald-200">
                                  {aiResult.confidence_percent ?? Math.round(aiResult.confidence * 100)}% Confidence
                                </span>
                              </div>
                            </div>
                          </div>

                          <div>
                            {manualOverrideActive ? (
                              <span className="text-[11px] font-bold text-amber-800 bg-amber-100 px-2.5 py-1 rounded-lg border border-amber-300 flex items-center gap-1">
                                <Sliders className="w-3 h-3" />
                                <span>Corrected</span>
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={handleConfirmAiCategory}
                                className={`px-3 py-1.5 rounded-xl text-[11px] font-bold shadow-xs transition flex items-center gap-1 border ${aiAccepted
                                    ? 'bg-emerald-600 text-white border-emerald-700'
                                    : 'bg-gov-navy hover:bg-gov-navy-light text-white border-karnataka-gold/40'
                                  }`}
                              >
                                <Check className="w-3 h-3 text-karnataka-gold" />
                                <span>{aiAccepted ? 'Applied' : 'Apply'}</span>
                              </button>
                            )}
                          </div>
                        </div>

                        {Array.isArray(aiResult.alternative_categories) && aiResult.alternative_categories.length > 0 && (
                          <div className="space-y-1.5">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-600">
                              Alternative Categories:
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                              {aiResult.alternative_categories.map((alt) => (
                                <button
                                  key={alt.category}
                                  type="button"
                                  onClick={() => handleManualCategorySelect(alt.category)}
                                  className="px-2.5 py-1 rounded-lg bg-white hover:bg-blue-100 text-gov-navy border border-blue-200 text-[11px] font-semibold transition"
                                >
                                  {alt.category_label} ({alt.confidence_percent}%)
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        <p className="text-[11px] text-gray-600">
                          Verify or manually adjust the category below before submitting.
                        </p>
                      </div>
                    )}

                    {/* CARD B: IMAGE AUTHENTICITY CARD */}
                    {aiResult.authenticity && (
                      <div className={`rounded-2xl p-4 sm:p-5 border space-y-3 ${aiResult.authenticity.status === 'likely_camera_captured'
                          ? 'bg-emerald-50/70 border-emerald-200'
                          : aiResult.authenticity.status === 'likely_ai_generated'
                            ? 'bg-orange-50/90 border-orange-300'
                            : 'bg-slate-50 border-slate-300'
                        }`}>
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 shadow-xs ${aiResult.authenticity.status === 'likely_camera_captured'
                                ? 'bg-emerald-600 text-white'
                                : aiResult.authenticity.status === 'likely_ai_generated'
                                  ? 'bg-orange-600 text-white'
                                  : 'bg-slate-600 text-white'
                              }`}>
                              {aiResult.authenticity.status === 'likely_ai_generated' ? (
                                <ShieldAlert className="w-4 h-4" />
                              ) : (
                                <FileSearch className="w-4 h-4" />
                              )}
                            </div>
                            <div>
                              <span className="text-[10px] font-bold uppercase tracking-wider text-gray-600">
                                Image Authenticity Estimate
                              </span>
                              <div className="flex flex-wrap items-center gap-2 mt-0.5">
                                <span className="text-sm font-extrabold text-gray-900">
                                  {aiResult.authenticity.status === 'likely_camera_captured'
                                    ? 'Likely Camera-Captured'
                                    : aiResult.authenticity.status === 'likely_ai_generated'
                                      ? 'Likely AI-Generated / Synthetic'
                                      : 'Inconclusive'}
                                </span>
                                {typeof aiResult.authenticity.detector_score === 'number' && (
                                  <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-white border border-gray-300 text-gray-800">
                                    AI Score: {Math.round(aiResult.authenticity.detector_score * 100)}%
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>

                        <p className="text-xs text-gray-700 leading-relaxed">
                          {aiResult.authenticity.explanation}
                        </p>

                        <div className="flex flex-wrap gap-1.5 text-[10px] font-semibold">
                          <span className="px-2 py-0.5 rounded-md bg-white border border-gray-200 text-gray-700">
                            Metadata: {aiResult.authenticity.metadata_available ? 'Present' : 'Stripped / Absent'}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-white border border-gray-200 text-gray-700">
                            Provenance (C2PA): {aiResult.authenticity.provenance_verified ? 'Verified' : 'Not Verified'}
                          </span>
                          {aiResult.authenticity_model && (
                            <span className="px-2 py-0.5 rounded-md bg-white border border-gray-200 text-gray-600 truncate max-w-[220px]">
                              Model: {aiResult.authenticity_model.split('/').pop()}
                            </span>
                          )}
                        </div>

                        <div className="bg-white/85 border border-gray-200 rounded-xl p-2.5 text-[11px] text-gray-700 flex items-start gap-2">
                          <Info className="w-3.5 h-3.5 text-gov-navy shrink-0 mt-0.5" />
                          <span>
                            {aiResult.authenticity.disclaimer || 'Image authenticity analysis is an automated estimate, not proof of image origin.'} You can still submit your complaint normally.
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                )
              )}
            </div>

            {/* PRE-SUBMISSION DUPLICATE WARNING */}
            {duplicateCheckResult && duplicateCheckResult.is_duplicate && !dismissDuplicateWarning && (
              <div className="bg-gradient-to-br from-amber-50 to-orange-50 border-2 border-amber-400 rounded-2xl p-6 shadow-md space-y-4 animate-in fade-in">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow">
                    <AlertTriangle className="w-6 h-6" />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold uppercase tracking-wider text-amber-800 bg-amber-200/80 px-2 py-0.5 rounded">
                        {language === 'kn' ? 'ಸಂಭಾವ್ಯ ನಕಲು ದೂರು ಎಚ್ಚರಿಕೆ' : 'Potential Duplicate Grievance Detected'}
                      </span>
                      <span className="text-xs font-bold text-amber-900">
                        {duplicateCheckResult.match_percentage}% Similarity
                      </span>
                    </div>

                    <h4 className="text-base font-extrabold text-amber-950 mt-1">
                      {language === 'kn'
                        ? 'ಈ ಪ್ರದೇಶದಲ್ಲಿ ಇದೇ ರೀತಿಯ ಸಮಸ್ಯೆಯನ್ನು ಈಗಾಗಲೇ ವರದಿ ಮಾಡಲಾಗಿದೆ.'
                        : 'An issue similar to yours may already have been reported in this area.'}
                    </h4>

                    <p className="text-xs text-amber-800 mt-1">
                      {duplicateCheckResult.explanation}
                    </p>
                  </div>
                </div>

                {duplicateCheckResult.matched_parent_issue && (
                  <div className="bg-white rounded-xl p-4 border border-amber-300 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-bold text-gov-red">
                        Parent Issue #{duplicateCheckResult.matched_parent_issue.issue_number}
                      </span>
                      <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                        Status: {duplicateCheckResult.matched_parent_issue.status}
                      </span>
                    </div>
                    <p className="text-xs font-bold text-gray-900">
                      {duplicateCheckResult.matched_parent_issue.title}
                    </p>
                    <p className="text-[11px] text-gray-600 line-clamp-2">
                      {duplicateCheckResult.matched_parent_issue.description}
                    </p>
                    <div className="flex items-center gap-4 text-[11px] text-gray-500 pt-1 border-t border-gray-100">
                      <span>Location: {duplicateCheckResult.matched_parent_issue.location_name}</span>
                      <span>Endorsements: {duplicateCheckResult.matched_parent_issue.supports_count || 1} citizens</span>
                      {duplicateCheckResult.distance_meters !== null && (
                        <span>Distance: ~{Math.round(duplicateCheckResult.distance_meters)}m away</span>
                      )}
                    </div>
                  </div>
                )}

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setDismissDuplicateWarning(true)}
                    className="px-4 py-2 rounded-xl bg-white hover:bg-gray-100 text-gray-700 text-xs font-bold border border-gray-300 transition"
                  >
                    {language === 'kn' ? 'ಪ್ರತ್ಯೇಕ ದೂರು ಎಂದು ಮುಂದುವರಿಸಿ' : 'Submit as a Distinct Grievance'}
                  </button>

                  {duplicateCheckResult.matched_parent_issue && (
                    <button
                      type="button"
                      disabled={supportingIssue}
                      onClick={() => handleSupportExistingIssue(duplicateCheckResult.matched_parent_issue.issue_number)}
                      className="px-4 py-2 rounded-xl bg-gov-red hover:bg-red-700 text-white text-xs font-bold shadow transition flex items-center justify-center gap-1.5"
                    >
                      <ThumbsUp className="w-3.5 h-3.5" />
                      <span>
                        {language === 'kn' ? 'ಈ ಸಮಸ್ಯೆಯನ್ನು ಬೆಂಬಲಿಸಿ (Endorse)' : 'Endorse / Support This Existing Issue'}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* =============================================================== */}
            {/* SECTION 2: COMPLAINT PARTICULARS & CATEGORY VERIFICATION        */}
            {/* =============================================================== */}
            <div className="bg-white rounded-2xl p-6 sm:p-7 border border-gray-200 shadow-sm space-y-5">
              <h3 className="text-base font-bold text-gov-navy flex items-center gap-2">
                <Building2 className="w-5 h-5 text-gov-red" />
                <span>{language === 'kn' ? 'ದೂರಿನ ವಿವರಗಳು' : 'Complaint Particulars & Department Routing'}</span>
              </h3>

              {/* Title */}
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                  {language === 'kn' ? 'ದೂರಿನ ಶೀರ್ಷಿಕೆ *' : 'Complaint Title *'}
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={
                    language === 'kn'
                      ? 'ಉದಾ. ಅಶೋಕ ವೃತ್ತದ ಬಳಿ ರಸ್ತೆ ಗುಂಡಿ'
                      : 'e.g. Hazardous Pothole near Ashoka Circle Junction'
                  }
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-gov-navy text-gray-800"
                  required
                />
              </div>

              {/* Category Selection (Verify AI suggestion or Correct Manually) */}
              <div>
                <div className="flex flex-wrap justify-between items-center gap-2 mb-1.5">
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider">
                    {language === 'kn' ? 'ಸಮಸ್ಯೆಯ ವರ್ಗ *' : 'Grievance Category * (Verify or Select Manually)'}
                  </label>
                  {category && (
                    <span className="text-xs font-semibold text-gov-red">
                      Selected: {getCategoryDisplayLabel(category, language)}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                  {CATEGORY_OPTIONS.map((cat) => (
                    <button
                      key={cat.value}
                      type="button"
                      onClick={() => handleManualCategorySelect(cat.value)}
                      className={`px-3.5 py-2.5 rounded-xl text-xs font-bold border transition-all text-left flex items-center justify-between gap-2 ${category === cat.value
                          ? 'bg-gov-navy text-white border-gov-navy shadow-sm'
                          : 'bg-gray-50 text-gray-700 border-gray-200 hover:border-gray-300 hover:bg-gray-100'
                        }`}
                    >
                      <span>{language === 'kn' ? cat.knLabel : cat.label}</span>
                      {category === cat.value && <Check className="w-4 h-4 text-karnataka-gold shrink-0" />}
                    </button>
                  ))}
                </div>
              </div>

              {/* Department Auto-Routing Preview */}
              {departmentInfo && (
                <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-blue-600 shrink-0"></span>
                    <div>
                      <span className="font-bold text-gov-navy">
                        {language === 'kn' ? 'ಸ್ವಯಂಚಾಲಿತ ಇಲಾಖೆ ಹಂಚಿಕೆ:' : 'Assigned Karnataka Department:'}
                      </span>
                      <span className="text-gray-700 ml-1.5 font-medium">{departmentInfo.name}</span>
                    </div>
                  </div>
                  <div className="text-gray-600 font-mono text-[11px] shrink-0">
                    SLA: {departmentInfo.slaHours || 48} hrs
                  </div>
                </div>
              )}

              {/* Description */}
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                  {language === 'kn' ? 'ವಿವರವಾದ ವಿವರಣೆ *' : 'Detailed Description *'}
                </label>
                <textarea
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={
                    language === 'kn'
                      ? 'ಸಮಸ್ಯೆಯ ತೀವ್ರತೆ, ಎಷ್ಟು ದಿನಗಳಿಂದ ಇದೆ ಮತ್ತು ಸಂಚಾರಕ್ಕೆ ಆಗುತ್ತಿರುವ ಅಡಚಣೆಯನ್ನು ಬರೆಯಿರಿ...'
                      : 'Describe the severity, how long the problem has persisted, and any hazards to traffic or pedestrians...'
                  }
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-gov-navy text-gray-800"
                  required
                />
              </div>
            </div>

            {/* =============================================================== */}
            {/* SECTION 3: INDEPENDENT LIVE GPS LOCATION & WARD COUNCILLOR       */}
            {/* =============================================================== */}
            <div className="bg-white rounded-2xl p-6 sm:p-7 border border-gray-200 shadow-sm space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-gov-navy flex items-center gap-2">
                    <MapPin className="w-5 h-5 text-gov-red" />
                    <span>{language === 'kn' ? 'ಲೈವ್ ಜಿಪಿಎಸ್ ಸ್ಥಳ ಮತ್ತು ವಾರ್ಡ್ ವಿವರ' : 'Live GPS Location & Ward Identification'}</span>
                  </h3>
                  <p className="text-xs text-gray-500 mt-0.5">
                    {language === 'kn'
                      ? 'ಶಿವಮೊಗ್ಗ ಮಹಾನಗರ ಪಾಲಿಕೆ ವ್ಯಾಪ್ತಿ'
                      : 'Independent browser Geolocation retrieval with accuracy, timestamp, and councillor mapping.'}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => detectCurrentGpsLocation({ isUserRetry: true })}
                  disabled={gpsStatus === 'detecting'}
                  className="px-4 py-2 rounded-xl bg-gov-navy hover:bg-gov-navy-light text-white border border-karnataka-gold/40 text-xs font-bold transition flex items-center gap-2 self-start sm:self-auto shadow-xs disabled:opacity-60"
                >
                  <Crosshair className={`w-4 h-4 text-karnataka-gold ${gpsStatus === 'detecting' ? 'animate-spin' : ''}`} />
                  <span>
                    {gpsStatus === 'detecting'
                      ? 'Locating GPS...'
                      : latitude !== null
                        ? 'Refresh GPS Location'
                        : (language === 'kn' ? 'ನನ್ನ ಪ್ರಸ್ತುತ ಸ್ಥಳ ಪಡೆಯಿರಿ' : 'Get My Current Location')}
                  </span>
                </button>
              </div>

              {/* GPS Status Indicator Box */}
              {gpsStatus === 'locked' && latitude !== null && longitude !== null ? (
                <div className="bg-emerald-50/80 border border-emerald-300 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1 text-xs">
                    <div className="flex items-center gap-2 font-extrabold text-emerald-900">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>Live GPS Location Locked</span>
                      {locationAccuracy !== null && (
                        <span className="font-mono text-[11px] bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full border border-emerald-200">
                          Accuracy: ±{locationAccuracy}m
                        </span>
                      )}
                    </div>
                    <p className="font-mono text-gray-800 font-semibold">
                      Lat: {latitude}° N &nbsp;|&nbsp; Lng: {longitude}° E
                      {detectedWardInfo?.match_type === 'exact_bounds' ? ' (Verified Ward Boundary)' : ''}
                    </p>
                    {gpsTimestamp && (
                      <p className="text-[11px] text-gray-600 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        <span>Captured: {new Date(gpsTimestamp).toLocaleString('en-IN')}</span>
                      </p>
                    )}
                  </div>

                  <a
                    href={`https://www.google.com/maps?q=${latitude},${longitude}`}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3.5 py-2 rounded-xl bg-white hover:bg-emerald-100 text-emerald-900 border border-emerald-300 font-bold text-xs flex items-center gap-1.5 self-start sm:self-auto shrink-0 transition"
                  >
                    <span>Preview on Map</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              ) : gpsStatus === 'detecting' ? (
                <div className="bg-blue-50/70 border border-blue-200 rounded-2xl p-4 flex items-center gap-3 text-xs text-gov-navy">
                  <RefreshCw className="w-4 h-4 animate-spin text-gov-red shrink-0" />
                  <span className="font-semibold">Requesting device GPS location permission & satellite coordinates...</span>
                </div>
              ) : (gpsStatus === 'denied' || gpsStatus === 'unavailable' || gpsStatus === 'timeout' || gpsStatus === 'unsupported') ? (
                <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5 text-xs">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <p className="font-bold text-amber-950">
                        {gpsStatus === 'denied' ? 'GPS Location Permission Denied' : 'GPS Location Not Available'}
                      </p>
                      <p className="text-amber-900 leading-relaxed">{gpsError}</p>
                    </div>
                  </div>

                  {gpsStatus !== 'unsupported' && (
                    <button
                      type="button"
                      onClick={() => detectCurrentGpsLocation({ isUserRetry: true })}
                      className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs flex items-center gap-1.5 shrink-0 self-start sm:self-auto transition"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Retry GPS</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="bg-gray-50 border border-gray-200 rounded-xl p-3 text-xs text-gray-600">
                  Click <strong>"Get My Current Location"</strong> to attach live GPS coordinates and accuracy to this grievance.
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Municipal Ward Selector */}
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                    {language === 'kn' ? 'ಪಾಲಿಕೆ ವಾರ್ಡ್ *' : 'Municipal Ward *'}
                  </label>
                  <select
                    value={selectedWard}
                    onChange={(e) => handleWardSelectChange(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-gov-navy text-gray-800 bg-white"
                  >
                    {SHIVAMOGGA_WARDS.map((w) => (
                      <option key={w} value={w}>{w}</option>
                    ))}
                  </select>
                </div>

                {/* Specific Landmark / Street */}
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                    {language === 'kn' ? 'ಪ್ರಮುಖ ಸ್ಥಳ / ರಸ್ತೆ ವಿಳಾಸ *' : 'Landmark / Street Address *'}
                  </label>
                  <input
                    type="text"
                    value={locationName}
                    onChange={(e) => setLocationName(e.target.value)}
                    placeholder="e.g. Opposite Karnataka Bank, 4th Cross"
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-gov-navy text-gray-800"
                    required
                  />
                </div>
              </div>

              {/* Dedicated Section: Your Ward Representative */}
              {detectedWardInfo && detectedWardInfo.councillor ? (
                <div className="bg-gradient-to-br from-amber-50/90 to-yellow-50/70 border-2 border-karnataka-gold/70 rounded-2xl p-5 shadow-xs space-y-3 animate-in fade-in">
                  <div className="flex items-center justify-between border-b border-amber-200/80 pb-2">
                    <div className="flex items-center gap-2">
                      <UserCheck className="w-4 h-4 text-gov-red" />
                      <span className="text-xs font-extrabold uppercase tracking-wider text-gov-navy">
                        {language === 'kn' ? 'ನಿಮ್ಮ ವಾರ್ಡ್ ಪ್ರತಿನಿಧಿ' : 'Your Ward Representative'}
                      </span>
                    </div>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-karnataka-gold/40 text-gov-navy">
                      Ward {detectedWardInfo.ward_number}
                    </span>
                  </div>

                  <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                    <img
                      src={detectedWardInfo.councillor.photo_url}
                      alt={detectedWardInfo.councillor.name}
                      className="w-14 h-14 rounded-2xl object-cover border-2 border-karnataka-gold shadow-sm shrink-0"
                    />

                    <div className="space-y-0.5 flex-1">
                      <h4 className="text-sm font-black text-gov-navy">
                        {detectedWardInfo.councillor.name}
                      </h4>
                      <p className="text-xs text-gov-red font-bold">
                        {detectedWardInfo.councillor.designation} &bull; {detectedWardInfo.zone}
                      </p>
                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-gray-600 pt-1">
                        <span className="flex items-center gap-1 font-mono font-semibold text-emerald-800">
                          <Phone className="w-3 h-3" />
                          <span>{detectedWardInfo.councillor.phone}</span>
                        </span>
                        <span>&bull;</span>
                        <span className="truncate max-w-[280px]">{detectedWardInfo.councillor.office_address}</span>
                      </div>
                    </div>
                  </div>

                  <div className="p-2.5 rounded-xl bg-white/80 border border-amber-200 text-[11px] text-gray-700 flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-gov-red shrink-0" />
                    <span>
                      Your complaint will be routed to the concerned department and the authorized representative responsible for your ward.
                    </span>
                  </div>
                </div>
              ) : (
                <div className="bg-gray-50 border border-gray-200 rounded-xl p-3 text-xs text-gray-500">
                  Representative information currently unavailable for this area.
                </div>
              )}
            </div>

            {/* Submission Button */}
            <div className="pt-2">
              <button
                type="submit"
                disabled={isSubmitting || aiAnalyzing}
                className="w-full py-4 rounded-2xl bg-gradient-to-r from-gov-navy to-gov-navy-light hover:brightness-110 text-white font-extrabold text-base shadow-lg transition-all disabled:opacity-70 flex items-center justify-center gap-2 border border-karnataka-gold/40"
              >
                {aiAnalyzing ? (
                  <>
                    <RefreshCw className="w-5 h-5 animate-spin text-karnataka-gold" />
                    <span>Processing Image with CLIP AI...</span>
                  </>
                ) : isSubmitting ? (
                  <>
                    <RefreshCw className="w-5 h-5 animate-spin text-karnataka-gold" />
                    <span>
                      {language === 'kn'
                        ? 'ದೂರನ್ನು ಮಹಾನಗರ ಪಾಲಿಕೆಯಲ್ಲಿ ದಾಖಲಿಸಲಾಗುತ್ತಿದೆ...'
                        : 'Registering Grievance with Shivamogga Municipal Corporation...'}
                    </span>
                  </>
                ) : (
                  <>
                    <span>
                      {language === 'kn'
                        ? 'ದೂರನ್ನು ಮಹಾನಗರ ಪಾಲಿಕೆಗೆ ಸಲ್ಲಿಸಿ'
                        : 'Submit Grievance to Municipal Authorities'}
                    </span>
                    <ArrowRight className="w-5 h-5 text-karnataka-gold" />
                  </>
                )}
              </button>
              <p className="text-[11px] text-center text-gray-500 mt-2">
                Submissions generate an immutable grievance reference number under Shivamogga civic records.
              </p>
            </div>

          </form>
        </div>
      )}
    </div>
  );
};

export default ReportIssuePage;
