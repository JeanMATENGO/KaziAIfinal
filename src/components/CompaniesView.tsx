import React, { useState, useEffect } from 'react';
import { db } from '../lib/firebase';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { UserProfile, JobOffer } from '../types';
import { Landmark, MapPin, Briefcase, Phone, Mail, Globe, ExternalLink, RefreshCw } from 'lucide-react';

export function CompaniesView() {
  const [companies, setCompanies] = useState<UserProfile[]>([]);
  const [offersMap, setOffersMap] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchCompanies() {
      try {
        setLoading(true);
        // 1. Fetch companies
        const usersRef = collection(db, 'users');
        const q = query(usersRef, where('role', '==', 'company'));
        const snap = await getDocs(q);
        const list: UserProfile[] = [];
        snap.forEach(d => {
          list.push({ uid: d.id, ...d.data() } as UserProfile);
        });
        setCompanies(list);

        // 2. Map available jobs counts per companyId
        const offersRef = collection(db, 'offers');
        const offersSnap = await getDocs(query(offersRef, where('status', '==', 'active'), where('isApproved', '==', true)));
        const mapping: Record<string, number> = {};
        offersSnap.forEach(o => {
          const companyId = o.data().companyId;
          if (companyId) {
            mapping[companyId] = (mapping[companyId] || 0) + 1;
          }
        });
        setOffersMap(mapping);
      } catch (err) {
        console.error("Error retrieving companies:", err);
      } finally {
        setLoading(false);
      }
    }
    fetchCompanies();
  }, []);

  return (
    <div className="space-y-8 pb-16 text-left">
      <div>
        <h1 className="text-3xl font-bold text-gray-900 tracking-tight">Annuaire des Entreprises</h1>
        <p className="text-sm text-gray-500 mt-1">Découvrez les recruteurs inscrits sur la plateforme KaziAI</p>
      </div>

      {loading ? (
        <div className="flex items-center justify-center p-12">
          <RefreshCw className="w-6 h-6 animate-spin text-indigo-500" />
        </div>
      ) : companies.length === 0 ? (
        <div className="bg-gray-50 border border-dashed border-gray-100 p-12 rounded-3xl text-center text-gray-400">
          Aucune entreprise n&apos;est inscrite pour l&apos;instant.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {companies.map(comp => (
            <div 
              key={comp.uid}
              className="bg-white border border-gray-100 p-6 rounded-3xl shadow-sm hover:shadow-md transition-all flex flex-col justify-between space-y-5"
            >
              <div className="space-y-4">
                <div className="flex items-center gap-4">
                  {comp.photoUrl ? (
                    <img 
                      src={comp.photoUrl} 
                      alt={comp.displayName} 
                      referrerPolicy="no-referrer"
                      className="w-14 h-14 object-cover rounded-xl border border-gray-100 shrink-0"
                    />
                  ) : (
                    <div className="w-14 h-14 bg-indigo-50 text-indigo-600 rounded-xl font-bold flex items-center justify-center text-lg shrink-0 uppercase">
                      {comp.displayName?.charAt(0) || 'E'}
                    </div>
                  )}
                  <div>
                    <h3 className="text-lg font-bold text-gray-900">{comp.displayName}</h3>
                    <span className="px-2 py-0.5 bg-gray-50 text-gray-500 text-[10px] font-bold uppercase rounded-lg">
                      {comp.companyProfile?.sector || "Secteur non défini"}
                    </span>
                  </div>
                </div>

                <p className="text-sm text-gray-500 line-clamp-3 leading-relaxed">
                  {comp.companyProfile?.description || "Cette entreprise n'a pas encore ajouté de description de ses activités ou objectifs d'embauches."}
                </p>

                <div className="space-y-1.5 text-xs text-gray-400">
                  <div className="flex items-center gap-2">
                    <MapPin className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                    <span>{comp.companyProfile?.city || "Ville non renseignée"}, {comp.companyProfile?.address || ""}</span>
                  </div>
                  {comp.companyProfile?.phone && (
                    <div className="flex items-center gap-2">
                      <Phone className="w-3.5 h-3.5 text-teal-400 shrink-0" />
                      <span>{comp.companyProfile.phone}</span>
                    </div>
                  )}
                  <div className="flex items-center gap-2">
                    <Mail className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>{comp.companyProfile?.email || comp.email}</span>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-gray-50 flex justify-between items-center text-xs">
                <span className="font-semibold text-indigo-600 bg-indigo-50 px-3 py-1.5 rounded-xl">
                  {offersMap[comp.uid] || 0} { (offersMap[comp.uid] || 0) > 1 ? "postes ouverts" : "poste ouvert"}
                </span>
                
                <span className="text-gray-400 flex items-center gap-1">
                  Actif <ExternalLink className="w-3 h-3" />
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
