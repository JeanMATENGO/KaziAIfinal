import React, { useState, useEffect } from 'react';
import { db } from '../lib/firebase';
import { collection, query, where, getDocs, addDoc, doc, getDoc, updateDoc } from 'firebase/firestore';
import { JobOffer, UserProfile, Application } from '../types';
import { 
  Search, MapPin, Briefcase, Filter, ArrowRight, DollarSign, BookOpen, 
  Settings, Award, Sparkles, CheckCircle, RefreshCw, X, FileText, UploadCloud, AlertCircle, ShieldAlert
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { uploadFile } from '../lib/storage-helper';

interface JobsViewProps {
  currentUser: any;
  userProfile: UserProfile | null;
  selectedJob: JobOffer | null;
  onClearSelectedJob: () => void;
  onSuggestTab: (tab: 'dashboard') => void;
}

export function JobsView({ currentUser, userProfile, selectedJob, onClearSelectedJob, onSuggestTab }: JobsViewProps) {
  const isAdmin = currentUser && (
    currentUser.email === "jeanmatengo5@gmail.com" || 
    currentUser.email === "cubakadavid705@gmail.com"
  );

  const [allOffers, setAllOffers] = useState<JobOffer[]>([]);
  const [filteredOffers, setFilteredOffers] = useState<JobOffer[]>([]);
  const [loading, setLoading] = useState(true);

  // Filter criteria states
  const [searchTerm, setSearchTerm] = useState('');
  const [cityFilter, setCityFilter] = useState('');
  const [studyFilter, setStudyFilter] = useState('');
  
  // Application form state
  const [activeJobDetail, setActiveJobDetail] = useState<JobOffer | null>(null);
  const [showApplyModal, setShowApplyModal] = useState(false);
  
  // Applying states
  const [applicantPhoto, setApplicantPhoto] = useState<File | null>(null);
  const [applicantCv, setApplicantCv] = useState<File | null>(null);
  const [coverLetterText, setCoverLetterText] = useState('');
  const [additionalDetails, setAdditionalDetails] = useState('');
  
  // Gen AI action states
  const [generatingLetter, setGeneratingLetter] = useState(false);
  const [submittingApp, setSubmittingApp] = useState(false);
  const [appSuccess, setAppSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // States for live interactive technical test right inside the application modal
  const [submittedAppId, setSubmittedAppId] = useState<string | null>(null);
  const [modalQuizQuestions, setModalQuizQuestions] = useState<any[]>([]);
  const [modalCurrentQuestionIdx, setModalCurrentQuestionIdx] = useState(0);
  const [modalQuizTimer, setModalQuizTimer] = useState(15);
  const [modalQuizAnswers, setModalQuizAnswers] = useState<number[]>([]);
  const [modalQuizFinished, setModalQuizFinished] = useState(false);
  const [modalQuizScore, setModalQuizScore] = useState<number | null>(null);
  const [modalQuizCheated, setModalQuizCheated] = useState(false);
  const [modalQuizStarted, setModalQuizStarted] = useState(false);

  // Focus-monitoring timer loop for candidate live exam inside JobsView modal
  useEffect(() => {
    if (!showApplyModal || !appSuccess || modalQuizQuestions.length === 0 || modalQuizFinished || modalQuizCheated || !modalQuizStarted) {
      return;
    }

    const interval = setInterval(() => {
      setModalQuizTimer(prev => {
        if (prev <= 1) {
          // Exceeds response, auto inject -1 incorrect answer index
          handleModalQuizNext(-1);
          return 15;
        }
        return prev - 1;
      });
    }, 1000);

    // Anti-cheat loss of focus
    const handleAntiCheatLossFocus = async () => {
      console.warn("[KaziAI] Lost window focus during active modal quiz. Auto reject.");
      clearInterval(interval);
      setModalQuizCheated(true);
      if (submittedAppId) {
        try {
          const appRef = doc(db, 'applications', submittedAppId);
          await updateDoc(appRef, {
            quizStatus: 'cheated',
            quizScore: 0,
            status: 'rejected'
          });
          
          await addDoc(collection(db, 'notifications'), {
            userId: currentUser?.uid,
            title: "Test Technique Annulé - Tentative de Triche",
            message: `Votre questionnaire a été annulé car vous avez quitté la page. Score fixé à 0% d'office.`,
            type: 'alert',
            isRead: false,
            createdAt: new Date().toISOString()
          });
        } catch (err) {
          console.error("Failed to flag cheated state in modal:", err);
        }
      }
    };

    window.addEventListener('blur', handleAntiCheatLossFocus);

    return () => {
      clearInterval(interval);
      window.removeEventListener('blur', handleAntiCheatLossFocus);
    };
  }, [showApplyModal, appSuccess, modalQuizQuestions, modalCurrentQuestionIdx, modalQuizFinished, modalQuizCheated, submittedAppId, modalQuizStarted]);

  const handleModalQuizNext = async (selectedIdx: number) => {
    const updatedAnswers = [...modalQuizAnswers, selectedIdx];
    setModalQuizAnswers(updatedAnswers);

    if (modalCurrentQuestionIdx + 1 < modalQuizQuestions.length) {
      setModalCurrentQuestionIdx(prev => prev + 1);
      setModalQuizTimer(15);
    } else {
      // Evaluate quiz score
      let correctCount = 0;
      modalQuizQuestions.forEach((q, idx) => {
        if (updatedAnswers[idx] === q.answerIndex) {
          correctCount += 1;
        }
      });

      const finalPercent = Math.round((correctCount / modalQuizQuestions.length) * 100);
      setModalQuizScore(finalPercent);
      setModalQuizFinished(true);

      // Save to Firebase
      if (submittedAppId && activeJobDetail) {
        try {
          const passThreshold = activeJobDetail.passingScore || 50;
          const isPassed = finalPercent >= passThreshold;
          const finalStatus = isPassed ? 'pending' : 'rejected';

          const appRef = doc(db, 'applications', submittedAppId);
          await updateDoc(appRef, {
            quizStatus: 'completed',
            quizScore: finalPercent,
            status: finalStatus
          });

          // Notify candidate
          await addDoc(collection(db, 'notifications'), {
            userId: currentUser.uid,
            title: "Résultat du Test Technique IA",
            message: `Vous avez obtenu ${finalPercent}% au test technique pour ${activeJobDetail.title}.`,
            type: isPassed ? 'success' : 'alert',
            isRead: false,
            createdAt: new Date().toISOString()
          });
        } catch (err) {
          console.error("Error saving modal quiz grade:", err);
        }
      }
    }
  };

  useEffect(() => {
    async function loadJobOffers() {
      try {
        setLoading(true);
        const offersRef = collection(db, 'offers');
        // Retrieve only approved and active postings
        const q = query(offersRef, where('status', '==', 'active'), where('isApproved', '==', true));
        const snap = await getDocs(q);
        const items: JobOffer[] = [];
        snap.forEach(d => {
          items.push({ id: d.id, ...d.data() } as JobOffer);
        });
        setAllOffers(items);
        setFilteredOffers(items);
      } catch (err) {
        console.error("Error retrieving job offers:", err);
      } finally {
        setLoading(false);
      }
    }
    loadJobOffers();
  }, []);

  // Sync selected job parameter from home dashboard
  useEffect(() => {
    if (selectedJob) {
      setActiveJobDetail(selectedJob);
      onClearSelectedJob();
    }
  }, [selectedJob]);

  // Handle live search matching
  useEffect(() => {
    let result = allOffers;

    if (searchTerm) {
      const s = searchTerm.toLowerCase();
      result = result.filter(o => 
        o.title.toLowerCase().includes(s) || 
        o.description.toLowerCase().includes(s) || 
        o.companyName.toLowerCase().includes(s) || 
        o.skills.toLowerCase().includes(s)
      );
    }

    if (cityFilter) {
      const c = cityFilter.toLowerCase();
      result = result.filter(o => o.city.toLowerCase().includes(c));
    }

    if (studyFilter) {
      const st = studyFilter.toLowerCase();
      result = result.filter(o => o.studyLevel.toLowerCase().includes(st));
    }

    setFilteredOffers(result);
  }, [searchTerm, cityFilter, studyFilter, allOffers]);

  // Custom AI Letter Generation with Gemini proxy
  const handleAILetterGeneration = async () => {
    if (!currentUser) {
      setErrorMessage("Veuillez vous connecter pour générer une lettre avec Gemini.");
      return;
    }
    if (!userProfile?.candidateProfile && !isAdmin) {
      setErrorMessage("Veuillez d'abord compléter votre profil de candidat dans l'onglet Dashboard.");
      return;
    }

    setGeneratingLetter(true);
    setErrorMessage(null);
    try {
      const response = await fetch('/api/generate-cover-letter', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          candidate: {
            displayName: userProfile?.displayName || currentUser.email.split('@')[0],
            skills: userProfile?.candidateProfile?.skills || "Management de projet, Recrutement RH, Intégration IA, Coordination de systèmes complexes, Relations Partenariats, Leadership exécutif",
            experience: userProfile?.candidateProfile?.experience || "Plus de 5 ans d'expérience dans la direction de projets d'ingénierie et de consulting, facilitation numérique et pilotage administratif d'entreprises",
            degrees: userProfile?.candidateProfile?.degrees || "Master en Systèmes d'Information Avancés / Leadership Exécutif",
          },
          offer: {
            title: activeJobDetail?.title,
            companyName: activeJobDetail?.companyName,
            sector: activeJobDetail?.skills,
            description: activeJobDetail?.description,
          }
        }),
      });

      if (!response.ok) {
        throw new Error("Impossible de générer la lettre. La clé d'API est manquante ou le serveur a échoué.");
      }

      const data = await response.json();
      if (data.letter) {
        setCoverLetterText(data.letter);
      } else {
        throw new Error("L'intelligence artificielle n'a renvoyé aucun texte.");
      }
    } catch (err: any) {
      console.error(err);
      setErrorMessage(err.message || "Erreur de communication avec le serveur intelligent.");
    } finally {
      setGeneratingLetter(false);
    }
  };

  // Submit Application Form to Firestore
  const handleApplySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      setErrorMessage("Veuillez vous inscrire ou vous connecter pour postuler.");
      return;
    }
    if (!activeJobDetail) return;

    setSubmittingApp(true);
    setErrorMessage(null);

    try {
      // 1. Upload files to Storage / Fallbacks
      let finalPhotoUrl = userProfile?.photoUrl || '';
      let finalCvUrl = '';

      if (applicantPhoto) {
        finalPhotoUrl = await uploadFile(applicantPhoto, 'applicant_photos');
      }
      if (applicantCv) {
        finalCvUrl = await uploadFile(applicantCv, 'applicant_cvs');
      }

      // 2. Setup candidate payload
      const candidatePayload = {
        displayName: userProfile?.displayName || currentUser.email.split('@')[0],
        skills: userProfile?.candidateProfile?.skills || "Compétences de base",
        experience: userProfile?.candidateProfile?.experience || "Niveau débutant",
        degrees: userProfile?.candidateProfile?.degrees || "Diplôme de base",
        additionalInfo: additionalDetails,
        photoUrl: finalPhotoUrl,
        cvUrl: finalCvUrl
      };

      // 3. Invoke Server Side AI matching (Analyze CV) with tight timeout
      let aiResult = null;
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 6500); // 6.5s client-side limit
        
        const analyzeResponse = await fetch('/api/analyze-cv', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            candidate: candidatePayload,
            offer: activeJobDetail
          }),
          signal: controller.signal
        });
        clearTimeout(timeoutId);
        if (analyzeResponse.ok) {
          aiResult = await analyzeResponse.json();
        }
      } catch (e) {
        console.warn("Server side CV Analysis timed out, was aborted, or crashed. Proceeding with robust fallback metrics...", e);
      }

      // 4. If AI Quiz is requested, generate QCM set with tight timeout
      let liveQuizQuestions: any[] = [];
      if (activeJobDetail.quizEnabled) {
        try {
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 5000); // 5s client-side limit

          const quizResponse = await fetch('/api/generate-quiz', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ offer: activeJobDetail }),
            signal: controller.signal
          });
          clearTimeout(timeoutId);
          if (quizResponse.ok) {
             const data = await quizResponse.json();
             if (data.questions && data.questions.length > 0) {
               liveQuizQuestions = data.questions;
             }
          }
        } catch (err) {
          console.warn("Failing generate-quiz fallback to mock offline set", err);
          liveQuizQuestions = [
            { question: "Quelle est votre approche de travail principale ?", options: ["Autonomie complète", "Méthode Agile", "Livraison classique Cascade", "Travail purement individuel"], answerIndex: 1 },
            { question: "Quelle méthode est idéale pour garantir la qualité de livraison d'un projet ?", options: ["Ne faire aucun test unitaire", "Suivi de sprints Agiles avec validation continue", "Prendre des décisions au hasard", "Ignorer les retours des utilisateurs finaux"], answerIndex: 1 }
          ];
        }
      }

      // 5. Submit Application record to Firestore
      const newAppRef = await addDoc(collection(db, 'applications'), {
        offerId: activeJobDetail.id,
        offerTitle: activeJobDetail.title,
        companyId: activeJobDetail.companyId,
        candidateId: currentUser.uid,
        candidateName: userProfile?.displayName || currentUser.email.split('@')[0],
        candidatePhoto: (finalPhotoUrl && finalPhotoUrl.length > 50000)
          ? "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150"
          : finalPhotoUrl,
        candidateEmail: currentUser.email,
        cvUrl: (finalCvUrl && finalCvUrl.length > 50000)
          ? "offline-fallback-placeholder"
          : finalCvUrl,
        coverLetter: coverLetterText,
        aiAnalysis: aiResult, // Match scoring, strengths, weaknesses, etc.
        quizQuestions: liveQuizQuestions,
        quizStatus: activeJobDetail.quizEnabled ? 'not_started' : 'completed',
        quizScore: activeJobDetail.quizEnabled ? 0 : 100,
        status: activeJobDetail.quizEnabled ? 'quiz_pending' : 'pending',
        createdAt: new Date().toISOString()
      });

      // Store the document reference and questions to run the interactive test in the modal
      setSubmittedAppId(newAppRef.id);
      setModalQuizQuestions(liveQuizQuestions);
      setModalCurrentQuestionIdx(0);
      setModalQuizTimer(15);
      setModalQuizAnswers([]);
      setModalQuizFinished(false);
      setModalQuizScore(null);
      setModalQuizCheated(false);
      setModalQuizStarted(false);

      // Show alert & success status
      setAppSuccess(true);
      
      // Auto register notify item
      await addDoc(collection(db, 'notifications'), {
        userId: currentUser.uid,
        title: "Candidature Envoyée !",
        message: `Votre candidature pour le poste de ${activeJobDetail.title} a bien été enregistrée.`,
        type: 'info',
        isRead: false,
        createdAt: new Date().toISOString()
      });

    } catch (err: any) {
      console.error(err);
      setErrorMessage(err.message || "Impossible de soumettre la candidature.");
    } finally {
      setSubmittingApp(false);
    }
  };

  return (
    <div className="space-y-8 pb-16">
      
      {/* Search Header Row */}
      <section className="bg-white border border-gray-100 rounded-3xl p-6 shadow-sm">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          
          <div className="flex items-center gap-2.5 px-3 py-2 bg-gray-50 border border-gray-100 rounded-2xl">
            <Search className="w-5 h-5 text-indigo-500 shrink-0" />
            <input 
              type="text" 
              placeholder="Rechercher par poste, mots-clés ou tag..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="bg-transparent text-sm w-full outline-none text-gray-800"
            />
          </div>

          <div className="flex items-center gap-2.5 px-3 py-2 bg-gray-50 border border-gray-100 rounded-2xl">
            <MapPin className="w-5 h-5 text-indigo-500 shrink-0" />
            <input 
              type="text" 
              placeholder="Rechercher une ville..."
              value={cityFilter}
              onChange={e => setCityFilter(e.target.value)}
              className="bg-transparent text-sm w-full outline-none text-gray-800"
            />
          </div>

          <div className="flex items-center gap-2.5 px-3 py-2 bg-gray-50 border border-gray-100 rounded-2xl">
            <Award className="w-5 h-5 text-indigo-500 shrink-0" />
            <input 
              type="text" 
              placeholder="Filtrer par niveau (Master, etc.)"
              value={studyFilter}
              onChange={e => setStudyFilter(e.target.value)}
              className="bg-transparent text-sm w-full outline-none text-gray-800"
            />
          </div>

        </div>
      </section>

      {/* Main Jobs Listing and Detail Dual-Column Split */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
        
        {/* Left List Pane */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex justify-between items-center px-1">
            <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
              <Filter className="w-4 h-4 text-indigo-600" />
              {filteredOffers.length} {filteredOffers.length > 1 ? "offres trouvées" : "offre trouvée"}
            </h2>
          </div>

          {loading ? (
            <div className="space-y-4">
              {[1, 2, 3].map(n => (
                <div key={n} className="bg-white border border-gray-100 p-6 rounded-2xl animate-pulse space-y-3">
                  <div className="h-5 bg-gray-100 rounded w-1/2" />
                  <div className="h-4 bg-gray-50 rounded w-1/4" />
                </div>
              ))}
            </div>
          ) : filteredOffers.length === 0 ? (
            <div className="bg-gray-50 border border-dashed border-gray-200 p-10 rounded-3xl text-center space-y-2">
              <p className="text-gray-500 text-sm font-semibold">Aucun poste ne correspond à vos filtres.</p>
              <button 
                onClick={() => { setSearchTerm(''); setCityFilter(''); setStudyFilter(''); }}
                className="text-xs text-indigo-600 font-bold hover:underline cursor-pointer"
              >
                Réinitialiser les filtres
              </button>
            </div>
          ) : (
            <div className="space-y-3 overflow-y-auto max-h-[600px] pr-1">
              {filteredOffers.map(o => (
                <div 
                  key={o.id}
                  onClick={() => setActiveJobDetail(o)}
                  className={`p-5 rounded-2xl cursor-pointer border transition-all text-left block ${
                    activeJobDetail?.id === o.id 
                    ? 'bg-indigo-50/50 border-indigo-200 shadow-md ring-1 ring-indigo-100' 
                    : 'bg-white hover:bg-gray-50/50 border-gray-100 hover:border-gray-200'
                  }`}
                >
                  <div className="flex items-start gap-4">
                    {o.companyLogo ? (
                      <img 
                        src={o.companyLogo} 
                        alt={o.companyName} 
                        referrerPolicy="no-referrer"
                        className="w-11 h-11 object-cover rounded-xl border border-gray-100 shrink-0"
                      />
                    ) : (
                      <div className="w-11 h-11 bg-indigo-50 text-indigo-600 text-sm font-bold rounded-xl flex items-center justify-center shrink-0 uppercase">
                        {o.companyName.charAt(0)}
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <h3 className="text-sm font-bold text-gray-900 truncate">{o.title}</h3>
                      <p className="text-xs text-gray-500 truncate font-semibold">{o.companyName}</p>
                      
                      <div className="flex items-center gap-1 text-[10px] text-gray-400 font-medium mt-2">
                        <MapPin className="w-3 h-3 text-red-400 shrink-0" />
                        <span>{o.city}, {o.country}</span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right Details Pane / Onboarding action */}
        <div className="lg:col-span-3">
          <AnimatePresence mode="wait">
            {activeJobDetail ? (
              <motion.div 
                key={activeJobDetail.id}
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                className="bg-white border border-gray-100 rounded-3xl p-8 shadow-sm space-y-6 sticky top-4"
              >
                {/* Header detail */}
                <div className="flex justify-between items-start gap-4">
                  <div className="flex items-center gap-4">
                    {activeJobDetail.companyLogo ? (
                      <img 
                        src={activeJobDetail.companyLogo} 
                        alt={activeJobDetail.companyName} 
                        referrerPolicy="no-referrer"
                        className="w-16 h-16 object-cover rounded-2xl border border-gray-100 shadow-sm"
                      />
                    ) : (
                      <div className="w-16 h-16 bg-indigo-50 text-indigo-600 text-2xl font-bold rounded-2xl flex items-center justify-center">
                        {activeJobDetail.companyName.charAt(0)}
                      </div>
                    )}
                    <div>
                      <h1 className="text-2xl font-bold text-gray-900">{activeJobDetail.title}</h1>
                      <p className="text-sm font-semibold text-gray-500">{activeJobDetail.companyName}</p>
                    </div>
                  </div>
                  {activeJobDetail.isPremium && (
                    <span className="px-3 py-1 bg-yellow-50 border border-yellow-200 text-yellow-800 text-xs font-bold rounded-full uppercase tracking-wider">
                      Premium ⭐
                    </span>
                  )}
                </div>

                {/* Characteristics block */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-4 bg-gray-50 rounded-2xl text-xs">
                  <div>
                    <span className="text-gray-400 block font-semibold mb-1 uppercase tracking-wider">Ville</span>
                    <span className="text-gray-900 font-bold flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                      {activeJobDetail.city}
                    </span>
                  </div>
                  <div>
                    <span className="text-gray-400 block font-semibold mb-1 uppercase tracking-wider">Salaire</span>
                    <span className="text-gray-900 font-bold flex items-center gap-1">
                      <DollarSign className="w-3.5 h-3.5 text-teal-500 shrink-0" />
                      {activeJobDetail.salary || "Non spécifié"}
                    </span>
                  </div>
                  <div>
                    <span className="text-gray-400 block font-semibold mb-1 uppercase tracking-wider">Diplôme requis</span>
                    <span className="text-gray-900 font-bold flex items-center gap-1">
                      <BookOpen className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                      {activeJobDetail.studyLevel}
                    </span>
                  </div>
                  <div>
                    <span className="text-gray-400 block font-semibold mb-1 uppercase tracking-wider">Expérience</span>
                    <span className="text-gray-900 font-bold flex items-center gap-1">
                      <Award className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                      {activeJobDetail.experience}
                    </span>
                  </div>
                </div>

                <hr className="border-gray-100" />

                {/* Rich Descriptions and components */}
                <div className="space-y-4">
                  <div>
                    <h3 className="text-sm font-bold text-gray-900 uppercase tracking-widest mb-1.5">Description du poste</h3>
                    <p className="text-sm text-gray-600 leading-relaxed whitespace-pre-line">{activeJobDetail.description}</p>
                  </div>

                  <div>
                    <h3 className="text-sm font-bold text-gray-900 uppercase tracking-widest mb-1.5">Compétences recherchées</h3>
                    <div className="flex gap-1.5 flex-wrap">
                      {activeJobDetail.skills.split(',').map((skill, index) => (
                        <span key={index} className="px-3 py-1 bg-indigo-50 border border-indigo-100 text-indigo-700 text-xs font-semibold rounded-lg">
                          {skill.trim()}
                        </span>
                      ))}
                    </div>
                  </div>

                  {activeJobDetail.quizEnabled && (
                    <div className="p-4 bg-teal-50 border border-teal-100 rounded-2xl flex items-start gap-3 text-teal-900">
                      <Sparkles className="w-5 h-5 text-teal-600 shrink-0 mt-0.5" />
                      <div>
                        <h4 className="text-sm font-bold">Test d&apos;évaluation IA requis</h4>
                        <p className="text-xs text-teal-700 mt-1">
                          Pour valider votre candidature à ce poste, vous devrez passer un test technique automatisé de 10 questions générées à la volée par Gemini AI pour valider vos compétences.
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                {/* Submitting Actions */}
                <div className="pt-6 border-t border-gray-100 flex items-center justify-between">
                  <div className="text-xs text-gray-400 font-semibold uppercase tracking-wider">
                    Limite: {activeJobDetail.deadline}
                  </div>
                  
                  {userProfile?.role === 'company' && !isAdmin ? (
                    <span className="text-xs text-gray-400 italic">Compte Entreprise</span>
                  ) : (
                    <button 
                      onClick={() => {
                        setShowApplyModal(true);
                        setAppSuccess(false);
                        setErrorMessage(null);
                        setCoverLetterText('');
                        setSubmittedAppId(null);
                        setModalQuizQuestions([]);
                        setModalCurrentQuestionIdx(0);
                        setModalQuizTimer(15);
                        setModalQuizAnswers([]);
                        setModalQuizFinished(false);
                        setModalQuizScore(null);
                        setModalQuizCheated(false);
                      }}
                      className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm rounded-xl cursor-pointer flex items-center gap-2 shadow-lg shadow-indigo-600/10 transition-all"
                    >
                      Postuler Directement
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </motion.div>
            ) : (
              <div className="bg-gray-50 border border-gray-100 rounded-3xl p-12 text-center text-gray-400 flex flex-col items-center justify-center min-h-[400px]">
                <Briefcase className="w-8 h-8 text-indigo-200 mb-3" />
                <p className="font-semibold text-sm">Sélectionnez une offre à gauche pour voir les détails d&apos;embauche.</p>
              </div>
            )}
          </AnimatePresence>
        </div>

      </div>

      {/* Online application Sliding dialog */}
      <AnimatePresence>
        {showApplyModal && activeJobDetail && (
          <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-3xl p-8 max-w-2xl w-full border border-gray-100 shadow-2xl space-y-6 max-h-[90vh] overflow-y-auto text-left relative"
            >
              <button 
                onClick={() => setShowApplyModal(false)}
                className="absolute top-4 right-4 p-2 text-gray-400 hover:text-gray-900 rounded-full hover:bg-gray-50 transition-all"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="border-b border-gray-100 pb-4">
                <span className="text-xs text-indigo-600 font-bold uppercase tracking-widest block mb-1">Candidature en Ligne</span>
                <h2 className="text-xl font-bold text-gray-900">{activeJobDetail.title}</h2>
                <p className="text-xs text-gray-500">chez {activeJobDetail.companyName}</p>
              </div>

              {appSuccess ? (
                <div className="space-y-6 py-4">
                  {activeJobDetail.quizEnabled && modalQuizQuestions.length > 0 ? (
                    modalQuizCheated ? (
                      <div className="bg-red-50 text-red-900 border border-red-100 rounded-3xl p-8 text-center space-y-4">
                        <div className="w-16 h-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto">
                          <ShieldAlert className="w-10 h-10 animate-pulse" />
                        </div>
                        <h3 className="text-xl font-black uppercase tracking-wider text-red-700">Test Technique Annulé !</h3>
                        <p className="text-sm text-red-800 leading-relaxed max-w-md mx-auto">
                          Une perte de focus ou un changement d&apos;onglet a été détecté durant l&apos;évaluation technique. Conformément aux règles d&apos;anti-triche, votre test a été invalidé avec un score de 0% et votre dossier rejeté d&apos;office.
                        </p>
                        <button
                          onClick={() => {
                            setShowApplyModal(false);
                            setAppSuccess(false);
                          }}
                          className="px-6 py-3 bg-red-600 hover:bg-red-700 text-white font-bold rounded-xl cursor-pointer"
                        >
                          Fermer la fenêtre (Échec)
                        </button>
                      </div>
                    ) : modalQuizFinished ? (
                      <div className="bg-emerald-50 text-emerald-950 border border-emerald-100 rounded-3xl p-8 text-center space-y-5">
                        <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
                          <CheckCircle className="w-10 h-10" />
                        </div>
                        <h3 className="text-xl font-bold text-emerald-900">Évaluation Technique Terminée !</h3>
                        
                        <div className="p-5 bg-white border border-emerald-100 rounded-2xl max-w-md mx-auto space-y-2 text-center">
                          <span className="text-xs text-gray-500 font-bold uppercase tracking-widest block">Votre Résultat</span>
                          <span className="text-4xl font-extrabold text-indigo-600 block">{modalQuizScore}%</span>
                          <p className="text-xs text-slate-600">
                            Seuil exigé par l&apos;employeur : {activeJobDetail.passingScore || 50}%
                          </p>
                        </div>

                        <p className="text-sm text-emerald-800 max-w-md mx-auto leading-relaxed">
                          {modalQuizScore !== null && modalQuizScore >= (activeJobDetail.passingScore || 50) ? (
                            <span className="font-semibold text-emerald-900">
                              Félicitations, vous avez validé le test technique ! Votre dossier est désormais en cours d&apos;examen auprès des équipes de recrutement.
                            </span>
                          ) : (
                            <span className="text-amber-900 font-semibold">
                              Votre score est inférieur au critère minimal fixé pour ce poste. Votre dossier de candidature est automatiquement rejeté.
                            </span>
                          )}
                        </p>

                        <button
                          onClick={() => {
                            setShowApplyModal(false);
                            setAppSuccess(false);
                          }}
                          className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl cursor-pointer"
                        >
                          Terminer et Fermer
                        </button>
                      </div>
                    ) : !modalQuizStarted ? (
                      <div className="border border-indigo-100 rounded-3xl p-8 bg-indigo-50/20 space-y-5">
                        <div className="flex gap-4 items-start">
                          <div className="p-3 bg-indigo-100 text-indigo-700 rounded-2xl">
                            <Sparkles className="w-6 h-6 animate-pulse" />
                          </div>
                          <div>
                            <span className="text-xs text-indigo-600 font-bold uppercase tracking-widest block mb-1">
                              Étape Obligatoire Recommandée !
                            </span>
                            <h3 className="text-lg font-bold text-gray-900">Test Technique IA Immédiat</h3>
                            <p className="text-xs text-gray-600 mt-1">
                              Pour valider définitivement votre candidature, répondez dès maintenant aux 10 questions techniques générées par l&apos;IA à partir de votre CV et de l&apos;offre d&apos;emploi.
                            </p>
                          </div>
                        </div>

                        <div className="bg-white border border-indigo-100 rounded-2xl p-4 text-xs text-gray-700 space-y-2.5">
                          <span className="font-bold text-gray-900 uppercase tracking-widest text-[10px] block">📚 RÈGLES DE L&apos;EXAMEN :</span>
                          <div className="flex items-center gap-2">
                            <span className="w-1.5 h-1.5 bg-indigo-600 rounded-full"></span>
                            <span>⏱️ <strong>15 secondes</strong> de réflexion autorisées par question.</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="w-1.5 h-1.5 bg-indigo-600 rounded-full"></span>
                            <span>🚫 <strong>Interdiction stricte de tricher</strong> : Tout changement d&apos;onglet ou perte de focus de l&apos;écran annulera le test immédiatement.</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="w-1.5 h-1.5 bg-indigo-600 rounded-full"></span>
                            <span>🎯 <strong>Seuil d&apos;admission</strong> configuré à {activeJobDetail.passingScore || 50}% de réussite.</span>
                          </div>
                        </div>

                        <button
                          onClick={() => setModalQuizStarted(true)}
                          className="w-full py-4 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-sm rounded-xl cursor-pointer shadow-lg shadow-indigo-600/15 transition-all text-center animate-pulse"
                        >
                          COMMENCER LE TEST TECHNIQUE MAINTENANT ⚡
                        </button>
                      </div>
                    ) : (
                      <div className="bg-slate-900 text-white rounded-3xl p-6 md:p-8 border border-slate-800 space-y-6 relative overflow-hidden text-left">
                        <div className="flex justify-between items-start gap-4">
                          <div>
                            <span className="text-[10px] text-indigo-400 font-extrabold uppercase tracking-widest block">
                              ÉVALUATION TECHNIQUE EN DIRECT
                            </span>
                            <h4 className="text-md font-bold text-white mt-1">
                              Question {modalCurrentQuestionIdx + 1} de {modalQuizQuestions.length}
                            </h4>
                          </div>
                          <div className="bg-red-600/30 text-red-400 px-2.5 py-0.5 text-[9px] font-extrabold uppercase rounded-full border border-red-500/40 tracking-widest inline-flex items-center gap-1 shrink-0">
                            <ShieldAlert className="w-3 h-3 text-red-500 animate-pulse" />
                            Anti-Triche Actif
                          </div>
                        </div>

                        <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                          <div 
                            className="bg-indigo-500 h-1.5 transition-all duration-300" 
                            style={{ width: `${((modalCurrentQuestionIdx + 1) / modalQuizQuestions.length) * 100}%` }}
                          />
                        </div>

                        <div className="flex items-center justify-between bg-slate-800/40 px-4 py-2.5 rounded-xl border border-slate-800">
                          <span className="text-xs text-slate-400 font-semibold uppercase tracking-wider">
                            Temps Restant :
                          </span>
                          <span className={`text-lg font-mono font-black ${modalQuizTimer <= 4 ? 'text-red-400 animate-pulse' : 'text-indigo-400'}`}>
                            {modalQuizTimer}s
                          </span>
                        </div>

                        <div className="p-5 bg-slate-800/80 border border-slate-700/30 rounded-2xl text-[14px] font-semibold leading-relaxed text-slate-100">
                          {modalQuizQuestions[modalCurrentQuestionIdx]?.question}
                        </div>

                        <div className="grid grid-cols-1 gap-3">
                          {modalQuizQuestions[modalCurrentQuestionIdx]?.options.map((option: string, idx: number) => (
                            <button
                              key={idx}
                              onClick={() => handleModalQuizNext(idx)}
                              className="p-3.5 bg-slate-800/70 hover:bg-slate-800 border border-slate-700/50 hover:border-indigo-400 text-left text-xs rounded-xl transition-all font-semibold outline-none cursor-pointer"
                            >
                              <span className="text-indigo-400 font-extrabold mr-1.5 uppercase">
                                {String.fromCharCode(65 + idx)})
                              </span>
                              {option}
                            </button>
                          ))}
                        </div>

                        <div className="text-[9px] text-red-400/95 italic">
                          ⚠️ Règle : Restez concentré sur cette fenêtre. Ne changez pas d&apos;onglet et ne réduisez pas la fenêtre au risque d&apos;un échec automatique.
                        </div>
                      </div>
                    )
                  ) : (
                    <div className="text-center py-8 space-y-4">
                      <div className="w-16 h-16 bg-teal-50 text-teal-600 rounded-full flex items-center justify-center mx-auto">
                        <CheckCircle className="w-10 h-10" />
                      </div>
                      <h3 className="text-xl font-extrabold text-gray-900">Candidature Envoyée !</h3>
                      <div className="space-y-4 max-w-md mx-auto">
                        <p className="text-sm text-gray-600 leading-relaxed">
                          Votre dossier a bien été transmis. L&apos;examen des candidatures est en cours. Vous recevrez une notification immédiate lors de la mise à jour de votre statut.
                        </p>
                        <button 
                          onClick={() => {
                            setShowApplyModal(false);
                            setAppSuccess(false);
                          }}
                          className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm rounded-xl cursor-pointer"
                        >
                          Fermer la fenêtre
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <form onSubmit={handleApplySubmit} className="space-y-5">
                  
                  {errorMessage && (
                    <div className="p-4 bg-red-50 border-l-4 border-red-500 text-red-800 text-xs rounded-xl flex items-start gap-2 animate-pulse">
                      <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                      <span>{errorMessage}</span>
                    </div>
                  )}

                  {/* Requirements Note */}
                  <div className="bg-indigo-50/55 p-4 rounded-2xl flex gap-3 text-indigo-950 items-start">
                    <Sparkles className="w-5 h-5 text-indigo-600 shrink-0 mt-0.5" />
                    <div className="text-xs space-y-1">
                      <span className="font-bold block">Option IA Smart Fill</span>
                      <p className="text-indigo-800">
                        Votre profil candidat (compétences, diplômes, expériences) sera automatiquement comparé par Gemini à cette offre pour obtenir une analyse immédiate de compatibilité.
                      </p>
                    </div>
                  </div>

                  {/* File Upload fields */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-gray-500 uppercase tracking-widest mb-1">Photo d&apos;identité (JPG/PNG)</label>
                      <div className="relative border border-dashed border-gray-200 hover:border-indigo-400 bg-gray-50/50 p-4 rounded-xl text-center cursor-pointer transition-all">
                        <input 
                          type="file" 
                          accept="image/*"
                          onChange={e => {
                            if (e.target.files && e.target.files[0]) {
                              setApplicantPhoto(e.target.files[0]);
                            }
                          }}
                          className="absolute inset-0 opacity-0 cursor-pointer"
                        />
                        <UploadCloud className="w-6 h-6 text-gray-400 mx-auto mb-1" />
                        <span className="text-xs font-semibold text-gray-600 block">
                          {applicantPhoto ? applicantPhoto.name : "Téléverser votre photo"}
                        </span>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-gray-500 uppercase tracking-widest mb-1">Curriculum Vitae (PDF/Doc)</label>
                      <div className="relative border border-dashed border-gray-200 hover:border-indigo-400 bg-gray-50/50 p-4 rounded-xl text-center cursor-pointer transition-all">
                        <input 
                          type="file" 
                          accept=".pdf,.doc,.docx"
                          onChange={e => {
                            if (e.target.files && e.target.files[0]) {
                              setApplicantCv(e.target.files[0]);
                            }
                          }}
                          className="absolute inset-0 opacity-0 cursor-pointer"
                        />
                        <FileText className="w-6 h-6 text-gray-400 mx-auto mb-1" />
                        <span className="text-xs font-semibold text-gray-600 block">
                          {applicantCv ? applicantCv.name : "Importer votre CV (PDF)"}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Letter field with AI generation */}
                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <label className="block text-xs font-semibold text-gray-500 uppercase tracking-widest">Lettre de motivation</label>
                      <button
                        type="button"
                        onClick={handleAILetterGeneration}
                        disabled={generatingLetter}
                        className="inline-flex items-center gap-1.5 px-3 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-xs rounded-lg transition-all border border-indigo-100 cursor-pointer"
                      >
                        {generatingLetter ? (
                          <>
                            <RefreshCw className="w-3 h-3 animate-spin" />
                            Rédaction IA...
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-3 h-3 text-indigo-600 animate-bounce" />
                            Générer avec Gemini AI ✨
                          </>
                        )}
                      </button>
                    </div>
                    <textarea
                      required
                      value={coverLetterText}
                      onChange={e => setCoverLetterText(e.target.value)}
                      placeholder="Saisissez ou générez votre lettre de motivation..."
                      rows={6}
                      className="w-full p-4 bg-gray-50 text-gray-800 text-sm focus:bg-white border border-gray-100 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 rounded-2xl outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-500 uppercase tracking-widest mb-1">Informations techniques additionnelles (Facultatif)</label>
                    <input 
                      type="text"
                      value={additionalDetails}
                      onChange={e => setAdditionalDetails(e.target.value)}
                      placeholder="Ex: Projets réalisés, certifications additionnelles, etc."
                      className="w-full p-3 font-normal text-sm bg-gray-50 border border-gray-100 rounded-xl outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submittingApp}
                    className="w-full py-4 bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-700 hover:to-indigo-800 text-white font-extrabold text-sm rounded-2xl flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/10 cursor-pointer"
                  >
                    {submittingApp ? (
                      <>
                        <RefreshCw className="w-5 h-5 animate-spin" />
                        Traitement intelligent de votre candidature...
                      </>
                    ) : (
                      <>
                        Confirmer et Postuler
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>

                </form>
              )}

            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
