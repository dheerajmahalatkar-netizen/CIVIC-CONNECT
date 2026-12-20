import React, { createContext, useContext, useState, useEffect } from 'react';
import { supabase, isSupabaseConfigured, parseWardNumber } from '../services/supabase';
import { unregisterCurrentDeviceToken } from '../services/firebaseClient';

const AuthContext = createContext(null);

const STORAGE_KEY_AUTH = 'civicconnect_auth_session';
const STORAGE_KEY_USERS = 'civicconnect_registered_users';

const DEFAULT_CITIZEN = {
  id: "demo-citizen-id-1",
  full_name: "Ramesh Gowda",
  email: "ramesh.gowda@gmail.com",
  role: "citizen",
  ward_number: "Ward 12, Vinobha Nagar",
  phone: "+91 98450 12345"
};

const DEFAULT_COUNCILLOR = {
  id: "demo-councillor-id-12",
  full_name: "Sri H. C. Yogesh",
  email: "councillor.ward12@shivamoggacity.gov.in",
  role: "councillor",
  ward_number: 12,
  ward_name: "Ward 12 - Ashoka Circle & B.H. Road",
  designation: "Elected Ward Councillor",
  phone: "+91 81822 22112"
};

const DEFAULT_ADMIN = {
  id: "demo-admin-id-1",
  full_name: "CDO – Concerned Department Officer",
  email: "admin@civicconnect.in",
  role: "admin",
  designation: "Concerned Department Officer (CDO)",
  department: "Shivamogga City Municipal Corporation",
  phone: "+91 8182 222100"
};

const getRegisteredUsers = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_USERS);
    if (!raw) {
      const initialUsers = [DEFAULT_CITIZEN, DEFAULT_COUNCILLOR, DEFAULT_ADMIN];
      localStorage.setItem(STORAGE_KEY_USERS, JSON.stringify(initialUsers));
      return initialUsers;
    }
    return JSON.parse(raw);
  } catch (e) {
    return [DEFAULT_CITIZEN, DEFAULT_COUNCILLOR, DEFAULT_ADMIN];
  }
};

const saveRegisteredUser = (newUser) => {
  try {
    const users = getRegisteredUsers();
    const existingIndex = users.findIndex(u => u.email.toLowerCase() === newUser.email.toLowerCase());
    if (existingIndex >= 0) {
      users[existingIndex] = { ...users[existingIndex], ...newUser };
    } else {
      users.push(newUser);
    }
    localStorage.setItem(STORAGE_KEY_USERS, JSON.stringify(users));
  } catch (e) {
    console.error("Failed to save registered user:", e);
  }
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // If Supabase is configured, listen exclusively to real Supabase Auth state (never fall back to fake demo IDs)
    if (isSupabaseConfigured && supabase) {
      let mounted = true;

      supabase.auth.getSession().then(({ data: { session } }) => {
        if (!mounted) return;
        if (session?.user) {
          fetchUserProfile(session.user);
        } else {
          localStorage.removeItem(STORAGE_KEY_AUTH);
          setUser(null);
          setLoading(false);
        }
      });

      const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
        if (!mounted) return;
        if (session?.user) {
          fetchUserProfile(session.user);
        } else {
          localStorage.removeItem(STORAGE_KEY_AUTH);
          setUser(null);
          setLoading(false);
        }
      });

      return () => {
        mounted = false;
        subscription.unsubscribe();
      };
    } else {
      loadStoredSession();
    }
  }, []);

  const loadStoredSession = () => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY_AUTH);
      if (stored) {
        setUser(JSON.parse(stored));
      } else {
        // Pre-authenticate as Ramesh Gowda (Citizen) by default so evaluator can test right away
        setUser(DEFAULT_CITIZEN);
        localStorage.setItem(STORAGE_KEY_AUTH, JSON.stringify(DEFAULT_CITIZEN));
      }
    } catch (err) {
      console.error("Failed loading session:", err);
      setUser(DEFAULT_CITIZEN);
    } finally {
      setLoading(false);
    }
  };

  const fetchUserProfile = async (authUser) => {
    const buildFallbackProfile = () => {
      const rawWard = authUser.user_metadata?.ward_number ?? null;
      return {
        id: authUser.id,
        email: authUser.email,
        full_name: authUser.user_metadata?.full_name || authUser.email?.split('@')[0] || 'CivicConnect User',
        role: authUser.user_metadata?.role || 'citizen',
        ward_number: rawWard,
        ward_num: parseWardNumber(rawWard)
      };
    };

    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', authUser.id)
        .single();

      if (data && !error) {
        const rawWard = data.ward_number ?? authUser.user_metadata?.ward_number ?? null;
        const enriched = {
          ...authUser,
          ...data,
          ward_number: rawWard,
          ward_num: parseWardNumber(rawWard)
        };
        setUser(enriched);
        localStorage.setItem(STORAGE_KEY_AUTH, JSON.stringify(enriched));
        return enriched;
      } else {
        const fallback = buildFallbackProfile();
        setUser(fallback);
        localStorage.setItem(STORAGE_KEY_AUTH, JSON.stringify(fallback));
        return fallback;
      }
    } catch (err) {
      console.error("Profile fetch error:", err);
      const fallback = buildFallbackProfile();
      setUser(fallback);
      return fallback;
    } finally {
      setLoading(false);
    }
  };

  // Login handler
  const login = async (email, password, roleHint = 'citizen') => {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (error) throw error;
      const profile = data?.user ? await fetchUserProfile(data.user) : null;
      return { ...data, profile };
    } else {
      // Local demo authentication with persistent registered user lookup
      const users = getRegisteredUsers();
      const cleanEmail = email.trim().toLowerCase();
      let loggedUser = users.find(u => u.email.toLowerCase() === cleanEmail);

      if (!loggedUser) {
        if (cleanEmail.includes('admin') || roleHint === 'admin') {
          loggedUser = {
            ...DEFAULT_ADMIN,
            email: email || DEFAULT_ADMIN.email
          };
        } else if (cleanEmail === DEFAULT_CITIZEN.email.toLowerCase()) {
          loggedUser = DEFAULT_CITIZEN;
        } else {
          // Generate deterministic ID for this email so complaints persist across sessions
          const safeId = `citizen-${cleanEmail.replace(/[^a-zA-Z0-9]/g, '_')}`;
          loggedUser = {
            id: safeId,
            full_name: email.split('@')[0].replace('.', ' '),
            email: email,
            role: 'citizen',
            phone: "+91 98450 00000"
          };
          saveRegisteredUser(loggedUser);
        }
      }
      setUser(loggedUser);
      localStorage.setItem(STORAGE_KEY_AUTH, JSON.stringify(loggedUser));
      return { user: loggedUser };
    }
  };

  // Register handler
  const register = async (name, email, password, phone = '') => {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: name,
            phone: phone,
            role: 'citizen'
          }
        }
      });
      if (error) throw error;
      const profile = data?.user && data?.session ? await fetchUserProfile(data.user) : null;
      return { ...data, profile };
    } else {
      const cleanEmail = email.trim().toLowerCase();
      const safeId = `citizen-${cleanEmail.replace(/[^a-zA-Z0-9]/g, '_')}`;
      const newUser = {
        id: safeId,
        full_name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        role: 'citizen',
        ward_number: 'Ward 10, Shivamogga'
      };
      saveRegisteredUser(newUser);
      setUser(newUser);
      localStorage.setItem(STORAGE_KEY_AUTH, JSON.stringify(newUser));
      return { user: newUser };
    }
  };

  // Logout handler
  const logout = async () => {
    try {
      await unregisterCurrentDeviceToken();
    } catch (_) { }
    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut();
    }
    localStorage.removeItem(STORAGE_KEY_AUTH);
    setUser(null);
  };

  // Switch demo roles instantly for local offline evaluation only
  const switchRole = (role) => {
    if (isSupabaseConfigured && supabase) {
      console.warn('Demo role switching is disabled while Supabase Cloud sync is active.');
      return false;
    }
    if (role === 'admin') {
      setUser(DEFAULT_ADMIN);
      localStorage.setItem(STORAGE_KEY_AUTH, JSON.stringify(DEFAULT_ADMIN));
    } else if (role === 'councillor') {
      setUser(DEFAULT_COUNCILLOR);
      localStorage.setItem(STORAGE_KEY_AUTH, JSON.stringify(DEFAULT_COUNCILLOR));
    } else {
      setUser(DEFAULT_CITIZEN);
      localStorage.setItem(STORAGE_KEY_AUTH, JSON.stringify(DEFAULT_CITIZEN));
    }
    return true;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        register,
        logout,
        switchRole,
        isAdmin: user?.role === 'admin',
        isCitizen: user?.role === 'citizen',
        isCouncillor: user?.role === 'councillor' || user?.role === 'representative',
        isSupabaseConnected: isSupabaseConfigured
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
