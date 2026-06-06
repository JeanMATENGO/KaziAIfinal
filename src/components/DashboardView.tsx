import React, { useState, useEffect } from 'react';
import { db } from '../lib/firebase';
import { 
  doc, setDoc, getDoc, collection, query, where, getDocs, updateDoc, addDoc, deleteDoc 
} from 'firebase/firestore';
import { UserProfile, JobOffer, Application, QuizQuestion } from '../types';
import { 
  User, Briefcase, FileText, CheckCircle, XCircle, Clock, Award, ShieldAlert, BookOpen, 
  MapPin, HelpCircle, AlertTriangle, Play, Check, X, Star, Sparkles, RefreshCw, Upload, Plus, ChevronRight, BarChart 
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { uploadFile } from '../lib/storage-helper';

interface DashboardViewProps {
  currentUser: any;
  userProfile: UserProfile | null;
  onRefreshProfile: () => void;
}

export function DashboardView({ currentUser, userProfile, onRefreshProfile }: DashboardViewProps) {
  const [activeSubTab, setActiveSubTab] = useState<'profile' | 'applications' | 'jobs_posted' | 'recruitment_ia' | 'admin_validate'>('profile');
  
  // Dynamic stats for admin
  const [adminStats, setAdminStats] = useState({
    usersCount: 0,
    companiesCount: 0,
    offersCount: 0,
    totalCoins: 0
  });

  // Query state arrays
  const [myApplications, setMyApplications] = useState<Application[]>([]);
  const [companyOffers, setCompanyOffers] = useState<JobOffer[]>([]);
  const [companyApplications, setCompanyApplications] = useState<Application[]>([]);
  const [unapprovedOffers, setUnapprovedOffers] = useState<JobOffer[]>([]);

  // Selected item states
  const [rankingPayload, setRankingPayload] = useState<{ ranking: any[]; recommendations: string[] } | null>(null);
  const [rankingLoading, setRankingLoading] = useState(false);

  // Edit Forms States
  const [candSkills, setCandSkills] = useState(userProfile?.candidateProfile?.skills || '');
  const [candDegrees, setCandDegrees] = useState(userProfile?.candidateProfile?.degrees || '');
  const [candExperience, setCandExperience] = useState(userProfile?.candidateProfile?.experience || '');
  const [candAddInfo, setCandAddInfo] = useState(userProfile?.candidateProfile?.certifications || '');
  const [profileLoading, setProfileLoading] = useState(false);
  const [photoFile, setPhotoFile] = useState<File | null>(null);

  // Company profile form
  const [compSector, setCompSector] = useState(userProfile?.companyProfile?.sector || '');
  const [compDesc, setCompDesc] = useState(userProfile?.companyProfile?.description || '');
  const [compAddr, setCompAddr] = useState(userProfile?.companyProfile?.address || '');
  const [compCity, setCompCity] = useState(userProfile?.companyProfile?.city || '');
  const [compPhone, setCompPhone] = useState(userProfile?.companyProfile?.phone || '');

  // Post Offer form
  const [showPostForm, setShowPostForm] = useState(false);
  const [jobTitle, setJobTitle] = useState('');
  const [jobDesc, setJobDesc] = useState('');
  const [jobSkills, setJobSkills] = useState('');
  const [jobStudy, setJobStudy] = useState('Graduat / Licence');
  const [jobExperience, setJobExperience] = useState('1 à 3 ans');
  const [jobCity, setJobCity] = useState('');
  const [jobCountry, setJobCountry] = useState('RD Congo');
  const [jobSalary, setJobSalary] = useState('');
  const [jobSpots, setJobSpots] = useState(1);
  const [jobDeadline, setJobDeadline] = useState('');
  const [jobPremium, setJobPremium] = useState(false);
  const [jobQuiz, setJobQuiz] = useState(false);
  const [jobScore, setJobScore] = useState(50);
  const [postLoading, setPostLoading] = useState(false);

  // Interview modal setup
  const [selectedAppForInterview, setSelectedAppForInterview] = useState<Application | null>(null);
  const [intDate, setIntDate] = useState('');
  const [intTime, setIntTime] = useState('');
  const [intAddress, setIntAddress] = useState('');
  const [intContact, setIntContact] = useState('');
  const [submittingInterview, setSubmittingInterview] = useState(false);

  // Candidate QCM Live Quiz state
  const [activeQuizApp, setActiveQuizApp] = useState<Application | null>(null);
  const [currentQuizIndex, setCurrentQuizIndex] = useState(0);
  const [quizTimer, setQuizTimer] = useState(10);
  const [quizAnswers, setQuizAnswers] = useState<number[]>([]);
  const [quizLockout, setQuizLockout] = useState(false);

  // Error/Success statuses
  const [alertError, setAlertError] = useState<string | null>(null);
  const [alertInfo, setAlertInfo] = useState<string | null>(null);

  // Load contextual lists
  async function loadDashboardQueryDetails() {
    if (!currentUser) return;
    try {
      if (userProfile?.role === 'candidate') {
        const appsRef = collection(db, 'applications');
        const q = query(appsRef, where('candidateId', '==', currentUser.uid));
        const snap = await getDocs(q);
        const list: Application[] = [];
        snap.forEach(d => {
          list.push({ id: d.id, ...d.data() } as Application);
        });
        setMyApplications(list);
      }

      if (userProfile?.role === 'company') {
        // Fetch published offers
        const offersRef = collection(db, 'offers');
        const qOffers = query(offersRef, where('companyId', '==', currentUser.uid));
        const snapOffers = await getDocs(qOffers);
        const listOffers: JobOffer[] = [];
        snapOffers.forEach(o => {
          listOffers.push({ id: o.id, ...o.data() } as JobOffer);
        });
        setCompanyOffers(listOffers);

        // Fetch applications sent to company
        const appsRef = collection(db, 'applications');
        const qApps = query(appsRef, where('companyId', '==', currentUser.uid));
        const snapApps = await getDocs(qApps);
        const listApps: Application[] = [];
        snapApps.forEach(a => {
          listApps.push({ id: a.id, ...a.data() } as Application);
        });
        setCompanyApplications(listApps);
      }

      if (userProfile?.role === 'admin') {
        // Fetch metrics
        const usersSnap = await getDocs(collection(db, 'users'));
        const offersSnap = await getDocs(collection(db, 'offers'));
        const appsSnap = await getDocs(collection(db, 'applications'));
        
        const comps = usersSnap.docs.filter(d => d.data().role === 'company').length;
        
        // Calculate total premium collections
        let revenue = 0;
        offersSnap.forEach(o => {
          if (o.data().isPremium === true) revenue += 5; // $5 USD per premium post
        });

        setAdminStats({
          usersCount: usersSnap.size,
          companiesCount: comps,
          offersCount: offersSnap.size,
          totalCoins: revenue
        });

        // Load free postings needing approval
        const qUnapproved = query(collection(db, 'offers'), where('isApproved', '==', false));
        const snapUnapproved = await getDocs(qUnapproved);
        const listUnapproved: JobOffer[] = [];
        snapUnapproved.forEach(u => {
          listUnapproved.push({ id: u.id, ...u.data() } as JobOffer);
        });
        setUnapprovedOffers(listUnapproved);
      }
    } catch (e) {
      console.error("Dashboard queries load failed", e);
    }
  }

  useEffect(() => {
    loadDashboardQueryDetails();
  }, [currentUser, userProfile, activeSubTab]);

  // Handle Candidate QCM Quiz Timer and Anti-Cheat Focus blocker!
  useEffect(() => {
    if (!activeQuizApp) return;

    // Timer Tick
    const interval = setInterval(() => {
      setQuizTimer(prev => {
        if (prev <= 1) {
          // Time expired for this question, register -1 (wrong answer) and move next
          handleQuizNextQuestion(-1);
          return 10;
        }
        return prev - 1;
      });
    }, 1000);

    // Strict Anti Cheat mechanism: window focus block!
    const handleAntiCheatLossFocus = async () => {
      console.warn("Anti-cheat triggered: page lost focus.");
      setQuizLockout(true);
      clearInterval(interval);
      setErrorStateToCheated();
    };

    window.addEventListener('blur', handleAntiCheatLossFocus);

    return () => {
      clearInterval(interval);
      window.removeEventListener('blur', handleAntiCheatLossFocus);
    };
  }, [activeQuizApp, currentQuizIndex]);

  const setErrorStateToCheated = async () => {
    if (!activeQuizApp) return;
    try {
      const appRef = doc(db, 'applications', activeQuizApp.id);
      await updateDoc(appRef, {
        quizStatus: 'cheated',
        quizScore: 0,
        status: 'rejected'
      });
      setAlertError("TEST ANNULÉ ! Une tentative de sortie de l'écran ou de changement d'onglet a été détectée. Votre score est fixé à 0 % et votre candidature est rejetée d&apos;office.");
      setActiveQuizApp(null);
      loadDashboardQueryDetails();
    } catch (error) {
      console.error("Failed to commit cheat status", error);
    }
  };

  const handleQuizNextQuestion = (selectedIdx: number) => {
    const updatedAnswers = [...quizAnswers, selectedIdx];
    setQuizAnswers(updatedAnswers);

    if (!activeQuizApp?.quizQuestions) return;

    if (currentQuizIndex + 1 < activeQuizApp.quizQuestions.length) {
      setCurrentQuizIndex(prev => prev + 1);
      setQuizTimer(10);
    } else {
      // Test complete, calculate correct answers count
      finishQuizEvaluation(updatedAnswers);
    }
  };

  const finishQuizEvaluation = async (answers: number[]) => {
    if (!activeQuizApp || !activeQuizApp.quizQuestions) return;
    const questions = activeQuizApp.quizQuestions;
    
    let correctCount = 0;
    questions.forEach((q, idx) => {
      if (answers[idx] === q.answerIndex) {
        correctCount += 1;
      }
    });

    const finalPercent = Math.round((correctCount / questions.length) * 100);
    
    // Fetch associated job offer to check passingScore
    try {
      const offerRef = doc(db, 'offers', activeQuizApp.offerId);
      const offerSnap = await getDoc(offerRef);
      const offerData = offerSnap.data() as JobOffer;
      const passThreshold = offerData?.passingScore || 50;

      const isPassed = finalPercent >= passThreshold;
      const finalStatus = isPassed ? 'pending' : 'rejected';

      const appRef = doc(db, 'applications', activeQuizApp.id);
      await updateDoc(appRef, {
        quizStatus: 'completed',
        quizScore: finalPercent,
        status: finalStatus
      });

      setAlertInfo(`Test terminé ! Score obtenu : ${finalPercent}% (${correctCount}/${questions.length} bonnes réponses). Statut : ${isPassed ? 'Admis à l&apos;examen (Dossier sous examen)' : 'Non-admis'}`);
      
      // Notify candidate
      await addDoc(collection(db, 'notifications'), {
        userId: currentUser.uid,
        title: "Résultat du Test Technique IA",
        message: `Vous avez obtenu ${finalPercent}% au test technique pour ${activeQuizApp.offerTitle}.`,
        type: isPassed ? 'success' : 'alert',
        isRead: false,
        createdAt: new Date().toISOString()
      });

      setActiveQuizApp(null);
      setCurrentQuizIndex(0);
      setQuizAnswers([]);
      loadDashboardQueryDetails();
    } catch (error) {
      console.error("Failed to grade quiz", error);
    }
  };

  // Profile Save Actions
  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    setProfileLoading(true);
    setAlertError(null);
    setAlertInfo(null);

    try {
      let finalPhotoUrl = userProfile?.photoUrl || '';
      if (photoFile) {
        finalPhotoUrl = await uploadFile(photoFile, 'profile_photos');
      }

      const userRef = doc(db, 'users', currentUser.uid);
      const updatedData: any = {
        photoUrl: (finalPhotoUrl && finalPhotoUrl.length > 50000)
          ? "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150"
          : finalPhotoUrl
      };

      if (userProfile?.role === 'candidate') {
        updatedData.candidateProfile = {
          skills: candSkills,
          degrees: candDegrees,
          experience: candExperience,
          certifications: candAddInfo
        };
      } else if (userProfile?.role === 'company') {
        updatedData.companyProfile = {
          sector: compSector,
          description: compDesc,
          address: compAddr,
          city: compCity,
          phone: compPhone,
          email: userProfile.email
        };
      }

      await updateDoc(userRef, updatedData);
      setAlertInfo("Profil mis à jour avec succès.");
      onRefreshProfile();
    } catch (err) {
      console.error(err);
      setAlertError("Erreur lors de la sauvegarde du profil.");
    } finally {
      setProfileLoading(false);
    }
  };

  // Job Offer submission Form Handler (Free vs Premium Airtel/Mpesa money)
  const handlePublishJobOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !userProfile) return;
    setPostLoading(true);
    setAlertError(null);
    setAlertInfo(null);

    try {
      const newOffer = {
        companyId: currentUser.uid,
        companyName: userProfile.displayName,
        companyLogo: userProfile.photoUrl || '',
        title: jobTitle,
        description: jobDesc,
        skills: jobSkills,
        studyLevel: jobStudy,
        experience: jobExperience,
        city: jobCity,
        country: jobCountry,
        salary: jobSalary,
        spots: Number(jobSpots),
        deadline: jobDeadline,
        isPremium: jobPremium,
        isApproved: jobPremium, // Premium is approved instantly, Free needs Admin
        status: 'active',
        quizEnabled: jobQuiz,
        passingScore: Number(jobScore),
        createdAt: new Date().toISOString()
      };

      await addDoc(collection(db, 'offers'), newOffer);
      setAlertInfo(jobPremium 
        ? "Offre PREMIUM publiée instantanément ! Notre service suit votre transaction mobile money." 
        : "Offre GRATUITE enregistrée. Elle est en attente d'approbation d'un administrateur."
      );

      // Clean form fields
      setJobTitle('');
      setJobDesc('');
      setJobSkills('');
      setJobCity('');
      setJobDeadline('');
      setShowPostForm(false);
      loadDashboardQueryDetails();
    } catch (err: any) {
      console.error(err);
      setAlertError("Erreur lors de la publication de l'offre d'emploi.");
    } finally {
      setPostLoading(false);
    }
  };

  // Candidate Selection Form (Presential Interview details configuration)
  const handleInterviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAppForInterview) return;
    setSubmittingInterview(true);
    try {
      const appRef = doc(db, 'applications', selectedAppForInterview.id);
      await updateDoc(appRef, {
        status: 'selected',
        interview: {
          date: intDate,
          time: intTime,
          address: intAddress,
          contact: intContact
        }
      });
      
      // Notify details
      await addDoc(collection(db, 'notifications'), {
        userId: selectedAppForInterview.candidateId,
        title: "Convocation à un Entretien d'Embauche !",
        message: `Vous êtes invité à un entretien technique le ${intDate} chez ${userProfile?.displayName}.`,
        type: 'success',
        isRead: false,
        createdAt: new Date().toISOString()
      });

      setAlertInfo("Candidat convoqué avec succès !");
      setSelectedAppForInterview(null);
      loadDashboardQueryDetails();
    } catch (e) {
      console.error(e);
      setAlertError("Erreur de planification de l'entretien");
    } finally {
      setSubmittingInterview(false);
    }
  };

  // Recruiter actions: Reject application
  const handleRejectCandidate = async (appId: string, candidateId: string, itemTitle: string) => {
    try {
      const appRef = doc(db, 'applications', appId);
      await updateDoc(appRef, { status: 'rejected' });
      
      await addDoc(collection(db, 'notifications'), {
        userId: candidateId,
        title: "Mise à jour de votre Candidature",
        message: `Votre candidature pour le poste de ${itemTitle} n'a pas été retenue par l&apos;employeur. Bon courage !`,
        type: 'alert',
        isRead: false,
        createdAt: new Date().toISOString()
      });

      setAlertInfo("Candidature déclinée.");
      loadDashboardQueryDetails();
    } catch (e) {
      console.error(e);
    }
  };

  // Admin approvals triggers
  const handleAdminApproveOffer = async (offerId: string, title: string, companyId: string) => {
    try {
      const offerRef = doc(db, 'offers', offerId);
      await updateDoc(offerRef, { isApproved: true });
      
      await addDoc(collection(db, 'notifications'), {
        userId: companyId,
        title: "Offre d'emploi approuvée !",
        message: `Votre offre pour le poste de ${title} a été validée par l&apos;administrateur et est maintenant publique.`,
        type: 'success',
        isRead: false,
        createdAt: new Date().toISOString()
      });

      setAlertInfo("Offre d'emploi approuvée et mise en ligne avec succès !");
      loadDashboardQueryDetails();
    } catch (e) {
      console.error(e);
    }
  };

  const handleAdminDeleteOffer = async (offerId: string) => {
    try {
      await deleteDoc(doc(db, 'offers', offerId));
      setAlertInfo("L&apos;offre de recrutement a été supprimée définitivement.");
      loadDashboardQueryDetails();
    } catch (e) {
      console.error(e);
    }
  };

  // Recruiter Gemini AI dynamic ranking matching
  const handleAIApplicantsRecommendation = async (offerItem: JobOffer) => {
    // Collect all apps matching this offerId
    const targetApps = companyApplications.filter(a => a.offerId === offerItem.id);
    if (targetApps.length === 0) {
      setAlertError("Aucune candidature n'a encore été soumise pour ce poste.");
      return;
    }

    setRankingLoading(true);
    setRankingPayload(null);
    try {
      const resp = await fetch('/api/dashboard-ia', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          offer: offerItem,
          applications: targetApps.map(a => ({
            candidateId: a.candidateId,
            candidateName: a.candidateName,
            candidateDetails: `Compétences: ${a.coverLetter?.substring(0, 100) || "Candidature standard"}`,
            quizScore: a.quizScore
          }))
        })
      });

      if (resp.ok) {
        const parsed = await resp.json();
        setRankingPayload(parsed);
      } else {
        throw new Error("Le serveur Gemini AI de tri a retourné une erreur de décodage.");
      }
    } catch (err: any) {
      console.error(err);
      setAlertError(err.message || "Impossible de joindre le système analytique IA.");
    } finally {
      setRankingLoading(false);
    }
  };

  return (
    <div className="space-y-8 pb-16 text-left">
      
      {/* Dynamic welcome header */}
      <section className="bg-gradient-to-r from-indigo-50 to-blue-50/50 p-6 rounded-3xl border border-indigo-100/50 flex flex-col md:flex-row justify-between md:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Espace Administratif & Personnel</h1>
          <p className="text-xs text-indigo-700 font-semibold mt-0.5">
            Role : {userProfile?.role === 'admin' ? "Administrateur Système KaziAI" : userProfile?.role === 'company' ? "Recruteur Officiel" : "Candidat à l'Emploi"}
          </p>
        </div>
        
        <div className="flex gap-2.5 flex-wrap">
          <button 
            onClick={() => { setActiveSubTab('profile'); setAlertInfo(null); }}
            className={`px-4 py-2 font-semibold text-xs rounded-xl cursor-pointer transition-all ${activeSubTab === 'profile' ? 'bg-indigo-600 text-white' : 'bg-white border border-gray-100 text-gray-600'}`}
          >
            Éditer Profil
          </button>

          {userProfile?.role === 'candidate' && (
            <button 
              onClick={() => { setActiveSubTab('applications'); setAlertInfo(null); }}
              className={`px-4 py-2 font-semibold text-xs rounded-xl cursor-pointer transition-all ${activeSubTab === 'applications' ? 'bg-indigo-600 text-white' : 'bg-white border border-gray-100 text-gray-600'}`}
            >
              Mes Candidatures ({myApplications.length})
            </button>
          )}

          {userProfile?.role === 'company' && (
            <>
              <button 
                onClick={() => { setActiveSubTab('jobs_posted'); setAlertInfo(null); }}
                className={`px-4 py-2 font-semibold text-xs rounded-xl cursor-pointer transition-all ${activeSubTab === 'jobs_posted' ? 'bg-indigo-600 text-white' : 'bg-white border border-gray-100 text-gray-600'}`}
              >
                Gérer les postes ({companyOffers.length})
              </button>
              <button 
                onClick={() => { setActiveSubTab('recruitment_ia'); setAlertInfo(null); }}
                className={`px-4 py-2 font-semibold text-xs rounded-xl cursor-pointer transition-all ${activeSubTab === 'recruitment_ia' ? 'bg-indigo-600 text-white' : 'bg-white border border-gray-100 text-gray-600'}`}
              >
                Analyse Recrutement IA 🔮
              </button>
            </>
          )}

          {userProfile?.role === 'admin' && (
            <button 
              onClick={() => { setActiveSubTab('admin_validate'); setAlertInfo(null); }}
              className={`px-4 py-2 font-semibold text-xs rounded-xl cursor-pointer transition-all ${activeSubTab === 'admin_validate' ? 'bg-indigo-600 text-white' : 'bg-white border border-gray-100 text-gray-600'}`}
            >
              Validation admin ({unapprovedOffers.length})
            </button>
          )}
        </div>
      </section>

      {alertError && (
        <div className="p-4 bg-red-50 border-l-4 border-red-500 rounded-xl text-xs text-red-900 font-semibold flex items-start gap-2.5">
          <ShieldAlert className="w-5 h-5 text-red-600 shrink-0" />
          <span>{alertError}</span>
        </div>
      )}

      {alertInfo && (
        <div className="p-4 bg-teal-50 border-l-4 border-teal-500 rounded-xl text-xs text-teal-900 font-semibold flex items-start gap-2.5">
          <CheckCircle className="w-5 h-5 text-teal-600 shrink-0" />
          <span>{alertInfo}</span>
        </div>
      )}

      {/* SUB TABS RENDERING */}
      <AnimatePresence mode="wait">
        <motion.div
          key={activeSubTab}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.2 }}
        >
          {/* PROFILE SUBTAB */}
          {activeSubTab === 'profile' && (
            <form onSubmit={handleSaveProfile} className="bg-white border border-gray-100 rounded-3xl p-8 shadow-sm space-y-6">
              <h2 className="text-xl font-bold text-gray-900">Mettre à jour les paramètres de mon compte</h2>
              
              <div className="flex items-center gap-5 flex-col sm:flex-row">
                {userProfile?.photoUrl ? (
                  <img 
                    src={userProfile.photoUrl} 
                    alt="Current Avatar" 
                    referrerPolicy="no-referrer"
                    className="w-16 h-16 object-cover rounded-2xl border border-gray-100 shadow-sm"
                  />
                ) : (
                  <div className="w-16 h-16 bg-indigo-50 text-indigo-600 rounded-2xl font-bold flex items-center justify-center text-xl shrink-0">
                    {userProfile?.displayName?.charAt(0) || 'U'}
                  </div>
                )}
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Télécharger un logo ou photo d&apos;identité</label>
                  <input 
                    type="file" 
                    accept="image/*"
                    onChange={e => {
                      if (e.target.files && e.target.files[0]) {
                        setPhotoFile(e.target.files[0]);
                      }
                    }}
                    className="text-xs file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 cursor-pointer"
                  />
                </div>
              </div>

              {userProfile?.role === 'candidate' ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">Mes compétences techniques (séparées par des virgules)</label>
                    <input 
                      type="text"
                      value={candSkills}
                      onChange={e => setCandSkills(e.target.value)}
                      placeholder="Ex: React, Node.js, Python, Tailwind, SQL"
                      className="w-full p-3 text-sm bg-gray-50 border border-gray-100 rounded-xl outline-none focus:bg-white focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">Niveau d&apos;études académiques d&apos;entrée</label>
                    <input 
                      type="text"
                      value={candDegrees}
                      onChange={e => setCandDegrees(e.target.value)}
                      placeholder="Ex: Master 2 Ingénierie des Systèmes, Bac+5, etc."
                      className="w-full p-3 text-sm bg-gray-50 border border-gray-100 rounded-xl outline-none focus:bg-white focus:border-indigo-500"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">Description concise du parcours d&apos;expériences professionnelles</label>
                    <textarea 
                      rows={4}
                      value={candExperience}
                      onChange={e => setCandExperience(e.target.value)}
                      placeholder="Expliquez brièvement vos postes précédents ou l'historique de vos projets d'entreprise d'ingénieur..."
                      className="w-full p-4 text-sm bg-gray-50 border border-gray-100 rounded-2xl outline-none focus:bg-white focus:border-indigo-500"
                    />
                  </div>
                </div>
              ) : userProfile?.role === 'company' ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">Secteur technologique principal</label>
                    <input 
                      type="text"
                      value={compSector}
                      onChange={e => setCompSector(e.target.value)}
                      placeholder="Ex: Fintech, Intelligence Artificielle, E-commerce"
                      className="w-full p-3 text-sm bg-gray-50 border border-gray-100 rounded-xl outline-none focus:bg-white focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">Téléphone de contact direct</label>
                    <input 
                      type="text"
                      value={compPhone}
                      onChange={e => setCompPhone(e.target.value)}
                      placeholder="Ex: +243 821456980"
                      className="w-full p-3 text-sm bg-gray-50 border border-gray-100 rounded-xl outline-none focus:bg-white focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">Adresse physique des bureaux administratifs</label>
                    <input 
                      type="text"
                      value={compAddr}
                      onChange={e => setCompAddr(e.target.value)}
                      placeholder="Ex: 14 Avenue de l'équateur, Gombe"
                      className="w-full p-3 text-sm bg-gray-50 border border-gray-100 rounded-xl outline-none focus:bg-white focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">Ville</label>
                    <input 
                      type="text"
                      value={compCity}
                      onChange={e => setCompCity(e.target.value)}
                      placeholder="Ex: Kinshasa, Lubumbashi, Goma"
                      className="w-full p-3 text-sm bg-gray-50 border border-gray-100 rounded-xl outline-none focus:bg-white focus:border-indigo-500"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">Description des activités d&apos;entités ou services</label>
                    <textarea 
                      rows={4}
                      value={compDesc}
                      onChange={e => setCompDesc(e.target.value)}
                      placeholder="Saisissez une description attractive pour capter des talents qualifiés..."
                      className="w-full p-4 text-sm bg-gray-50 border border-gray-100 rounded-2xl outline-none focus:bg-white focus:border-indigo-500"
                    />
                  </div>
                </div>
              ) : (
                <div className="p-4 bg-gray-50 border rounded-2xl text-xs text-gray-500 leading-relaxed">
                  Compte Administrateur Système centralisé KaziAI. Vous possédez des droits absolus d&apos;approbations, de suppression et d&apos;évaluation.
                </div>
              )}

              <button
                type="submit"
                disabled={profileLoading}
                className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm rounded-xl cursor-pointer flex items-center justify-center gap-2"
              >
                {profileLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : "Enregistrer les modifications"}
              </button>
            </form>
          )}

          {/* CANDIDATE APPLICATIONS FEED */}
          {activeSubTab === 'applications' && (
            <div className="space-y-6">
              <h2 className="text-xl font-bold text-gray-900">Suivi en temps réel de mes candidatures</h2>
              
              {activeQuizApp ? (
                /* LIVE TECHNICAL QUIZ SCREEN WITH COUNTER & FOCUS SWITCH BLOCKERS */
                <div className="bg-slate-900 text-white rounded-[32px] p-8 md:p-12 border border-slate-800 shadow-2xl space-y-8 relative overflow-hidden">
                  <div className="absolute top-4 right-4 bg-red-600/30 text-red-400 px-3.5 py-1 text-[10px] font-extrabold uppercase rounded-full border border-red-500 tracking-widest flex items-center gap-1">
                    <ShieldAlert className="w-3.5 h-3.5 text-red-500 animate-pulse" />
                    Focus Actif Anti-Triche Sévère
                  </div>

                  <div className="space-y-1">
                    <span className="text-xs text-indigo-400 font-bold uppercase tracking-widest">ÉVALUATION TECHNIQUE IA GENERATIVE</span>
                    <h3 className="text-2xl font-bold text-white">{activeQuizApp.offerTitle}</h3>
                    <p className="text-xs text-slate-400">
                      Question {currentQuizIndex + 1} de {activeQuizApp.quizQuestions?.length}
                    </p>
                  </div>

                  {/* Timer Widget */}
                  <div className="flex items-center gap-3">
                    <div className="text-xs font-bold text-slate-400 uppercase tracking-widest">Temps restant :</div>
                    <div className={`px-4 py-2 text-2xl font-mono font-extrabold rounded-xl ${quizTimer <= 3 ? 'bg-red-600/20 text-red-400 select-none animate-bounce border border-red-500' : 'bg-slate-800 text-indigo-300'}`}>
                      {quizTimer}s
                    </div>
                  </div>

                  {/* Question Prompt */}
                  <div className="p-6 bg-slate-800/50 border border-slate-800 rounded-2xl text-base font-medium leading-relaxed">
                    {activeQuizApp.quizQuestions?.[currentQuizIndex]?.question}
                  </div>

                  {/* Multiple choices options */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {activeQuizApp.quizQuestions?.[currentQuizIndex]?.options.map((option, idx) => (
                      <button
                        key={idx}
                        onClick={() => handleQuizNextQuestion(idx)}
                        className="p-4 bg-slate-800 hover:bg-slate-755 border border-slate-700/50 hover:border-indigo-500 text-left text-sm rounded-xl transition-all font-semibold hover:indigo shadow-sm outline-none cursor-pointer"
                      >
                        <span className="text-indigo-400 text-xs font-black mr-2 uppercase">{String.fromCharCode(65 + idx)})</span>
                        {option}
                      </button>
                    ))}
                  </div>

                  <div className="text-[10px] text-red-400 italic">
                    ⚠️ Règle stricte : Ne quittez pas cet écran d&apos;examen, ne changez pas d&apos;onglet, ne réduisez pas la fenêtre au risque d&apos;annuler instantanément la totalité de votre test técnica avec un score de 0.
                  </div>
                </div>
              ) : myApplications.length === 0 ? (
                <div className="bg-gray-50 border border-dashed border-gray-100 p-12 rounded-3xl text-center text-gray-400">
                  Découvrez nos offres d&apos;emploi de l&apos;onglet Offres d&apos;emploi pour soumettre votre première candidature.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4">
                  {myApplications.map(app => (
                    <div key={app.id} className="bg-white border border-gray-100 p-6 rounded-3xl shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-5">
                      <div className="space-y-2">
                        <h3 className="text-lg font-bold text-gray-900">{app.offerTitle}</h3>
                        <div className="flex items-center gap-3 flex-wrap text-xs text-gray-400">
                          {app.aiAnalysis?.score && (
                            <span className="px-2 py-0.5 bg-indigo-50 text-indigo-700 font-bold rounded-lg flex items-center gap-1">
                              Match IA : {app.aiAnalysis.score}% ⭐
                            </span>
                          )}
                          {app.quizScore !== undefined && (
                            <span className="px-2 py-0.5 bg-teal-50 text-teal-700 font-bold rounded-lg">
                              Examen technique : {app.quizScore}/100
                            </span>
                          )}
                          <span>Postulé le: {new Date(app.createdAt).toLocaleDateString()}</span>
                        </div>

                        {/* Renders Selected interview parameters */}
                        {app.status === 'selected' && app.interview && (
                          <div className="mt-3 p-4 bg-teal-50 border border-teal-100 rounded-2xl text-xs text-teal-900 space-y-2 max-w-lg">
                            <span className="font-extrabold text-teal-800 uppercase tracking-wider block">📅 Convocation à l&apos;entretien</span>
                            <div className="grid grid-cols-2 gap-2 font-medium">
                              <div>Date : {app.interview.date} {app.interview.time}</div>
                              <div>Adresse : {app.interview.address}</div>
                              <div className="col-span-2">Contact employeur : {app.interview.contact}</div>
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="flex gap-2">
                        {app.status === 'quiz_pending' && (
                          <button
                            onClick={() => {
                              setActiveQuizApp(app);
                              setCurrentQuizIndex(0);
                              setQuizTimer(10);
                              setQuizAnswers([]);
                            }}
                            className="px-4 py-2 bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 text-white text-xs font-bold rounded-xl shadow-lg shadow-red-500/15 cursor-pointer flex items-center gap-1.5"
                          >
                            <Play className="w-3.5 h-3.5" />
                            Passer le test technique technique
                          </button>
                        )}

                        <span className={`px-3 py-1.5 text-xs font-bold rounded-xl capitalize ${
                          app.status === 'selected' 
                            ? 'bg-teal-50 text-teal-700' 
                            : app.status === 'rejected' 
                              ? 'bg-red-50 text-red-700' 
                              : app.status === 'quiz_pending'
                                ? 'bg-red-50 text-red-600'
                                : 'bg-amber-50 text-amber-700'
                        }`}>
                          {app.status === 'selected' 
                            ? 'Retenu 🎉' 
                            : app.status === 'rejected' 
                              ? 'Non-retenu' 
                              : app.status === 'quiz_pending'
                                ? 'Test requis'
                                : 'En attente de revue'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* COMPANY JOBS MANAGE */}
          {activeSubTab === 'jobs_posted' && (
            <div className="space-y-8">
              <div className="flex justify-between items-center flex-wrap gap-4">
                <div>
                  <h2 className="text-xl font-bold text-gray-900">Gérer mes offres d&apos;emploi</h2>
                  <p className="text-xs text-gray-400">Modifiez, désactivez ou postez de nouvelles offres.</p>
                </div>
                
                <button
                  onClick={() => setShowPostForm(prev => !prev)}
                  className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-lg shadow-indigo-600/10 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Créer une offre d&apos;emploi
                </button>
              </div>

              {showPostForm && (
                <form onSubmit={handlePublishJobOffer} className="bg-white border border-indigo-100 p-8 rounded-3xl shadow-sm space-y-6 animate-pulse-once">
                  <div className="border-b pb-4">
                    <h3 className="text-lg font-bold text-gray-800">Formulaire de publication de recrutement</h3>
                    <p className="text-xs text-gray-400">Renseignez les compétences et les salaires attendus.</p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-gray-500 uppercase tracking-widest mb-1">Intitulé du poste d&apos;embauche</label>
                      <input 
                        type="text"
                        required
                        value={jobTitle}
                        onChange={e => setJobTitle(e.target.value)}
                        placeholder="Ex: Ingénieur Logiciel FullStack Javascript"
                        className="w-full p-3 text-sm bg-gray-50 border border-gray-100 rounded-xl outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-gray-500 uppercase tracking-widest mb-1">Compétences requises (séparées par des virgules)</label>
                      <input 
                        type="text"
                        required
                        value={jobSkills}
                        onChange={e => setJobSkills(e.target.value)}
                        placeholder="Ex: React, Node.js, Git, TypeScript, Redux"
                        className="w-full p-3 text-sm bg-gray-50 border border-gray-100 rounded-xl outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-gray-500 uppercase tracking-widest mb-1">Ville de l&apos;annonce</label>
                      <input 
                        type="text"
                        required
                        value={jobCity}
                        onChange={e => setJobCity(e.target.value)}
                        placeholder="Ex: Kinshasa, Télétravail"
                        className="w-full p-3 text-sm bg-gray-50 border border-gray-100 rounded-xl outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-gray-500 uppercase tracking-widest mb-1">Salaire (Mensuel ou annuel estimé)</label>
                      <input 
                        type="text"
                        required
                        value={jobSalary}
                        onChange={e => setJobSalary(e.target.value)}
                        placeholder="Ex: 1500$ - 2500$ USD"
                        className="w-full p-3 text-sm bg-gray-50 border border-gray-100 rounded-xl outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-gray-500 uppercase tracking-widest mb-1">Date limite de candidature</label>
                      <input 
                        type="date"
                        required
                        value={jobDeadline}
                        onChange={e => setJobDeadline(e.target.value)}
                        className="w-full p-3 text-sm bg-gray-50 border border-gray-100 rounded-xl outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-gray-500 uppercase tracking-widest mb-1 font-extrabold text-indigo-600 flex items-center gap-1.5 select-none">
                        Option Examen Technique IA obligatoire ?
                        <input 
                          type="checkbox"
                          checked={jobQuiz}
                          onChange={e => setJobQuiz(e.target.checked)}
                          className="w-4 h-4 border rounded"
                        />
                      </label>
                      {jobQuiz && (
                        <div className="mt-2 space-y-1">
                          <label className="block text-[10px] text-gray-400 font-bold uppercase">Note d&apos;admission (%)</label>
                          <input 
                            type="number"
                            min={20}
                            max={100}
                            value={jobScore}
                            onChange={e => setJobScore(Number(e.target.value))}
                            className="p-1 px-3 border border-indigo-100 bg-indigo-50/50 text-indigo-700 text-xs text-center rounded-xl"
                          />
                        </div>
                      )}
                    </div>

                    <div className="md:col-span-2">
                      <label className="block text-xs font-semibold text-gray-500 uppercase tracking-widest mb-1">Description et responsabilités clés du poste</label>
                      <textarea 
                        rows={4}
                        required
                        value={jobDesc}
                        onChange={e => setJobDesc(e.target.value)}
                        placeholder="Détaillez les tâches confiées, la culture d'équipe et autres..."
                        className="w-full p-4 text-sm bg-gray-50 border border-gray-100 rounded-2xl outline-none"
                      />
                    </div>

                    {/* FREE / PREMIUM TOGGLE WITH MPESA AIRTEL PAYMENT DEETS */}
                    <div className="md:col-span-2 p-5 bg-gradient-to-r from-indigo-50 to-blue-50/50 border border-indigo-100 rounded-2xl space-y-4">
                      <div className="flex items-center gap-3">
                        <label className="text-sm font-bold text-gray-800 uppercase tracking-wider flex items-center gap-2">
                          <input 
                            type="checkbox"
                            checked={jobPremium}
                            onChange={e => setJobPremium(e.target.checked)}
                            className="w-4 h-4 border border-indigo-300 rounded"
                          />
                          Activer le statut Premium de l&apos;annonce (5$) ⭐
                        </label>
                      </div>

                      {jobPremium ? (
                        <div className="text-xs space-y-2 border-l-4 border-yellow-500 pl-4 py-1 text-slate-800">
                          <p className="font-bold text-yellow-800">⭐ AVANTAGES PREMIUM : Notification instantanée aux candidats + pas besoin d'attendre la validation de l'administrateur !</p>
                          <p>💸 Paiement Mobile Money requis de 5$ USD aux coordonnées suivantes :</p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] font-mono text-indigo-950 font-bold">
                            <div>• Airtel Money : <span className="underline">+243 858739946</span></div>
                            <div>• M-Pesa : <span className="underline">+243 821456980</span></div>
                            <div>• Orange Money : <span className="underline">+243 980675115</span></div>
                          </div>
                        </div>
                      ) : (
                        <p className="text-xs text-slate-500">
                          ℹ️ Une annonce gratuite est répertoriée comme &quot;En attente de revue&quot; et nécessite d&apos;être validée manuellement par les administrateurs Jean Mateng ou David Kubaka avant sa mise en ligne publique.
                        </p>
                      )}
                    </div>

                  </div>

                  <button
                    type="submit"
                    disabled={postLoading}
                    className="px-6 py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm rounded-xl cursor-pointer"
                  >
                    {postLoading ? <RefreshCw className="w-5 h-5 animate-spin" /> : "Publier l&apos;Annonce d&apos;Emploi"}
                  </button>
                </form>
              )}

              {/* Candidates list applying to company */}
              <div className="space-y-4">
                <h3 className="text-lg font-bold text-gray-900">Afflux des candidats actifs</h3>
                
                {companyApplications.length === 0 ? (
                  <div className="bg-gray-50 border p-12 rounded-3xl text-center text-gray-400">
                    Aucune candidature n&apos;a été soumise pour l&apos;instant.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4">
                    {companyApplications.map(app => (
                      <div key={app.id} className="bg-white border border-gray-100 p-6 rounded-3xl shadow-sm space-y-4">
                        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                          <div className="flex items-center gap-4">
                            {app.candidatePhoto ? (
                              <img 
                                src={app.candidatePhoto} 
                                alt={app.candidateName} 
                                className="w-12 h-12 object-cover rounded-xl border border-gray-100 shadow-sm"
                              />
                            ) : (
                              <div className="w-12 h-12 bg-indigo-100 text-indigo-700 font-bold rounded-xl flex items-center justify-center text-base">
                                {app.candidateName.charAt(0)}
                              </div>
                            )}
                            <div>
                              <h4 className="text-base font-bold text-gray-900">{app.candidateName}</h4>
                              <p className="text-xs text-gray-400 font-bold">Poste : {app.offerTitle}</p>
                            </div>
                          </div>

                          <div className="flex gap-2 flex-wrap items-center">
                            {app.quizScore !== undefined && (
                              <span className="px-2.5 py-1 bg-amber-50 text-amber-700 text-xs font-bold rounded-lg border border-amber-100">
                                Test technique Score : {app.quizScore}%
                              </span>
                            )}
                            
                            {app.quizStatus === 'cheated' && (
                              <span className="px-2.5 py-1 bg-red-100 text-red-700 text-xs font-black rounded-lg uppercase tracking-wide">
                                🚨 Tentative de Triche détectée
                              </span>
                            )}

                            {app.aiAnalysis?.score && (
                              <span className="px-2.5 py-1 bg-indigo-50 border border-indigo-100 text-indigo-700 text-xs font-bold rounded-lg">
                                % Match IA : {app.aiAnalysis.score}%
                              </span>
                            )}

                            <span className={`px-2.5 py-1 text-xs font-bold rounded-lg capitalize ${
                              app.status === 'selected' ? 'bg-teal-50 text-teal-700' : app.status === 'rejected' ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-700'
                            }`}>
                              {app.status}
                            </span>
                          </div>
                        </div>

                        {app.coverLetter && (
                          <div className="mt-2 p-4 bg-gray-50 border border-gray-100 rounded-2xl text-xs text-gray-600 font-medium">
                            <span className="font-extrabold text-gray-800 uppercase block mb-1">📄 Lettre de motivation candidat :</span>
                            <p className="whitespace-pre-line leading-relaxed">{app.coverLetter}</p>
                          </div>
                        )}

                        {app.cvUrl && (
                          <div className="text-xs font-semibold mt-1">
                            {app.cvUrl === 'offline-fallback-placeholder' || app.cvUrl.startsWith('data:') ? (
                              <span className="text-amber-700 bg-amber-50 px-2.5 py-1 rounded-lg border border-amber-100 italic inline-block">
                                📄 CV analysé par l'IA (Transmis localement, non conservé pour optimiser l'espace de démonstration)
                              </span>
                            ) : (
                              <span>
                                📥 <a href={app.cvUrl} target="_blank" rel="noopener noreferrer" className="text-indigo-600 hover:underline hover:text-indigo-800">Consulter le CV (PDF)</a>
                              </span>
                            )}
                          </div>
                        )}

                        {/* Recruiter decision triggers */}
                        {app.status !== 'selected' && app.status !== 'rejected' && (
                          <div className="flex gap-2.5 pt-3 justify-end">
                            <button
                              onClick={() => setSelectedAppForInterview(app)}
                              className="px-4 py-2 bg-gradient-to-r from-teal-600 to-teal-700 hover:from-teal-700 hover:to-teal-800 text-white text-xs font-bold rounded-xl pointer-events-auto"
                            >
                              Convoquer pour Entretien ✨
                            </button>
                            <button
                              onClick={() => handleRejectCandidate(app.id, app.candidateId, app.offerTitle)}
                              className="px-4 py-2 border border-red-200 text-red-700 hover:bg-red-50 text-xs font-bold rounded-xl pointer-events-auto"
                            >
                              Décliner
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* DYNAMIC INTEGRATED RECRUITMENT RANKING IA DASHBOARD */}
          {activeSubTab === 'recruitment_ia' && (
            <div className="space-y-8">
              <div>
                <h2 className="text-xl font-bold text-gray-900 flex items-center gap-1.5 matches">
                  <Sparkles className="w-5 h-5 text-indigo-600 animate-pulse" />
                  Tri Intelligent & Analyses Prédictives Gemini API
                </h2>
                <p className="text-xs text-gray-400">Sélectionnez une de vos offres pour lancer l&apos;analyse comparative.</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {companyOffers.map(o => (
                  <div 
                    key={o.id}
                    onClick={() => handleAIApplicantsRecommendation(o)}
                    className="p-5 border border-indigo-100 hover:border-indigo-400 bg-indigo-50/20 rounded-2xl cursor-pointer transition-all flex flex-col justify-between"
                  >
                    <div>
                      <h3 className="text-sm font-bold text-gray-900">{o.title}</h3>
                      <p className="text-xs text-indigo-700 font-semibold mt-1">Ville : {o.city}</p>
                    </div>
                    <div className="pt-3 flex justify-between items-center text-[11px] font-bold text-indigo-600 uppercase tracking-wider">
                      <span>Lancer classement IA</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </div>
                  </div>
                ))}
              </div>

              {rankingLoading && (
                <div className="flex flex-col items-center justify-center p-8 text-sm text-indigo-600 font-semibold gap-3">
                  <RefreshCw className="w-6 h-6 animate-spin text-indigo-600" />
                  <span>Calcul du classement par les réseaux de neurones sémantiques de Gemini...</span>
                </div>
              )}

              {rankingPayload && (
                <div className="bg-white border rounded-[28px] p-8 shadow-sm space-y-6 animate-pulse-once">
                  <h3 className="text-lg font-bold text-gray-900">Résultat du Tri Sémantique KaziAI</h3>
                  
                  <div className="space-y-4">
                    {rankingPayload.ranking.map((cand, idx) => (
                      <div key={idx} className="p-4 bg-gray-50 rounded-xl flex items-start gap-4 justify-between border-l-4 border-indigo-500">
                        <div className="space-y-1">
                          <h4 className="text-sm font-bold text-gray-900">{cand.name}</h4>
                          <p className="text-xs text-gray-600 leading-relaxed font-semibold">{cand.keyReason}</p>
                        </div>
                        <div className="px-3 py-1 bg-indigo-100 text-indigo-700 font-bold text-xs rounded-lg shrink-0">
                          {cand.fitScore}% Match
                        </div>
                      </div>
                    ))}
                  </div>

                  {rankingPayload.recommendations && (
                    <div className="mt-5 p-5 bg-gradient-to-r from-teal-50 to-blue-50/50 border border-teal-100 rounded-2xl text-xs space-y-2">
                      <span className="font-extrabold text-teal-800 uppercase tracking-widest block">💡 Recommandations stratégiques et conseils d&apos;embauche :</span>
                      <ul className="list-disc pl-4 space-y-1.5 text-slate-800 font-semibold">
                        {rankingPayload.recommendations.map((rec, i) => (
                          <li key={i}>{rec}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ADMIN VALIDATION FLOW QUEUE */}
          {activeSubTab === 'admin_validate' && (
            <div className="space-y-8">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="p-6 bg-white border rounded-2xl shadow-sm leading-tight">
                  <span className="text-xs text-gray-400 font-bold block mb-1">UTILISATEURS</span>
                  <div className="text-2xl font-black text-slate-900">{adminStats.usersCount}</div>
                </div>
                <div className="p-6 bg-white border rounded-2xl shadow-sm leading-tight">
                  <span className="text-xs text-gray-400 font-bold block mb-1">ENTREPRISES PARTNERS</span>
                  <div className="text-2xl font-black text-slate-900">{adminStats.companiesCount}</div>
                </div>
                <div className="p-6 bg-white border rounded-2xl shadow-sm leading-tight">
                  <span className="text-xs text-gray-400 font-bold block mb-1">ANNONCES D&apos;EMPLOIS</span>
                  <div className="text-2xl font-black text-slate-900">{adminStats.offersCount}</div>
                </div>
                <div className="p-6 bg-amber-50 border border-amber-100 rounded-2xl shadow-sm leading-tight">
                  <span className="text-xs text-amber-700 font-bold block mb-1">FONDS TRANSACTIONNELS ($)</span>
                  <div className="text-2xl font-black text-amber-900">${adminStats.totalCoins}.00 USD</div>
                </div>
              </div>

              <div>
                <h3 className="text-lg font-bold text-gray-900 mb-4">Offres d&apos;emploi gratuites en attente de modération</h3>
                {unapprovedOffers.length === 0 ? (
                  <div className="bg-gray-50 border border-dashed p-10 rounded-2xl text-center text-sm text-gray-400">
                    Aucune offre d&apos;emploi gratuite en attente.
                  </div>
                ) : (
                  <div className="space-y-4">
                    {unapprovedOffers.map(o => (
                      <div key={o.id} className="p-6 bg-white border border-gray-100 rounded-3xl shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                        <div className="space-y-2">
                          <h4 className="text-base font-bold text-gray-900">{o.title}</h4>
                          <p className="text-xs text-gray-500 font-semibold">Par : {o.companyName} • Ville : {o.city} • Salaire : {o.salary}</p>
                          <p className="text-xs text-gray-650 max-w-2xl">{o.description}</p>
                        </div>
                        <div className="flex gap-2.5 shrink-0">
                          <button
                            onClick={() => handleAdminApproveOffer(o.id, o.title, o.companyId)}
                            className="px-4 py-2 bg-gradient-to-r from-teal-600 to-teal-700 hover:from-teal-700 hover:to-teal-800 text-white text-xs font-bold rounded-xl cursor-pointer"
                          >
                            Approuver la mise en ligne
                          </button>
                          <button
                            onClick={() => handleAdminDeleteOffer(o.id)}
                            className="px-4 py-2 bg-red-50 text-red-600 text-xs font-bold rounded-xl hover:bg-red-100"
                          >
                            Supprimer
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

        </motion.div>
      </AnimatePresence>

      {/* Renders Presential Interview Details Modal popup */}
      <AnimatePresence>
        {selectedAppForInterview && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-3xl p-8 max-w-md w-full border border-gray-100 shadow-2xl space-y-5 text-left relative"
            >
              <button 
                onClick={() => setSelectedAppForInterview(null)}
                className="absolute top-4 right-4 p-2 text-gray-400 hover:text-gray-900 rounded-full"
              >
                <X className="w-5 h-5" />
              </button>

              <h2 className="text-lg font-bold text-gray-900">Planifier l&apos;entretien de recrutement</h2>
              <p className="text-xs text-gray-500">Saisissez les paramètres de convocation physique ou vidéo.</p>

              <form onSubmit={handleInterviewSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-500 mb-1 uppercase">Date</label>
                  <input 
                    type="date"
                    required
                    value={intDate}
                    onChange={e => setIntDate(e.target.value)}
                    className="w-full p-2.5 text-sm bg-gray-50 border border-gray-100 rounded-xl outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-500 mb-1 uppercase">Heure</label>
                  <input 
                    type="time"
                    required
                    value={intTime}
                    onChange={e => setIntTime(e.target.value)}
                    className="w-full p-2.5 text-sm bg-gray-50 border border-gray-100 rounded-xl outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-500 mb-1 uppercase">Lieu de l&apos;entretien</label>
                  <input 
                    type="text"
                    required
                    placeholder="Ex: Siège social KaziAI, Gombe"
                    value={intAddress}
                    onChange={e => setIntAddress(e.target.value)}
                    className="w-full p-2.5 text-sm bg-gray-50 border border-gray-100 rounded-xl outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-500 mb-1 uppercase">Contact de l&apos;interviewer</label>
                  <input 
                    type="text"
                    required
                    placeholder="Ex: RH David Kubaka (+243 821...)"
                    value={intContact}
                    onChange={e => setIntContact(e.target.value)}
                    className="w-full p-2.5 text-sm bg-gray-50 border border-gray-100 rounded-xl outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submittingInterview}
                  className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold rounded-xl"
                >
                  {submittingInterview ? "Transmission de convocation..." : "Confirmer la convocation"}
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
