import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import type {
  AnnouncementConfig,
  AppNotification,
  BloodBank,
  BloodRequest,
  DonorProfile,
  PublicStats,
  UserSession,
} from '../types/blood.ts';
import { TRANSLATIONS, type Language } from '../i18n/translations.ts';

export type PageId =
  | 'home'
  | 'find'
  | 'banks'
  | 'bank-detail'
  | 'donate'
  | 'requests'
  | 'request-detail'
  | 'tools'
  | 'events'
  | 'guide'
  | 'leaderboard'
  | 'donor-dashboard'
  | 'bank-dashboard'
  | 'super-admin'
  | 'about'
  | 'contact'
  | 'privacy'
  | 'terms'
  | 'not-found';

export interface ToastMessage {
  id: number;
  type: 'success' | 'error' | 'info';
  message: string;
}

interface AppContextValue {
  page: PageId;
  pageParamId: number | null;
  selectedBloodGroupFilter: string;
  setSelectedBloodGroupFilter: (bg: string) => void;
  navigate: (page: PageId, paramId?: number | null) => void;
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string) => string;
  darkMode: boolean;
  toggleDarkMode: () => void;
  token: string | null;
  user: UserSession | null;
  donor: DonorProfile | null;
  authModalOpen: boolean;
  setAuthModalOpen: (open: boolean) => void;
  emergencyModalOpen: boolean;
  setEmergencyModalOpen: (open: boolean) => void;
  loginWithToken: (token: string, user: UserSession) => Promise<void>;
  logout: () => void;
  refreshMe: () => Promise<void>;
  apiFetch: <T = any>(url: string, options?: RequestInit) => Promise<T>;
  toasts: ToastMessage[];
  addToast: (type: ToastMessage['type'], message: string) => void;
  dismissToast: (id: number) => void;
  stats: PublicStats | null;
  announcement: AnnouncementConfig;
  banks: BloodBank[];
  requests: BloodRequest[];
  notifications: AppNotification[];
  refreshPublicData: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
  loadingInitial: boolean;
}

const AppContext = createContext<AppContextValue | null>(null);

const VALID_PAGES: PageId[] = [
  'home',
  'find',
  'banks',
  'bank-detail',
  'donate',
  'requests',
  'request-detail',
  'tools',
  'events',
  'guide',
  'leaderboard',
  'donor-dashboard',
  'bank-dashboard',
  'super-admin',
  'about',
  'contact',
  'privacy',
  'terms',
  'not-found',
];

function parseInitialRoute(): { page: PageId; paramId: number | null } {
  const params = new URLSearchParams(window.location.search);
  const p = params.get('page') as PageId | null;
  const idRaw = params.get('id');
  const idNum = idRaw ? Number(idRaw) : null;
  if (!p) return { page: 'home', paramId: null };
  if (VALID_PAGES.includes(p)) {
    return { page: p, paramId: idNum && !Number.isNaN(idNum) ? idNum : null };
  }
  return { page: 'not-found', paramId: null };
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const initialRoute = parseInitialRoute();
  const [page, setPage] = useState<PageId>(initialRoute.page);
  const [pageParamId, setPageParamId] = useState<number | null>(initialRoute.paramId);
  const [selectedBloodGroupFilter, setSelectedBloodGroupFilter] = useState<string>('ALL');
  const [language, setLanguage] = useState<Language>('en');
  const [darkMode, setDarkMode] = useState<boolean>(false);

  // Auth token kept strictly in JS/React memory
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserSession | null>(null);
  const [donor, setDonor] = useState<DonorProfile | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [emergencyModalOpen, setEmergencyModalOpen] = useState(false);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [stats, setStats] = useState<PublicStats | null>(null);
  const [announcement, setAnnouncement] = useState<AnnouncementConfig>({ enabled: false, text: '' });
  const [banks, setBanks] = useState<BloodBank[]>([]);
  const [requests, setRequests] = useState<BloodRequest[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [loadingInitial, setLoadingInitial] = useState(true);

  const addToast = useCallback((type: ToastMessage['type'], message: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const toggleDarkMode = useCallback(() => {
    setDarkMode((prev) => {
      const next = !prev;
      if (next) {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
      return next;
    });
  }, []);

  const t = useCallback(
    (key: string) => {
      return TRANSLATIONS[language][key] || TRANSLATIONS.en[key] || key;
    },
    [language],
  );

  const apiFetch = useCallback(
    async <T = any>(url: string, options: RequestInit = {}): Promise<T> => {
      const headers = new Headers(options.headers || {});
      if (!headers.has('Content-Type') && options.body) {
        headers.set('Content-Type', 'application/json');
      }
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }
      const res = await fetch(url, { ...options, headers });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `Request failed (${res.status})`);
      }
      return data as T;
    },
    [token],
  );

  const refreshPublicData = useCallback(async () => {
    try {
      const headers: Record<string, string> = {};
      if (token) headers.Authorization = `Bearer ${token}`;

      const [statsRes, annRes, banksRes, reqRes] = await Promise.all([
        fetch('/api/stats').then((r) => r.json()),
        fetch('/api/announcement').then((r) => r.json()),
        fetch('/api/banks').then((r) => r.json()),
        fetch('/api/requests', { headers }).then((r) => r.json()),
      ]);
      if (statsRes && !statsRes.error) setStats(statsRes);
      if (annRes && !annRes.error) setAnnouncement(annRes);
      if (Array.isArray(banksRes)) setBanks(banksRes);
      if (Array.isArray(reqRes)) setRequests(reqRes);
    } catch (err) {
      console.error('Failed to load network data:', err);
    } finally {
      setLoadingInitial(false);
    }
  }, [token]);

  const refreshNotifications = useCallback(async () => {
    if (!token) {
      setNotifications([]);
      return;
    }
    try {
      const list = await apiFetch<AppNotification[]>('/api/notifications');
      setNotifications(list);
    } catch {
      // silent
    }
  }, [token, apiFetch]);

  const refreshMe = useCallback(async () => {
    if (!token) {
      setUser(null);
      setDonor(null);
      return;
    }
    try {
      const data = await apiFetch<{ user: UserSession; donor: DonorProfile | null }>('/api/auth/me');
      setUser(data.user);
      setDonor(data.donor);
    } catch {
      setToken(null);
      setUser(null);
      setDonor(null);
    }
  }, [token, apiFetch]);

  const loginWithToken = useCallback(async (newToken: string, newUser: UserSession) => {
    setToken(newToken);
    setUser(newUser);
    try {
      const meRes = await fetch('/api/auth/me', {
        headers: { Authorization: `Bearer ${newToken}` },
      }).then((r) => r.json());
      if (meRes.donor) setDonor(meRes.donor);
      const notifRes = await fetch('/api/notifications', {
        headers: { Authorization: `Bearer ${newToken}` },
      }).then((r) => r.json());
      if (Array.isArray(notifRes)) setNotifications(notifRes);
    } catch {
      // ignore
    }
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    setDonor(null);
    setNotifications([]);
    setPage('home');
    window.history.replaceState(null, '', window.location.pathname);
    addToast('info', 'Signed out cleanly.');
  }, [addToast]);

  const navigate = useCallback((nextPage: PageId, paramId: number | null = null) => {
    setPage(nextPage);
    setPageParamId(paramId);
    const params = new URLSearchParams();
    if (nextPage !== 'home') params.set('page', nextPage);
    if (paramId !== null && paramId !== undefined) params.set('id', String(paramId));
    const query = params.toString();
    const nextUrl = query ? `${window.location.pathname}?${query}` : window.location.pathname;
    window.history.pushState(null, '', nextUrl);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPopState = () => {
      const parsed = parseInitialRoute();
      setPage(parsed.page);
      setPageParamId(parsed.paramId);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    refreshPublicData();
  }, [refreshPublicData]);

  useEffect(() => {
    refreshNotifications();
  }, [refreshNotifications]);

  // Dynamic SEO title & OpenGraph description per route
  useEffect(() => {
    const titles: Record<PageId, string> = {
      home: 'VitalDrop – Every Drop Saves a Life | Blood Bank Network',
      find: 'Find Blood Stock Near You – VitalDrop Blood Bank Network',
      banks: 'Verified Blood Banks Directory – VitalDrop',
      'bank-detail': 'Blood Bank Inventory & Hours – VitalDrop',
      donate: 'Become a Blood Donor – VitalDrop Blood Bank Network',
      requests: 'Urgent & Emergency Blood Requests – VitalDrop',
      'request-detail': 'Blood Request Details & Donor Match – VitalDrop',
      tools: 'Blood Compatibility & Eligibility Quiz – VitalDrop',
      events: 'Upcoming Blood Donation Camps & Events – VitalDrop',
      guide: 'Donation Process Guide, FAQ & Myths – VitalDrop',
      leaderboard: 'Community Top Donors Leaderboard – VitalDrop',
      'donor-dashboard': 'Donor Dashboard & Certificates – VitalDrop',
      'bank-dashboard': 'Blood Bank Admin Dashboard – VitalDrop',
      'super-admin': 'Network Super Admin Console – VitalDrop',
      about: 'About VitalDrop Blood Bank Network',
      contact: 'Contact Support & Partnerships – VitalDrop',
      privacy: 'Privacy Policy – VitalDrop',
      terms: 'Terms of Service – VitalDrop',
      'not-found': 'Page Not Found – VitalDrop',
    };
    const nextTitle = titles[page] || titles.home;
    document.title = nextTitle;
    const ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle) ogTitle.setAttribute('content', nextTitle);
  }, [page]);

  return (
    <AppContext.Provider
      value={{
        page,
        pageParamId,
        selectedBloodGroupFilter,
        setSelectedBloodGroupFilter,
        navigate,
        language,
        setLanguage,
        t,
        darkMode,
        toggleDarkMode,
        token,
        user,
        donor,
        authModalOpen,
        setAuthModalOpen,
        emergencyModalOpen,
        setEmergencyModalOpen,
        loginWithToken,
        logout,
        refreshMe,
        apiFetch,
        toasts,
        addToast,
        dismissToast,
        stats,
        announcement,
        banks,
        requests,
        notifications,
        refreshPublicData,
        refreshNotifications,
        loadingInitial,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
