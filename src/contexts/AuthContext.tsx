import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest, setMemoryAuthToken } from '../services/api';

export interface User {
  id: string;
  name: string;
  email: string;
  isEmailVerified: boolean;
  theme?: string;
}

export interface Business {
  id: string;
  ownerId: string;
  businessName: string;
  businessType: string;
  logo: string;
  email: string;
  phone: string;
  website: string;
  address: {
    street: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
  };
  country: string;
  currency: string;
  locale: string;
  taxSettings: {
    taxName: string;
    taxRegistrationNumber: string;
    defaultTaxRate: number;
    taxInclusive: boolean;
  };
  invoicePrefix: string;
  nextInvoiceNumber: number;
  defaultPaymentTerms: string;
  defaultNotes: string;
  defaultTerms: string;
  onboardingCompleted: boolean;
}

export interface Subscription {
  id: string;
  plan: 'free';
  status: string;
  isUnlimited?: boolean;
  monthlyInvoiceLimit: number | null;
  customerLimit: number | null;
  aiMonthlyLimit: number | null;
}

interface AuthContextValue {
  user: User | null;
  business: Business | null;
  subscription: Subscription | null;
  loading: boolean;
  refreshAuth: () => Promise<void>;
  login: (email: string, password: string) => Promise<{ user: User; business: Business | null }>;
  register: (name: string, email: string, password: string) => Promise<{ user: User; business: Business | null }>;
  loginDemo: (workspace?: 'apex' | 'northstar') => Promise<{ user: User; business: Business | null }>;
  logout: () => Promise<void>;
  setBusinessState: (b: Business | null) => void;
  setUserState: (u: User | null) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [business, setBusiness] = useState<Business | null>(null);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    document.documentElement.classList.remove('dark', 'astrion');
  }, []);

  const refreshAuth = useCallback(async () => {
    try {
      const data = await apiRequest<{ user: User | null; business: Business | null; subscription: Subscription | null }>('/auth/session');
      if (data.user) {
        setUser(data.user);
        setBusiness(data.business);
        setSubscription(data.subscription);
      } else {
        setUser(null);
        setBusiness(null);
        setSubscription(null);
      }
    } catch {
      setUser(null);
      setBusiness(null);
      setSubscription(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      apiRequest<{ user: User; business: Business | null; subscription?: Subscription | null; token: string }>('/auth/demo', {
        method: 'POST',
        body: JSON.stringify({ workspace: 'apex' }),
      })
        .then((res) => {
          setMemoryAuthToken(res.token);
          setUser(res.user);
          setBusiness(res.business);
          setSubscription(res.subscription ?? null);
          setLoading(false);
        })
        .catch(() => {
          refreshAuth();
        });
    } else {
      refreshAuth();
    }
  }, [refreshAuth]);

  const login = async (email: string, password: string) => {
    const res = await apiRequest<{ user: User; business: Business | null; subscription?: Subscription | null; token: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setMemoryAuthToken(res.token);
    setUser(res.user);
    setBusiness(res.business);
    setSubscription(res.subscription ?? null);
    return res;
  };

  const register = async (name: string, email: string, password: string) => {
    const res = await apiRequest<{ user: User; business: Business | null; subscription?: Subscription | null; token: string }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    });
    setMemoryAuthToken(res.token);
    setUser(res.user);
    setBusiness(res.business);
    setSubscription(res.subscription ?? null);
    return res;
  };

  const loginDemo = async (workspace: 'apex' | 'northstar' = 'apex') => {
    const res = await apiRequest<{ user: User; business: Business | null; subscription?: Subscription | null; token: string }>('/auth/demo', {
      method: 'POST',
      body: JSON.stringify({ workspace }),
    });
    setMemoryAuthToken(res.token);
    setUser(res.user);
    setBusiness(res.business);
    setSubscription(res.subscription ?? null);
    return res;
  };

  const logout = async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST', body: '{}' });
    } finally {
      setMemoryAuthToken(null);
      setUser(null);
      setBusiness(null);
      setSubscription(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        business,
        subscription,
        loading,
        refreshAuth,
        login,
        register,
        loginDemo,
        logout,
        setBusinessState: setBusiness,
        setUserState: setUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
