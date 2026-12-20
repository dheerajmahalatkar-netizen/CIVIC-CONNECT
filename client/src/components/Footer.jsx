import React from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';
import { Building2, Phone, Mail, MapPin, Shield, Heart, ExternalLink, ShieldCheck } from 'lucide-react';

export const Footer = () => {
  const { language } = useLanguage();

  return (
    <footer className="bg-gov-navy text-gray-300 pt-14 pb-8 border-t-4 border-karnataka-gold relative">
      {/* Dual Flag Accent bar */}
      <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-karnataka-red via-karnataka-gold to-karnataka-red"></div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 pb-10 border-b border-gray-700/60">
          {/* Brand & Purpose */}
          <div className="space-y-4 md:col-span-1">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gov-navy-light border border-karnataka-gold/50 flex items-center justify-center p-1.5 shadow-md">
                <img 
                  src="/emblem-ashoka.svg" 
                  alt="State Emblem" 
                  className="w-full h-full object-contain filter brightness-110" 
                />
              </div>
              <div>
                <span className="font-extrabold text-xl text-white tracking-tight">
                  Civic<span className="text-karnataka-red">Connect</span>
                </span>
                <span className="ml-1.5 bg-karnataka-gold text-gov-navy text-[10px] font-black px-1 rounded font-mono">
                  2.0
                </span>
              </div>
            </div>
            <p className="text-xs text-gray-300 leading-relaxed">
              {language === 'kn'
                ? 'ಶಿವಮೊಗ್ಗ ಮಹಾನಗರ ಪಾಲಿಕೆಗಾಗಿ ವಿನ್ಯಾಸಗೊಳಿಸಲಾದ ಎಐ ಆಧಾರಿತ ಸಾರ್ವಜನಿಕ ಕುಂದುಕೊರತೆ ಮತ್ತು ನಾಗರಿಕ ಸಮಸ್ಯೆ ನಿರ್ವಹಣಾ ವೇದಿಕೆ.'
                : 'AI-Powered Public Grievance and Civic Issue Management Platform dedicated to Shivamogga, Karnataka.'}
            </p>
            <div className="flex items-center gap-2 text-xs text-karnataka-gold font-medium">
              <MapPin className="w-3.5 h-3.5 text-karnataka-red" />
              <span>Shivamogga City Municipal Corporation</span>
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h4 className="text-sm font-bold text-white uppercase tracking-wider mb-3 flex items-center gap-1.5">
              <span className="w-1.5 h-3 bg-karnataka-red rounded-xs"></span>
              <span>{language === 'kn' ? 'ತ್ವರಿತ ಸೇವೆಗಳು' : 'Quick Services'}</span>
            </h4>
            <ul className="space-y-2 text-xs">
              <li>
                <Link to="/report" className="hover:text-karnataka-gold transition flex items-center gap-1">
                  <span>&rsaquo;</span>
                  <span>{language === 'kn' ? 'ದೂರು ಸಲ್ಲಿಸಿ' : 'Report Civic Grievance'}</span>
                </Link>
              </li>
              <li>
                <Link to="/track" className="hover:text-karnataka-gold transition flex items-center gap-1">
                  <span>&rsaquo;</span>
                  <span>{language === 'kn' ? 'ದೂರು ಸ್ಥಿತಿ ಪರಿಶೀಲಿಸಿ' : 'Track Complaint Status'}</span>
                </Link>
              </li>
              <li>
                <Link to="/dashboard" className="hover:text-karnataka-gold transition flex items-center gap-1">
                  <span>&rsaquo;</span>
                  <span>{language === 'kn' ? 'ನನ್ನ ದೂರುಗಳು (Citizen Portal)' : 'Citizen Dashboard'}</span>
                </Link>
              </li>
              <li>
                <Link to="/admin" className="hover:text-karnataka-gold transition flex items-center gap-1">
                  <span>&rsaquo;</span>
                  <span>{language === 'kn' ? 'ಸಿಡಿಒ – ಸಂಬಂಧಪಟ್ಟ ಇಲಾಖಾಧಿಕಾರಿ (CDO)' : 'CDO – Concerned Department Officer'}</span>
                </Link>
              </li>
            </ul>
          </div>

          {/* Official Karnataka Departments */}
          <div>
            <h4 className="text-sm font-bold text-white uppercase tracking-wider mb-3 flex items-center gap-1.5">
              <span className="w-1.5 h-3 bg-karnataka-gold rounded-xs"></span>
              <span>{language === 'kn' ? 'ಸಂಬಂಧಿಸಿದ ಇಲಾಖೆಗಳು' : 'Municipal Departments'}</span>
            </h4>
            <ul className="space-y-2 text-xs text-gray-300">
              <li>Public Works Dept (PWD) &bull; ರಸ್ತೆ ನಿರ್ವಹಣೆ</li>
              <li>Solid Waste Management (SWM) &bull; ಕಸ ನಿರ್ವಹಣೆ</li>
              <li>KUWSDB Underground Drainage &bull; ಒಳಚರಂಡಿ</li>
              <li>MESCOM Shivamogga &bull; ವಿದ್ಯುತ್ & ಬೀದಿದೀಪ</li>
              <li>KUWSDB Water Works &bull; ಕುಡಿಯುವ ನೀರು ಸರಬರಾಜು</li>
            </ul>
          </div>

          {/* Emergency & Municipal Helplines */}
          <div>
            <h4 className="text-sm font-bold text-white uppercase tracking-wider mb-3 flex items-center gap-1.5">
              <span className="w-1.5 h-3 bg-karnataka-red rounded-xs"></span>
              <span>{language === 'kn' ? 'ಶಿವಮೊಗ್ಗ ಸಹಾಯವಾಣಿಗಳು' : 'Emergency Helplines'}</span>
            </h4>
            <div className="space-y-2 text-xs text-gray-300">
              <div className="flex items-center gap-2">
                <Phone className="w-3.5 h-3.5 text-karnataka-gold shrink-0" />
                <span>City Control Room: 08182 - 222100</span>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="w-3.5 h-3.5 text-karnataka-gold shrink-0" />
                <span>MESCOM Helpline: 1912</span>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="w-3.5 h-3.5 text-karnataka-gold shrink-0" />
                <span>Police / Fire / Ambulance: 112</span>
              </div>
              <div className="flex items-center gap-2">
                <Mail className="w-3.5 h-3.5 text-karnataka-gold shrink-0" />
                <span>grievance@shivamoggacity.gov.in</span>
              </div>
            </div>
          </div>
        </div>

        {/* Required Government Disclaimer & Ashoka Emblem Notice */}
        <div className="py-4 border-b border-gray-700/60 text-[11px] text-gray-400 leading-relaxed text-center sm:text-left flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-karnataka-gold shrink-0" />
            <span>
              <strong>Official Notice:</strong> CivicConnect is an academic community civic technology initiative developed for Shivamogga City Municipal Corporation. The State Emblem of India is represented in accordance with State Emblem reproduction guidelines. Not an official state portal.
            </span>
          </div>
          <span className="text-[10px] bg-white/10 px-2 py-0.5 rounded text-gray-300 whitespace-nowrap">
            Karnataka IT & Civic Tech Capstone
          </span>
        </div>

        {/* Bottom Credits */}
        <div className="pt-6 flex flex-col sm:flex-row justify-between items-center text-xs text-gray-400 gap-3">
          <p>&copy; {new Date().getFullYear()} CivicConnect 2.0 &bull; Shivamogga, Karnataka, India.</p>
          <div className="flex items-center gap-4 text-[11px]">
            <span className="flex items-center gap-1 text-gray-300">
              Built with <Heart className="w-3 h-3 text-karnataka-red fill-karnataka-red" /> for Shivamogga citizens
            </span>
            <span>&bull;</span>
            <span className="text-karnataka-gold font-semibold">100-Mark Full Capstone</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
export default Footer;
