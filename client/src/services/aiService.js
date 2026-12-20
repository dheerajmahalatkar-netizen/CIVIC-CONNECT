/**
 * CivicConnect AI Service Integration
 * Communicates with the FastAPI Image Recognition & Namma Seva AI Microservice.
 * Model: Pretrained Zero-Shot CLIP Vision Transformer & Conversational Engine.
 */

const rawAiApiUrl =
  (typeof import.meta !== 'undefined' ? import.meta.env?.VITE_AI_API_URL || import.meta.env?.VITE_AI_SERVICE_URL : '') ||
  (typeof process !== 'undefined' ? process.env?.VITE_AI_API_URL : '');
const AI_SERVICE_URL = (
  rawAiApiUrl ||
  (import.meta.env?.DEV ? 'http://127.0.0.1:8000' : '')
).replace(/\/+$/, '');

export const getAiServiceUrl = () => AI_SERVICE_URL;

const isMixedContentBlocked = () => {
  if (typeof window === 'undefined' || !AI_SERVICE_URL) return false;
  return (
    window.location.protocol === 'https:' &&
    AI_SERVICE_URL.startsWith('http://') &&
    !AI_SERVICE_URL.includes('127.0.0.1') &&
    !AI_SERVICE_URL.includes('localhost')
  );
};

/**
 * Checks whether the FastAPI AI backend and CLIP ViT-B/32 model are online and ready.
 */
export const checkAiHealth = async () => {
  if (!AI_SERVICE_URL) {
    return {
      online: false,
      model_loaded: false,
      status: 'unconfigured',
      error: 'VITE_AI_API_URL is not configured in deployment environment variables.'
    };
  }

  if (isMixedContentBlocked()) {
    return {
      online: false,
      model_loaded: false,
      status: 'error',
      error: 'VITE_AI_API_URL must use HTTPS when CivicConnect is served over HTTPS.'
    };
  }

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 20000);
    const response = await fetch(`${AI_SERVICE_URL}/health`, {
      method: 'GET',
      mode: 'cors',
      signal: controller.signal
    });
    clearTimeout(timeoutId);

    if (!response.ok) {
      let errMsg = `HTTP ${response.status}`;
      try {
        const errJson = await response.json();
        errMsg = errJson.detail || errJson.error || errMsg;
      } catch (_) {}
      return { online: false, model_loaded: false, status: 'error', error: errMsg };
    }

    const data = await response.json();
    const loaded = Boolean(data.model_loaded ?? data.model_available ?? data.clip_model?.loaded);
    return {
      online: true,
      model_loaded: loaded,
      version: data.version || data.service_version || null,
      status: data.status || (loaded ? 'healthy' : 'degraded'),
      engine: data.engine || 'CLIP-ViT-B/32-ZeroShot',
      confidence_threshold: data.confidence_threshold ?? 0.28,
      clip_model: data.clip_model || { loaded, status: loaded ? 'ready' : 'unavailable' },
      authenticity_detector: data.authenticity_detector || { loaded: false, status: 'unavailable' },
      error: data.error || data.clip_model?.error || (!loaded ? 'CLIP ViT-B/32 model is not ready yet.' : null)
    };
  } catch (error) {
    const isNetworkError = error.name === 'TypeError' || /failed to fetch/i.test(error.message || '');
    return {
      online: false,
      model_loaded: false,
      status: 'offline',
      error: error.name === 'AbortError'
        ? 'Health check timed out while contacting the AI server. Click Retry if it is waking up.'
        : isNetworkError
        ? `Failed to fetch — cannot reach AI service at ${AI_SERVICE_URL}.`
        : error.message
    };
  }
};

/**
 * Classifies an uploaded or camera-captured civic grievance photo by sending it to the FastAPI /classify endpoint.
 * Returns both CLIP civic classification and separate AI-image authenticity estimate.
 * Never fabricates or returns random categories on error or offline state.
 */
export const classifyCivicImage = async (file, { onStageChange } = {}) => {
  if (!AI_SERVICE_URL) {
    onStageChange?.('unavailable');
    return {
      success: false,
      offline: true,
      message: 'AI microservice URL (VITE_AI_API_URL) is not configured. Please select the category manually.'
    };
  }

  if (isMixedContentBlocked()) {
    onStageChange?.('unavailable');
    return {
      success: false,
      offline: false,
      message: 'Blocked insecure HTTP AI URL on HTTPS site. Update VITE_AI_API_URL to an HTTPS endpoint.'
    };
  }

  if (!file) {
    onStageChange?.('unavailable');
    return {
      success: false,
      offline: false,
      message: 'No image file provided for classification.'
    };
  }

  try {
    onStageChange?.('uploading');
    const formData = new FormData();
    const safeFilename = file.name || `civic-capture-${Date.now()}.jpg`;
    formData.append('file', file, safeFilename);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 45000); // 45s timeout supports cloud cold-starts & CPU CLIP inference

    onStageChange?.('analysing');
    const response = await fetch(`${AI_SERVICE_URL}/classify`, {
      method: 'POST',
      mode: 'cors',
      body: formData,
      signal: controller.signal
    });

    clearTimeout(timeoutId);

    if (response.ok) {
      const data = await response.json();
      const civic = data?.image_analysis?.civic_classification;
      const authenticity = data?.image_analysis?.image_authenticity || data?.authenticity || null;
      const modelInfo = data?.model_information || {};

      const predictedCategory = civic?.canonical_category || data?.predicted_category;
      if (!data || !predictedCategory) {
        onStageChange?.('unavailable');
        return {
          success: false,
          offline: false,
          message: 'AI service returned an unexpected response format.'
        };
      }

      const rawStatus = civic?.classification_status || data.classification_status || 'confident';
      const isUncertain = Boolean(
        civic?.uncertain ?? data.uncertain ?? (rawStatus !== 'confident' && rawStatus !== 'success')
      );

      onStageChange?.('completed');
      return {
        success: true,
        predicted_category: predictedCategory,
        category_slug: civic?.predicted_category || data.category_slug || null,
        category_label: civic?.category_label || data.category_label || predictedCategory,
        confidence: typeof (civic?.confidence ?? data.confidence) === 'number'
          ? (civic?.confidence ?? data.confidence)
          : 0,
        confidence_percent: typeof (civic?.confidence_percent ?? data.confidence_percent) === 'number'
          ? (civic?.confidence_percent ?? data.confidence_percent)
          : Math.round(((civic?.confidence ?? data.confidence) || 0) * 100),
        classification_status: rawStatus,
        uncertain: isUncertain,
        uncertainty_message:
          civic?.uncertainty_message ||
          data.uncertainty_message ||
          (isUncertain ? 'AI could not confidently identify this issue. Please select the category manually.' : null),
        inference_ms: modelInfo.total_inference_ms ?? data.inference_ms ?? null,
        model: modelInfo.classification_model || data.model || 'CLIP ViT-B/32',
        authenticity_model: modelInfo.authenticity_model || authenticity?.model_name || null,
        all_scores: civic?.all_scores || data.all_scores || {},
        alternative_categories: civic?.alternative_categories || data.alternative_categories || [],
        authenticity: authenticity
      };
    } else {
      onStageChange?.('unavailable');
      let errDetail =
        response.status === 502 || response.status === 503 || response.status === 504
          ? 'AI classification server is warming up or temporarily unavailable. Please retry in a few seconds or select manually.'
          : `AI classification failed (HTTP ${response.status}).`;
      try {
        const errJson = await response.json();
        if (errJson.detail) errDetail = errJson.detail;
      } catch (_) {}
      console.warn("AI Service response error:", response.status, errDetail);
      return {
        success: false,
        offline: response.status === 502 || response.status === 503 || response.status === 504,
        statusCode: response.status,
        message: errDetail
      };
    }
  } catch (error) {
    onStageChange?.('unavailable');
    const isTimeout = error.name === 'AbortError';
    console.warn("AI Classification request error:", error.message);
    return {
      success: false,
      offline: !isTimeout,
      timedOut: isTimeout,
      message: isTimeout
        ? 'AI image analysis timed out (server may be cold-starting). Please retry or select the category manually.'
        : `Failed to fetch — AI classification service is unreachable at ${AI_SERVICE_URL}. Please ensure the AI service is running or select the category manually.`
    };
  }
};

/**
 * Local intelligent fallback for NAMMA SEVA AI when the backend microservice is offline.
 * Provides identical conversational comprehension, bilingual replies, and clickable navigation actions.
 */
function getLocalAssistantResponse(message, language = 'en', userContext = {}, history = []) {
  const msgLower = (message || '').toLowerCase().trim();
  const userName = userContext?.name || userContext?.userName || 'Citizen';
  const isKannada = language === 'kn' || /[\u0C80-\u0CFF]/.test(message);

  let lastUserMsg = '';
  if (Array.isArray(history)) {
    for (let i = history.length - 1; i >= 0; i--) {
      const item = history[i];
      if (item && (item.role === 'user' || item.role === 'human') && !lastUserMsg) {
        lastUserMsg = String(item.content || '').toLowerCase();
        break;
      }
    }
  }

  // 1. Specific ticket tracking
  const ticketMatch = msgLower.match(/cc-shiv-\d{4}-\d{4}/);
  if (ticketMatch) {
    const ticketCode = ticketMatch[0].toUpperCase();
    return {
      reply: isKannada
        ? `ನಿಮ್ಮ ದೂರು ಸಂಖ್ಯೆ **${ticketCode}** ಅನ್ನು ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ.\n\n• ಈ ದೂರಿನ ನೈಜ-ಸಮಯದ ಸ್ಥಿತಿ, ಇಲಾಖಾ ಹಂಚಿಕೆ ಮತ್ತು ಪರಿಹಾರ ಪ್ರಗತಿಯನ್ನು ವೀಕ್ಷಿಸಲು ಕೆಳಗಿನ ಬಟನ್ ಕ್ಲಿಕ್ ಮಾಡಿ.\n• ಪಾಲಿಕೆಯ ಪ್ರಮಾಣಿತ ಪರಿಹಾರ ಕಾಲಾವಧಿ (SLA): 24 ರಿಂದ 48 ಗಂಟೆಗಳು.`
        : `I located reference ticket **${ticketCode}**.\n\n• You can monitor live field inspection progress, department assignment, and SLA timeline.\n• Municipal resolution guarantee: 24 to 48 hours.`,
      intent: 'track_ticket',
      ticket_reference: ticketCode,
      navigation_link: {
        label: isKannada ? `ದೂರು ಪರಿಶೀಲಿಸಿ (${ticketCode})` : `TRACK ${ticketCode} LIVE`,
        url: `/track?ref=${ticketCode}`,
        action: 'open_track_ticket'
      },
      suggested_actions: ['Track Complaint', 'My Complaints', 'Emergency Contacts']
    };
  }

  // 2. Follow-up: What details should I provide?
  const askedReportEarlier = ['report', 'complain', 'register', 'ದೂರು', 'ಗುಂಡಿ', 'ಕಸ'].some(k => lastUserMsg.includes(k));
  if (msgLower.includes('what detail') || msgLower.includes('details should i') || msgLower.includes('what do i need') || msgLower.includes('what is required') || msgLower.includes('ಯಾವ ವಿವರ') || msgLower.includes('ಏನು ನೀಡಬೇಕು') || (askedReportEarlier && msgLower.includes('detail'))) {
    return {
      reply: isKannada
        ? `**ದೂರು ಸಲ್ಲಿಸಲು ಅಗತ್ಯವಿರುವ ವಿವರಗಳು:**\n\n1. **ಸ್ಪಷ್ಟ ಛಾಯಾಚಿತ್ರ:** ಸಮಸ್ಯೆಯ ಫೋಟೋ ತೆಗೆಯಿರಿ.\n2. **ಸ್ಥಳ ಮತ್ತು ವಿಳಾಸ:** ನಿಮ್ಮ ರಸ್ತೆ ಅಥವಾ ಪ್ರಮುಖ ಹೆಗ್ಗುರುತು (ಜಿಪಿಎಸ್ ಸ್ವಯಂಚಾಲಿತವಾಗಿ ವಾರ್ಡ್ ಗುರುತಿಸುತ್ತದೆ).\n3. **ಸಮಸ್ಯೆಯ ವಿವರ:** ಸಮಸ್ಯೆಯ ತೀವ್ರತೆ ಮತ್ತು ಎಷ್ಟು ದಿನಗಳಿಂದ ಇದೆ ಎಂಬ ಮಾಹಿತಿ.\n\nದೂರು ದಾಖಲಿಸಲು ಸಿದ್ಧರಿದ್ದೀರಾ? ಕೆಳಗಿನ ಬಟನ್ ಕ್ಲಿಕ್ ಮಾಡಿ:`
        : `**Required Details to File a Complaint:**\n\n1. **Clear Photograph:** Take or upload a photo of the defect (our AI automatically identifies the category).\n2. **Location & Landmark:** Street name or landmark (GPS detects your exact municipal ward).\n3. **Brief Description:** Severity and how long the issue has persisted.\n\nClick below to begin:`,
      intent: 'complaint_requirements',
      navigation_link: {
        label: isKannada ? 'ದೂರು ದಾಖಲಿಸಿ' : 'REPORT AN ISSUE',
        url: '/report',
        action: 'open_report'
      },
      suggested_actions: ['Report an Issue', 'Can I upload a photo?', 'Track Complaint']
    };
  }

  // 3. Follow-up: Can I upload a photo?
  if (msgLower.includes('upload a photo') || msgLower.includes('upload photo') || msgLower.includes('camera') || msgLower.includes('ಫೋಟೋ')) {
    return {
      reply: isKannada
        ? `**ಹೌದು, ಖಂಡಿತವಾಗಿ!**\n\nCivicConnect ನಲ್ಲಿ ನಿಮ್ಮ ಮೊಬೈಲ್ ಕ್ಯಾಮೆರಾ ಅಥವಾ ಗ್ಯಾಲರಿಯಿಂದ ನೇರವಾಗಿ ಫೋಟೋ ಅಪ್‌ಲೋಡ್ ಮಾಡಬಹುದು.\nನಮ್ಮ ಅತ್ಯಾಧುನಿಕ Zero-Shot AI ತಂತ್ರಜ್ಞಾನವು ಫೋಟೋವನ್ನು ವಿಶ್ಲೇಷಿಸಿ ಸಮಸ್ಯೆಯನ್ನು ಸ್ವಯಂಚಾಲಿತವಾಗಿ ವರ್ಗೀಕರಿಸುತ್ತದೆ.`
        : `**Yes, absolutely!**\n\nCivicConnect lets you capture or upload photos directly from your mobile camera or desktop.\nOur pretrained CLIP Zero-Shot Vision model recognizes the civic defect without guessing and routes it straight to the right municipal department.`,
      intent: 'photo_upload_guide',
      navigation_link: {
        label: isKannada ? 'ದೂರು ದಾಖಲಿಸಿ & ಫೋಟೋ ಹಾಕಿ' : 'REPORT WITH PHOTO',
        url: '/report',
        action: 'open_report'
      },
      suggested_actions: ['Report an Issue', 'What details should I provide?', 'Track Complaint']
    };
  }

  // 4. My complaints
  if (['my complaints', 'show my complaints', 'my tickets', 'my grievances', 'my issues', 'ನನ್ನ ದೂರುಗಳು', 'ನನ್ನ ದೂರು'].some(k => msgLower.includes(k))) {
    return {
      reply: isKannada
        ? `**ನಿಮ್ಮ ದೂರುಗಳ ಇತಿಹಾಸ (My Complaints):**\n\nನೀವು ಈವರೆಗೆ ದಾಖಲಿಸಿದ ಎಲ್ಲಾ ಸಾರ್ವಜನಿಕ ಸಮಸ್ಯೆಗಳು, ಅವುಗಳ ಪ್ರಸ್ತುತ ಸ್ಥಿತಿ ಮತ್ತು ಪರಿಹಾರದ ವಿವರಗಳನ್ನು ನಿಮ್ಮ ವೈಯಕ್ತಿಕ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್‌ನಲ್ಲಿ ನೋಡಬಹುದು.\n\nನಿಮ್ಮ ದೂರುಗಳನ್ನು ನೋಡಲು ಕೆಳಗಿನ ಬಟನ್ ಕ್ಲಿಕ್ ಮಾಡಿ:`
        : `**Your Submitted Grievances (My Complaints):**\n\nReview all civic complaints submitted under your account, their current status, official remarks, and resolution certificates directly on your dashboard.\n\nClick below to access your complaints:`,
      intent: 'my_complaints',
      navigation_link: {
        label: isKannada ? 'ನನ್ನ ದೂರುಗಳು' : 'MY COMPLAINTS',
        url: '/dashboard',
        action: 'open_dashboard'
      },
      suggested_actions: ['My Complaints', 'Report an Issue', 'Track Complaint']
    };
  }

  // 5. Track complaint
  if (['track', 'status', 'check complaint', 'check ticket', 'where is my complaint', 'check status', 'ಸ್ಥಿತಿ', 'ಪರಿಶೀಲಿಸಿ', 'ದೂರು ಸ್ಥಿತಿ', 'ತಿಳಿಸಿ'].some(k => msgLower.includes(k))) {
    return {
      reply: isKannada
        ? `**ದೂರಿನ ಸ್ಥಿತಿ ಪರಿಶೀಲನೆ (Track Status):**\n\nನಿಮ್ಮ ದೂರು ಸಂಖ್ಯೆ (ಉದಾ: CC-SHIV-2026-1001) ಬಳಸಿಕೊಂಡು ವಾರ್ಡ್ ಅಧಿಕಾರಿಗಳ ಪರಿಶೀಲನಾ ಟಿಪ್ಪಣಿಗಳು, ಕಾಮಗಾರಿ ಪ್ರಗತಿ ಮತ್ತು ಪರಿಹಾರ ಸ್ಥಿತಿಯನ್ನು ನೈಜ ಸಮಯದಲ್ಲಿ ವೀಕ್ಷಿಸಬಹುದು.\n\nದೂರಿನ ಪ್ರಸ್ತುತ ಸ್ಥಿತಿಯನ್ನು ತಿಳಿಯಲು ಕೆಳಗಿನ ಬಟನ್ ಕ್ಲಿಕ್ ಮಾಡಿ:`
        : `**Grievance Status Tracking:**\n\nMonitor live field inspection notes, ward engineer progress, municipal SLA countdown, and resolution proofs using your complaint reference ID.\n\nPlease click below to track your complaint:`,
      intent: 'track_complaint',
      navigation_link: {
        label: isKannada ? 'ದೂರಿನ ಸ್ಥಿತಿ ಪರಿಶೀಲಿಸಿ' : 'TRACK COMPLAINT',
        url: '/track',
        action: 'open_track'
      },
      suggested_actions: ['Track Complaint', 'My Complaints', 'Report an Issue']
    };
  }

  // 5B. Login / Register (when not asking to register a complaint)
  if (['login', 'sign in', 'log in', 'ಲಾಗಿನ್', 'ಸೈನ್ ಇನ್'].some(k => msgLower.includes(k))) {
    return {
      reply: isKannada
        ? 'ನಿಮ್ಮ ಸಿವಿಕ್‌ಕನೆಕ್ಟ್ ಖಾತೆಗೆ ಲಾಗಿನ್ ಮಾಡಲು ಕೆಳಗಿನ ಬಟನ್ ಕ್ಲಿಕ್ ಮಾಡಿ:'
        : 'To sign in to your CivicConnect account and manage your grievances, please click below:',
      intent: 'login',
      navigation_link: { label: isKannada ? 'ಲಾಗಿನ್ ಮಾಡಿ' : 'LOGIN / SIGN IN', url: '/login', action: 'open_login' },
      suggested_actions: ['Login', 'Register', 'Track Complaint']
    };
  }

  if (
    msgLower === 'register' ||
    ['create account', 'sign up', 'register account', 'ನೋಂದಣಿ', 'ಖಾತೆ ರಚಿಸಿ'].some(k => msgLower.includes(k))
  ) {
    return {
      reply: isKannada
        ? 'ಹೊಸ ನಾಗರಿಕ ಖಾತೆಯನ್ನು ರಚಿಸಲು ಕೆಳಗಿನ ಬಟನ್ ಕ್ಲಿಕ್ ಮಾಡಿ:'
        : 'To create a new citizen account and track your ward services, please click below:',
      intent: 'register',
      navigation_link: { label: isKannada ? 'ಖಾತೆ ರಚಿಸಿ' : 'REGISTER ACCOUNT', url: '/register', action: 'open_register' },
      suggested_actions: ['Register', 'Login', 'Report an Issue']
    };
  }

  // 6. Report / Lodge issue
  if (['report', 'complain', 'register', 'pothole', 'garbage', 'drainage', 'water leak', 'streetlight', 'street light', 'waste', 'sewage', 'road problem', 'damaged road', 'road damage', 'file issue', 'file a complaint', 'raise issue', 'raise complaint', 'ದೂರು', 'ದಾಖಲಿಸು', 'ಗುಂಡಿ', 'ಕಸ', 'ನೀರು', 'ಬೀದಿದೀಪ', 'ಚರಂಡಿ', 'ಸಮಸ್ಯೆ', 'ಸಲ್ಲಿಸು'].some(k => msgLower.includes(k))) {
    return {
      reply: isKannada
        ? `ಖಂಡಿತವಾಗಿ! ನೀವು ನಿಮ್ಮ ನಾಗರಿಕ ಸಮಸ್ಯೆಯನ್ನು ನಮ್ಮ ದೂರು ನೋಂದಣಿ ವ್ಯವಸ್ಥೆಯ (CivicConnect) ಮೂಲಕ ಸುಲಭವಾಗಿ ಸಲ್ಲಿಸಬಹುದು.\n\n• ಸಮಸ್ಯೆಯ ಫೋಟೋ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ, ಜಿಪಿಎಸ್ ನಿಮ್ಮ ವಾರ್ಡ್ ಮತ್ತು ಕೌನ್ಸಿಲರ್ ಅನ್ನು ಪತ್ತೆ ಮಾಡುತ್ತದೆ.\n• ನಮ್ಮ ಎಐ ತಕ್ಷಣವೇ ಸಂಬಂಧಪಟ್ಟ ಇಲಾಖೆಗೆ (PWD, SWM, MESCOM, KUWSDB) ವರ್ಗಾಯಿಸುತ್ತದೆ.\n\nಮುಂದುವರಿಯಲು ದಯವಿಟ್ಟು ಕೆಳಗಿನ ಬಟನ್ ಕ್ಲಿಕ್ ಮಾಡಿ:`
        : `Certainly! You can report your civic issue through our complaint reporting system.\n\n• Upload a photo of the defect, and our GPS will automatically detect your ward and councillor.\n• Our AI routes your grievance straight to the responsible municipal department (PWD, SWM, MESCOM, or KUWSDB) with SLA tracking.\n\nPlease click below to continue:`,
      intent: 'raise_complaint',
      navigation_link: {
        label: isKannada ? 'ದೂರು ದಾಖಲಿಸಿ' : 'REPORT AN ISSUE',
        url: '/report',
        action: 'open_report'
      },
      suggested_actions: ['Report an Issue', 'Track Complaint', 'What details should I provide?', 'Emergency Contacts']
    };
  }

  // 7. Councillor desk
  if (['councillor', 'councilor', 'ward member', 'corporator', 'ward representative', 'who is my councillor', 'councillor desk', 'ಕೌನ್ಸಿಲರ್', 'ಜನಪ್ರತಿನಿಧಿ'].some(k => msgLower.includes(k))) {
    return {
      reply: isKannada
        ? `**ವಾರ್ಡ್ ಕೌನ್ಸಿಲರ್ ಹಾಗೂ ಕೌನ್ಸಿಲರ್ ಡೆಸ್ಕ್:**\n\nಶಿವಮೊಗ್ಗ ಮಹಾನಗರ ಪಾಲಿಕೆಯ ಪ್ರತಿ ವಾರ್ಡ್‌ಗೆ ಚುನಾಯಿತ ಕೌನ್ಸಿಲರ್‌ಗಳು ಇರುತ್ತಾರೆ (ಉದಾ: ವಾರ್ಡ್ 12 ಕ್ಕೆ ಶ್ರೀ ಹೆಚ್. ಸಿ. ಯೋಗೇಶ್). ನೀವು ದೂರು ದಾಖಲಿಸಿದಾಗ, ನಿಮ್ಮ ಪ್ರದೇಶದ ಕೌನ್ಸಿಲರ್‌ಗೆ ತಕ್ಷಣವೇ ಅಧಿಸೂಚನೆ ರವಾನೆಯಾಗುತ್ತದೆ.\n\nಕೌನ್ಸಿಲರ್ ಡೆಸ್ಕ್ ವೀಕ್ಷಿಸಲು ಕೆಳಗಿನ ಬಟನ್ ಕ್ಲಿಕ್ ಮಾಡಿ:`
        : `**Ward Councillor & Councillor Desk:**\n\nShivamogga CMC has designated elected councillors for every ward (e.g. Sri H. C. Yogesh for Ward 12). Councillors receive real-time alerts whenever grievances are lodged in their ward.\n\nClick below to open the Councillor Desk:`,
      intent: 'councillor_info',
      navigation_link: {
        label: isKannada ? 'ಕೌನ್ಸಿಲರ್ ಡೆಸ್ಕ್' : 'COUNCILLOR DESK',
        url: '/councillor',
        action: 'open_councillor_desk'
      },
      suggested_actions: ['Councillor Desk', 'Report an Issue', 'Emergency Contacts']
    };
  }

  // 8. Emergency helplines
  if (['emergency', 'helpline', 'phone number', 'contact', 'call', 'police', 'ambulance', 'control room', 'fire', '112', '108', 'ತುರ್ತು', 'ಸಹಾಯವಾಣಿ', 'ದೂರವಾಣಿ'].some(k => msgLower.includes(k))) {
    return {
      reply: isKannada
        ? `**ಶಿವಮೊಗ್ಗ ಮಹಾನಗರ ಪಾಲಿಕೆ ಹಾಗೂ ಕರ್ನಾಟಕ ತುರ್ತು ಸೇವೆಗಳ ಅಧಿಕೃತ ಸಹಾಯವಾಣಿಗಳು:**\n\n• **ರಾಷ್ಟ್ರೀಯ ತುರ್ತು ಸಹಾಯವಾಣಿ (ಪೊಲೀಸ್ / ಅಗ್ನಿಶಾಮಕ):** 112\n• **ಆರೋಗ್ಯ ಮತ್ತು ಆಂಬುಲೆನ್ಸ್ ಸೇವೆ:** 108\n• **ಶಿವಮೊಗ್ಗ ಪಾಲಿಕೆ ನಿಯಂತ್ರಣ ಕೊಠಡಿ (24x7):** 08182 - 222100\n• **ಮೆಸ್ಕಾಂ ವಿದ್ಯುತ್ ತುರ್ತು ದೂರು:** 1912\n• **ಕುಡಿಯುವ ನೀರಿನ ಸರಬರಾಜು (KUWSDB):** 08182 - 222120`
        : `**Verified Shivamogga & Karnataka Emergency Helplines:**\n\n• **All-India Emergency Response (Police, Fire, Disaster):** 112\n• **Ambulance & Healthcare:** 108\n• **Shivamogga CMC 24/7 Control Room:** 08182 - 222100\n• **MESCOM Electricity Emergency Helpline:** 1912\n• **KUWSDB Water Supply Works:** 08182 - 222120`,
      intent: 'emergency_contacts',
      emergency_contacts: [
        { name: "Emergency Response (Police / Fire)", number: "112", desc: "24x7 All-India Emergency" },
        { name: "Ambulance & Healthcare", number: "108", desc: "Karnataka Health Emergency" },
        { name: "Shivamogga CMC Control Room", number: "08182222100", desc: "Municipal Control Desk" },
        { name: "MESCOM Electricity Helpline", number: "1912", desc: "Power & Lighting Helpline" }
      ],
      navigation_link: {
        label: "Call Control Room (08182-222100)",
        url: "tel:08182222100",
        action: "click_to_call"
      },
      suggested_actions: ["Call 112", "Report an Issue", "Track Complaint"]
    };
  }

  // 9. How does CivicConnect work?
  if (['how does civicconnect work', 'what is civicconnect', 'about civicconnect', 'how it works', 'ಹೇಗೆ ಕಾರ್ಯನಿರ್ವಹಿಸುತ್ತದೆ', 'ಏನಿದು civicconnect'].some(k => msgLower.includes(k))) {
    return {
      reply: isKannada
        ? `**CivicConnect ಹೇಗೆ ಕಾರ್ಯನಿರ್ವಹಿಸುತ್ತದೆ?**\n\nCivicConnect ಶಿವಮೊಗ್ಗ ಮಹಾನಗರ ಪಾಲಿಕೆಯ ಸ್ಮಾರ್ಟ್ ಎಐ ಆಧಾರಿತ ಸಾರ್ವಜನಿಕ ಕುಂದುಕೊರತೆ ನಿರ್ವಹಣಾ ವೇದಿಕೆಯಾಗಿದೆ:\n\n1. **ಫೋಟೋ ಮತ್ತು ಜಿಪಿಎಸ್:** ನಾಗರಿಕರು ಸಮಸ್ಯೆಯ ಫೋಟೋ ತೆಗೆಯುತ್ತಾರೆ. ಜಿಪಿಎಸ್ ಸ್ಥಳದಿಂದ ವಾರ್ಡ್ ಮತ್ತು ಕೌನ್ಸಿಲರ್ ಸ್ವಯಂಚಾಲಿತವಾಗಿ ಗುರುತಿಸಲ್ಪಡುತ್ತದೆ.\n2. **CLIP Zero-Shot AI:** ಪೂರ್ವ-ತರಬೇತಿ ಪಡೆದ ಎಐ ಇಮೇಜ್ ಮಾಡೆಲ್ ಸಮಸ್ಯೆಯನ್ನು ರಸ್ತೆ, ಕಸ, ಬೀದಿದೀಪ, ಅಥವಾ ನೀರಿನ ಸೋರಿಕೆಯೆಂದು ನಿಖರವಾಗಿ ವರ್ಗೀಕರಿಸುತ್ತದೆ.\n3. **ನಕಲು ಪತ್ತೆ (Duplicate Detection):** 200 ಮೀಟರ್ ವ್ಯಾಪ್ತಿಯಲ್ಲಿ ಈಗಾಗಲೇ ಅದೇ ಸಮಸ್ಯೆ ದಾಖಲಾಗಿದ್ದರೆ, ನಾಗರಿಕರು ಅದನ್ನು ನೇರವಾಗಿ ಬೆಂಬಲಿಸಬಹುದು.\n4. **ಇಲಾಖೆ ಕಾರ್ಯ ಹಂಚಿಕೆ:** ಸಂಬಂಧಪಟ್ಟ ಪಾಲಿಕಾ ಇಲಾಖೆಗೆ (PWD, SWM, MESCOM, KUWSDB) ನಿಯೋಜನೆಗೊಂಡು ಕಾಲಮಿತಿಯೊಳಗೆ (SLA) ಪರಿಹಾರ ಸಿಗುತ್ತದೆ.`
        : `**How CivicConnect Works:**\n\nCivicConnect is Shivamogga CMC's intelligent, AI-powered public grievance management portal:\n\n1. **Geotagged Photo Upload:** Citizens upload a photo of the civic defect. The GPS engine auto-identifies the exact municipal ward and representative.\n2. **CLIP Zero-Shot AI:** Our computer vision model classifies the issue (pothole, garbage, streetlight, water leak) without manual guessing.\n3. **Multi-Signal Duplicate Detection:** Nearby reports within 200m are clustered to prevent duplication, allowing citizens to endorse existing issues.\n4. **Department Routing & SLA Tracking:** Work orders are automatically routed to municipal departments (PWD, SWM, MESCOM, KUWSDB) with real-time status updates.`,
      intent: 'how_it_works',
      navigation_link: {
        label: isKannada ? 'ದೂರು ದಾಖಲಿಸಿ' : 'REPORT AN ISSUE',
        url: '/report',
        action: 'open_report'
      },
      suggested_actions: ['Report an Issue', 'Track Complaint', 'Who is my councillor?']
    };
  }

  // 10. Login / Register
  if (['login', 'sign in', 'log in', 'ಲಾಗಿನ್', 'ಸೈನ್ ಇನ್'].some(k => msgLower.includes(k))) {
    return {
      reply: isKannada
        ? 'ನಿಮ್ಮ ಸಿವಿಕ್‌ಕನೆಕ್ಟ್ ಖಾತೆಗೆ ಲಾಗಿನ್ ಮಾಡಲು ಕೆಳಗಿನ ಬಟನ್ ಕ್ಲಿಕ್ ಮಾಡಿ:'
        : 'To sign in to your CivicConnect account and manage your grievances, please click below:',
      intent: 'login',
      navigation_link: { label: isKannada ? 'ಲಾಗಿನ್ ಮಾಡಿ' : 'LOGIN / SIGN IN', url: '/login', action: 'open_login' },
      suggested_actions: ['Login', 'Register', 'Track Complaint']
    };
  }

  if (['register', 'create account', 'sign up', 'ನೋಂದಣಿ', 'ಖಾತೆ ರಚಿಸಿ'].some(k => msgLower.includes(k))) {
    return {
      reply: isKannada
        ? 'ಹೊಸ ನಾಗರಿಕ ಖಾತೆಯನ್ನು ರಚಿಸಲು ಕೆಳಗಿನ ಬಟನ್ ಕ್ಲಿಕ್ ಮಾಡಿ:'
        : 'To create a new citizen account and track your ward services, please click below:',
      intent: 'register',
      navigation_link: { label: isKannada ? 'ಖಾತೆ ರಚಿಸಿ' : 'REGISTER ACCOUNT', url: '/register', action: 'open_register' },
      suggested_actions: ['Register', 'Login', 'Report an Issue']
    };
  }

  // 11. Greetings
  if (['hi', 'hello', 'namaskara', 'namaste', 'hey', 'ಹಲೋ', 'ನಮಸ್ಕಾರ'].some(g => msgLower.includes(g))) {
    return {
      reply: isKannada
        ? `ನಮಸ್ಕಾರ ${userName}! ನಾನು **ನಮ್ಮ ಸೇವಾ AI** (NAMMA SEVA AI) – ಶಿವಮೊಗ್ಗ ಮಹಾನಗರ ಪಾಲಿಕೆಯ ನಿಮ್ಮ ಬುದ್ಧಿವಂತ ನಾಗರಿಕ ಸಹಾಯಕ.\n\nನಾನು ನಿಮಗೆ ರಸ್ತೆ ಗುಂಡಿ, ಕಸ, ಬೀದಿದೀಪ ಅಥವಾ ನೀರಿನ ಸೋರಿಕೆಯ ದೂರು ದಾಖಲಿಸಲು, ದೂರಿನ ಸ್ಥಿತಿ ಪರಿಶೀಲಿಸಲು ಮತ್ತು ವಾರ್ಡ್ ಕೌನ್ಸಿಲರ್ ವಿವರಗಳನ್ನು ಪಡೆಯಲು ನೆರವಾಗಬಲ್ಲೆ.\n\nಇಂದು ನಾನು ನಿಮಗೆ ಹೇಗೆ ಸಹಾಯ ಮಾಡಲಿ?`
        : `Namaskara, ${userName}! I am **NAMMA SEVA AI** – Your Intelligent Civic Assistant for Shivamogga City Municipal Corporation.\n\nI can help you file civic grievances, track complaint progress, find your ward councillor, or connect with 24/7 municipal helplines.\n\nHow may I assist you today?`,
      intent: 'greeting',
      suggested_actions: ['Report an Issue', 'Track Complaint', 'Emergency Contacts', 'My Complaints', 'How does CivicConnect work?']
    };
  }

  // 11. Unrelated questions
  const unrelatedKeywords = ['cricket', 'movie', 'film', 'actor', 'weather forecast', 'recipe', 'song', 'bitcoin', 'stock market', 'capital of', 'who won', 'football', 'joke'];
  if (unrelatedKeywords.some(u => msgLower.includes(u))) {
    return {
      reply: isKannada
        ? `ನಾನು ಶಿವಮೊಗ್ಗ ಮಹಾನಗರ ಪಾಲಿಕೆಯ ನಾಗರಿಕ ಮತ್ತು ಸಾರ್ವಜನಿಕ ಸೇವೆಗಳ ಸಹಾಯಕ (NAMMA SEVA AI). ನನ್ನ ಜ್ಞಾನವು ರಸ್ತೆಗಳು, ಕಸ ನಿರ್ವಹಣೆ, ನೀರು ಸರಬರಾಜು, ಬೀದಿದೀಪಗಳು ಮತ್ತು ಪಾಲಿಕಾ ಸೌಲಭ್ಯಗಳಿಗೆ ಸೀಮಿತವಾಗಿದೆ.\n\nನಿಮ್ಮ ಬಡಾವಣೆಯ ಸಾರ್ವಜನಿಕ ಸಮಸ್ಯೆಗಳ ಕುರಿತು ನಾನು ನಿಮಗೆ ಹೇಗೆ ಸಹಾಯ ಮಾಡಲಿ?`
        : `I am **NAMMA SEVA AI**, specialized specifically in Shivamogga City Municipal Corporation civic services, public grievance reporting, and local municipal infrastructure.\n\nWhile I cannot assist with topics outside city administration, I would be glad to help you report a neighborhood defect, track an existing grievance, or find municipal helplines. How can I assist you with Shivamogga services?`,
      intent: 'out_of_scope',
      suggested_actions: ['Report an Issue', 'Track Complaint', 'Emergency Contacts', 'How does CivicConnect work?']
    };
  }

  // 12. Default
  return {
    reply: isKannada
      ? `ಧನ್ಯವಾದಗಳು. ಶಿವಮೊಗ್ಗ ನಗರದಲ್ಲಿ ನೀವು ಯಾವುದೇ ರಸ್ತೆ ಗುಂಡಿ, ಕಸದ ರಾಶಿ, ಒಡೆದ ಒಳಚರಂಡಿ, ಬೀದಿದೀಪ ಅಥವಾ ನೀರಿನ ಪೈಪ್ ಸೋರಿಕೆ ಸಮಸ್ಯೆಯನ್ನು ಗಮನಿಸಿದರೆ, ದಯವಿಟ್ಟು **'ದೂರು ದಾಖಲಿಸಿ'** ಪುಟಕ್ಕೆ ಭೇಟಿ ನೀಡಿ.\n\nನಮ್ಮ AI ತಂತ್ರಜ್ಞಾನವು ಸ್ವಯಂಚಾಲಿತವಾಗಿ ಸರಿಯಾದ ಪಾಲಿಕಾ ಇಲಾಖೆಯನ್ನು ಗುರುತಿಸಿ ಅಧಿಕಾರಿಗಳಿಗೆ ರವಾನಿಸುತ್ತದೆ.`
      : `Thank you for contacting Namma Seva AI. In Shivamogga city, you can report potholes, garbage overflow, broken streetlights, or drainage issues directly through CivicConnect.\n\nOur AI vision engine geotags your location, identifies your municipal ward councillor, and routes the complaint to the nodal municipal department.\n\nClick below to report an issue or track an existing complaint:`,
    intent: 'general_guidance',
    navigation_link: {
      label: isKannada ? 'ದೂರು ದಾಖಲಿಸಿ' : 'REPORT AN ISSUE',
      url: '/report',
      action: 'open_report'
    },
    suggested_actions: ['Report an Issue', 'Track Complaint', 'Emergency Contacts', 'My Complaints', 'How does CivicConnect work?']
  };
}

/**
 * Sends a conversational query to NAMMA SEVA AI.
 * 1. Tries FastAPI backend (`VITE_AI_API_URL/chat`) when configured.
 * 2. Tries same-origin Vercel serverless `/api/chat` when deployed.
 * 3. Falls back seamlessly to the client-side bilingual engine if offline.
 */
async function postChatEndpoint(url, payload, timeoutMs = 6000) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload),
      signal: controller.signal
    });

    if (!response.ok) {
      throw new Error(`Chat endpoint HTTP ${response.status}`);
    }

    const data = await response.json();
    if (!data || typeof data.reply !== 'string' || !data.reply.trim()) {
      throw new Error('Invalid chat response payload');
    }

    return {
      reply: data.reply,
      intent: data.intent,
      suggested_actions: Array.isArray(data.suggested_actions) ? data.suggested_actions : [],
      navigation_link: data.navigation_link || null,
      emergency_contacts: data.emergency_contacts || null,
      department: data.department || null,
      ticket_reference: data.ticket_reference || null
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

export const sendCivicChatMessage = async (message, language = 'en', userContext = {}, history = []) => {
  const payload = {
    message,
    language,
    user_context: userContext,
    chat_history: history,
    history: history
  };

  if (AI_SERVICE_URL && !isMixedContentBlocked()) {
    try {
      return await postChatEndpoint(`${AI_SERVICE_URL}/chat`, payload, 6000);
    } catch (_) {
      // Fall through to same-origin /api/chat or local engine
    }
  }

  if (typeof window !== 'undefined' && window.location?.origin) {
    try {
      return await postChatEndpoint(`${window.location.origin}/api/chat`, payload, 5000);
    } catch (_) {
      // Fall through to local engine
    }
  }

  return getLocalAssistantResponse(message, language, userContext, history);
};
