import React, { useState, useEffect } from 'react';
import { db } from '../lib/firebase';
import { 
  collection, query, where, getDocs, doc, updateDoc, deleteDoc, addDoc 
} from 'firebase/firestore';
import { JobOffer } from '../types';
import { 
  ShieldCheck, CheckCircle, XCircle, Trash2, Users, Briefcase, Award, TrendingUp, DollarSign, RefreshCw 
} from 'lucide-react';

interface AdminViewProps {
  currentUser: any;
  onRefreshProfile: () => void;
}

export function AdminView({ currentUser, onRefreshProfile }: AdminViewProps) {
  const isAdmin = currentUser && (
    currentUser.email === "jeanmatengo5@gmail.com" || 
    currentUser.email === "cubakadavid705@gmail.com"
  );

  const [loading, setLoading] = useState(true);
  const [unapprovedOffers, setUnapprovedOffers] = useState<JobOffer[]>([]);
  const [allOffers, setAllOffers] = useState<JobOffer[]>([]);
  const [stats, setStats] = useState({
    usersCount: 0,
    offersCount: 0,
    applicationsCount: 0,
    revenue: 0
  });

  const [alertInfo, setAlertInfo] = useState<string | null>(null);

  async function loadAdminData() {
    if (!isAdmin) return;
    try {
      setLoading(true);
      // Retrieve stats
      const usersSnap = await getDocs(collection(db, 'users'));
      const offersSnap = await getDocs(collection(db, 'offers'));
      const appsSnap = await getDocs(collection(db, 'applications'));
      
      const listUnapproved: JobOffer[] = [];
      const listAll: JobOffer[] = [];
      let totalPremiumRevenue = 0;

      offersSnap.forEach(d => {
        const raw = d.data() as JobOffer;
        const o = { id: d.id, ...raw } as JobOffer;
        listAll.push(o);
        if (raw.isApproved === false) {
          listUnapproved.push(o);
        }
        if (raw.isPremium === true) {
          totalPremiumRevenue += 5; // $5 USD per premium
        }
      });

      setStats({
        usersCount: usersSnap.size,
        offersCount: offersSnap.size,
        applicationsCount: appsSnap.size,
        revenue: totalPremiumRevenue
      });

      setUnapprovedOffers(listUnapproved);
      setAllOffers(listAll);
    } catch (e) {
      console.error("Failed to load admin dataset", e);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAdminData();
  }, [currentUser]);

  const handleApprove = async (offerId: string, title: string, companyEmail: string) => {
    try {
      const offerRef = doc(db, 'offers', offerId);
      await updateDoc(offerRef, { isApproved: true });
      
      setAlertInfo(`L'offre d'emploi "${title}" a été validée et est maintenant en ligne !`);
      
      // Attempt notification
      try {
        await addDoc(collection(db, 'notifications'), {
          userId: "public_anon", // or dynamic if possible
          title: "Offre d'emploi approuvée !",
          message: `votre annonce "${title}" est officiellement en ligne sur KaziAI.`,
          type: 'success',
          isRead: false,
          createdAt: new Date().toISOString()
        });
      } catch (err) {
        // quiet fail
      }

      await loadAdminData();
    } catch (e: any) {
      console.error(e);
      setAlertInfo("Une erreur s'est produite lors de la validation.");
    }
  };

  const handleDelete = async (offerId: string) => {
    if (!window.confirm("Voulez-vous vraiment supprimer définitivement cette annonce ?")) return;
    try {
      await deleteDoc(doc(db, 'offers', offerId));
      setAlertInfo("L'offre d'emploi a été supprimée définitivement.");
      await loadAdminData();
    } catch (e) {
      console.error(e);
      setAlertInfo("Erreur de suppression.");
    }
  };

  if (!isAdmin) {
    return (
      <div className="bg-red-55 p-12 rounded-[32px] max-w-xl mx-auto text-center space-y-4 border border-red-100">
        <XCircle className="w-16 h-16 text-red-650 mx-auto" />
        <h2 className="text-xl font-black text-red-900">Accès Refusé</h2>
        <p className="text-xs text-red-700 leading-relaxed font-semibold">
          Cet espace est exclusivement réservé aux administrateurs autorisés de KaziAI. Veuillez vous inscrire ou modifier vos crédences de connexion.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-16 text-left">
      
      {/* Welcome Board */}
      <section className="bg-indigo-900 text-white rounded-3xl p-6 flex flex-col sm:flex-row justify-between sm:items-center gap-4 border border-indigo-800 shadow-lg">
        <div className="space-y-1">
          <h1 className="text-2xl font-black flex items-center gap-2">
            <ShieldCheck className="w-7 h-7 text-indigo-300" />
            Espace d'Administration Central KaziAI
          </h1>
          <p className="text-xs text-indigo-200">Connecté en tant que modérateur système : {currentUser?.email}</p>
        </div>
        <button 
          onClick={loadAdminData}
          disabled={loading}
          className="px-4 py-2 bg-indigo-700 hover:bg-indigo-650 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 self-start sm:self-auto cursor-pointer"
        >
          {loading ? <RefreshCw className="w-4.5 h-4.5 animate-spin" /> : "Actualiser les données"}
        </button>
      </section>

      {alertInfo && (
        <div className="p-4 bg-teal-55 border-l-4 border-teal-500 rounded-2xl text-xs text-teal-900 font-bold flex items-center justify-between">
          <span>{alertInfo}</span>
          <button onClick={() => setAlertInfo(null)} className="text-teal-700 font-black hover:underline text-xs">Fermer</button>
        </div>
      )}

      {/* Grid KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        
        <div className="bg-white border rounded-2xl p-5 shadow-xs flex items-center gap-4 border-gray-100">
          <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-xl flex items-center justify-center shrink-0">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[10px] text-gray-400 uppercase font-bold tracking-wider">Membres</span>
            <span className="text-xl font-black block text-gray-900">{stats.usersCount}</span>
          </div>
        </div>

        <div className="bg-white border rounded-2xl p-5 shadow-xs flex items-center gap-4 border-gray-100">
          <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center shrink-0">
            <Briefcase className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[10px] text-gray-400 uppercase font-bold tracking-wider">Avis Actifs</span>
            <span className="text-xl font-black block text-gray-900">{stats.offersCount}</span>
          </div>
        </div>

        <div className="bg-white border rounded-2xl p-5 shadow-xs flex items-center gap-4 border-gray-100">
          <div className="w-12 h-12 bg-sky-50 text-sky-600 rounded-xl flex items-center justify-center shrink-0">
            <Award className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[10px] text-gray-400 uppercase font-bold tracking-wider">Candidatures</span>
            <span className="text-xl font-black block text-gray-900">{stats.applicationsCount}</span>
          </div>
        </div>

        <div className="bg-white border rounded-2xl p-5 shadow-xs flex items-center gap-4 border-gray-100">
          <div className="w-12 h-12 bg-lime-50 text-lime-600 rounded-xl flex items-center justify-center shrink-0">
            <DollarSign className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[10px] text-gray-400 uppercase font-bold tracking-wider">Revenus Premium</span>
            <span className="text-xl font-black block text-gray-900">{stats.revenue} $ USD</span>
          </div>
        </div>

      </div>

      {/* Action required board */}
      <div className="grid grid-cols-1 gap-8">
        
        <div className="bg-white border rounded-3xl p-6 shadow-sm border-gray-100 space-y-6">
          <div className="border-b pb-3">
            <h2 className="font-extrabold text-lg text-gray-900 flex items-center gap-1.5">
              <CheckCircle className="w-5 h-5 text-indigo-600 animate-pulse" />
              Offres d'emploi en attente d'approbation ({unapprovedOffers.length})
            </h2>
            <p className="text-xs text-gray-400">Veuillez valider les offres gratuites et premium soumises par le public.</p>
          </div>

          {loading ? (
            <div className="text-center py-8 text-sm text-gray-400">Chargement des offres en attente...</div>
          ) : unapprovedOffers.length === 0 ? (
            <div className="bg-gray-50/50 p-8 rounded-2xl text-center text-xs text-gray-400 font-semibold border border-dashed border-gray-200">
              Aucune offre d'emploi en attente de validation actuelle.
            </div>
          ) : (
            <div className="space-y-4">
              {unapprovedOffers.map(o => (
                <div key={o.id} className="p-5 border bg-slate-50 border-gray-100 rounded-2xl flex flex-col md:flex-row justify-between items-start md:items-center gap-4 text-xs font-semibold">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-black text-gray-900">{o.title}</span>
                      {o.isPremium && (
                        <span className="px-2 py-0.5 bg-yellow-100 text-yellow-800 font-extrabold text-[9px] rounded-lg border border-yellow-250 uppercase tracking-widest">
                          Premium ⭐
                        </span>
                      )}
                    </div>
                    <div className="text-gray-500 font-medium">
                      Entreprise : {o.companyName} ({o.companyEmail || "Non fourni"}) | Implantation : {o.city}, {o.country}
                    </div>
                    <div className="text-[11px] text-indigo-700 italic">
                      Compétences requises : {o.skills}
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <button
                      onClick={() => handleApprove(o.id, o.title, o.companyEmail || '')}
                      className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl flex items-center gap-1 shadow-md shadow-indigo-600/10 cursor-pointer"
                    >
                      <CheckCircle className="w-3.5 h-3.5" />
                      Approuver
                    </button>
                    <button
                      onClick={() => handleDelete(o.id)}
                      className="px-4 py-2 bg-red-50 hover:bg-red-100 text-red-650 font-bold text-xs rounded-xl flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Supprimer
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Global Catalog view inside admin */}
        <div className="bg-white border rounded-3xl p-6 shadow-sm border-gray-100 space-y-6">
          <div className="border-b pb-3">
            <h2 className="font-extrabold text-lg text-gray-900">Catalogue complet des offres d'emploi ({allOffers.length})</h2>
            <p className="text-xs text-gray-400 font-medium">Suivi global et possibilité de retrait définitif.</p>
          </div>

          {loading ? (
            <div className="text-center py-8 text-sm text-gray-400">Chargement...</div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {allOffers.map(o => (
                <div key={o.id} className="p-4 border border-gray-100/70 rounded-2xl bg-white hover:bg-gray-50/50 flex justify-between items-center text-xs">
                  <div>
                    <h4 className="font-bold text-gray-900 line-clamp-1">{o.title}</h4>
                    <p className="text-[10px] text-gray-400 mt-0.5">{o.companyName} • {o.city}</p>
                    <span className={`px-2 py-0.5 text-[9px] font-bold rounded-md uppercase inline-block mt-2 ${o.isApproved ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                      {o.isApproved ? "En ligne" : "En attente"}
                    </span>
                  </div>
                  <button 
                    onClick={() => handleDelete(o.id)}
                    className="p-2 text-red-650 hover:bg-red-50 rounded-xl transition-all cursor-pointer"
                    title="Supprimer définitivement"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

      </div>

    </div>
  );
}
