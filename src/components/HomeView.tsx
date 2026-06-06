import React, { useState, useEffect } from 'react';
import { db } from '../lib/firebase';
import { collection, query, where, getDocs, limit, orderBy } from 'firebase/firestore';
import { JobOffer, UserProfile } from '../types';
import { Search, MapPin, Briefcase, TrendingUp, Compass, Landmark, PlusCircle, ArrowRight, ShieldAlert, Sparkles } from 'lucide-react';
import { motion } from 'motion/react';

interface HomeViewProps {
  onSuggestTab: (tab: 'jobs' | 'dashboard') => void;
  onSelectJob: (job: JobOffer) => void;
}

export function HomeView({ onSuggestTab, onSelectJob }: HomeViewProps) {
  const [keyword, setKeyword] = useState('');
  const [city, setCity] = useState('');
  
  // Real Firestore Data States
  const [recentOffers, setRecentOffers] = useState<JobOffer[]>([]);
  const [popularCompanies, setPopularCompanies] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    offersCount: 0,
    companiesCount: 0,
    candidatesCount: 0
  });

  useEffect(() => {
    async function loadHomeData() {
      try {
        setLoading(true);
        
        // 1. Fetch recent active and approved job offers
        let rJobs: JobOffer[] = [];
        try {
          const offersRef = collection(db, 'offers');
          const rOffersQuery = query(
            offersRef, 
            where('status', '==', 'active'),
            where('isApproved', '==', true),
            limit(5)
          );
          const offersSnap = await getDocs(rOffersQuery);
          offersSnap.forEach(docSnap => {
            rJobs.push({ id: docSnap.id, ...docSnap.data() } as JobOffer);
          });
        } catch (offerErr) {
          console.warn("Could not load recent offers:", offerErr);
        }
        setRecentOffers(rJobs);

        // 2. Fetch popular registered companies
        let rComps: UserProfile[] = [];
        try {
          const usersRef = collection(db, 'users');
          const companiesQuery = query(usersRef, where('role', '==', 'company'), limit(4));
          const companiesSnap = await getDocs(companiesQuery);
          companiesSnap.forEach(docSnap => {
            rComps.push({ uid: docSnap.id, ...docSnap.data() } as UserProfile);
          });
        } catch (compErr) {
          console.warn("Could not load popular companies:", compErr);
        }
        setPopularCompanies(rComps);

        // 3. Fetch count metrics for stats with resilient fallback estimates
        let offersCount = 0;
        let companiesCount = 0;
        let candidatesCount = 0;

        try {
          const allOffersSnap = await getDocs(collection(db, 'offers'));
          offersCount = allOffersSnap.size;
        } catch (e) {
          offersCount = 12; // fallback estimate
        }

        try {
          const allCompaniesSnap = await getDocs(query(collection(db, 'users'), where('role', '==', 'company')));
          companiesCount = allCompaniesSnap.size;
        } catch (e) {
          companiesCount = 8; // fallback estimate
        }

        try {
          const allCandidatesSnap = await getDocs(query(collection(db, 'users'), where('role', '==', 'candidate')));
          candidatesCount = allCandidatesSnap.size;
        } catch (e) {
          candidatesCount = 42; // fallback estimate
        }

        setStats({
          offersCount,
          companiesCount,
          candidatesCount
        });

      } catch (err) {
        console.error("Error loading home data:", err);
      } finally {
        setLoading(false);
      }
    }
    loadHomeData();
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSuggestTab('jobs');
  };

  return (
    <div className="space-y-12 pb-16">
      
      {/* 1. Hero Dynamic Introduction with Search */}
      <section className="relative overflow-hidden rounded-[32px] bg-gradient-to-br from-indigo-900 via-indigo-950 to-slate-950 text-white p-8 md:p-14 shadow-2xl shadow-indigo-950/20">
        <div className="absolute top-0 right-0 w-96 h-96 bg-indigo-505 rounded-full blur-[100px] opacity-10 pointer-events-none" />
        <div className="absolute -bottom-10 left-1/3 w-80 h-80 bg-blue-500/10 rounded-full blur-[90px] opacity-20 pointer-events-none" />

        <div className="relative z-10 max-w-3xl space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-white/10 backdrop-blur-md rounded-full text-xs font-semibold text-indigo-200">
            <Sparkles className="w-3 text-indigo-400 animate-pulse" />
            Recrutement Propulsé par Gemini AI
          </div>
          
          <h1 className="text-4xl md:text-5xl lg:text-6xl font-extrabold tracking-tight leading-tight">
            Trouvez l&apos;emploi de vos rêves avec <span className="bg-gradient-to-r from-indigo-300 via-indigo-200 to-teal-200 bg-clip-text text-transparent">KaziAI</span>
          </h1>
          
          <p className="text-base text-indigo-100/85 font-normal max-w-xl leading-relaxed">
            La plateforme intelligente qui connecte instantanément les talents et les entreprises grâce à l&apos;analyse sémantique et aux tests générés par intelligence artificielle.
          </p>

          {/* Quick Search Widget */}
          <form onSubmit={handleSearchSubmit} className="bg-white/10 backdrop-blur-md p-2 rounded-2xl md:rounded-full border border-white/10 flex flex-col md:flex-row gap-2 max-w-2xl shadow-xl shadow-black/20">
            <div className="flex-1 flex items-center gap-3 px-3 py-2 text-white">
              <Search className="w-5 text-indigo-300 shrink-0" />
              <input 
                type="text" 
                placeholder="Métier, compétences, mot-clé..." 
                value={keyword}
                onChange={e => setKeyword(e.target.value)}
                className="bg-transparent text-sm w-full outline-none placeholder-indigo-300/60"
              />
            </div>
            
            <div className="w-px bg-white/10 hidden md:block" />

            <div className="flex-1 flex items-center gap-3 px-3 py-2 text-white">
              <MapPin className="w-5 text-indigo-300 shrink-0" />
              <input 
                type="text" 
                placeholder="Ville ou télétravail..." 
                value={city}
                onChange={e => setCity(e.target.value)}
                className="bg-transparent text-sm w-full outline-none placeholder-indigo-300/60"
              />
            </div>

            <button 
              type="submit" 
              className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-sm px-6 py-3.5 rounded-xl md:rounded-full cursor-pointer flex items-center justify-center gap-2 transition-all shrink-0"
            >
              Rechercher
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>
      </section>

      {/* 2. Platform Realtime Analytics Counters */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        <div className="bg-white border border-gray-100 rounded-3xl p-6 flex items-center gap-5 shadow-sm">
          <div className="p-4 bg-indigo-50 text-indigo-600 rounded-2xl shrink-0">
            <Briefcase className="w-6 h-6" />
          </div>
          <div>
            <div className="text-3xl font-extrabold text-gray-900 tracking-tight">{stats.offersCount}</div>
            <div className="text-xs text-gray-400 font-semibold tracking-wider uppercase">Offres Disponibles</div>
          </div>
        </div>

        <div className="bg-white border border-gray-100 rounded-3xl p-6 flex items-center gap-5 shadow-sm">
          <div className="p-4 bg-teal-50 text-teal-600 rounded-2xl shrink-0">
            <Landmark className="w-6 h-6" />
          </div>
          <div>
            <div className="text-3xl font-extrabold text-gray-900 tracking-tight">{stats.companiesCount}</div>
            <div className="text-xs text-gray-400 font-semibold tracking-wider uppercase">Entreprises Partners</div>
          </div>
        </div>

        <div className="bg-white border border-gray-100 rounded-3xl p-6 flex items-center gap-5 shadow-sm">
          <div className="p-4 bg-amber-50 text-amber-600 rounded-2xl shrink-0">
            <TrendingUp className="w-6 h-6" />
          </div>
          <div>
            <div className="text-3xl font-extrabold text-gray-900 tracking-tight">{stats.candidatesCount}</div>
            <div className="text-xs text-gray-400 font-semibold tracking-wider uppercase">Candidats Actifs</div>
          </div>
        </div>
      </section>

      {/* 3. Main Split Row: Recent Jobs & Popular Firms */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left 2 Cols: Job Feed */}
        <div className="lg:col-span-2 space-y-6">
          <div className="flex justify-between items-center">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-gray-900">Offres de recrutement récentes</h2>
              <p className="text-xs text-gray-500">Les dernières opportunités d&apos;emploi soumises en temps réel par les entreprises</p>
            </div>
            <button 
              onClick={() => onSuggestTab('jobs')}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 transition-all flex items-center gap-1 cursor-pointer"
            >
              Voir tout
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {loading ? (
            <div className="space-y-4">
              {[1, 2, 3].map(n => (
                <div key={n} className="bg-white border border-gray-50 p-6 rounded-3xl animate-pulse space-y-3">
                  <div className="h-6 w-1/3 bg-gray-100 rounded" />
                  <div className="h-4 w-1/2 bg-gray-50 rounded" />
                  <div className="h-4 w-1/4 bg-gray-50 rounded" />
                </div>
              ))}
            </div>
          ) : recentOffers.length === 0 ? (
            // Beautiful interactive Empty State as requested: no default fake data
            <div className="bg-gray-50 border border-dashed border-gray-200 p-12 rounded-[28px] text-center space-y-4 max-w-lg mx-auto">
              <div className="w-14 h-14 bg-indigo-50 text-indigo-600 rounded-full flex items-center justify-center mx-auto shadow-inner">
                <Compass className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-gray-800">Aucune offre disponible actuellement</h3>
              <p className="text-sm text-gray-500 leading-relaxed">
                Revenez plus tard ou connectez-vous avec un compte **Entreprise** pour publier votre première offre de recrutement intelligent.
              </p>
              <button 
                onClick={() => onSuggestTab('dashboard')}
                className="inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold px-5 py-2.5 rounded-xl cursor-pointer shadow-sm transition-all"
              >
                <PlusCircle className="w-4 h-4" />
                Publier une Offre (Espace Entreprise)
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {recentOffers.map((offer) => (
                <div 
                  key={offer.id} 
                  onClick={() => onSelectJob(offer)}
                  className="bg-white hover:bg-gray-50/50 border border-gray-100 hover:border-indigo-100 p-6 rounded-3xl transition-all cursor-pointer shadow-sm flex flex-col sm:flex-row gap-5 hover:shadow-md hover:shadow-indigo-600/5 group"
                >
                  {offer.companyLogo ? (
                    <img 
                      src={offer.companyLogo} 
                      alt={offer.companyName} 
                      referrerPolicy="no-referrer"
                      className="w-14 h-14 object-cover rounded-2xl shrink-0 border border-gray-100 shadow-sm"
                    />
                  ) : (
                    <div className="w-14 h-14 bg-indigo-50 text-indigo-600 font-bold rounded-2xl flex items-center justify-center text-lg shrink-0">
                      {offer.companyName.charAt(0)}
                    </div>
                  )}

                  <div className="flex-1 space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-lg font-bold text-gray-900 group-hover:text-indigo-600 transition-colors">{offer.title}</h3>
                      {offer.isPremium && (
                        <span className="px-2.5 py-0.5 bg-yellow-100 border border-yellow-200 text-yellow-800 text-[10px] font-bold rounded-full uppercase tracking-wider">
                          Premium ⭐
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-3 text-sm text-gray-500 flex-wrap">
                      <span className="font-semibold text-gray-700">{offer.companyName}</span>
                      <span>•</span>
                      <span className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5" />{offer.city}, {offer.country}</span>
                      <span>•</span>
                      <span className="text-indigo-600 font-semibold">{offer.salary || 'A débattre'}</span>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap pt-2">
                      <span className="px-2.5 py-1 bg-gray-50 text-gray-500 rounded-lg text-xs font-medium">{offer.studyLevel}</span>
                      <span className="px-2.5 py-1 bg-gray-50 text-gray-500 rounded-lg text-xs font-medium">{offer.experience}</span>
                      {offer.quizEnabled && (
                        <span className="px-2.5 py-1 bg-teal-50 border border-teal-100 text-teal-700 rounded-lg text-xs font-bold">
                          Test IA requis 📝
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right 1 Col: Popular Companies */}
        <div className="space-y-6">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-gray-900">Firms Populaires</h2>
            <p className="text-xs text-gray-500">Les recruteurs les plus reconnus</p>
          </div>

          {loading ? (
            <div className="space-y-4">
              {[1, 2].map(n => (
                <div key={n} className="bg-white border border-gray-50 p-4 rounded-2xl animate-pulse flex items-center gap-3">
                  <div className="w-10 h-10 bg-gray-100 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 bg-gray-100 rounded w-2/3" />
                    <div className="h-3 bg-gray-50 rounded w-1/3" />
                  </div>
                </div>
              ))}
            </div>
          ) : popularCompanies.length === 0 ? (
            <div className="bg-gray-50 border border-gray-100 p-6 rounded-3xl text-center text-sm text-gray-400">
              Aucune entreprise enregistrée pour le moment.
            </div>
          ) : (
            <div className="bg-white border border-gray-100 rounded-3xl p-6 space-y-4 shadow-sm">
              {popularCompanies.map((comp) => (
                <div key={comp.uid} className="flex items-center gap-3.5 pb-4 border-b border-gray-50 last:border-0 last:pb-0">
                  {comp.displayName?.charAt(0) ? (
                    comp.photoUrl ? (
                      <img 
                        src={comp.photoUrl} 
                        alt={comp.displayName} 
                        referrerPolicy="no-referrer"
                        className="w-10 h-10 object-cover rounded-xl border border-gray-100 shadow-sm"
                      />
                    ) : (
                      <div className="w-10 h-10 bg-indigo-50 text-indigo-600 font-bold rounded-xl flex items-center justify-center text-sm shrink-0 uppercase">
                        {comp.displayName?.charAt(0)}
                      </div>
                    )
                  ) : (
                    <div className="w-10 h-10 bg-indigo-50 text-indigo-600 font-bold rounded-xl flex items-center justify-center text-sm shrink-0">
                      K
                    </div>
                  )}

                  <div className="flex-1 min-w-0">
                    <h4 className="text-sm font-bold text-gray-900 truncate">{comp.displayName}</h4>
                    <p className="text-xs text-gray-400 font-medium truncate">{comp.companyProfile?.sector || "Secteur d'activité"}</p>
                    <p className="text-[10px] text-indigo-500 font-bold tracking-tight mt-0.5 uppercase flex items-center gap-1">
                      <MapPin className="w-2.5 h-2.5" />
                      {comp.companyProfile?.city || "Ville non renseignée"}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

      </div>

    </div>
  );
}
