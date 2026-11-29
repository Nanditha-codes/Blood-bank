import React, { useState } from 'react';
import {
  Bell,
  Droplet,
  Home,
  Search,
  Siren,
  HeartHandshake,
  User,
  Menu,
  X,
  Sun,
  Moon,
  LogOut,
  Shield,
  Building2,
  Award,
  BookOpen,
  CalendarDays,
  ChevronDown,
} from 'lucide-react';
import { useApp, type PageId } from '../context/AppContext.tsx';

export function NavbarAndShell({ children }: { children: React.ReactNode }) {
  const {
    page,
    navigate,
    language,
    setLanguage,
    t,
    darkMode,
    toggleDarkMode,
    user,
    logout,
    setAuthModalOpen,
    announcement,
    notifications,
    apiFetch,
    refreshNotifications,
    toasts,
    dismissToast,
  } = useApp();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const markAllRead = async () => {
    try {
      await apiFetch('/api/notifications/read-all', { method: 'POST' });
      await refreshNotifications();
    } catch {
      // ignore
    }
  };

  const navLinks: { id: PageId; label: string }[] = [
    { id: 'find', label: t('navFind') },
    { id: 'requests', label: t('navRequests') },
    { id: 'donate', label: t('navDonate') },
    { id: 'tools', label: t('navTools') },
    { id: 'events', label: t('navEvents') },
  ];

  const dashboardTarget: PageId =
    user?.role === 'super_admin'
      ? 'super-admin'
      : user?.role === 'bank_admin'
        ? 'bank-dashboard'
        : 'donor-dashboard';

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAFA] text-[#222222] dark:bg-slate-950 dark:text-slate-100 transition-colors duration-200">
      {/* Announcement Banner (only when enabled by Super Admin) */}
      {announcement.enabled && announcement.text && (
        <div className="bg-[#9A0007] text-white text-xs sm:text-sm py-2 px-4 text-center font-medium">
          <div className="max-w-7xl mx-auto flex items-center justify-center gap-2">
            <Siren className="w-4 h-4 shrink-0" />
            <span className="truncate sm:whitespace-normal">{announcement.text}</span>
          </div>
        </div>
      )}

      {/* Sticky Top Navbar */}
      <header className="sticky top-0 z-40 h-14 sm:h-16 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4 sm:gap-8">
          {/* Zone 1: Brand Logo */}
          <button
            type="button"
            onClick={() => navigate('home')}
            className="flex items-center gap-2 text-left whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D32F2F] rounded-lg px-1 py-1"
          >
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-[#D32F2F] text-white">
              <Droplet className="w-4 h-4 fill-current" />
            </span>
            <span className="font-display font-bold text-lg tracking-tight text-[#222222] dark:text-white">
              {t('brand')}
            </span>
          </button>

          {/* Zone 2: Desktop Single-line Navigation */}
          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            {navLinks.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  page === item.id
                    ? 'border-[#D32F2F] text-[#D32F2F] font-semibold'
                    : 'border-transparent hover:text-[#222222] dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Compact Utility & Account Cluster */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Language Switcher */}
            <button
              type="button"
              onClick={() => setLanguage(language === 'en' ? 'hi' : 'en')}
              className="min-h-[40px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 transition-colors"
              aria-label="Switch language"
            >
              {language === 'en' ? 'हिं / EN' : 'EN / हिं'}
            </button>

            {/* Dark Mode Toggle */}
            <button
              type="button"
              onClick={toggleDarkMode}
              className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Notifications Bell */}
            {user && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen(!notifOpen);
                    setProfileMenuOpen(false);
                  }}
                  className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 relative transition-colors"
                  aria-label="Notifications"
                >
                  <Bell className="w-4 h-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#D32F2F] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl p-3 z-50">
                    <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
                      <span className="text-sm font-semibold">Notifications</span>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={markAllRead}
                          className="text-xs font-medium text-[#D32F2F] hover:underline"
                        >
                          Mark all read
                        </button>
                      )}
                    </div>
                    <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                      {notifications.length === 0 ? (
                        <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                          No notifications yet.
                        </p>
                      ) : (
                        notifications.map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => {
                              setNotifOpen(false);
                              navigate((n.linkPage as PageId) || 'home');
                            }}
                            className={`w-full text-left py-2.5 px-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors ${
                              !n.read ? 'bg-[#FDECEA]/60 dark:bg-red-950/20' : ''
                            }`}
                          >
                            <div className="text-xs font-semibold text-[#222222] dark:text-slate-100">
                              {n.title}
                            </div>
                            <div className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 line-clamp-2">
                              {n.body}
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Auth / Profile Menu */}
            {user ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setProfileMenuOpen(!profileMenuOpen);
                    setNotifOpen(false);
                  }}
                  className="min-h-[40px] px-3 rounded-lg bg-[#D32F2F] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 hover:bg-[#9A0007] transition-colors whitespace-nowrap shrink-0"
                >
                  <User className="w-4 h-4 shrink-0" />
                  <span className="hidden sm:inline max-w-[110px] truncate">{user.name.split(' ')[0]}</span>
                  <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                </button>
                {profileMenuOpen && (
                  <div className="absolute right-0 mt-2 w-56 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl p-2 z-50">
                    <div className="px-3 py-2 border-b border-slate-100 dark:border-slate-800">
                      <div className="text-sm font-semibold truncate">{user.name}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 capitalize">
                        {user.role.replace('_', ' ')}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        navigate(dashboardTarget);
                      }}
                      className="w-full text-left px-3 py-2 text-sm rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 mt-1"
                    >
                      <Shield className="w-4 h-4 text-[#D32F2F]" />
                      <span>{t('navDashboard')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        navigate('banks');
                      }}
                      className="w-full text-left px-3 py-2 text-sm rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2"
                    >
                      <Building2 className="w-4 h-4 text-slate-500" />
                      <span>{t('navBanks')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        navigate('leaderboard');
                      }}
                      className="w-full text-left px-3 py-2 text-sm rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2"
                    >
                      <Award className="w-4 h-4 text-slate-500" />
                      <span>{t('navLeaderboard')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        logout();
                      }}
                      className="w-full text-left px-3 py-2 text-sm rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 text-[#D32F2F] flex items-center gap-2 mt-1 border-t border-slate-100 dark:border-slate-800"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>{t('signOut')}</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="min-h-[40px] px-4 rounded-lg bg-[#D32F2F] text-white text-xs sm:text-sm font-semibold hover:bg-[#9A0007] transition-colors whitespace-nowrap shrink-0"
              >
                {t('signIn')}
              </button>
            )}

            {/* Hamburger Menu Button */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
              aria-label="Open menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile / Secondary Slide-Down Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 py-4 space-y-2 z-30">
          <div className="grid grid-cols-2 gap-2">
            {[
              { id: 'banks' as PageId, label: t('navBanks'), Icon: Building2 },
              { id: 'tools' as PageId, label: t('navTools'), Icon: HeartHandshake },
              { id: 'events' as PageId, label: t('navEvents'), Icon: CalendarDays },
              { id: 'guide' as PageId, label: t('navGuide'), Icon: BookOpen },
              { id: 'leaderboard' as PageId, label: t('navLeaderboard'), Icon: Award },
              { id: 'about' as PageId, label: 'About & Contact', Icon: User },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  navigate(item.id);
                  setMobileMenuOpen(false);
                }}
                className="min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 text-sm font-medium flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <item.Icon className="w-4 h-4 text-[#D32F2F] shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 pb-24 lg:pb-12">{children}</main>

      {/* Footer */}
      <footer className="bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 pb-24 lg:pb-10 pt-10 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-[#D32F2F] text-white">
                <Droplet className="w-3.5 h-3.5 fill-current" />
              </span>
              <span className="font-display font-bold text-base">{t('brand')}</span>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-3 leading-relaxed">
              Coordinating verified blood banks, volunteer donors, and hospital trauma centers with real-time stock visibility.
            </p>
          </div>
          <div>
            <h4 className="font-display font-semibold text-sm mb-3">Network</h4>
            <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-400">
              <li><button type="button" onClick={() => navigate('find')} className="hover:text-[#D32F2F]">Find Blood</button></li>
              <li><button type="button" onClick={() => navigate('banks')} className="hover:text-[#D32F2F]">Verified Blood Banks</button></li>
              <li><button type="button" onClick={() => navigate('requests')} className="hover:text-[#D32F2F]">Blood Requests</button></li>
              <li><button type="button" onClick={() => navigate('events')} className="hover:text-[#D32F2F]">Donation Camps</button></li>
            </ul>
          </div>
          <div>
            <h4 className="font-display font-semibold text-sm mb-3">Donor Resources</h4>
            <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-400">
              <li><button type="button" onClick={() => navigate('donate')} className="hover:text-[#D32F2F]">Become a Donor</button></li>
              <li><button type="button" onClick={() => navigate('tools')} className="hover:text-[#D32F2F]">Compatibility & Eligibility Quiz</button></li>
              <li><button type="button" onClick={() => navigate('guide')} className="hover:text-[#D32F2F]">Process Guide & FAQ</button></li>
              <li><button type="button" onClick={() => navigate('leaderboard')} className="hover:text-[#D32F2F]">Donor Leaderboard</button></li>
            </ul>
          </div>
          <div>
            <h4 className="font-display font-semibold text-sm mb-3">Trust & Governance</h4>
            <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-400">
              <li><button type="button" onClick={() => navigate('about')} className="hover:text-[#D32F2F]">About Us</button></li>
              <li><button type="button" onClick={() => navigate('contact')} className="hover:text-[#D32F2F]">Contact Support</button></li>
              <li><button type="button" onClick={() => navigate('privacy')} className="hover:text-[#D32F2F]">Privacy Policy</button></li>
              <li><button type="button" onClick={() => navigate('terms')} className="hover:text-[#D32F2F]">Terms of Service</button></li>
            </ul>
          </div>
        </div>
        <div className="max-w-7xl mx-auto mt-8 pt-6 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span>© {new Date().getFullYear()} VitalDrop Blood Bank Network. All rights reserved.</span>
          <span>24/7 Emergency Helpline · Verified Cold-Chain Partners</span>
        </div>
      </footer>

      {/* Mobile Bottom Tab Bar (5 tabs, >= 44px touch targets) */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 grid grid-cols-5 items-center"
        aria-label="Mobile navigation"
      >
        {[
          { id: 'home' as PageId, label: t('tabHome'), Icon: Home },
          { id: 'find' as PageId, label: t('tabFind'), Icon: Search },
          { id: 'requests' as PageId, label: t('tabRequest'), Icon: Siren },
          { id: 'donate' as PageId, label: t('tabDonate'), Icon: HeartHandshake },
          {
            id: (user ? dashboardTarget : 'donor-dashboard') as PageId,
            label: t('tabProfile'),
            Icon: User,
            requiresAuth: !user,
          },
        ].map((tab) => {
          const active = page === tab.id;
          return (
            <button
              key={tab.label}
              type="button"
              onClick={() => {
                if (tab.requiresAuth) {
                  setAuthModalOpen(true);
                } else {
                  navigate(tab.id);
                }
              }}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                active ? 'text-[#D32F2F]' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <tab.Icon className="w-5 h-5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Toast Stack */}
      <div className="fixed top-20 right-4 z-50 space-y-2 max-w-sm w-full pointer-events-none">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto rounded-2xl px-4 py-3 shadow-lg border text-sm font-medium flex items-center justify-between gap-3 ${
              toast.type === 'error'
                ? 'bg-[#FDECEA] text-[#9A0007] border-[#D32F2F]/40 dark:bg-red-950 dark:text-red-100 dark:border-red-800'
                : toast.type === 'success'
                  ? 'bg-emerald-50 text-emerald-900 border-emerald-300 dark:bg-emerald-950 dark:text-emerald-100 dark:border-emerald-800'
                  : 'bg-white text-slate-800 border-slate-200 dark:bg-slate-900 dark:text-slate-100 dark:border-slate-700'
            }`}
          >
            <span>{toast.message}</span>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="text-xs opacity-70 hover:opacity-100"
              aria-label="Dismiss notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
