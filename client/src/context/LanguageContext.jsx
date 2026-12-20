import React, { createContext, useContext, useState, useEffect } from 'react';

const LanguageContext = createContext(null);

const STORAGE_KEY_LANG = 'civicconnect_preferred_lang_v2';

export const TRANSLATIONS = {
  en: {
    // Header & Brand
    portalTitle: "CivicConnect 2.0",
    portalSubtitle: "Karnataka Smart Civic Governance & AI Assistance Platform",
    jurisdiction: "Shivamogga City Municipal Corporation &bull; Official Digital Portal",
    disclaimerNotice: "Independent Civic Governance Platform. Designed to interface with municipal authorities.",
    switchLang: "ಕನ್ನಡ",
    currentLang: "English",
    
    // Navigation
    navHome: "Home",
    navReport: "Report an Issue",
    navTrack: "Track Complaint",
    navDashboard: "My Complaints",
    navAdmin: "CDO – Concerned Department Officer",
    navLogin: "Log In",
    navRegister: "Register",
    navLogout: "Log Out",
    
    // Hero
    heroHeadline1: "Your City.",
    heroHeadline2: "Your Voice.",
    heroHeadline3: "Better Communities.",
    heroSubtext: "Report local grievances, track field resolutions in real time, and empower municipal administration across Shivamogga with intelligent AI governance.",
    reportCta: "Report an Issue",
    trackCta: "Track Complaint",
    quickTrackPlaceholder: "Enter Ticket ID (e.g. CC-SHIV-2026-1001)",
    quickTrackBtn: "Track Ticket",
    
    // Categories
    catRoad: "Road Damage",
    catGarbage: "Garbage Overflow",
    catDrainage: "Drainage and Sewage",
    catStreetlight: "Broken Streetlights",
    catWater: "Water Leakage",
    catOther: "Other / Uncertain",
    
    // Department Directory
    deptSectionTitle: "Responsible Municipal Departments",
    deptSectionSub: "Every complaint is automatically routed to the verified jurisdictional authority under citizen charter SLAs.",
    
    // AI Assistant
    aiFloatingBtn: "Ask CivicConnect AI",
    aiTitle: "CivicConnect AI",
    aiSubtitle: "Your Smart Civic Assistance Companion",
    aiWelcome: "Namaskara! Welcome to CivicConnect AI. I can help you report civic problems, identify responsible departments, understand complaint procedures and track your existing complaints. How can I assist you today?",
    aiInputPlaceholder: "Ask a question in English or ಕನ್ನಡ...",
    aiSend: "Send",
    aiClear: "Clear Chat",
    
    // Duplicate Detection
    duplicateAlertTitle: "Potential Duplicate Issue Detected",
    duplicateAlertDesc: "An issue similar to yours may already have been reported in this area.",
    supportExistingBtn: "Endorse & Support Existing Issue",
    continueDistinctBtn: "Submit as Distinct Issue",
    
    // Common
    pending: "Pending",
    inProgress: "In Progress",
    resolved: "Resolved",
    critical: "Critical",
    high: "High",
    medium: "Medium",
    low: "Low"
  },
  kn: {
    // Header & Brand
    portalTitle: "ಸಿವಿಕ್‌ಕನೆಕ್ಟ್ ೨.೦",
    portalSubtitle: "ಕರ್ನಾಟಕ ಸ್ಮಾರ್ಟ್ ನಾಗರಿಕ ಆಡಳಿತ ಮತ್ತು ಕೃತಕ ಬುದ್ಧಿಮತ್ತೆ ನೆರವು ವೇದಿಕೆ",
    jurisdiction: "ಶಿವಮೊಗ್ಗ ಮಹಾನಗರ ಪಾಲಿಕೆ &bull; ಅಧಿಕೃತ ಡಿಜಿಟಲ್ ಪೋರ್ಟಲ್",
    disclaimerNotice: "ಸ್ವತಂತ್ರ ನಾಗರಿಕ ಆಡಳಿತ ವೇದಿಕೆ. ಪಾಲಿಕಾ ಅಧಿಕಾರಿಗಳೊಂದಿಗೆ ಸಂಯೋಜನೆಗೊಳ್ಳಲು ವಿನ್ಯಾಸಗೊಳಿಸಲಾಗಿದೆ.",
    switchLang: "English",
    currentLang: "ಕನ್ನಡ",
    
    // Navigation
    navHome: "ಮುಖಪುಟ",
    navReport: "ದೂರು ನೋಂದಾಯಿಸಿ",
    navTrack: "ದೂರು ಟ್ರ್ಯಾಕ್ ಮಾಡಿ",
    navDashboard: "ನನ್ನ ದೂರುಗಳು",
    navAdmin: "ಸಿಡಿಒ – ಸಂಬಂಧಪಟ್ಟ ಇಲಾಖಾಧಿಕಾರಿ (CDO)",
    navLogin: "ಲಾಗಿನ್",
    navRegister: "ನೋಂದಣಿ",
    navLogout: "ಲಾಗ್‌ಔಟ್",
    
    // Hero
    heroHeadline1: "ನಿಮ್ಮ ನಗರ.",
    heroHeadline2: "ನಿಮ್ಮ ಧ್ವನಿ.",
    heroHeadline3: "ಉತ್ತಮ ಸಮುದಾಯಗಳು.",
    heroSubtext: "ಸ್ಥಳೀಯ ಕುಂದುಕೊರತೆಗಳನ್ನು ವರದಿ ಮಾಡಿ, ನೈಜ ಸಮಯದಲ್ಲಿ ಪರಿಹಾರವನ್ನು ಪರಿಶೀಲಿಸಿ ಮತ್ತು ಶಿವಮೊಗ್ಗದ ಸ್ವಚ್ಛತೆಗೆ ಕೈಜೋಡಿಸಿ.",
    reportCta: "ದೂರು ಸಲ್ಲಿಸಿ",
    trackCta: "ದೂರು ಟ್ರ್ಯಾಕ್ ಮಾಡಿ",
    quickTrackPlaceholder: "ದೂರು ಸಂಖ್ಯೆ ನಮೂದಿಸಿ (ಉದಾ: CC-SHIV-2026-1001)",
    quickTrackBtn: "ಪರಿಶೀಲಿಸಿ",
    
    // Categories
    catRoad: "ರಸ್ತೆ ಹಾನಿ ಮತ್ತು ಗುಂಡಿಗಳು",
    catGarbage: "ಕಸದ ರಾಶಿ ಮತ್ತು ನೈರ್ಮಲ್ಯ",
    catDrainage: "ಒಳಚರಂಡಿ ಮತ್ತು ಬ್ಲಾಕ್",
    catStreetlight: "ಕೆಟ್ಟ ಬೀದಿದೀಪಗಳು",
    catWater: "ಕುಡಿಯುವ ನೀರಿನ ಸೋರಿಕೆ",
    catOther: "ಇತರೆ / ಅನಿಶ್ಚಿತ",
    
    // Department Directory
    deptSectionTitle: "ಜವಾಬ್ದಾರಿಯುತ ಪಾಲಿಕಾ ಇಲಾಖೆಗಳು",
    deptSectionSub: "ಪ್ರತಿಯೊಂದು ದೂರನ್ನು ನಾಗರಿಕ ಸನ್ನದಿನಡಿ ಸಂಬಂಧಪಟ್ಟ ಅಧಿಕೃತ ಇಲಾಖೆಗೆ ನೇರವಾಗಿ ರವಾನಿಸಲಾಗುತ್ತದೆ.",
    
    // AI Assistant
    aiFloatingBtn: "ಸಿವಿಕ್‌ಕನೆಕ್ಟ್ AI ಸಹಾಯ",
    aiTitle: "ಸಿವಿಕ್‌ಕನೆಕ್ಟ್ AI ಸಹಾಯಕ",
    aiSubtitle: "ನಿಮ್ಮ ಸ್ಮಾರ್ಟ್ ನಾಗರಿಕ ಸಲಹೆಗಾರ",
    aiWelcome: "ನಮಸ್ಕಾರ! ಸಿವಿಕ್‌ಕನೆಕ್ಟ್ AI ಗೆ ಸುಸ್ವಾಗತ. ನಾನು ನಿಮಗೆ ದೂರು ನೋಂದಾಯಿಸಲು, ಜವಾಬ್ದಾರಿಯುತ ಇಲಾಖೆಗಳನ್ನು ಗುರುತಿಸಲು ಮತ್ತು ನಿಮ್ಮ ದೂರುಗಳನ್ನು ಟ್ರ್ಯಾಕ್ ಮಾಡಲು ಸಹಾಯ ಮಾಡುತ್ತೇನೆ. ಇಂದು ನಾನು ನಿಮಗೆ ಹೇಗೆ ಸಹಾಯ ಮಾಡಲಿ?",
    aiInputPlaceholder: "ಕನ್ನಡ ಅಥವಾ ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿ ಪ್ರಶ್ನಿಸಿ...",
    aiSend: "ಕಳುಹಿಸಿ",
    aiClear: "ಸ್ಪಷ್ಟಪಡಿಸಿ",
    
    // Duplicate Detection
    duplicateAlertTitle: "ಹತ್ತಿರದಲ್ಲಿ ಇದೇ ರೀತಿಯ ದೂರು ಕಂಡುಬಂದಿದೆ",
    duplicateAlertDesc: "ನಿಮ್ಮ ಪ್ರದೇಶದಲ್ಲಿ ಇದೇ ರೀತಿಯ ನಾಗರಿಕ ಸಮಸ್ಯೆಯನ್ನು ಈಗಾಗಲೇ ವರದಿ ಮಾಡಿರಬಹುದು.",
    supportExistingBtn: "ಅಸ್ತಿತ್ವದಲ್ಲಿರುವ ದೂರನ್ನು ಬೆಂಬಲಿಸಿ",
    continueDistinctBtn: "ಹೊಸ ದೂರಾಗಿ ಮುಂದುವರಿಸಿ",
    
    // Common
    pending: "ಬಾಕಿ ಇದೆ",
    inProgress: "ಪ್ರಗತಿಯಲ್ಲಿದೆ",
    resolved: "ಪರಿಹರಿಸಲಾಗಿದೆ",
    critical: "ತುರ್ತು",
    high: "ಹೆಚ್ಚಿನ ಆದ್ಯತೆ",
    medium: "ಮಧ್ಯಮ",
    low: "ಕಡಿಮೆ"
  }
};

export const LanguageProvider = ({ children }) => {
  const [language, setLanguage] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_KEY_LANG) || 'en';
    } catch (_) {
      return 'en';
    }
  });

  const toggleLanguage = () => {
    const next = language === 'en' ? 'kn' : 'en';
    setLanguage(next);
    try {
      localStorage.setItem(STORAGE_KEY_LANG, next);
    } catch (_) {}
  };

  const t = (key, fallback = '') => {
    const currentDict = TRANSLATIONS[language] || TRANSLATIONS.en;
    return currentDict[key] || TRANSLATIONS.en[key] || fallback || key;
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage, toggleLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within LanguageProvider');
  }
  return context;
};
