import React, { useState } from 'react';
import { db } from '../lib/firebase';
import { collection, addDoc } from 'firebase/firestore';
import { 
  Briefcase, CheckCircle, RefreshCw, CreditCard, Sparkles, AlertTriangle, ShieldCheck 
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface PublishJobViewProps {
  currentUser: any;
  userProfile: any;
  onSuggestTab: (tab: 'jobs' | 'dashboard') => void;
}

export function PublishJobView({ currentUser, userProfile, onSuggestTab }: PublishJobViewProps) {
  const isAdmin = currentUser && (
    currentUser.email === "jeanmatengo5@gmail.com" || 
    currentUser.email === "cubakadavid705@gmail.com"
  );

  // Form states
  const [jobTitle, setJobTitle] = useState('');
  const [companyName, setCompanyName] = useState(userProfile?.displayName || '');
  const [companyEmail, setCompanyEmail] = useState(currentUser?.email || '');
  const [jobDesc, setJobDesc] = useState('');
  const [jobSkills, setJobSkills] = useState('');
  const [jobStudy, setJobStudy] = useState('Licence / Bac +3');
  const [jobExperience, setJobExperience] = useState('1 à 3 ans');
  const [jobCity, setJobCity] = useState('');
  const [jobCountry, setJobCountry] = useState('RD Congo');
  const [jobSalary, setJobSalary] = useState('');
  const [jobSpots, setJobSpots] = useState(1);
  const [jobDeadline, setJobDeadline] = useState('');
  const [jobQuiz, setJobQuiz] = useState(false);
  const [jobScore, setJobScore] = useState(50);
  
  // Plan selecting
  const [planType, setPlanType] = useState<'free' | 'premium'>('free');
  
  // Payment states (For premium guest option)
  const [mobileProvider, setMobileProvider] = useState<'mpesa' | 'airtel' | 'orange'>('mpesa');
  const [paymentPhone, setPaymentPhone] = useState('');
  const [paymentStep, setPaymentStep] = useState<'form' | 'paying' | 'success'>('form');

  // Logic statuses
  const [loading, setLoading] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const triggerPublish = async (isPaidInstant: boolean) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const offerPayload = {
        companyId: currentUser ? currentUser.uid : "public_anon",
        companyName: companyName || "Employeur Partenaire",
        companyEmail: companyEmail || "non-connecte@kaziai.com",
        companyLogo: userProfile?.photoUrl || '',
        title: jobTitle,
        description: jobDesc,
        skills: jobSkills,
        studyLevel: jobStudy,
        experience: jobExperience,
        city: jobCity || "Kinshasa",
        country: jobCountry,
        salary: jobSalary || "À discuter",
        spots: Number(jobSpots),
        deadline: jobDeadline || "2026-12-31",
        isPremium: isAdmin ? true : (planType === 'premium'),
        // Admins can publish instantly! Others require approval
        isApproved: isAdmin ? true : false,
        status: 'active',
        quizEnabled: jobQuiz,
        passingScore: Number(jobScore),
        createdAt: new Date().toISOString()
      };

      await addDoc(collection(db, 'offers'), offerPayload);
      setSubmitSuccess(true);
    } catch (err: any) {
      console.error(err);
      setErrorMsg("Une erreur s'est produite lors de la transmission de l'offre d'emploi.");
    } finally {
      setLoading(false);
    }
  };

  const handlePreSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!jobTitle.trim() || !companyName.trim() || !companyEmail.trim() || !jobDesc.trim() || !jobSkills.trim()) {
      setErrorMsg("Veuillez remplir l'ensemble des champs obligatoires.");
      return;
    }

    if (isAdmin) {
      // Admin is approved immediately and entirely free!
      triggerPublish(true);
    } else if (planType === 'premium') {
      // Trigger payment pop-up simulation
      setPaymentStep('paying');
    } else {
      // Just free queue
      triggerPublish(false);
    }
  };

  const finishMockPayment = async () => {
    if (!paymentPhone.trim()) {
      setErrorMsg("Saisissez votre numéro de téléphone de facturation mobile money.");
      return;
    }
    setLoading(true);
    setTimeout(async () => {
      setLoading(false);
      setPaymentStep('success');
      await triggerPublish(true);
    }, 2000);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 pb-16 text-left">
      
      {/* Visual Banner */}
      <section className="bg-gradient-to-r from-indigo-900 to-indigo-950 p-8 rounded-3xl border border-indigo-800 shadow-xl text-white relative overflow-hidden">
        <div className="absolute right-0 bottom-0 top-0 opacity-15 pointer-events-none flex items-center justify-center pr-8">
          <Briefcase className="w-80 h-80 -mr-16 text-white" />
        </div>
        <div className="relative space-y-3 max-w-xl">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-indigo-500/20 text-indigo-300 text-xs font-bold rounded-full border border-indigo-500/35">
            <Sparkles className="w-3.5 h-3.5" />
            Accès Public Recrutement
          </div>
          <h1 className="text-3xl font-black tracking-tight leading-tight">Publiez votre annonce de recrutement</h1>
          <p className="text-xs text-indigo-200 leading-relaxed font-medium">
            Entièrement ouvert au public, sans inscription requise. KaziAI vous permet de publier votre opportunité et d'évaluer les candidats automatiquement avec notre technologie d'intelligence artificielle.
          </p>
        </div>
      </section>

      {submitSuccess ? (
        <div className="bg-white border rounded-[32px] p-12 text-center max-w-xl mx-auto space-y-6 shadow-xl border-indigo-50/50">
          <div className="w-20 h-20 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center mx-auto shadow-md">
            <CheckCircle className="w-12 h-12" />
          </div>
          <div className="space-y-2">
            <h2 className="text-2xl font-black text-gray-900">Offre enregistrée !</h2>
            <p className="text-sm text-gray-500 leading-relaxed max-w-sm mx-auto">
              {isAdmin 
                ? "Compte administrateur validé : votre offre d'emploi est publiée en ligne gratuitement et est immédiatement visible par l'ensemble des candidats."
                : "Votre annonce a été sauvegardée avec succès. Elle est en attente d'approbation par nos modérateurs de KaziAI avant sa mise en ligne publique."}
            </p>
          </div>

          <div className="pt-4 flex flex-col sm:flex-row gap-3">
            <button 
              onClick={() => {
                setSubmitSuccess(false);
                setJobTitle('');
                setJobDesc('');
                setJobSkills('');
                setJobCity('');
                setErrorMsg(null);
                setPaymentStep('form');
              }}
              className="flex-1 py-3 bg-gray-50 border hover:bg-gray-100 text-gray-700 text-xs font-bold rounded-xl outline-none"
            >
              Publier une autre offre
            </button>
            <button 
              onClick={() => onSuggestTab('jobs')}
              className="flex-1 py-3 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-lg shadow-indigo-600/10 outline-none"
            >
              Consulter le Tableau de Bord Offres
            </button>
          </div>
        </div>
      ) : paymentStep === 'paying' ? (
        <div className="bg-white border rounded-[32px] p-8 max-w-md mx-auto space-y-6 shadow-xl border-indigo-50/50">
          <div className="flex justify-between items-center pb-3 border-b">
            <div>
              <h3 className="font-extrabold text-gray-900 text-lg">Paiement Mobile Money</h3>
              <p className="text-[10px] text-gray-400">Total à payer : $5.00 USD (Option Premium)</p>
            </div>
            <CreditCard className="w-6 h-6 text-indigo-600" />
          </div>

          {errorMsg && (
            <div className="p-3 bg-red-50 text-red-800 text-xs rounded-xl font-bold">
              {errorMsg}
            </div>
          )}

          <div className="space-y-4 text-xs font-semibold">
            <div>
              <label className="block text-gray-400 uppercase mb-2.5">1. Choisissez un opérateur de télécom</label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'mpesa', name: 'M-Pesa', color: 'bg-red-50 text-red-700 border-red-200' },
                  { id: 'airtel', name: 'Airtel Money', color: 'bg-red-50 text-red-600 border-red-200' },
                  { id: 'orange', name: 'Orange Money', color: 'bg-orange-50 text-orange-700 border-orange-200' },
                ].map((prov) => (
                  <button
                    key={prov.id}
                    type="button"
                    onClick={() => setMobileProvider(prov.id as any)}
                    className={`py-3 rounded-xl border text-center font-black transition-all outline-none ${mobileProvider === prov.id ? prov.color + ' ring-2 ring-indigo-500' : 'border-gray-100 bg-gray-50/50 text-gray-650'}`}
                  >
                    {prov.name}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-gray-550 uppercase mb-1.5">2. Numéro de téléphone Mobile Money</label>
              <input 
                type="text"
                required
                value={paymentPhone}
                onChange={e => setPaymentPhone(e.target.value)}
                placeholder="Ex: 0821456980"
                className="w-full p-3 bg-gray-50 border rounded-xl text-sm font-semibold outline-none"
              />
            </div>

            <div className="bg-amber-50 rounded-xl p-3.5 border border-amber-100 text-[10px] leading-relaxed text-amber-900 flex items-start gap-2 max-w-md">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
              <span>
                Une confirmation USSD sera transmise sur votre terminal. Une fois acceptée, l'offre d'emploi sera dirigée vers le comité technique KaziAI pour approbation immédiate.
              </span>
            </div>
          </div>

          <button
            onClick={finishMockPayment}
            disabled={loading}
            className="w-full py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-indigo-650/10"
          >
            {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : "Simuler et Finaliser la Transaction"}
          </button>
        </div>
      ) : (
        <form onSubmit={handlePreSubmit} className="bg-white border rounded-[32px] p-8 shadow-sm space-y-6">
          <div className="border-b pb-4 flex justify-between items-center">
            <div>
              <h2 className="text-xl font-bold text-gray-900">Soumettre un Avis de Recrutement</h2>
              <p className="text-xs text-gray-400 mt-1">Nul besoin de compte. Indiquez votre entreprise et les critères.</p>
            </div>
            {isAdmin && (
              <div className="px-3.5 py-1.5 bg-indigo-50 border border-indigo-100 text-indigo-700 rounded-xl text-xs font-bold flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-indigo-600" />
                Session Admin Validée
              </div>
            )}
          </div>

          {errorMsg && (
            <div className="p-4 bg-red-50 border-l-4 border-red-500 text-red-800 text-xs rounded-xl">
              {errorMsg}
            </div>
          )}

          {/* Grid fields */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-semibold">
            
            <div>
              <label className="block text-gray-500 uppercase tracking-widest mb-1.5">Nom de l'entreprise ou d'entité *</label>
              <input 
                type="text"
                required
                value={companyName}
                onChange={e => setCompanyName(e.target.value)}
                placeholder="Ex: Rawbank S.A, KaziAI Corporate"
                className="w-full p-3 font-medium bg-gray-50 border border-gray-100 focus:bg-white rounded-xl text-sm outline-none"
              />
            </div>

            <div>
              <label className="block text-gray-500 uppercase tracking-widest mb-1.5">Adresse de messagerie de contact *</label>
              <input 
                type="email"
                required
                value={companyEmail}
                onChange={e => setCompanyEmail(e.target.value)}
                placeholder="Ex: rh@monentreprise.com"
                className="w-full p-3 font-medium bg-gray-50 border border-gray-100 focus:bg-white rounded-xl text-sm outline-none"
              />
            </div>

            <div>
              <label className="block text-gray-500 uppercase tracking-widest mb-1.5">Intitulé officiel du Poste *</label>
              <input 
                type="text"
                required
                value={jobTitle}
                onChange={e => setJobTitle(e.target.value)}
                placeholder="Ex: Ingénieur Logiciel Kotlin"
                className="w-full p-3 font-medium bg-gray-50 border border-gray-100 focus:bg-white rounded-xl text-sm outline-none"
              />
            </div>

            <div>
              <label className="block text-gray-500 uppercase tracking-widest mb-1.5">Compétences Techniques requises (séparées par virgules) *</label>
              <input 
                type="text"
                required
                value={jobSkills}
                onChange={e => setJobSkills(e.target.value)}
                placeholder="Ex: Javascript, Git, Docker, React"
                className="w-full p-3 font-medium bg-gray-50 border border-gray-100 focus:bg-white rounded-xl text-sm outline-none"
              />
            </div>

            <div>
              <label className="block text-gray-500 uppercase tracking-widest mb-1.5">Ville d'implantation</label>
              <input 
                type="text"
                value={jobCity}
                onChange={e => setJobCity(e.target.value)}
                placeholder="Ex: Kinshasa, Lubumbashi, Goma"
                className="w-full p-3 font-medium bg-gray-50 border border-gray-100 focus:bg-white rounded-xl text-sm outline-none"
              />
            </div>

            <div>
              <label className="block text-gray-500 uppercase tracking-widest mb-1.5">Salaire mensuel estimé ($ USD)</label>
              <input 
                type="text"
                value={jobSalary}
                onChange={e => setJobSalary(e.target.value)}
                placeholder="Ex: 800$ - 1500$"
                className="w-full p-3 font-medium bg-gray-50 border border-gray-100 focus:bg-white rounded-xl text-sm outline-none"
              />
            </div>

            <div>
              <label className="block text-gray-500 uppercase tracking-widest mb-1.5">Niveau d'études académiques requis</label>
              <select 
                value={jobStudy}
                onChange={e => setJobStudy(e.target.value)}
                className="w-full p-3 font-medium bg-gray-50 border border-gray-100 rounded-xl text-sm outline-none"
              >
                <option value="Baccalauréat / Diplômé d'état">Baccalauréat / Diplômé d'état</option>
                <option value="Licence / Bac +3">Licence / Bac +3</option>
                <option value="Master / Bac +5">Master / Bac +5</option>
                <option value="Doctorat / PhD">Doctorat / PhD</option>
              </select>
            </div>

            <div>
              <label className="block text-gray-500 uppercase tracking-widest mb-1.5">Niveau d'expérience professionnelle requis</label>
              <select 
                value={jobExperience}
                onChange={e => setJobExperience(e.target.value)}
                className="w-full p-3 font-medium bg-gray-50 border border-gray-100 rounded-xl text-sm outline-none"
              >
                <option value="Débutant admis">Débutant admis / Junior</option>
                <option value="1 à 3 ans">1 à 3 ans</option>
                <option value="3 à 5 ans">3 à 5 ans</option>
                <option value="Plus de 5 ans">Plus de 5 ans / Senior</option>
              </select>
            </div>

            <div>
              <label className="block text-gray-500 uppercase tracking-widest mb-1.5">Date limite de dépôt de dossiers *</label>
              <input 
                type="date"
                required
                value={jobDeadline}
                onChange={e => setJobDeadline(e.target.value)}
                className="w-full p-3 font-medium bg-gray-50 border border-gray-100 text-sm outline-none rounded-xl"
              />
            </div>

            <div>
              <label className="block text-gray-500 uppercase tracking-widest mb-1.5">Nombre de postes disponibles (spots)</label>
              <input 
                type="number"
                min={1}
                value={jobSpots}
                onChange={e => setJobSpots(Number(e.target.value))}
                className="w-full p-3 font-medium bg-gray-50 border border-gray-100 text-sm outline-none rounded-xl"
              />
            </div>
            
            {/* AI Technical Quiz Checkbox */}
            <div className="md:col-span-2 border-t pt-4 mt-2">
              <label className="flex items-start gap-3 cursor-pointer select-none">
                <input 
                  type="checkbox"
                  checked={jobQuiz}
                  onChange={e => setJobQuiz(e.target.checked)}
                  className="w-5 h-5 border rounded text-indigo-600 outline-none shrink-0"
                />
                <div className="space-y-0.5">
                  <span className="text-sm font-bold text-gray-950 flex items-center gap-1.5">
                    Activer l'option d'Évaluation Technique IA KaziAI d'admission ?
                    <span className="px-2 py-0.5 bg-indigo-50 text-indigo-700 text-[10px] font-black rounded-lg">Gemini 3.5</span>
                  </span>
                  <p className="text-[11px] text-gray-400 font-normal leading-relaxed">
                    Si activé, Gemini AI générera de façon synchrone un kit QCM technique de 10 questions adaptées aux compétences ci-dessus. Tout candidat souhaitant postuler devra obtenir la note d'admission minimale que vous fixez.
                  </p>
                </div>
              </label>

              {jobQuiz && (
                <div className="mt-4 p-4 bg-gray-50 border rounded-2xl max-w-sm space-y-1">
                  <label className="block text-[10px] uppercase font-bold text-gray-500">Note d'admission minimale (%)</label>
                  <input 
                    type="number"
                    min={20}
                    max={100}
                    value={jobScore}
                    onChange={e => setJobScore(Number(e.target.value))}
                    className="w-full p-2.5 bg-white border rounded-xl text-sm font-bold text-indigo-700 outline-none"
                  />
                </div>
              )}
            </div>
          </div>

          <div className="md:col-span-2 space-y-2">
            <label className="block text-xs font-semibold text-gray-550 uppercase tracking-widest">Description détaillée des responsabilités *</label>
            <textarea
              required
              rows={6}
              value={jobDesc}
              onChange={e => setJobDesc(e.target.value)}
              placeholder="Rédigez les missions, l'environnement de travail, et les atouts dont bénéficiera le candidat..."
              className="w-full p-4 text-sm bg-gray-50 border border-gray-100 rounded-2xl focus:bg-white outline-none"
            />
          </div>

          {!isAdmin && (
            <div className="pt-6 border-t">
              <h3 className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-3">Sélectionnez votre formule de visibilité</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                
                <div 
                  onClick={() => setPlanType('free')}
                  className={`p-5 rounded-3xl border cursor-pointer text-left transition-all ${planType === 'free' ? 'bg-indigo-50/50 border-indigo-200 shadow-sm' : 'bg-white border-gray-100 hover:border-gray-200'}`}
                >
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-sm font-extrabold text-gray-900">Formule Gratuite</span>
                    <span className="text-xs font-black text-indigo-700">0 $</span>
                  </div>
                  <p className="text-[11px] text-gray-400 leading-relaxed font-semibold">
                    Votre offre d'emploi est dirigée vers notre file d'attente technique. Un administrateur l'évaluera sous 24h avant sa mise en ligne.
                  </p>
                </div>

                <div 
                  onClick={() => setPlanType('premium')}
                  className={`p-5 rounded-3xl border cursor-pointer text-left transition-all relative overflow-hidden ${planType === 'premium' ? 'bg-yellow-50/30 border-yellow-300 shadow-sm ring-1 ring-yellow-200' : 'bg-white border-gray-100 hover:border-gray-200'}`}
                >
                  <div className="absolute top-0 right-0 bg-yellow-400 text-yellow-950 font-black tracking-widest text-[8px] px-2.5 py-0.5 rounded-bl-xl uppercase">
                    ⭐ POPULAIRE
                  </div>
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-sm font-extrabold text-gray-900">Formule Premium Booster</span>
                    <span className="text-xs font-black text-indigo-700">5 $ USD</span>
                  </div>
                  <p className="text-[11px] text-gray-400 leading-relaxed font-semibold">
                    Mise en avant au sommet du tableau de bord. Inclus une transaction Mobile Money (M-Pesa, Orange, Airtel) simplifiée.
                  </p>
                </div>

              </div>
            </div>
          )}

          {/* Submission bar */}
          <div className="pt-6 border-t flex justify-end">
            <button
              type="submit"
              disabled={loading}
              className="px-8 py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs rounded-xl flex items-center gap-1.5 shadow-lg shadow-indigo-600/10 cursor-pointer"
            >
              {loading ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : planType === 'premium' && !isAdmin ? (
                "Payer 5 $ et Soumettre"
              ) : (
                "Soumettre pour validation"
              )}
            </button>
          </div>

        </form>
      )}

    </div>
  );
}
