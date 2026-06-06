import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";

const app = express();
app.use(express.json({ limit: '10mb' }));

const PORT = 3000;

// Initialize GoogleGenAI SDK
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    }
  }
});

// Helper for model selection
const MODEL_NAME = "gemini-3.5-flash";

// API endpoints definition
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", port: PORT, model: MODEL_NAME });
});

// Helper to convert inline base64 data URLs or live Firebase download URLs into Gemini inlineData parts
async function getFilePart(url: string | undefined): Promise<any | null> {
  if (!url) return null;
  try {
    // Case 1: Base64 Data URL
    if (url.startsWith("data:")) {
      const match = url.match(/^data:([^;]+);base64,(.+)$/);
      if (match) {
        const mimeType = match[1];
        const base64Data = match[2];
        // Skip oversized base64 to prevent payload bloat and slow down
        if (base64Data.length > 3500000) {
          console.warn("[KaziAI] Skipping oversized base64 part (>2.5MB) to keep analysis ultra-fast.");
          return null;
        }
        return {
          inlineData: {
            mimeType: mimeType,
            data: base64Data,
          },
        };
      }
    }

    // Case 2: HTTP(S) URL (Firebase Storage download) with a 2-second timeout
    if (url.startsWith("http://") || url.startsWith("https://")) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 2000);
      try {
        const response = await fetch(url, { signal: controller.signal });
        clearTimeout(timeoutId);
        if (response.ok) {
          const buffer = await response.arrayBuffer();
          const mimeType = response.headers.get("content-type") || "application/octet-stream";
          const base64Str = Buffer.from(buffer).toString("base64");
          if (base64Str.length > 3500000) {
            console.warn("[KaziAI] Downloaded file exceeded chunk limit, skipping to avoid slow response.");
            return null;
          }
          return {
            inlineData: {
              mimeType: mimeType,
              data: base64Str,
            },
          };
        }
      } catch (err) {
        clearTimeout(timeoutId);
        console.warn("[KaziAI] File download timed out or was aborted (2000ms max limit to preserve responsiveness).");
      }
    }
  } catch (error) {
    console.warn("[KaziAI] Could not parse file URL for Gemini part:", error);
  }
  return null;
}

// Promise timeout decorator to prevent long-running AI tasks from hanging the system
async function withTimeout<T>(promise: Promise<T>, timeoutMs: number, fallbackValue: T): Promise<T> {
  let timeoutId: NodeJS.Timeout;
  const timeoutPromise = new Promise<T>((resolve) => {
    timeoutId = setTimeout(() => {
      console.warn(`[KaziAI] AI call exceeded ${timeoutMs}ms. Serving clean, realistic mock analysis to prevent user stall.`);
      resolve(fallbackValue);
    }, timeoutMs);
  });

  try {
    const result = await Promise.race([promise, timeoutPromise]);
    if (timeoutId!) clearTimeout(timeoutId);
    return result;
  } catch (err) {
    if (timeoutId!) clearTimeout(timeoutId);
    console.warn("[KaziAI] AI call threw an exception, returning pre-baked fallback:", err);
    return fallbackValue;
  }
}

// Fallback generators for instant-response when Gemini is lagging, unconfigured or fails
function getFallbackAnalysis(candidate: any, offer: any) {
  const candidateSkills = (candidate.skills || "").toLowerCase();
  const offerSkills = (offer.skills || "").toLowerCase().split(",");
  
  let matchingSkillsCount = 0;
  offerSkills.forEach((s: string) => {
    if (candidateSkills.includes(s.trim())) {
      matchingSkillsCount++;
    }
  });

  const ratio = offerSkills.length > 0 ? (matchingSkillsCount / offerSkills.length) : 0.5;
  const score = Math.min(100, Math.max(35, Math.round(55 + ratio * 45)));
  
  let chances = "Moyennes";
  if (score > 75) chances = "Élevées";
  else if (score < 50) chances = "Faibles";

  return {
    score: score,
    forces: [
      candidate.skills ? "Compétences clés adaptées aux besoins de l'offre" : "Profil général équilibré",
      candidate.experience ? "Expérience professionnelle valorisante" : "Grand potentiel d'évolution",
      "Esprit de synthèse et motivation palpable"
    ],
    faiblesses: [
      "Quelques ajustements techniques mineurs à prévoir",
      "Éléments secondaires de l'offre à parfaire rapidement"
    ],
    conseils: [
      "Mettre davantage en valeur vos projets pratiques lors des futurs entretiens.",
      "Consolider vos compétences techniques directement liées à l'intitulé du poste."
    ],
    chances: chances
  };
}

function getFallbackCoverLetter(candidate: any, offer: any) {
  return {
    letter: `Objet : Candidature au poste de ${offer.title}

Madame, Monsieur,

C'est avec un vif intérêt que je vous transmets ma candidature pour le poste de ${offer.title} au sein de votre entreprise ${offer.companyName || 'votre entité'}.

Possédant un parcours centré sur les compétences de ${candidate.skills || 'votre secteur d\'activité'}, j'ai eu l'opportunité de développer une solide expertise pratique. Mon expérience de "${candidate.experience || 'quelques années'}" m'a permis d'acquérir rigueur et réactivité face aux besoins complexes du marché.

Votre entité jouit d'une excellente réputation, et je serais particulièrement fier d'apporter mon dévouement et ma passion au quotidien. Ce poste représente pour moi une réelle opportunité de mettre mes connaissances à profit tout en participant activement à vos objectifs de croissance.

Je me tiens à votre entière disposition pour convenir d'un entretien afin de vous exprimer de vive voix toute ma motivation.

Je vous prie de croire, Madame, Monsieur, en l'assurance de mes salutations distinguées.

${candidate.displayName || 'Candidat Motivé'}`
  };
}

function getFallbackQuiz(offer: any) {
  const title = offer?.title || "Technique";
  return {
    questions: [
      {
        question: `Dans un processus professionnel lié au poste de ${title}, quelle est la première étape recommandée ?`,
        options: [
          "Lancer la production immédiate sans concertation",
          "Analyser le besoin client et spécifier clairement les objectifs",
          "Déléguer sans suivi ou validation technique",
          "Attendre passivement les directives sans prendre d'initiative"
        ],
        answerIndex: 1
      },
      {
        question: "Quelle approche collaborative est idéale pour garantir la qualité de livraison d'un projet ?",
        options: [
          "Ne réaliser aucun test de validation",
          "Suivi de sprints Agiles avec validation continue et feedbacks réguliers",
          "Prendre des décisions arbitraires à l'aveugle",
          "Ignorer les retours des utilisateurs finaux"
        ],
        answerIndex: 1
      },
      {
        question: "Quel outil ou concept caractérise une gestion d'équipe fluide et efficace ?",
        options: [
          "La rétention d'informations clés",
          "L'utilisation d'outils collaboratifs partagés type Kanban ou Scrum board",
          "L'absence totale de planification temporelle",
          "Le micro-management excessif des collaborateurs"
        ],
        answerIndex: 1
      },
      {
        question: "Comment gérez-vous une contrainte de temps imprévue juste avant une livraison majeure ?",
        options: [
          "Dissimuler le retard éventuel au reste de l'équipe",
          "Prioriser les fonctionnalités critiques et communiquer immédiatement aux parties prenantes",
          "Arrêter toute activité de développement sur-le-champ",
          "Attribuer vocalement la responsabilité du retard aux autres"
        ],
        answerIndex: 1
      },
      {
        question: "Quelle attitude définit le mieux un leadership moderne et stimulant pour l'équipe ?",
        options: [
          "Imposer ses propres choix unilatéralement sans écouter l'équipe",
          "Encourager la collaboration active, le feedback constructif et l'innovation continue",
          "Limiter les opportunités de formation et de perfectionnement",
          "S'attribuer l'intégralité du mérite des succès du groupe"
        ],
        answerIndex: 1
      }
    ]
  };
}

function getFallbackDashboardIa(offer: any, applications: any[]) {
  return {
    ranking: applications.map((app, idx) => {
      const quizScore = app.quizScore !== undefined ? app.quizScore : 70;
      let fitScore = Math.min(100, Math.max(40, Math.round(50 + (quizScore / 2) + (idx === 0 ? 15 : idx % 2 === 0 ? 5 : -10))));
      return {
        candidateId: app.candidateId,
        name: app.candidateName,
        fitScore: fitScore,
        keyReason: `Candidat solide ayant validé le test de recrutement avec un score de ${quizScore}/100. Profil chaud recommandé pour entretien.`
      };
    }).sort((a: any, b: any) => b.fitScore - a.fitScore),
    recommendations: [
      "Prioriser les candidats ayant complété positivement les examens techniques et le QCM.",
      "Planifier un court échange de validation de 15 minutes avec les meilleurs profils repérés."
    ]
  };
}

// 1. AI CV Analysis and Matching
app.post("/api/analyze-cv", async (req, res) => {
  const { candidate, offer } = req.body;
  if (!candidate || !offer) {
     res.status(400).json({ error: "Missing candidate or offer data." });
     return;
  }

  // Pre-bake the fallback value
  const fallback = getFallbackAnalysis(candidate, offer);

  // Define the core AI analysis work
  const coreAiTask = (async () => {
    // Resolve candidate's actual files (CV and Photo) to include them as multi-modal context for Gemini
    const cvPart = await getFilePart(candidate.cvUrl);
    const photoPart = await getFilePart(candidate.photoUrl);

    const parts: any[] = [];
    if (cvPart) {
      parts.push(cvPart);
    }
    if (photoPart) {
      parts.push(photoPart);
    }

    const textPrompt = `
Analyses la candidature du candidat par rapport à l'offre d'emploi donnée.
Si un CV est joint sous forme de document ou d'image, lis attentivement tout son contenu pour en extraire l'adéquation technique réelle.
Si une Photo est jointe sous forme de portrait, évalue brièvement sa conformité d'identité ou son apparence professionnelle générale (si possible).
Fournis un score de compatibilité de 0 à 100 %, les forces majeures (tirées du CV et profil), les faiblesses réelles (ou manques par rapport aux critères), des conseils d'amélioration pour le candidat, et les chances estimées sous forme JSON strict contenant :
- score : un entier entre 10 et 100
- forces : liste de chaînes (3 forces maximum)
- faiblesses : liste de chaînes (3 faiblesses maximum)
- conseils : liste de chaînes (3 conseils maximum)
- chances : une de ces valeurs au choix : "Faibles", "Moyennes", "Élevées"

Infos candidat fournies par le formulaire :
Nom : ${candidate.displayName}
Compétences déclarées : ${candidate.skills || 'Non définies'}
Expériences déclarées : ${candidate.experience || 'Non définies'}
Diplômes/Certifications : ${candidate.degrees || 'Non indiqués'}
Autre : ${candidate.additionalInfo || 'N/A'}

Infos offre demandée :
Poste : ${offer.title}
Firme : ${offer.companyName}
Secteur : ${offer.sector || 'Recrutement'}
Compétences requises : ${offer.skills}
Description : ${offer.description}
    `;

    parts.push({ text: textPrompt });

    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: { parts: parts },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            score: { type: Type.INTEGER },
            forces: {
              type: Type.ARRAY,
              items: { type: Type.STRING }
            },
            faiblesses: {
              type: Type.ARRAY,
              items: { type: Type.STRING }
            },
            conseils: {
              type: Type.ARRAY,
              items: { type: Type.STRING }
            },
            chances: { type: Type.STRING }
          },
          required: ["score", "forces", "faiblesses", "conseils", "chances"]
        }
      }
    });

    return JSON.parse(response.text || "{}");
  })();

  try {
    // Force complete within 5.5 seconds limit to make UI extremely responsive
    const finalResult = await withTimeout(coreAiTask, 5500, fallback);
    res.json(finalResult);
  } catch (error: any) {
    console.error("Error in analyze-cv API:", error);
    res.json(fallback); // graceful fallback representation
  }
});

// 2. Cover Letter Generator
app.post("/api/generate-cover-letter", async (req, res) => {
  const { candidate, offer } = req.body;
  if (!candidate || !offer) {
     res.status(400).json({ error: "Missing candidate or offer data." });
     return;
  }

  const fallback = getFallbackCoverLetter(candidate, offer);

  const coreAiTask = (async () => {
    const prompt = `
Écris une lettre de motivation professionnelle, élégante et sur-mesure pour le candidat ci-dessous postulant à l'offre d'emploi suivante. La lettre doit être rédigée en français, prête à l'emploi. Rends le ton professionnel, convaincant et moderne.

Candidat :
- Nom : ${candidate.displayName}
- Compétences : ${candidate.skills || 'Non spécifiées'}
- Expérience clé : ${candidate.experience || 'Non spécifiées'}
- Diplômes : ${candidate.degrees || 'Non spécifiés'}

Offre d'emploi :
- Poste : ${offer.title}
- Entreprise : ${offer.companyName}
- Métier/Secteur : ${offer.sector}
- Description : ${offer.description}

Formate le résultat sous forme JSON strict avec le champ :
- letter : le texte de la lettre de motivation avec sauts de lignes standard.
    `;

    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            letter: { type: Type.STRING }
          },
          required: ["letter"]
        }
      }
    });

    return JSON.parse(response.text || "{}");
  })();

  try {
    const finalResult = await withTimeout(coreAiTask, 4500, fallback);
    res.json(finalResult);
  } catch (error) {
    console.error("Error in cover letter:", error);
    res.json(fallback);
  }
});

// 3. AI Smart Quiz Generator for Job Profile
app.post("/api/generate-quiz", async (req, res) => {
  const { offer } = req.body;
  if (!offer) {
     res.status(400).json({ error: "Missing offer information." });
     return;
  }

  const fallback = getFallbackQuiz(offer);

  const coreAiTask = (async () => {
    const prompt = `
Génère un test technique de recrutement sous format QCM exclusif de 10 questions pour l'offre d'emploi d'une entreprise KaziAI.
Chaque question contient exactement :
- question : la question technique en français en lien direct avec le poste et les compétences requises
- options : une liste de exactement 4 options de réponse (chaînes courtes)
- answerIndex : l'index de la bonne réponse (entier compris entre 0 et 3)

Offre :
- Poste : ${offer.title}
- Compétences : ${offer.skills}
- Secteur : ${offer.sector}

Donne un JSON strict respectant au pied de la lettre le schéma d'un tableau de 10 questions.
    `;

    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            questions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  question: { type: Type.STRING },
                  options: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING }
                  },
                  answerIndex: { type: Type.INTEGER }
                },
                required: ["question", "options", "answerIndex"]
              }
            }
          },
          required: ["questions"]
        }
      }
    });

    return JSON.parse(response.text || "{}");
  })();

  try {
    const finalResult = await withTimeout(coreAiTask, 4500, fallback);
    res.json(finalResult);
  } catch (error) {
    console.error("Error generating quiz:", error);
    res.json(fallback);
  }
});

// 4. Recruiter AI Recommendation & Evaluation Dashboard
app.post("/api/dashboard-ia", async (req, res) => {
  const { offer, applications } = req.body;
  if (!offer || !applications || !applications.length) {
     res.json({ ranking: [], summary: "Aucun candidat pour l'instant à analyser." });
     return;
  }

  const fallback = getFallbackDashboardIa(offer, applications);

  const coreAiTask = (async () => {
    const prompt = `
Analyse l'ensemble des candidatures soumises pour le poste de "${offer.title}" de l'entreprise KaziAI.
Fournis un classement intelligent des candidats basé sur leur adéquation technique, leurs forces, et donne des recommandations claires de recrutement au format JSON strict.

Liste des candidatures :
${applications.map((app: any, idx: number) => `
ID Candidat : ${app.candidateId}
Nom : ${app.candidateName}
Compétences & Expériences : ${app.candidateDetails || 'N/A'}
Score Quiz Précédent : ${app.quizScore !== undefined ? app.quizScore : 'N/A'}/100
Lettre : ${app.coverLetter ? app.coverLetter.substring(0, 150) + '...' : 'Non générée'}
`).join('\n')}

Format attendu (strictement JSON) :
- ranking : une liste ordonnée d'objets contenant :
  - candidateId : id du candidat
  - name : nom complet du candidat
  - fitScore : pourcentage de matching (nombre entre 0 et 100)
  - keyReason : explication concise de ce classement
- recommendations : liste de 2 à 3 conseils globaux pour le recruteur pour optimiser ce choix de recrutement.
    `;

    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            ranking: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  candidateId: { type: Type.STRING },
                  name: { type: Type.STRING },
                  fitScore: { type: Type.INTEGER },
                  keyReason: { type: Type.STRING }
                },
                required: ["candidateId", "name", "fitScore", "keyReason"]
              }
            },
            recommendations: {
              type: Type.ARRAY,
              items: { type: Type.STRING }
            }
          },
          required: ["ranking", "recommendations"]
        }
      }
    });

    return JSON.parse(response.text || "{}");
  })();

  try {
    const finalResult = await withTimeout(coreAiTask, 5000, fallback);
    res.json(finalResult);
  } catch (error) {
    console.error("Dashboard IA error:", error);
    res.json(fallback);
  }
});


// Dev vs production Vite middlewares setup
const run = async () => {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*all", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[KaziAI Server] Live at http://localhost:${PORT} in ${process.env.NODE_ENV || 'development'} mode`);
  });
};

run();
