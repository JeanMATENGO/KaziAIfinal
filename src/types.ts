export type UserRole = 'candidate' | 'company' | 'admin';

export interface CandidateProfile {
  skills: string;
  degrees: string;
  experience: string;
  certifications?: string;
  photoUrl?: string;
  cvUrl?: string; // Mock or storage URL
  additionalInfo?: string;
}

export interface CompanyProfile {
  logo?: string;
  description: string;
  sector: string;
  address: string;
  city: string;
  email: string;
  phone: string;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  createdAt: string;
  photoUrl?: string;
  candidateProfile?: CandidateProfile;
  companyProfile?: CompanyProfile;
  subscriptionPlan?: 'free' | 'standard' | 'premium';
  subscriptionApproved?: boolean;
}

export interface JobOffer {
  id: string;
  companyId: string;
  companyName: string;
  companyLogo?: string;
  title: string;
  description: string;
  skills: string;
  studyLevel: string;
  experience: string;
  city: string;
  country: string;
  salary: string;
  spots: number;
  deadline: string;
  isPremium: boolean;
  isApproved: boolean; // Needs admin approval for free, or automatically true if premium is paid in mobile money
  status: 'active' | 'expired' | 'closed';
  quizEnabled: boolean;
  passingScore: number; // e.g., 50 (must correctly match score in %)
  createdAt: string;
}

export interface AIAnalysis {
  score: number;
  forces: string[];
  faiblesses: string[];
  conseils: string[];
  chances: 'Faibles' | 'Moyennes' | 'Élevées';
}

export interface QuizQuestion {
  question: string;
  options: string[];
  answerIndex: number;
}

export interface Application {
  id: string;
  offerId: string;
  offerTitle: string;
  companyId: string;
  candidateId: string;
  candidateName: string;
  candidatePhoto?: string;
  candidateEmail: string;
  cvUrl?: string;
  coverLetter?: string;
  aiAnalysis?: AIAnalysis;
  quizStatus?: 'not_started' | 'completed' | 'cheated';
  quizScore?: number;
  quizQuestions?: QuizQuestion[];
  status: 'pending' | 'quiz_pending' | 'selected' | 'rejected';
  interview?: {
    date: string;
    time: string;
    address: string;
    contact: string;
  };
  createdAt: string;
}

export interface Notification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: string;
  isRead: boolean;
  createdAt: string;
}
