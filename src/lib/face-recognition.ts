import * as faceapi from 'face-api.js';

let modelsLoaded = false;
let userCache: any[] = [];

export async function loadFaceApiModels() {
  if (modelsLoaded) return;
  
  const MODEL_URL = 'https://justadudewhohacks.github.io/face-api.js/models';
  
  // Chargement ultra-rapide des modèles requis (TinyFace pour la vitesse, Ssd pour la précision)
  await Promise.all([
    faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
    faceapi.nets.ssdMobilenetv1.loadFromUri(MODEL_URL),
    faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
    faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL)
  ]);
  
  modelsLoaded = true;
}

export async function getFaceDescriptor(imageElement: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement, forceSsd = false) {
  if (!modelsLoaded) await loadFaceApiModels();

  let detection = null;

  if (forceSsd) {
    // Mode précision maximale pour l'inscription (pour éviter les échecs de détection sur photos)
    detection = await faceapi
      .detectSingleFace(imageElement, new faceapi.SsdMobilenetv1Options({ minConfidence: 0.3 }))
      .withFaceLandmarks()
      .withFaceDescriptor();
  } else {
    // Mode hybride Ultra-Rapide : On commence par TinyFaceDetector pour la réactivité
    const options = new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.35 });
    detection = await faceapi
      .detectSingleFace(imageElement, options)
      .withFaceLandmarks()
      .withFaceDescriptor();

    // Si TinyFace rate (ombrages, rotation), on tente un fallback instantané sur SsdMobilenetv1
    if (!detection) {
      detection = await faceapi
        .detectSingleFace(imageElement, new faceapi.SsdMobilenetv1Options({ minConfidence: 0.3 }))
        .withFaceLandmarks()
        .withFaceDescriptor();
    }
  }

  return detection ? detection.descriptor : null;
}

export function setUserCache(users: any[]) {
  userCache = users.map(user => ({
    ...user,
    // On s'assure que les descripteurs sont au bon format Float32 pour une comparaison instantanée
    descriptors: Object.values(user.photoDescriptors || {}).map(d => new Float32Array(d as number[]))
  }));
}

export async function findBestMatchCached(descriptor: Float32Array) {
  if (userCache.length === 0) return null;

  let bestMatch = null;
  let minDistance = 1.0;

  // Recherche vectorisée ultra-rapide en mémoire (O(N) mais avec primitives natives)
  for (let i = 0; i < userCache.length; i++) {
    const user = userCache[i];
    const userDescriptors = user.descriptors;

    for (let j = 0; j < userDescriptors.length; j++) {
      const distance = faceapi.euclideanDistance(descriptor, userDescriptors[j]);
      if (distance < minDistance) {
        minDistance = distance;
        bestMatch = { ...user, distance };
      }
    }
  }

  // Seuil strict pour réseau de neurones siamois (les vecteurs 128-D sont très rapprochés)
  // Distance d'embellissement (Euclidienne) : < 0.45 pour exclure les faux positifs et distinguer même les jumeaux
  const SIAMESE_THRESHOLD = 0.45;
  if (minDistance < SIAMESE_THRESHOLD) { 
    return bestMatch;
  }
  
  return null;
}
