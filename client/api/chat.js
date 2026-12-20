/**
 * CivicConnect 2.0 - NAMMA SEVA AI Serverless Chat Endpoint (Vercel)
 * Mirrors ai-service/app/assistant.py so the bilingual AI chatbot works
 * reliably on Vercel even when the Python ML microservice is cold-starting
 * or not configured.
 */

function detectLanguage(message = '', requestedLang = 'en') {
  if (requestedLang === 'kn') return true;
  return /[\u0C80-\u0CFF]/.test(message);
}

function generateChatResponse({
  message = '',
  language = 'en',
  user_context = {},
  chat_history = [],
}) {
  const msgLower = String(message || '').toLowerCase().trim();
  const userName =
    user_context?.name || user_context?.userName || 'Citizen';
  const isKannada = detectLanguage(message, language);

  let lastUserMsg = '';
  if (Array.isArray(chat_history) && chat_history.length > 0) {
    for (let i = chat_history.length - 1; i >= 0; i--) {
      const item = chat_history[i] || {};
      if ((item.role === 'user' || item.role === 'human') && !lastUserMsg) {
        lastUserMsg = String(item.content || '').toLowerCase();
      }
    }
  }

  // 1. Specific ticket search
  const ticketMatch = msgLower.match(/cc-shiv-\d{4}-\d{4}/);
  if (ticketMatch) {
    const ticketCode = ticketMatch[0].toUpperCase();
    return {
      reply: isKannada
        ? `ನಿಮ್ಮ ದೂರು ಸಂಖ್ಯೆ **${ticketCode}** ಅನ್ನು ಸಿಸ್ಟಮ್‌ನಲ್ಲಿ ಗುರುತಿಸಲಾಗಿದೆ.\n\n• ಸಂಬಂಧಪಟ್ಟ ಶಿವಮೊಗ್ಗ ಪಾಲಿಕೆ ಇಲಾಖೆಯ ಪರಿಶೀಲನೆ ಹಾಗೂ ಕಾಮಗಾರಿ ಪ್ರಗತಿಯನ್ನು ವೀಕ್ಷಿಸಲು ಕೆಳಗಿನ ಬಟನ್ ಕ್ಲಿಕ್ ಮಾಡಿ.\n• ಪಾಲಿಕೆಯ ಪ್ರಮಾಣಿತ ಪರಿಹಾರ ಕಾಲಾವಧಿ (SLA): 24 ರಿಂದ 48 ಗಂಟೆಗಳು.`
        : `I found reference ticket **${ticketCode}**.\n\n• You can view real-time field inspection status, nodal officer remarks, and resolution timeline.\n• Municipal SLA resolution window: 24 to 48 hours.`,
      intent: 'track_ticket',
      ticket_reference: ticketCode,
      navigation_link: {
        label: isKannada ? `ದೂರು ಪರಿಶೀಲಿಸಿ (${ticketCode})` : `TRACK ${ticketCode} LIVE`,
        url: `/track?ref=${ticketCode}`,
        action: 'open_track_ticket',
      },
      suggested_actions: ['Track Complaint', 'My Complaints', 'Emergency Contacts'],
    };
  }

  // 2. Follow-up: What details should I provide?
  if (
    ['what details', 'details should i provide', 'what do i need', 'what is required', 'ಯಾವ ವಿವರ', 'ಏನು ನೀಡಬೇಕು'].some((k) =>
      msgLower.includes(k)
    ) ||
    (['report', 'complain', 'register', 'ದೂರು', 'ಗುಂಡಿ', 'ಕಸ'].some((k) =>
      lastUserMsg.includes(k)
    ) &&
      msgLower.includes('detail'))
  ) {
    return {
      reply: isKannada
        ? `**ದೂರು ಸಲ್ಲಿಸಲು ಅಗತ್ಯವಿರುವ ವಿವರಗಳು:**\n\n1. **ಸ್ಪಷ್ಟ ಛಾಯಾಚಿತ್ರ:** ಸಮಸ್ಯೆಯ ಫೋಟೋ ತೆಗೆಯಿರಿ (ರಸ್ತೆ ಗುಂಡಿ, ಕಸ, ಬೀದಿದೀಪ, ಇತ್ಯಾದಿ).\n2. **ಸ್ಥಳ ಮತ್ತು ವಿಳಾಸ:** ನಿಮ್ಮ ರಸ್ತೆ ಅಥವಾ ಪ್ರಮುಖ ಹೆಗ್ಗುರುತು (ಜಿಪಿಎಸ್ ಸ್ವಯಂಚಾಲಿತವಾಗಿ ವಾರ್ಡ್ ಗುರುತಿಸುತ್ತದೆ).\n3. **ಸಮಸ್ಯೆಯ ವಿವರ:** ಸಮಸ್ಯೆಯ ತೀವ್ರತೆ ಮತ್ತು ಎಷ್ಟು ದಿನಗಳಿಂದ ಇದೆ ಎಂಬ ಮಾಹಿತಿ.\n\nದೂರು ದಾಖಲಿಸಲು ಸಿದ್ಧರಿದ್ದೀರಾ? ಕೆಳಗಿನ ಬಟನ್ ಕ್ಲಿಕ್ ಮಾಡಿ:`
        : `**Required Details to File a Complaint:**\n\n1. **Clear Photograph:** Take or upload a photo of the defect (our AI automatically identifies the category).\n2. **Location & Landmark:** Street name or nearby landmark (GPS will detect your exact municipal ward).\n3. **Brief Description:** Severity and how long the issue has persisted.\n\nReady to report? Click below to begin:`,
      intent: 'complaint_requirements',
      navigation_link: {
        label: isKannada ? 'ದೂರು ದಾಖಲಿಸಿ' : 'REPORT AN ISSUE',
        url: '/report',
        action: 'open_report',
      },
      suggested_actions: ['Report an Issue', 'Can I upload a photo?', 'Track Complaint'],
    };
  }

  // 3. Follow-up: Photo upload
  if (
    ['upload a photo', 'upload photo', 'can i take photo', 'camera', 'ಫೋಟೋ', 'ಚಿತ್ರ'].some((k) =>
      msgLower.includes(k)
    )
  ) {
    return {
      reply: isKannada
        ? `**ಹೌದು, ಖಂಡಿತವಾಗಿ!**\n\nCivicConnect ನಲ್ಲಿ ನಿಮ್ಮ ಮೊಬೈಲ್ ಕ್ಯಾಮೆರಾ ಅಥವಾ ಗ್ಯಾಲರಿಯಿಂದ ನೇರವಾಗಿ ಫೋಟೋ ಅಪ್‌ಲೋಡ್ ಮಾಡಬಹುದು.\nನಮ್ಮ ಅತ್ಯಾಧುನಿಕ **Zero-Shot AI (CLIP)** ತಂತ್ರಜ್ಞಾನವು ಫೋಟೋವನ್ನು ವಿಶ್ಲೇಷಿಸಿ, ರಸ್ತೆ ಗುಂಡಿ, ಕಸ, ಚರಂಡಿ, ಬೀದಿದೀಪ ಅಥವಾ ನೀರಿನ ಸೋರಿಕೆಯನ್ನು ನಿಖರವಾಗಿ ವರ್ಗೀಕರಿಸುತ್ತದೆ.`
        : `**Yes, absolutely!**\n\nCivicConnect lets you capture or upload photos directly from your mobile camera or device.\nOur pretrained **CLIP Zero-Shot Vision Transformer** automatically recognizes the civic defect (potholes, garbage piles, broken lights, etc.) without guessing, routing it directly to the right municipal department.`,
      intent: 'photo_upload_guide',
      navigation_link: {
        label: isKannada ? 'ದೂರು ದಾಖಲಿಸಿ & ಫೋಟೋ ಹಾಕಿ' : 'REPORT WITH PHOTO',
        url: '/report',
        action: 'open_report',
      },
      suggested_actions: ['Report an Issue', 'What details should I provide?', 'Track Complaint'],
    };
  }

  // 4. My complaints
  if (
    ['my complaints', 'show my complaints', 'my tickets', 'my grievances', 'my issues', 'ನನ್ನ ದೂರುಗಳು', 'ನನ್ನ ದೂರು', 'ನನ್ನ ಅರ್ಜಿಗಳು'].some((k) =>
      msgLower.includes(k)
    )
  ) {
    return {
      reply: isKannada
        ? `**ನಿಮ್ಮ ದೂರುಗಳ ಇತಿಹಾಸ (My Complaints):**\n\nನೀವು ಈವರೆಗೆ ದಾಖಲಿಸಿದ ಎಲ್ಲಾ ಸಾರ್ವಜನಿಕ ಸಮಸ್ಯೆಗಳು, ಅವುಗಳ ಪ್ರಸ್ತುತ ಸ್ಥಿತಿ ಮತ್ತು ಪರಿಹಾರದ ವಿವರಗಳನ್ನು ನಿಮ್ಮ ವೈಯಕ್ತಿಕ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್‌ನಲ್ಲಿ ನೋಡಬಹುದು.\n\nನಿಮ್ಮ ದೂರುಗಳನ್ನು ನೋಡಲು ಕೆಳಗಿನ ಬಟನ್ ಕ್ಲಿಕ್ ಮಾಡಿ:`
        : `**Your Submitted Grievances (My Complaints):**\n\nYou can review all civic complaints submitted under your account, their current status, official remarks, and resolution certificates directly on your dashboard.\n\nPlease click below to access your complaints:`,
      intent: 'my_complaints',
      navigation_link: {
        label: isKannada ? 'ನನ್ನ ದೂರುಗಳು' : 'MY COMPLAINTS',
        url: '/dashboard',
        action: 'open_dashboard',
      },
      suggested_actions: ['My Complaints', 'Report an Issue', 'Track Complaint'],
    };
  }

  // 5. Track complaint
  if (
    ['track', 'status', 'check complaint', 'check ticket', 'where is my complaint', 'check status', 'complaint progress', 'grievance status', 'ಸ್ಥಿತಿ', 'ಪರಿಶೀಲಿಸಿ', 'ದೂರು ಸ್ಥಿತಿ', 'ತಿಳಿಸಿ'].some((k) =>
      msgLower.includes(k)
    )
  ) {
    return {
      reply: isKannada
        ? `**ದೂರಿನ ಸ್ಥಿತಿ ಪರಿಶೀಲನೆ (Track Status):**\n\nನಿಮ್ಮ ದೂರು ಸಂಖ್ಯೆ (ಉದಾ: CC-SHIV-2026-1001) ಬಳಸಿಕೊಂಡು ವಾರ್ಡ್ ಅಧಿಕಾರಿಗಳ ಪರಿಶೀಲನಾ ಟಿಪ್ಪಣಿಗಳು, ಕಾಮಗಾರಿ ಪ್ರಗತಿ ಮತ್ತು ಪರಿಹಾರ ಸ್ಥಿತಿಯನ್ನು ನೈಜ ಸಮಯದಲ್ಲಿ ವೀಕ್ಷಿಸಬಹುದು.\n\nದೂರಿನ ಪ್ರಸ್ತುತ ಸ್ಥಿತಿಯನ್ನು ತಿಳಿಯಲು ಕೆಳಗಿನ ಬಟನ್ ಕ್ಲಿಕ್ ಮಾಡಿ:`
        : `**Grievance Status Tracking:**\n\nYou can monitor live field inspection notes, ward engineer progress, municipal SLA countdown, and resolution proofs using your complaint reference ID.\n\nPlease click below to track your complaint:`,
      intent: 'track_complaint',
      navigation_link: {
        label: isKannada ? 'ದೂರಿನ ಸ್ಥಿತಿ ಪರಿಶೀಲಿಸಿ' : 'TRACK COMPLAINT',
        url: '/track',
        action: 'open_track',
      },
      suggested_actions: ['Track Complaint', 'My Complaints', 'Report an Issue'],
    };
  }

  // 5B. Login / Register (when not asking to register a complaint)
  if (['login', 'sign in', 'log in', 'ಲಾಗಿನ್', 'ಸೈನ್ ಇನ್'].some((k) => msgLower.includes(k))) {
    return {
      reply: isKannada
        ? 'ನಿಮ್ಮ ಸಿವಿಕ್‌ಕನೆಕ್ಟ್ ಖಾತೆಗೆ ಲಾಗಿನ್ ಮಾಡಲು ಕೆಳಗಿನ ಬಟನ್ ಕ್ಲಿಕ್ ಮಾಡಿ:'
        : 'To sign in to your CivicConnect account and manage your grievances, please click below:',
      intent: 'login',
      navigation_link: {
        label: isKannada ? 'ಲಾಗಿನ್ ಮಾಡಿ' : 'LOGIN / SIGN IN',
        url: '/login',
        action: 'open_login',
      },
      suggested_actions: ['Login', 'Register', 'Track Complaint'],
    };
  }

  if (
    msgLower === 'register' ||
    ['create account', 'sign up', 'register account', 'ನೋಂದಣಿ', 'ಖಾತೆ ರಚಿಸಿ'].some((k) => msgLower.includes(k))
  ) {
    return {
      reply: isKannada
        ? 'ಹೊಸ ನಾಗರಿಕ ಖಾತೆಯನ್ನು ರಚಿಸಲು ಕೆಳಗಿನ ಬಟನ್ ಕ್ಲಿಕ್ ಮಾಡಿ:'
        : 'To create a new citizen account and track your ward services, please click below:',
      intent: 'register',
      navigation_link: {
        label: isKannada ? 'ಖಾತೆ ರಚಿಸಿ' : 'REGISTER ACCOUNT',
        url: '/register',
        action: 'open_register',
      },
      suggested_actions: ['Register', 'Login', 'Report an Issue'],
    };
  }

  // 6. Report / Complaint
  if (
    ['report', 'complain', 'register', 'pothole', 'garbage', 'drainage', 'water leak', 'streetlight', 'street light', 'waste', 'sewage', 'road problem', 'damaged road', 'file issue', 'file a complaint', 'raise issue', 'raise complaint', 'ದೂರು', 'ದಾಖಲಿಸು', 'ಗುಂಡಿ', 'ಕಸ', 'ನೀರು', 'ಬೀದಿದೀಪ', 'ಚರಂಡಿ', 'ಸಮಸ್ಯೆ', 'ಸಲ್ಲಿಸು'].some((k) =>
      msgLower.includes(k)
    )
  ) {
    return {
      reply: isKannada
        ? `ಖಂಡಿತವಾಗಿ! ನೀವು ನಿಮ್ಮ ನಾಗರಿಕ ಸಮಸ್ಯೆಯನ್ನು ನಮ್ಮ ದೂರು ನೋಂದಣಿ ವ್ಯವಸ್ಥೆಯ (CivicConnect) ಮೂಲಕ ಸುಲಭವಾಗಿ ಸಲ್ಲಿಸಬಹುದು.\n\n• ಸಮಸ್ಯೆಯ ಫೋಟೋ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ, ಜಿಪಿಎಸ್ ನಿಮ್ಮ ವಾರ್ಡ್ ಮತ್ತು ಕೌನ್ಸಿಲರ್ ಅನ್ನು ಪತ್ತೆ ಮಾಡುತ್ತದೆ.\n• ನಮ್ಮ ಎಐ ತಕ್ಷಣವೇ ಸಂಬಂಧಪಟ್ಟ ಇಲಾಖೆಗೆ (PWD, SWM, MESCOM, KUWSDB) ವರ್ಗಾಯಿಸುತ್ತದೆ.\n\nಮುಂದುವರಿಯಲು ದಯವಿಟ್ಟು ಕೆಳಗಿನ ಬಟನ್ ಕ್ಲಿಕ್ ಮಾಡಿ:`
        : `Certainly! You can report your civic issue through our complaint reporting system.\n\n• Upload a photo of the defect, and our GPS will automatically detect your ward and councillor.\n• Our AI routes your grievance straight to the responsible municipal department (PWD, SWM, MESCOM, or KUWSDB) with SLA tracking.\n\nPlease click below to continue:`,
      intent: 'raise_complaint',
      navigation_link: {
        label: isKannada ? 'ದೂರು ದಾಖಲಿಸಿ' : 'REPORT AN ISSUE',
        url: '/report',
        action: 'open_report',
      },
      suggested_actions: ['Report an Issue', 'Track Complaint', 'What details should I provide?', 'Emergency Contacts'],
    };
  }

  // 7. Councillor Desk
  if (
    ['councillor', 'councilor', 'ward member', 'corporator', 'ward representative', 'who is my councillor', 'councillor desk', 'ಕೌನ್ಸಿಲರ್', 'ಜನಪ್ರತಿನಿಧಿ', 'ಕಾರ್ಪೊರೇಟರ್'].some((k) =>
      msgLower.includes(k)
    )
  ) {
    return {
      reply: isKannada
        ? `**ವಾರ್ಡ್ ಕೌನ್ಸಿಲರ್ ಹಾಗೂ ಕೌನ್ಸಿಲರ್ ಡೆಸ್ಕ್:**\n\nಶಿವಮೊಗ್ಗ ಮಹಾನಗರ ಪಾಲಿಕೆಯ ಪ್ರತಿ ವಾರ್ಡ್‌ಗೆ ಚುನಾಯಿತ ಕೌನ್ಸಿಲರ್‌ಗಳು ಇರುತ್ತಾರೆ (ಉದಾ: ವಾರ್ಡ್ 12 ಕ್ಕೆ ಶ್ರೀ ಹೆಚ್. ಸಿ. ಯೋಗೇಶ್). ನೀವು ದೂರು ದಾಖಲಿಸಿದಾಗ, ನಿಮ್ಮ ಪ್ರದೇಶದ ಕೌನ್ಸಿಲರ್‌ಗೆ ತಕ್ಷಣವೇ ಎಸ್ಸೆಮ್ಮೆಸ್ ಮತ್ತು ಇಮೇಲ್ ಅಧಿಸೂಚನೆ ರವಾನೆಯಾಗುತ್ತದೆ.\n\nಕೌನ್ಸಿಲರ್ ಡೆಸ್ಕ್ ವೀಕ್ಷಿಸಲು ಕೆಳಗಿನ ಬಟನ್ ಕ್ಲಿಕ್ ಮಾಡಿ:`
        : `**Ward Councillor & Councillor Desk:**\n\nShivamogga CMC has designated elected councillors for every ward (e.g. Sri H. C. Yogesh for Ward 12). Whenever a complaint is lodged in their jurisdiction, councillors receive real-time notifications to review and assign department work orders.\n\nTo visit the Councillor Desk, click below:`,
      intent: 'councillor_info',
      navigation_link: {
        label: isKannada ? 'ಕೌನ್ಸಿಲರ್ ಡೆಸ್ಕ್' : 'COUNCILLOR DESK',
        url: '/councillor',
        action: 'open_councillor_desk',
      },
      suggested_actions: ['Councillor Desk', 'Report an Issue', 'Emergency Contacts'],
    };
  }

  // 8. Emergency Contacts
  if (
    ['emergency', 'helpline', 'phone number', 'contact', 'call', 'police', 'ambulance', 'control room', 'fire', '112', '108', 'ತುರ್ತು', 'ಸಹಾಯವಾಣಿ', 'ದೂರವಾಣಿ', 'ಸಂಪರ್ಕ'].some((k) =>
      msgLower.includes(k)
    )
  ) {
    return {
      reply: isKannada
        ? `**ಶಿವಮೊಗ್ಗ ಮಹಾನಗರ ಪಾಲಿಕೆ ಹಾಗೂ ಕರ್ನಾಟಕ ತುರ್ತು ಸೇವೆಗಳ ಅಧಿಕೃತ ಸಹಾಯವಾಣಿಗಳು:**\n\n• **ರಾಷ್ಟ್ರೀಯ ತುರ್ತು ಸಹಾಯವಾಣಿ (ಪೊಲೀಸ್ / ಅಗ್ನಿಶಾಮಕ):** 112\n• **ಆರೋಗ್ಯ ಮತ್ತು ಆಂಬುಲೆನ್ಸ್ ಸೇವೆ:** 108\n• **ಶಿವಮೊಗ್ಗ ಪಾಲಿಕೆ ನಿಯಂತ್ರಣ ಕೊಠಡಿ (24x7):** 08182 - 222100\n• **ಮೆಸ್ಕಾಂ ವಿದ್ಯುತ್ ತುರ್ತು ದೂರು:** 1912\n• **ಕುಡಿಯುವ ನೀರಿನ ಸರಬರಾಜು (KUWSDB):** 08182 - 222120`
        : `**Verified Shivamogga & Karnataka Emergency Helplines:**\n\n• **All-India Emergency Response (Police, Fire, Disaster):** 112\n• **Ambulance & Healthcare:** 108\n• **Shivamogga CMC 24/7 Control Room:** 08182 - 222100\n• **MESCOM Electricity Emergency Helpline:** 1912\n• **KUWSDB Water Supply Works:** 08182 - 222120`,
      intent: 'emergency_contacts',
      emergency_contacts: [
        { name: 'Emergency Response (Police / Fire)', number: '112', desc: '24x7 All-India Emergency' },
        { name: 'Ambulance & Medical Emergency', number: '108', desc: 'Health Emergency Services' },
        { name: 'Shivamogga CMC Control Room', number: '08182222100', desc: '24x7 Municipal Civic Desk' },
        { name: 'MESCOM Electricity Helpline', number: '1912', desc: 'Power Failure & Streetlights' },
      ],
      navigation_link: {
        label: 'Call Control Room (08182-222100)',
        url: 'tel:08182222100',
        action: 'click_to_call',
      },
      suggested_actions: ['Call 112', 'Report an Issue', 'Track Complaint'],
    };
  }

  // 9. How CivicConnect Works
  if (
    ['how does civicconnect work', 'what is civicconnect', 'about civicconnect', 'how it works', 'explain', 'ಹೇಗೆ ಕಾರ್ಯನಿರ್ವಹಿಸುತ್ತದೆ', 'ಏನಿದು civicconnect', 'ವಿವರಣೆ'].some((k) =>
      msgLower.includes(k)
    )
  ) {
    return {
      reply: isKannada
        ? `**CivicConnect ಹೇಗೆ ಕಾರ್ಯನಿರ್ವಹಿಸುತ್ತದೆ?**\n\nCivicConnect ಶಿವಮೊಗ್ಗ ಮಹಾನಗರ ಪಾಲಿಕೆಯ ಸ್ಮಾರ್ಟ್ ಎಐ ಆಧಾರಿತ ಸಾರ್ವಜನಿಕ ಕುಂದುಕೊರತೆ ನಿರ್ವಹಣಾ ವೇದಿಕೆಯಾಗಿದೆ:\n\n1. **ಫೋಟೋ ಮತ್ತು ಜಿಪಿಎಸ್:** ನಾಗರಿಕರು ಸಮಸ್ಯೆಯ ಫೋಟೋ ತೆಗೆಯುತ್ತಾರೆ. ಜಿಪಿಎಸ್ ಸ್ಥಳದಿಂದ ವಾರ್ಡ್ ಮತ್ತು ಕೌನ್ಸಿಲರ್ ಸ್ವಯಂಚಾಲಿತವಾಗಿ ಗುರುತಿಸಲ್ಪಡುತ್ತದೆ.\n2. **CLIP Zero-Shot AI:** ಪೂರ್ವ-ತರಬೇತಿ ಪಡೆದ ಎಐ ಇಮೇಜ್ ಮಾಡೆಲ್ ಸಮಸ್ಯೆಯನ್ನು ರಸ್ತೆ, ಕಸ, ಬೀದಿದೀಪ, ಅಥವಾ ನೀರಿನ ಸೋರಿಕೆಯೆಂದು ನಿಖರವಾಗಿ ವರ್ಗೀಕರಿಸುತ್ತದೆ.\n3. **ನಕಲು ಪತ್ತೆ (Duplicate Detection):** 200 ಮೀಟರ್ ವ್ಯಾಪ್ತಿಯಲ್ಲಿ ಈಗಾಗಲೇ ಅದೇ ಸಮಸ್ಯೆ ದಾಖಲಾಗಿದ್ದರೆ, ನಾಗರಿಕರು ಅದನ್ನು ನೇರವಾಗಿ ಬೆಂಬಲಿಸಬಹುದು.\n4. **ಇಲಾಖೆ ಕಾರ್ಯ ಹಂಚಿಕೆ:** ಸಂಬಂಧಪಟ್ಟ ಪಾಲಿಕಾ ಇಲಾಖೆಗೆ (PWD, SWM, MESCOM, KUWSDB) ನಿಯೋಜನೆಗೊಂಡು ಕಾಲಮಿತಿಯೊಳಗೆ (SLA) ಪರಿಹಾರ ಸಿಗುತ್ತದೆ.`
        : `**How CivicConnect Works:**\n\nCivicConnect is Shivamogga CMC's intelligent, AI-powered public grievance management portal:\n\n1. **Geotagged Photo Upload:** Citizens upload a photo of the civic defect. The GPS engine auto-identifies the exact municipal ward and representative.\n2. **CLIP Zero-Shot AI:** Our computer vision model classifies the issue (pothole, garbage, streetlight, water leak) without manual guessing.\n3. **Multi-Signal Duplicate Detection:** Nearby reports within 200m are clustered to prevent duplication, allowing citizens to endorse existing issues.\n4. **Department Routing & SLA Tracking:** Work orders are automatically routed to municipal departments (PWD, SWM, MESCOM, KUWSDB) with real-time status updates.`,
      intent: 'how_it_works',
      navigation_link: {
        label: isKannada ? 'ದೂರು ದಾಖಲಿಸಿ' : 'REPORT AN ISSUE',
        url: '/report',
        action: 'open_report',
      },
      suggested_actions: ['Report an Issue', 'Track Complaint', 'Who is my councillor?'],
    };
  }

  // 10. Login / Register
  if (['login', 'sign in', 'log in', 'ಲಾಗಿನ್', 'ಸೈನ್ ಇನ್'].some((k) => msgLower.includes(k))) {
    return {
      reply: isKannada
        ? 'ನಿಮ್ಮ ಸಿವಿಕ್‌ಕನೆಕ್ಟ್ ಖಾತೆಗೆ ಲಾಗಿನ್ ಮಾಡಲು ಕೆಳಗಿನ ಬಟನ್ ಕ್ಲಿಕ್ ಮಾಡಿ:'
        : 'To sign in to your CivicConnect account and manage your grievances, please click below:',
      intent: 'login',
      navigation_link: {
        label: isKannada ? 'ಲಾಗಿನ್ ಮಾಡಿ' : 'LOGIN / SIGN IN',
        url: '/login',
        action: 'open_login',
      },
      suggested_actions: ['Login', 'Register', 'Track Complaint'],
    };
  }

  if (['register', 'create account', 'sign up', 'ನೋಂದಣಿ', 'ಖಾತೆ ರಚಿಸಿ'].some((k) => msgLower.includes(k))) {
    return {
      reply: isKannada
        ? 'ಹೊಸ ನಾಗರಿಕ ಖಾತೆಯನ್ನು ರಚಿಸಲು ಕೆಳಗಿನ ಬಟನ್ ಕ್ಲಿಕ್ ಮಾಡಿ:'
        : 'To create a new citizen account and track your ward services, please click below:',
      intent: 'register',
      navigation_link: {
        label: isKannada ? 'ಖಾತೆ ರಚಿಸಿ' : 'REGISTER ACCOUNT',
        url: '/register',
        action: 'open_register',
      },
      suggested_actions: ['Register', 'Login', 'Report an Issue'],
    };
  }

  // 11. Greetings
  if (['hi', 'hello', 'namaskara', 'namaste', 'good morning', 'good evening', 'hey', 'ಹಲೋ', 'ನಮಸ್ಕಾರ'].some((g) => msgLower.includes(g))) {
    return {
      reply: isKannada
        ? `ನಮಸ್ಕಾರ ${userName}! ನಾನು **ನಮ್ಮ ಸೇವಾ AI** (NAMMA SEVA AI) – ಶಿವಮೊಗ್ಗ ಮಹಾನಗರ ಪಾಲಿಕೆಯ ನಿಮ್ಮ ಬುದ್ಧಿವಂತ ನಾಗರಿಕ ಸಹಾಯಕ.\n\nನಾನು ನಿಮಗೆ ರಸ್ತೆ ಗುಂಡಿ, ಕಸ, ಬೀದಿದೀಪ ಅಥವಾ ನೀರಿನ ಸೋರಿಕೆಯ ದೂರು ದಾಖಲಿಸಲು, ದೂರಿನ ಸ್ಥಿತಿ ಪರಿಶೀಲಿಸಲು ಮತ್ತು ವಾರ್ಡ್ ಕೌನ್ಸಿಲರ್ ವಿವರಗಳನ್ನು ಪಡೆಯಲು ನೆರವಾಗಬಲ್ಲೆ.\n\nಇಂದು ನಾನು ನಿಮಗೆ ಹೇಗೆ ಸಹಾಯ ಮಾಡಲಿ?`
        : `Namaskara, ${userName}! I am **NAMMA SEVA AI** – Your Intelligent Civic Assistant for Shivamogga City Municipal Corporation.\n\nI can assist you with:\n• **Filing Civic Grievances:** Potholes, garbage accumulation, streetlights, drainage.\n• **Tracking Status:** Real-time updates with complaint reference IDs.\n• **Ward Representative Info:** Councillor Desk and assigned municipal departments.\n• **Emergency Services:** 24/7 municipal and government helplines.\n\nHow may I assist you today?`,
      intent: 'greeting',
      suggested_actions: ['Report an Issue', 'Track Complaint', 'Emergency Contacts', 'My Complaints', 'How does CivicConnect work?'],
    };
  }

  // 12. Out of scope
  if (['cricket', 'movie', 'film', 'actor', 'weather forecast', 'recipe', 'song', 'bitcoin', 'stock market', 'capital of', 'who won', 'football', 'joke', 'comedy'].some((u) => msgLower.includes(u))) {
    return {
      reply: isKannada
        ? 'ನಾನು ಶಿವಮೊಗ್ಗ ಮಹಾನಗರ ಪಾಲಿಕೆಯ ನಾಗರಿಕ ಮತ್ತು ಸಾರ್ವಜನಿಕ ಸೇವೆಗಳ ಸಹಾಯಕ (NAMMA SEVA AI). ನನ್ನ ಜ್ಞಾನವು ರಸ್ತೆಗಳು, ಕಸ ನಿರ್ವಹಣೆ, ನೀರು ಸರಬರಾಜು, ಬೀದಿದೀಪಗಳು ಮತ್ತು ಪಾಲಿಕಾ ಸೌಲಭ್ಯಗಳಿಗೆ ಸೀಮಿತವಾಗಿದೆ.\n\nನಿಮ್ಮ ಬಡಾವಣೆಯ ಸಾರ್ವಜನಿಕ ಸಮಸ್ಯೆಗಳ ಕುರಿತು ನಾನು ನಿಮಗೆ ಹೇಗೆ ಸಹಾಯ ಮಾಡಲಿ?'
        : 'I am **NAMMA SEVA AI**, specialized specifically in Shivamogga City Municipal Corporation civic services, public grievance reporting, and local municipal infrastructure.\n\nWhile I cannot assist with topics outside city administration, I would be happy to help you report a neighborhood defect, track an existing grievance, or find municipal helplines. How can I assist you with Shivamogga services?',
      intent: 'out_of_scope',
      suggested_actions: ['Report an Issue', 'Track Complaint', 'Emergency Contacts', 'How does CivicConnect work?'],
    };
  }

  // 13. Default helpful fallback
  return {
    reply: isKannada
      ? `ಧನ್ಯವಾದಗಳು. ಶಿವಮೊಗ್ಗ ನಗರದಲ್ಲಿ ನೀವು ಯಾವುದೇ ರಸ್ತೆ ಗುಂಡಿ, ಕಸದ ರಾಶಿ, ಒಡೆದ ಒಳಚರಂಡಿ, ಬೀದಿದೀಪ ಅಥವಾ ನೀರಿನ ಪೈಪ್ ಸೋರಿಕೆ ಸಮಸ್ಯೆಯನ್ನು ಗಮನಿಸಿದರೆ, ದಯವಿಟ್ಟು **'ದೂರು ದಾಖಲಿಸಿ'** ಪುಟಕ್ಕೆ ಭೇಟಿ ನೀಡಿ.\n\nನಮ್ಮ AI ತಂತ್ರಜ್ಞಾನವು ಸ್ವಯಂಚಾಲಿತವಾಗಿ ಸರಿಯಾದ ಪಾಲಿಕಾ ಇಲಾಖೆಯನ್ನು ಗುರುತಿಸಿ ಅಧಿಕಾರಿಗಳಿಗೆ ರವಾನಿಸುತ್ತದೆ. ನೀವು ಯಾವುದೇ ದೂರು ಸಂಖ್ಯೆಯನ್ನು ಟ್ರ್ಯಾಕ್ ಮಾಡಲು ಬಯಸಿದರೆ, ಕೆಳಗಿನ ಬಟನ್ ಕ್ಲಿಕ್ ಮಾಡಿ.`
      : `Thank you for contacting Namma Seva AI. In Shivamogga city, you can report potholes, garbage overflow, broken streetlights, or drainage issues directly through CivicConnect.\n\nOur AI vision engine geotags your location, identifies your municipal ward councillor, and routes the complaint to the nodal municipal department.\n\nClick below to report an issue or track an existing complaint:`,
    intent: 'general_guidance',
    navigation_link: {
      label: isKannada ? 'ದೂರು ದಾಖಲಿಸಿ' : 'REPORT AN ISSUE',
      url: '/report',
      action: 'open_report',
    },
    suggested_actions: ['Report an Issue', 'Track Complaint', 'Emergency Contacts', 'My Complaints', 'How does CivicConnect work?'],
  };
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed. Use POST.' });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      body = {};
    }
  }

  const { message, language, user_context, chat_history, history } = body || {};
  if (!message || !String(message).trim()) {
    return res.status(400).json({ error: 'Empty message received.' });
  }

  const response = generateChatResponse({
    message: String(message),
    language: language || 'en',
    user_context: user_context || {},
    chat_history: chat_history || history || [],
  });

  return res.status(200).json({
    success: true,
    ...response,
  });
}
