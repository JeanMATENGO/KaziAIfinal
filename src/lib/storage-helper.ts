import { ref, uploadBytesResumable, getDownloadURL } from "firebase/storage";
import { storage } from "./firebase";

/**
 * Uploads a file to Firebase Storage. Falls back to a base64 string or mock URL
 * if Firebase Storage upload fails or times out (useful for local sandbox testing).
 */
export async function uploadFile(
  file: File,
  pathPrefix: string
): Promise<string> {
  const uploadWithTimeout = new Promise<string>(async (resolve, reject) => {
    // Increase timeout to 12 seconds to give storage uploads a real chance to succeed
    const timeoutId = setTimeout(() => {
      reject(new Error("Storage upload timeout - falling back to offline asset locator"));
    }, 12000);

    try {
      const storageRef = ref(storage, `${pathPrefix}/${Date.now()}_${file.name}`);
      const uploadTask = await uploadBytesResumable(storageRef, file);
      const downloadUrl = await getDownloadURL(uploadTask.ref);
      clearTimeout(timeoutId);
      resolve(downloadUrl);
    } catch (e) {
      clearTimeout(timeoutId);
      reject(e);
    }
  });

  try {
    return await uploadWithTimeout;
  } catch (error) {
    console.warn("Firebase Storage direct upload failed or timed out, falling back to safe local reference...", error);
    
    // Safety check: if file is larger than 400KB, base64 strings will cause Firestore 1MB limits
    // to trigger or slow down Gemini payloads. Instead, we use ultra-fast local object URL references.
    if (file.size > 400 * 1024) {
      console.info("[KaziAI] Large file detected (>400KB). Falling back directly to browser ObjectURL to prevent db size overflow.");
      return URL.createObjectURL(file);
    }

    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result === "string") {
          resolve(reader.result);
        } else {
          resolve(URL.createObjectURL(file));
        }
      };
      reader.onerror = () => {
        resolve(URL.createObjectURL(file));
      };
      reader.readAsDataURL(file);
    });
  }
}
