import React, { useState, useEffect, useRef } from 'react';
import { 
  Bot, 
  X, 
  Send, 
  Sparkles, 
  HelpCircle, 
  PhoneCall, 
  FileText, 
  Languages, 
  Minimize2, 
  Maximize2,
  RefreshCw,
  ExternalLink,
  ShieldCheck,
  MapPin,
  Search,
  CheckCircle2,
  Compass,
  AlertTriangle,
  Building2,
  UserCheck
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { sendCivicChatMessage } from '../services/aiService';
import { Link, useNavigate } from 'react-router-dom';

export default function CivicAssistant() {
  const { language, setLanguage, t } = useLanguage();
  const { user } = useAuth();
  const navigate = useNavigate();
  
  const [isOpen, setIsOpen] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [inputMessage, setInputMessage] = useState('');
  const [isTyping, setIsTyping] = useState(false);

  const getWelcomeText = (lang) => {
    return lang === 'kn'
      ? "ನಮಸ್ಕಾರ! ನಮ್ಮ ಸೇವಾ AI ಗೆ ಸ್ವಾಗತ. ಶಿವಮೊಗ್ಗದ ನಾಗರಿಕ ಸೇವೆಗಳ ಕುರಿತು ನಾನು ನಿಮಗೆ ಹೇಗೆ ಸಹಾಯ ಮಾಡಬಹುದು?"
      : "Namaskara! Welcome to Namma Seva AI. How can I help you with Shivamogga civic services today?";
  };

  const getSuggestedQuestions = (lang) => {
    return lang === 'kn'
      ? ["ದೂರು ದಾಖಲಿಸಿ", "ದೂರಿನ ಸ್ಥಿತಿ ತಿಳಿಸಿ", "ತುರ್ತು ಸಹಾಯವಾಣಿಗಳು", "ನನ್ನ ದೂರುಗಳು", "CivicConnect ಹೇಗೆ ಕಾರ್ಯನಿರ್ವಹಿಸುತ್ತದೆ?"]
      : ["Report an Issue", "Track Complaint", "Emergency Contacts", "My Complaints", "How does CivicConnect work?"];
  };

  const [messages, setMessages] = useState([
    {
      id: 'welcome-init',
      sender: 'assistant',
      text: getWelcomeText(language),
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      suggestions: getSuggestedQuestions(language)
    }
  ]);

  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
    }
  }, [messages, isOpen]);

  // Update initial message when language changes if no prior conversation happened
  useEffect(() => {
    if (messages.length === 1 && messages[0].id.startsWith('welcome')) {
      setMessages([
        {
          id: `welcome-${language}`,
          sender: 'assistant',
          text: getWelcomeText(language),
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          suggestions: getSuggestedQuestions(language)
        }
      ]);
    }
  }, [language]);

  const renderFormattedText = (text) => {
    if (!text) return null;
    const parts = String(text).split(/(\*\*[^*]+\*\*)/g);
    return parts.map((part, idx) => {
      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
        return <strong key={idx} className="font-bold">{part.slice(2, -2)}</strong>;
      }
      return <React.Fragment key={idx}>{part}</React.Fragment>;
    });
  };

  const handleSendMessage = async (textToSend = null) => {
    const text = (textToSend || inputMessage).trim();
    if (!text || isTyping) return;

    const userMsgId = `user-${Date.now()}`;
    const userMsg = {
      id: userMsgId,
      sender: 'user',
      text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages(prev => [...prev, userMsg]);
    setInputMessage('');
    setIsTyping(true);

    try {
      const history = messages.slice(-6).map(m => ({
        role: m.sender === 'user' ? 'user' : 'assistant',
        content: m.text
      }));

      const userContext = {
        role: user?.role || 'anonymous',
        userName: user?.full_name || (language === 'kn' ? 'ನಾಗರಿಕ' : 'Citizen'),
        isLoggedIn: !!user
      };

      const result = await sendCivicChatMessage(text, language, userContext, history);
      const replyText = (result?.reply && String(result.reply).trim())
        ? result.reply
        : (language === 'kn'
            ? "ನಾನು ನಿಮ್ಮ ದೂರನ್ನು ದಾಖಲಿಸಲು ಅಥವಾ ಟ್ರ್ಯಾಕ್ ಮಾಡಲು ಸಹಾಯ ಮಾಡಬಲ್ಲೆ. ಕೆಳಗಿನ ಆಯ್ಕೆಗಳನ್ನು ಬಳಸಿ."
            : "I can help you report a civic issue, track complaints, or find municipal helplines. Please use the quick actions below.");

      const aiMsg = {
        id: `assistant-${Date.now()}`,
        sender: 'assistant',
        text: replyText,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        suggestions: result?.suggested_actions || [],
        department: result?.department,
        ticketReference: result?.ticket_reference,
        navigationLink: result?.navigation_link || null,
        emergencyContacts: result?.emergency_contacts || null
      };

      setMessages(prev => [...prev, aiMsg]);
    } catch (err) {
      console.error("Chat error:", err);
      const fallbackMsg = {
        id: `assistant-${Date.now()}`,
        sender: 'assistant',
        text: language === 'kn'
          ? "ಕ್ಷಮಿಸಿ, ಸಂದೇಶ ಪ್ರಕ್ರಿಯೆಗೊಳಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ನೇರವಾಗಿ 'ದೂರು ದಾಖಲಿಸಿ' ಪುಟಕ್ಕೆ ಭೇಟಿ ನೀಡಿ ಅಥವಾ ಸಹಾಯವಾಣಿ 08182-222100 ಗೆ ಕರೆ ಮಾಡಿ."
          : "Sorry, I encountered an issue. You can submit your grievance directly via 'Report Issue' or contact the control room at 08182-222100.",
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        navigationLink: {
          label: language === 'kn' ? "ದೂರು ದಾಖಲಿಸಿ" : "REPORT AN ISSUE",
          url: "/report"
        }
      };
      setMessages(prev => [...prev, fallbackMsg]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleClearChat = () => {
    setMessages([
      {
        id: `welcome-${Date.now()}`,
        sender: 'assistant',
        text: getWelcomeText(language),
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        suggestions: getSuggestedQuestions(language)
      }
    ]);
  };

  const handleNavigate = (url) => {
    if (!url) return;
    if (url.startsWith('tel:')) {
      window.location.href = url;
    } else {
      setIsOpen(false);
      navigate(url);
    }
  };

  return (
    <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-50 flex flex-col items-end font-sans">
      {/* Floating Trigger Button */}
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          className="group relative flex items-center gap-3 bg-gradient-to-r from-gov-navy to-gov-navyLight text-white px-4 py-3 sm:px-5 sm:py-3.5 rounded-full shadow-2xl hover:shadow-karnataka-red/30 hover:scale-105 active:scale-95 transition-all duration-300 border-2 border-karnataka-gold/80"
          aria-label="Open Namma Seva AI Assistant"
        >
          {/* Karnataka Pulse Beacon */}
          <span className="relative flex h-3.5 w-3.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-karnataka-red opacity-80"></span>
            <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-karnataka-gold"></span>
          </span>

          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-gov-navyLight/90 border border-karnataka-gold/60 flex items-center justify-center p-1 shadow">
              <Bot className="w-5 h-5 text-karnataka-gold animate-bounce" />
            </div>
            <div className="text-left">
              <div className="text-xs font-black tracking-wider uppercase text-karnataka-gold flex items-center gap-1.5">
                <span>NAMMA SEVA AI</span>
                <span className="bg-karnataka-red text-[9px] font-black px-1.5 py-0.2 rounded text-white shadow-xs">
                  2.0
                </span>
              </div>
              <div className="text-[11px] text-gray-200 font-medium">
                {language === 'kn' ? 'ನಿಮ್ಮ ನಾಗರಿಕ ಸಹಾಯಕ' : 'Your Intelligent Civic Assistant'}
              </div>
            </div>
          </div>
        </button>
      )}

      {/* Chat Window */}
      {isOpen && (
        <div 
          className={`bg-white rounded-3xl shadow-2xl border-2 border-gov-navy/20 flex flex-col overflow-hidden transition-all duration-300 ease-in-out ${
            minimized 
              ? 'w-72 sm:w-80 h-16' 
              : 'w-[calc(100vw-2rem)] sm:w-[420px] h-[590px] max-h-[85vh]'
          }`}
        >
          {/* Header */}
          <div className="bg-gov-navy text-white p-3.5 sm:p-4 flex items-center justify-between border-b-2 border-karnataka-gold relative">
            {/* Dual color accent ribbon */}
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-karnataka-red via-karnataka-gold to-karnataka-red"></div>

            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-white/10 border border-karnataka-gold/50 flex items-center justify-center p-1.5 shadow-inner">
                <img 
                  src="/karnataka-emblem.png" 
                  alt="State Emblem" 
                  className="w-full h-full object-contain filter brightness-110 drop-shadow-xs" 
                />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <h3 className="font-black text-sm text-white tracking-wide">
                    NAMMA SEVA AI
                  </h3>
                  <span className="bg-karnataka-gold text-gov-navy text-[9px] font-black px-1.5 py-0.5 rounded uppercase font-mono">
                    CMC
                  </span>
                </div>
                <p className="text-[11px] text-gray-300 font-medium">
                  {language === 'kn' ? 'ನಿಮ್ಮ ಬುದ್ಧಿವಂತ ನಾಗರಿಕ ಸಹಾಯಕ' : 'Your Intelligent Civic Assistant'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              {/* Bilingual Language Switcher (English | ಕನ್ನಡ) */}
              <div className="bg-white/10 p-0.5 rounded-xl flex items-center border border-white/20 text-[10px] font-bold">
                <button
                  type="button"
                  onClick={() => setLanguage('en')}
                  className={`px-2 py-1 rounded-lg transition-all ${
                    language === 'en'
                      ? 'bg-karnataka-gold text-gov-navy shadow-sm'
                      : 'text-gray-300 hover:text-white'
                  }`}
                  title="Switch to English"
                >
                  EN
                </button>
                <button
                  type="button"
                  onClick={() => setLanguage('kn')}
                  className={`px-2 py-1 rounded-lg transition-all ${
                    language === 'kn'
                      ? 'bg-karnataka-gold text-gov-navy shadow-sm'
                      : 'text-gray-300 hover:text-white'
                  }`}
                  title="ಕನ್ನಡಕ್ಕೆ ಬದಲಿಸಿ"
                >
                  ಕನ್ನಡ
                </button>
              </div>

              <button
                onClick={() => setMinimized(!minimized)}
                className="p-1.5 hover:bg-white/10 rounded-lg text-gray-300 hover:text-white transition-colors"
                title={minimized ? "Expand" : "Minimize"}
                aria-label={minimized ? "Expand chat" : "Minimize chat"}
              >
                {minimized ? <Maximize2 className="w-4 h-4" /> : <Minimize2 className="w-4 h-4" />}
              </button>

              <button
                onClick={() => setIsOpen(false)}
                className="p-1.5 hover:bg-white/10 rounded-lg text-gray-300 hover:text-white transition-colors"
                title="Close"
                aria-label="Close chat"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {!minimized && (
            <>
              {/* Sub-Header: Live Status & Navigation Dock */}
              <div className="bg-gray-50 px-3 py-2 border-b border-gray-200 flex items-center justify-between text-[11px] text-gray-600">
                <div className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                  <span className="font-bold text-gov-navy text-[11px]">
                    Shivamogga CMC 24/7 AI
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <button 
                    onClick={handleClearChat}
                    className="hover:text-karnataka-red transition-colors flex items-center gap-1 text-[11px] text-gray-500"
                    title="Clear chat history"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>{language === 'kn' ? 'ತೆರವು' : 'Clear'}</span>
                  </button>
                </div>
              </div>

              {/* Messages Body */}
              <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-3.5 bg-gradient-to-b from-gray-50/60 to-white">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[88%] rounded-2xl p-3.5 text-xs leading-relaxed shadow-sm ${
                        msg.sender === 'user'
                          ? 'bg-gov-navy text-white rounded-tr-none'
                          : 'bg-white border border-gray-200 text-gov-navy rounded-tl-none'
                      }`}
                    >
                      {msg.sender === 'assistant' && (
                        <div className="flex items-center gap-1.5 mb-1.5 pb-1 border-b border-gray-100 text-[10px] text-gov-navy font-black uppercase tracking-wider">
                          <Sparkles className="w-3.5 h-3.5 text-karnataka-gold shrink-0" />
                          <span>NAMMA SEVA AI</span>
                          {msg.department && (
                            <span className="text-gray-400 font-normal">| {msg.department}</span>
                          )}
                        </div>
                      )}
                      
                      <div className="whitespace-pre-line text-xs font-normal">
                        {renderFormattedText(msg.text)}
                      </div>

                      {/* Direct Clickable Navigation Button (Primary Action) */}
                      {msg.navigationLink && (
                        <div className="mt-3 pt-2.5 border-t border-gray-100 flex flex-col gap-1.5">
                          {msg.navigationLink.url?.startsWith('tel:') ? (
                            <a
                              href={msg.navigationLink.url}
                              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs shadow-md transition hover:scale-[1.02] border border-emerald-500"
                            >
                              <PhoneCall className="w-4 h-4 text-emerald-100" />
                              <span>{msg.navigationLink.label}</span>
                            </a>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleNavigate(msg.navigationLink.url)}
                              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-gov-navy to-gov-navyLight hover:brightness-110 text-white font-black text-xs shadow-md transition hover:scale-[1.02] border-2 border-karnataka-gold/80"
                            >
                              <Sparkles className="w-3.5 h-3.5 text-karnataka-gold" />
                              <span className="uppercase tracking-wider">{msg.navigationLink.label}</span>
                              <span className="text-karnataka-gold font-bold">&rarr;</span>
                            </button>
                          )}
                        </div>
                      )}

                      {/* Emergency Contacts Directory */}
                      {msg.emergencyContacts && msg.emergencyContacts.length > 0 && (
                        <div className="mt-3 pt-2.5 border-t border-gray-100 space-y-1.5">
                          <p className="text-[10px] font-black uppercase text-karnataka-red tracking-wider">
                            Verified Emergency Helplines (Click to Call):
                          </p>
                          <div className="grid grid-cols-1 gap-1.5">
                            {msg.emergencyContacts.map((contact, cIdx) => (
                              <a
                                key={cIdx}
                                href={`tel:${contact.number}`}
                                className="flex items-center justify-between p-2 rounded-xl bg-gray-50 hover:bg-emerald-50 border border-gray-200 hover:border-emerald-300 transition text-[11px]"
                              >
                                <div>
                                  <span className="font-bold text-gov-navy block">{contact.name}</span>
                                  <span className="text-[10px] text-gray-500">{contact.desc}</span>
                                </div>
                                <span className="font-mono font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded flex items-center gap-1 shrink-0">
                                  <PhoneCall className="w-3 h-3" />
                                  <span>{contact.number}</span>
                                </span>
                              </a>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Ticket quick track link */}
                      {msg.ticketReference && (
                        <div className="mt-2.5 pt-2 border-t border-gray-100 flex items-center justify-between">
                          <span className="font-mono font-bold text-karnataka-red text-[11px]">
                            {msg.ticketReference}
                          </span>
                          <button
                            onClick={() => handleNavigate(`/track?ref=${msg.ticketReference}`)}
                            className="text-[11px] font-bold text-gov-navy hover:underline flex items-center gap-1"
                          >
                            <span>{language === 'kn' ? 'ಸ್ಥಿತಿ ನೋಡಿ' : 'Track Status'}</span>
                            <ExternalLink className="w-3 h-3 text-karnataka-gold" />
                          </button>
                        </div>
                      )}

                      <div
                        className={`text-[9px] mt-1.5 text-right font-mono ${
                          msg.sender === 'user' ? 'text-gray-300' : 'text-gray-400'
                        }`}
                      >
                        {msg.timestamp}
                      </div>
                    </div>

                    {/* Quick Suggestion Chips */}
                    {msg.suggestions && msg.suggestions.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-2 max-w-[95%]">
                        {msg.suggestions.map((suggestion, sIdx) => (
                          <button
                            key={sIdx}
                            type="button"
                            onClick={() => handleSendMessage(suggestion)}
                            className="text-[11px] bg-white hover:bg-amber-50 text-gov-navy hover:text-karnataka-red border border-gray-300 hover:border-karnataka-gold rounded-full px-3 py-1 font-semibold transition-all text-left shadow-sm"
                          >
                            + {suggestion}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}

                {isTyping && (
                  <div className="flex items-center gap-2 text-gray-500 text-xs bg-white p-2.5 rounded-xl border border-gray-200 w-fit shadow-xs">
                    <div className="flex gap-1">
                      <span className="w-1.5 h-1.5 bg-gov-navy rounded-full animate-bounce"></span>
                      <span className="w-1.5 h-1.5 bg-gov-navy rounded-full animate-bounce [animation-delay:0.2s]"></span>
                      <span className="w-1.5 h-1.5 bg-gov-navy rounded-full animate-bounce [animation-delay:0.4s]"></span>
                    </div>
                    <span className="text-[11px] font-bold text-gov-navy">
                      {language === 'kn' ? 'ಉತ್ತರ ಸಿದ್ಧಪಡಿಸಲಾಗುತ್ತಿದೆ...' : 'Namma Seva AI is thinking...'}
                    </span>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>

              {/* Quick Navigation Action Dock (One-Click Routing) */}
              <div className="px-3 py-1.5 bg-gray-100 border-t border-gray-200 flex items-center gap-1.5 overflow-x-auto text-[10px] font-bold text-gray-700 scrollbar-none">
                <button
                  type="button"
                  onClick={() => handleNavigate('/report')}
                  className="px-2.5 py-1 rounded-lg bg-white hover:bg-karnataka-red hover:text-white border border-gray-300 hover:border-karnataka-red transition shrink-0 flex items-center gap-1 shadow-sm"
                >
                  <span>+</span>
                  <span>{language === 'kn' ? 'ದೂರು ದಾಖಲಿಸಿ' : 'Report Issue'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleNavigate('/track')}
                  className="px-2.5 py-1 rounded-lg bg-white hover:bg-gov-navy hover:text-white border border-gray-300 hover:border-gov-navy transition shrink-0 flex items-center gap-1 shadow-2xs"
                >
                  <Search className="w-2.5 h-2.5" />
                  <span>{language === 'kn' ? 'ಸ್ಥಿತಿ ಪರಿಶೀಲನೆ' : 'Track Status'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleNavigate('/dashboard')}
                  className="px-2.5 py-1 rounded-lg bg-white hover:bg-gov-navy hover:text-white border border-gray-300 hover:border-gov-navy transition shrink-0 flex items-center gap-1 shadow-2xs"
                >
                  <FileText className="w-2.5 h-2.5" />
                  <span>{language === 'kn' ? 'ನನ್ನ ದೂರುಗಳು' : 'My Complaints'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleNavigate('/councillor')}
                  className="px-2.5 py-1 rounded-lg bg-white hover:bg-amber-600 hover:text-white border border-gray-300 hover:border-amber-600 transition shrink-0 flex items-center gap-1 shadow-2xs"
                >
                  <UserCheck className="w-2.5 h-2.5" />
                  <span>{language === 'kn' ? 'ಕೌನ್ಸಿಲರ್ ಡೆಸ್ಕ್' : 'Councillor Desk'}</span>
                </button>
              </div>

              {/* Message Input Footer */}
              <div className="p-3 bg-white border-t border-gray-200">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSendMessage();
                  }}
                  className="flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={inputMessage}
                    onChange={(e) => setInputMessage(e.target.value)}
                    placeholder={
                      language === 'kn'
                        ? 'ನಿಮ್ಮ ಪ್ರಶ್ನೆಯನ್ನು ಇಲ್ಲಿ ಟೈಪ್ ಮಾಡಿ...'
                        : 'Ask about complaints, departments, or helplines...'
                    }
                    className="flex-1 bg-gray-50 border border-gray-300 rounded-xl px-3.5 py-2.5 text-xs text-gov-navy focus:outline-none focus:ring-2 focus:ring-gov-navy/20 focus:border-gov-navy font-medium"
                  />
                  <button
                    type="submit"
                    disabled={!inputMessage.trim() || isTyping}
                    className="bg-gov-navy hover:bg-gov-navyLight disabled:opacity-40 text-white p-2.5 rounded-xl transition-all shadow-md shrink-0 border border-karnataka-gold/60"
                    aria-label="Send message"
                  >
                    <Send className="w-4 h-4 text-karnataka-gold" />
                  </button>
                </form>

                <div className="mt-1.5 flex items-center justify-between text-[10px] text-gray-500 px-1 font-mono">
                  <span>
                    {language === 'kn' ? 'ಶಿವಮೊಗ್ಗ ಮಹಾನಗರ ಪಾಲಿಕೆ' : 'Shivamogga CMC Namma Seva'}
                  </span>
                  <span className="text-gray-400">Shiv-CMC AI 2.0</span>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
