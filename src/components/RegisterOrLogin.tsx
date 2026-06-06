import React, { useState } from 'react';
import { 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signInWithPopup, 
  GoogleAuthProvider, 
  sendPasswordResetEmail 
} from 'firebase/auth';
import { auth, db } from '../lib/firebase';
import { doc, setDoc, getDoc } from 'firebase/firestore';
import { motion } from 'motion/react';
import { LogIn, UserPlus, HelpCircle, Chrome, ShieldAlert, ArrowRight, Briefcase, UserCircle, RefreshCw } from 'lucide-react';
import { UserRole } from '../types';

interface RegisterOrLoginProps {
  onSuccess: () => void;
}

export function RegisterOrLogin({ onSuccess }: RegisterOrLoginProps) {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [selectedRole, setSelectedRole] = useState<UserRole>('candidate');
  
  // States
  const [forgotPassword, setForgotPassword] = useState(false);
  const [errorStatus, setErrorStatus] = useState<string | null>(null);
  const [infoStatus, setInfoStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const getCleanErrorMessage = (errCode: string) => {
    switch (errCode) {
      case 'auth/user-not-found':
        return "Compte introuvable.";
      case 'auth/wrong-password':
        return "Mot de passe incorrect.";
      case 'auth/invalid-email':
        return "Format d'adresse e-mail invalide.";
      case 'auth/weak-password':
        return "Le mot de passe doit contenir au moins 6 caractères.";
      case 'auth/email-already-in-use':
        return "Cette adresse e-mail est déjà associée à un compte.";
      default:
        return "Une erreur est survenue. Veuillez réessayer.";
    }
  };

  // Check and Sync User Profile in Firestore
  const syncUserProfile = async (uid: string, userEmail: string, name: string) => {
    const userRef = doc(db, 'users', uid);
    const existingDoc = await getDoc(userRef);
    if (!existingDoc.exists()) {
      // Determine if it was preset admin emails
      const isPresetAdmin = userEmail === "jeanmatengo5@gmail.com" || userEmail === "cubakadavid705@gmail.com";
      const finalRole: UserRole = isPresetAdmin ? 'admin' : selectedRole;
      
      const defaultProfile: any = {
        uid,
        email: userEmail,
        displayName: name || userEmail.split('@')[0],
        role: finalRole,
        createdAt: new Date().toISOString(),
      };

      if (finalRole === 'candidate') {
        defaultProfile.candidateProfile = {
          skills: '',
          degrees: '',
          experience: '',
        };
      } else if (finalRole === 'company') {
        defaultProfile.companyProfile = {
          description: '',
          sector: '',
          address: '',
          city: '',
          email: userEmail,
          phone: '',
        };
        defaultProfile.subscriptionPlan = 'free';
        defaultProfile.subscriptionApproved = true;
      }

      await setDoc(userRef, defaultProfile);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || (!forgotPassword && !password)) {
      setErrorStatus("Veuillez renseigner tous les champs obligatoires.");
      return;
    }

    setErrorStatus(null);
    setInfoStatus(null);
    setLoading(true);

    try {
      if (forgotPassword) {
        await sendPasswordResetEmail(auth, email);
        setInfoStatus("Un email de récupération vous a été envoyé. Veuillez vérifier votre boîte de réception.");
        setForgotPassword(false);
      } else if (isLogin) {
        const cred = await signInWithEmailAndPassword(auth, email, password);
        // Sync just in case profile document was missing
        await syncUserProfile(cred.user.uid, cred.user.email || '', cred.user.displayName || '');
        onSuccess();
      } else {
        if (!displayName) {
          setErrorStatus("Veuillez renseigner votre nom complet ou le nom de l'entreprise.");
          setLoading(false);
          return;
        }
        const cred = await createUserWithEmailAndPassword(auth, email, password);
        await syncUserProfile(cred.user.uid, cred.user.email || '', displayName);
        onSuccess();
      }
    } catch (err: any) {
      console.error("Authentication action failed:", err);
      setErrorStatus(getCleanErrorMessage(err.code || err.message));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorStatus(null);
    setInfoStatus(null);
    setLoading(true);
    try {
      const provider = new GoogleAuthProvider();
      const cred = await signInWithPopup(auth, provider);
      await syncUserProfile(
        cred.user.uid, 
        cred.user.email || '', 
        cred.user.displayName || ''
      );
      onSuccess();
    } catch (err: any) {
      console.error("Google sign in failed:", err);
      setErrorStatus("Erreur lors de la connexion Google ou popup blooming annulé.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md mx-auto relative z-10">
      <div className="bg-white/80 backdrop-blur-xl border border-gray-100 rounded-3xl p-8 shadow-2xl overflow-hidden shadow-gray-200/50">
        
        {/* Decorative ambient blurred ring */}
        <div className="absolute -top-20 -right-20 w-40 h-40 bg-indigo-50 rounded-full blur-3xl opacity-60 pointer-events-none" />
        <div className="absolute -bottom-20 -left-20 w-40 h-40 bg-teal-50 rounded-full blur-3xl opacity-60 pointer-events-none" />

        <div className="text-center mb-8 relative z-10">
          <div className="inline-flex items-center gap-2 mb-3 bg-indigo-50 text-indigo-700 px-4 py-1.5 rounded-full text-xs font-semibold uppercase tracking-wider">
            <Briefcase className="w-3.5 h-3.5" />
            Recrutement Intelligent IA
          </div>
          <h1 className="text-3xl font-bold font-sans tracking-tight text-gray-900">
            Kazi<span className="text-indigo-600 font-extrabold">AI</span>
          </h1>
          <p className="text-sm text-gray-500 mt-2">
            {forgotPassword 
              ? "Saisissez votre e-mail pour réinitialiser" 
              : isLogin 
                ? "Heureux de vous revoir ! Accédez à votre espace." 
                : "Créez votre compte de recrutement intelligent."}
          </p>
        </div>

        {errorStatus && (
          <div className="mb-5 p-4 bg-red-50 border-l-4 border-red-500 text-red-800 text-xs rounded-lg flex items-start gap-2 animate-pulse">
            <ShieldAlert className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{errorStatus}</span>
          </div>
        )}

        {infoStatus && (
          <div className="mb-5 p-4 bg-teal-50 border-l-4 border-teal-500 text-teal-800 text-xs rounded-lg flex items-start gap-2">
            <HelpCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{infoStatus}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 relative z-10">
          {!isLogin && !forgotPassword && (
            <div className="grid grid-cols-2 gap-2 mb-4 p-1.5 bg-gray-50 rounded-xl">
              <button
                type="button"
                onClick={() => setSelectedRole('candidate')}
                className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                  selectedRole === 'candidate' 
                    ? 'bg-white text-indigo-700 shadow-sm' 
                    : 'text-gray-500 hover:text-gray-900'
                }`}
              >
                <UserCircle className="w-4 h-4" />
                Candidat
              </button>
              <button
                type="button"
                onClick={() => setSelectedRole('company')}
                className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                  selectedRole === 'company' 
                    ? 'bg-white text-indigo-700 shadow-sm' 
                    : 'text-gray-500 hover:text-gray-900'
                }`}
              >
                <Briefcase className="w-4 h-4" />
                Entreprise
              </button>
            </div>
          )}

          {!isLogin && !forgotPassword && (
            <div>
              <label className="block text-xs font-medium text-gray-700 uppercase tracking-widest mb-1">
                {selectedRole === 'candidate' ? "Nom Complet" : "Nom de l'entreprise"}
              </label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder={selectedRole === 'candidate' ? "Ex: Jean Matengo" : "Ex: Kazi Solutions"}
                className="w-full px-4 py-3 bg-gray-50 hover:bg-gray-100/75 focus:bg-white text-gray-900 placeholder-gray-400 text-sm rounded-xl border border-gray-100 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all outline-none"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-gray-700 uppercase tracking-widest mb-1">Adresse Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Ex: candidat@kazi.com"
              className="w-full px-4 py-3 bg-gray-50 hover:bg-gray-100/75 focus:bg-white text-gray-900 placeholder-gray-400 text-sm rounded-xl border border-gray-100 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all outline-none"
            />
          </div>

          {!forgotPassword && (
            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="block text-xs font-medium text-gray-700 uppercase tracking-widest">Mot de passe</label>
                {isLogin && (
                  <button
                    type="button"
                    onClick={() => {
                      setForgotPassword(true);
                      setErrorStatus(null);
                    }}
                    className="text-xs text-indigo-600 hover:text-indigo-800 transition-all font-semibold"
                  >
                    Oublié ?
                  </button>
                )}
              </div>
              <input
                type="password"
                required={!forgotPassword}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••"
                className="w-full px-4 py-3 bg-gray-50 hover:bg-gray-100/75 focus:bg-white text-gray-900 placeholder-gray-400 text-sm rounded-xl border border-gray-100 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all outline-none"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 px-4 bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-700 hover:to-indigo-800 text-white text-sm font-bold rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/10 cursor-pointer disabled:opacity-50 transition-all"
          >
            {loading ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : forgotPassword ? (
              "Envoyer le lien"
            ) : isLogin ? (
              <>
                Se Connecter
                <LogIn className="w-4 h-4" />
              </>
            ) : (
              <>
                S&apos;inscrire gratuitement
                <UserPlus className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        <div className="relative my-6 text-center">
          <hr className="border-gray-100" />
          <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-white px-3 text-xs text-gray-400 uppercase tracking-wider">ou</span>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={handleGoogleSignIn}
          className="w-full py-3 px-4 bg-white border border-gray-200 hover:bg-gray-50/75 text-gray-700 text-sm font-semibold rounded-xl flex items-center justify-center gap-2.5 transition-all outline-none cursor-pointer"
        >
          <Chrome className="w-4 h-4 text-red-500 shrink-0" />
          Continuer avec Google
        </button>

        <div className="mt-8 text-center text-xs text-gray-500">
          {forgotPassword ? (
            <button
              onClick={() => {
                setForgotPassword(false);
                setErrorStatus(null);
              }}
              className="text-indigo-600 font-bold hover:underline"
            >
              Retour à la connexion
            </button>
          ) : isLogin ? (
            <span>
              Nouveau sur KaziAI ?{" "}
              <button
                onClick={() => {
                  setIsLogin(false);
                  setErrorStatus(null);
                }}
                className="text-indigo-600 font-bold hover:underline"
              >
                Créer un compte
              </button>
            </span>
          ) : (
            <span>
              Déjà un compte inscrit ?{" "}
              <button
                onClick={() => {
                  setIsLogin(true);
                  setErrorStatus(null);
                }}
                className="text-indigo-600 font-bold hover:underline"
              >
                Se connecter
              </button>
            </span>
          )}
        </div>

      </div>
    </div>
  );
}
