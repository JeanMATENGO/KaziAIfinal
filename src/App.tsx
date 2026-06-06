import React, { useState, useEffect } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { auth, db } from './lib/firebase';
import { doc, getDoc, collection, query, where, getDocs, updateDoc, writeBatch } from 'firebase/firestore';
import { UserProfile, JobOffer, Notification } from './types';
import { RegisterOrLogin } from './components/RegisterOrLogin';
import { HomeView } from './components/HomeView';
import { JobsView } from './components/JobsView';
import { CompaniesView } from './components/CompaniesView';
import { DashboardView } from './components/DashboardView';
import { PublishJobView } from './components/PublishJobView';
import { AdminView } from './components/AdminView';
import { 
  Briefcase, Bell, Menu, X, Landmark, Home, LogOut, Settings, Award, 
  ChevronRight, Sparkles, Check, Globe, RefreshCw, Moon, Sun, Monitor, ShieldAlert 
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export default function App() {
  // Navigation & Authentication states
  const [activeTab, setActiveTab] = useState<'home' | 'jobs' | 'companies' | 'dashboard' | 'publish_job' | 'admin'>('home');
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  // Settings customizable drawer
  const [showSettings, setShowSettings] = useState(false);
  const [themeDark, setThemeDark] = useState(false);
  const [fontFamily, setFontFamily] = useState<'sans' | 'mono' | 'display'>('sans');
  const [language, setLanguage] = useState<'fr' | 'en'>('fr');

  // Notifications slider
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadNotificationsCount, setUnreadNotificationsCount] = useState(0);

  // Mobile menu toggle
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Selected job offer relayed between dashboard and job board
  const [selectedJob, setSelectedJob] = useState<JobOffer | null>(null);

  // Fetch updated user profile information
  const fetchUserProfile = async (uid: string) => {
    try {
      const docRef = doc(db, 'users', uid);
      const snap = await getDoc(docRef);
      if (snap.exists()) {
        setUserProfile(snap.data() as UserProfile);
      }
    } catch (e) {
      console.error("Error fetching user profile:", e);
    }
  };

  // Listen to Auth State
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setAuthLoading(true);
      if (user) {
        setCurrentUser(user);
        await fetchUserProfile(user.uid);
      } else {
        setCurrentUser(null);
        setUserProfile(null);
      }
      setAuthLoading(false);
    });
    return () => unsub();
  }, []);

  // Sync real-time notifications from Firestore
  useEffect(() => {
    if (!currentUser) return;
    async function fetchAlerts() {
      try {
        const q = query(
          collection(db, 'notifications'), 
          where('userId', '==', currentUser.uid)
        );
        const snap = await getDocs(q);
        const list: Notification[] = [];
        let unreadCount = 0;
        snap.forEach(d => {
          const raw = d.data();
          if (!raw.isRead) unreadCount++;
          list.push({ id: d.id, ...raw } as Notification);
        });
        // Sort notifications by date descending
        list.sort((a,b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        setNotifications(list);
        setUnreadNotificationsCount(unreadCount);
      } catch (err) {
        console.error("Notification pull failed", err);
      }
    }
    fetchAlerts();

    // Re-check periodically
    const timer = setInterval(fetchAlerts, 10000);
    return () => clearInterval(timer);
  }, [currentUser, showNotifications]);

  const handleMarkAllNotificationsRead = async () => {
    if (!currentUser || notifications.length === 0) return;
    try {
      // Mark all read in Firestore
      const unreadAlerts = notifications.filter(n => !n.isRead);
      for (const item of unreadAlerts) {
        const docRef = doc(db, 'notifications', item.id);
        await updateDoc(docRef, { isRead: true });
      }
      setUnreadNotificationsCount(0);
      
      // Update local state
      setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
    } catch (e) {
      console.error(e);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      setMobileMenuOpen(false);
    } catch (e) {
      console.error(e);
    }
  };

  const handleHomeJobSelect = (job: JobOffer) => {
    setSelectedJob(job);
    setActiveTab('jobs');
  };

  const onRefreshProfile = () => {
    if (auth.currentUser) {
      fetchUserProfile(auth.currentUser.uid);
    }
  };

  // Render Loading spinner
  if (authLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#FDFDFD] gap-6">
        <div className="w-16 h-16 bg-indigo-600 rounded-3xl flex items-center justify-center animate-spin">
          <Briefcase className="text-white w-8 h-8" />
        </div>
        <div className="flex items-center gap-3 text-gray-400">
          <RefreshCw className="w-5 h-5 animate-spin text-indigo-500" />
          <p className="text-sm font-bold tracking-wide">KaziAI intelligent recruitment analysis...</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen transition-colors duration-300 font-${fontFamily} ${themeDark ? 'bg-slate-950 text-slate-100 antialiased' : 'bg-gray-50/50 text-slate-900 antialiased'}`}>
      
      {/* GLOBAL HEADER BAR WITH RESPONISVE HAMBURGER AND BADGES */}
      <header className={`sticky top-0 z-40 border-b backdrop-blur-md transition-all ${themeDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white/90 border-gray-100'}`}>
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          
          {/* Logo Name */}
          <div className="flex items-center gap-2 cursor-pointer" onClick={() => setActiveTab('home')}>
            <div className="w-9 h-9 bg-gradient-to-r from-indigo-600 to-indigo-700 rounded-xl flex items-center justify-center shadow-md shadow-indigo-600/10">
              <Briefcase className="text-white w-5 h-5" />
            </div>
            <span className="text-xl font-black tracking-tight font-sans">
              Kazi<span className="text-indigo-600 font-extrabold">AI</span>
            </span>
          </div>

          {/* Desktop Navigation links */}
          <nav className="hidden md:flex items-center gap-1">
            <button 
              onClick={() => setActiveTab('home')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${activeTab === 'home' ? 'bg-indigo-50 text-indigo-700' : 'text-gray-500 hover:bg-gray-50'}`}
            >
              Accueil
            </button>
            <button 
              onClick={() => setActiveTab('jobs')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${activeTab === 'jobs' ? 'bg-indigo-50 text-indigo-700' : 'text-gray-500 hover:bg-gray-50'}`}
            >
              Offres d&apos;emploi
            </button>
            <button 
              onClick={() => setActiveTab('companies')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${activeTab === 'companies' ? 'bg-indigo-50 text-indigo-700' : 'text-gray-500 hover:bg-gray-50'}`}
            >
              Entreprises
            </button>
            <button 
              onClick={() => setActiveTab('publish_job')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${activeTab === 'publish_job' ? 'bg-indigo-50 text-indigo-700' : 'text-gray-500 hover:bg-gray-50'}`}
            >
              Publier une offre
            </button>
            {currentUser && (
              <button 
                onClick={() => setActiveTab('dashboard')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${activeTab === 'dashboard' ? 'bg-indigo-50 text-indigo-700' : 'text-gray-505 hover:bg-gray-50'}`}
              >
                Dashboard
              </button>
            )}
            {currentUser && (currentUser.email === "jeanmatengo5@gmail.com" || currentUser.email === "cubakadavid705@gmail.com") && (
              <button 
                onClick={() => setActiveTab('admin')}
                className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all ${activeTab === 'admin' ? 'bg-indigo-650 text-white shadow-sm' : 'text-indigo-600 bg-indigo-50/70 hover:bg-indigo-100/60'}`}
              >
                Espace Admin 🛡️
              </button>
            )}
          </nav>

          {/* User controls / Alerts */}
          <div className="flex items-center gap-3">
            {currentUser ? (
              <>
                {/* Notification sliding trigger */}
                <button 
                  onClick={() => { setShowNotifications(prev => !prev); setShowSettings(false); }}
                  className="relative p-2 text-gray-500 hover:bg-gray-100/75 rounded-xl transition-all outline-none cursor-pointer"
                >
                  <Bell className="w-5 h-5" />
                  {unreadNotificationsCount > 0 && (
                    <span className="absolute -top-1 -right-1 bg-red-600 text-[10px] text-white px-1.5 py-0.5 rounded-full font-black min-w-[18px] text-center animate-bounce">
                      {unreadNotificationsCount}
                    </span>
                  )}
                </button>

                {/* Account profile card summary */}
                <div className="flex items-center gap-2 cursor-pointer hover:bg-gray-100/50 p-1 px-2.5 rounded-xl transition-all" onClick={() => setActiveTab('dashboard')}>
                  {userProfile?.photoUrl ? (
                    <img 
                      src={userProfile.photoUrl} 
                      alt="avatar" 
                      referrerPolicy="no-referrer"
                      className="w-7 h-7 object-cover rounded-lg border shadow-sm"
                    />
                  ) : (
                    <div className="w-7 h-7 bg-indigo-50 text-indigo-700 font-bold rounded-lg flex items-center justify-center text-xs">
                      {userProfile?.displayName?.charAt(0) || 'U'}
                    </div>
                  )}
                  <span className="text-xs font-bold hidden lg:block">{userProfile?.displayName}</span>
                </div>

                {/* Logout trigger */}
                <button 
                  onClick={handleLogout}
                  className="hidden md:flex p-2 text-red-600 hover:bg-red-50 rounded-xl transition-all cursor-pointer"
                  title="Se Déconnecter"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </>
            ) : (
              <button 
                onClick={() => setActiveTab('dashboard')}
                className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold px-4.5 py-2.5 rounded-xl flex items-center gap-1 shadow-lg shadow-indigo-600/15 cursor-pointer"
              >
                Espace Recrutement
              </button>
            )}

            {/* Custom Drawer Settings trigger */}
            <button 
              onClick={() => { setShowSettings(prev => !prev); setShowNotifications(false); }}
              className="p-2 text-gray-500 hover:bg-gray-100/75 rounded-xl transition-all outline-none cursor-pointer"
              title="Paramètres de l'application"
            >
              <Settings className="w-5 h-5" />
            </button>

            {/* Responsive Hamburger icon */}
            <button 
              onClick={() => setMobileMenuOpen(prev => !prev)}
              className="md:hidden p-2 text-gray-500 hover:bg-gray-100 rounded-xl transition-all"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>

        </div>
      </header>

      {/* MOBILE HAMBURGER MENU DRAWER */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div 
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="md:hidden border-b border-gray-100 bg-white"
          >
            <div className="px-6 py-4 flex flex-col gap-3">
              <button 
                onClick={() => { setActiveTab('home'); setMobileMenuOpen(false); }}
                className={`py-2 px-4 rounded-xl text-left text-sm font-semibold ${activeTab === 'home' ? 'bg-indigo-50 text-indigo-700' : 'text-gray-500'}`}
              >
                Accueil
              </button>
              <button 
                onClick={() => { setActiveTab('jobs'); setMobileMenuOpen(false); }}
                className={`py-2 px-4 rounded-xl text-left text-sm font-semibold ${activeTab === 'jobs' ? 'bg-indigo-50 text-indigo-700' : 'text-gray-500'}`}
              >
                Offres d&apos;emploi
              </button>
              <button 
                onClick={() => { setActiveTab('companies'); setMobileMenuOpen(false); }}
                className={`py-2 px-4 rounded-xl text-left text-sm font-semibold ${activeTab === 'companies' ? 'bg-indigo-50 text-indigo-700' : 'text-gray-500'}`}
              >
                Entreprises
              </button>
              <button 
                onClick={() => { setActiveTab('publish_job'); setMobileMenuOpen(false); }}
                className={`py-2 px-4 rounded-xl text-left text-sm font-semibold ${activeTab === 'publish_job' ? 'bg-indigo-50 text-indigo-700' : 'text-gray-500'}`}
              >
                Publier une offre
              </button>
              {currentUser && (
                <button 
                  onClick={() => { setActiveTab('dashboard'); setMobileMenuOpen(false); }}
                  className={`py-2 px-4 rounded-xl text-left text-sm font-semibold ${activeTab === 'dashboard' ? 'bg-indigo-50 text-indigo-700' : 'text-gray-500'}`}
                >
                  Dashboard
                </button>
              )}
              {currentUser && (currentUser.email === "jeanmatengo5@gmail.com" || currentUser.email === "cubakadavid705@gmail.com") && (
                <button 
                  onClick={() => { setActiveTab('admin'); setMobileMenuOpen(false); }}
                  className={`py-2 px-4 rounded-xl text-left text-sm font-semibold text-indigo-700 bg-indigo-50 border border-indigo-100 flex items-center gap-1`}
                >
                  Espace Admin 🛡️
                </button>
              )}
              {currentUser && (
                <button 
                  onClick={handleLogout}
                  className="py-2 px-4 rounded-xl text-left text-sm font-semibold text-red-650 flex items-center gap-2"
                >
                  <LogOut className="w-4 h-4" />
                  Se déconnecter
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* NOTIFICATIONS SLIDEOUT PANEL */}
      <AnimatePresence>
        {showNotifications && currentUser && (
          <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex justify-end">
            <motion.div 
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              className="bg-white w-full max-w-sm h-full shadow-2xl p-6 flex flex-col justify-between border-l border-gray-100"
            >
              <div className="space-y-6 flex-1 overflow-y-auto">
                <div className="flex justify-between items-center border-b pb-4">
                  <div>
                    <h2 className="text-lg font-bold text-gray-900 flex items-center gap-1.5">
                      <Bell className="w-5 h-5 text-indigo-600" />
                      Notifications reçues
                    </h2>
                    <p className="text-[10px] text-gray-400">Restez informé de vos examens et verdicts KaziAI</p>
                  </div>
                  <button 
                    onClick={() => setShowNotifications(false)}
                    className="p-1.5 text-gray-400 hover:text-gray-900 rounded-full hover:bg-gray-50"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {notifications.length > 0 && (
                  <button 
                    onClick={handleMarkAllNotificationsRead}
                    className="w-full text-right text-xs text-indigo-600 font-bold hover:underline"
                  >
                    Marquer tout comme lu
                  </button>
                )}

                {notifications.length === 0 ? (
                  <div className="text-center py-12 text-sm text-gray-400">
                    Aucune notification disponible.
                  </div>
                ) : (
                  <div className="space-y-3.5">
                    {notifications.map(alert => (
                      <div 
                        key={alert.id} 
                        className={`p-4 rounded-2xl border text-left flex items-start gap-3 transition-all ${
                          alert.isRead 
                            ? 'bg-white border-gray-100' 
                            : 'bg-indigo-50/40 border-indigo-100/70 shadow-sm'
                        }`}
                      >
                        <div className={`w-2 h-2 rounded-full shrink-0 mt-2 ${alert.isRead ? 'bg-gray-200' : 'bg-indigo-600 animate-ping'}`} />
                        <div>
                          <h4 className="text-xs font-bold text-gray-900 leading-snug">{alert.title}</h4>
                          <p className="text-[11px] text-gray-500 mt-1 leading-relaxed">{alert.message}</p>
                          <span className="text-[9px] text-gray-400 font-bold mt-2 block">{new Date(alert.createdAt).toLocaleString()}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* SETTINGS CUSTOMIZABLE DRAWER PANEL */}
      <AnimatePresence>
        {showSettings && (
          <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex justify-end">
            <motion.div 
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              className="bg-white w-full max-w-sm h-full shadow-2xl p-6 flex flex-col justify-between border-l border-gray-100 text-left"
            >
              <div className="space-y-6">
                <div className="flex justify-between items-center border-b pb-4">
                  <div>
                    <h2 className="text-lg font-bold text-gray-900 flex items-center gap-1.5">
                      <Settings className="w-5 h-5 text-indigo-600" />
                      Paramètres d&apos;interface
                    </h2>
                    <p className="text-[10px] text-gray-400">Personnalisez votre expérience KaziAI</p>
                  </div>
                  <button 
                    onClick={() => setShowSettings(false)}
                    className="p-1.5 text-gray-400 hover:text-gray-900 rounded-full hover:bg-gray-50"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Dark mode toggle */}
                <div className="py-4 border-b border-gray-50 space-y-2">
                  <span className="text-xs font-bold text-gray-400 uppercase tracking-widest block">Thème visuel</span>
                  <div className="flex gap-2">
                    <button 
                      onClick={() => setThemeDark(false)}
                      className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all outline-none border ${!themeDark ? 'bg-indigo-50 border-indigo-200 text-indigo-700' : 'border-gray-100 hover:bg-gray-50'}`}
                    >
                      <Sun className="w-4 h-4 text-amber-500" />
                      Clair
                    </button>
                    <button 
                      onClick={() => setThemeDark(true)}
                      className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all outline-none border ${themeDark ? 'bg-indigo-50 border-indigo-200 text-indigo-700' : 'border-gray-100 hover:bg-gray-50'}`}
                    >
                      <Moon className="w-4 h-4 text-violet-500" />
                      Sombre
                    </button>
                  </div>
                </div>

                {/* Font selector */}
                <div className="py-4 border-b border-gray-50 space-y-2">
                  <span className="text-xs font-bold text-gray-400 uppercase tracking-widest block">Police de caractères</span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['sans', 'display', 'mono'] as const).map(font => (
                      <button 
                        key={font}
                        onClick={() => setFontFamily(font)}
                        className={`py-2 text-xs font-bold rounded-lg capitalize border transition-all ${fontFamily === font ? 'bg-indigo-50 border-indigo-200 text-indigo-700' : 'border-gray-100 hover:bg-gray-50'}`}
                      >
                        {font === 'sans' ? 'Inter' : font === 'display' ? 'Grotesk' : 'Mono'}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Language Swap */}
                <div className="py-4 space-y-2">
                  <span className="text-xs font-bold text-gray-400 uppercase tracking-widest block">Langue de l&apos;application</span>
                  <div className="flex gap-2">
                    <button 
                      onClick={() => setLanguage('fr')}
                      className={`flex-1 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 border transition-all ${language === 'fr' ? 'bg-indigo-50 border-indigo-200 text-indigo-700' : 'border-gray-100 hover:bg-gray-50'}`}
                    >
                      <Globe className="w-3.5 h-3.5" />
                      Français (RDC)
                    </button>
                    <button 
                      onClick={() => setLanguage('en')}
                      className={`flex-1 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 border transition-all ${language === 'en' ? 'bg-indigo-50 border-indigo-200 text-indigo-700' : 'border-gray-100 hover:bg-gray-50'}`}
                    >
                      <Globe className="w-3.5 h-3.5" />
                      English (UK)
                    </button>
                  </div>
                </div>

              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MAIN VIEW CONTENT AREA CARDS */}
      <main className="max-w-7xl mx-auto px-6 py-10">
        
        {!currentUser && activeTab === 'dashboard' ? (
          <RegisterOrLogin onSuccess={onRefreshProfile} />
        ) : (
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.25 }}
            >
              {activeTab === 'home' && (
                <HomeView 
                  onSuggestTab={setActiveTab} 
                  onSelectJob={handleHomeJobSelect} 
                />
              )}
              {activeTab === 'jobs' && (
                <JobsView 
                  currentUser={currentUser} 
                  userProfile={userProfile}
                  selectedJob={selectedJob}
                  onClearSelectedJob={() => setSelectedJob(null)}
                  onSuggestTab={setActiveTab} 
                />
              )}
              {activeTab === 'companies' && <CompaniesView />}
              {activeTab === 'publish_job' && (
                <PublishJobView 
                  currentUser={currentUser}
                  userProfile={userProfile}
                  onSuggestTab={(tab: any) => setActiveTab(tab)}
                />
              )}
              {activeTab === 'admin' && (
                <AdminView 
                  currentUser={currentUser}
                  onRefreshProfile={onRefreshProfile}
                />
              )}
              {activeTab === 'dashboard' && (
                <DashboardView 
                  currentUser={currentUser} 
                  userProfile={userProfile} 
                  onRefreshProfile={() => {
                    if (currentUser) fetchUserProfile(currentUser.uid);
                  }}
                />
              )}
            </motion.div>
          </AnimatePresence>
        )}

      </main>

    </div>
  );
}
