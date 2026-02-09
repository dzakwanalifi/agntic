import { initializeApp, getApps } from "firebase/app";
import { getFirestore, doc, setDoc, getDoc, collection, query, where, getDocs, deleteDoc, updateDoc } from "firebase/firestore";
import { getStorage, ref, uploadString, getDownloadURL, uploadBytes } from "firebase/storage";
import { Project } from "../types";

const firebaseConfig = {
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID
};

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
export const db = getFirestore(app);
export const storage = getStorage(app);

// ============================================
// Session Management
// ============================================

export function getSessionId() {
    if (typeof window === 'undefined') return null;
    let sessionId = localStorage.getItem('agntic_session_id');
    if (!sessionId) {
        sessionId = `sess_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        localStorage.setItem('agntic_session_id', sessionId);
    }
    return sessionId;
}

// ============================================
// Multi-Project Management
// ============================================

export async function createProject(userId: string, name: string) {
    const projectId = `proj_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
    const docRef = doc(db, "projects", projectId);
    const data = {
        id: projectId,
        userId: userId,
        name: name,
        classes: [
            { id: "1", name: "Class A", samples: [] },
            { id: "2", name: "Class B", samples: [] },
        ],
        hasModel: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
    };
    await setDoc(docRef, data);
    return data;
}

/**
 * Save project to Cloud - strips base64 samples to avoid Firestore 1MB limit
 * Samples are stored locally in the browser and optionally in Firebase Storage
 */
export async function saveProjectToCloud(projectId: string, data: Record<string, unknown>) {
    const docRef = doc(db, "projects", projectId);

    // Prepare data, only include and strip classes if they are present in the input
    const safeData: Record<string, unknown> = {
        ...data,
        updatedAt: new Date().toISOString()
    };

    if (data.classes) {
        safeData.classes = (data.classes as { name: string; samples?: { id: string; imageBase64?: string }[] }[]).map((cls) => ({
            ...cls,
            samples: cls.samples?.map((s) => ({
                id: s.id,
                // Store placeholder instead of base64
                hasImage: !!s.imageBase64
            })) || [],
            sampleCount: cls.samples?.length || 0
        }));
    }

    await setDoc(docRef, safeData, { merge: true });
}

export async function listProjectsForUser(userId: string) {
    const q = query(collection(db, "projects"), where("userId", "==", userId));
    const snap = await getDocs(q);
    const projects: Project[] = [];
    snap.forEach(doc => projects.push({ id: doc.id, ...doc.data() } as Project));
    return projects.sort((a, b) => {
        const dateA = a.updatedAt ? (typeof a.updatedAt === 'string' ? a.updatedAt : (a.updatedAt as any).toISOString()) : "";
        const dateB = b.updatedAt ? (typeof b.updatedAt === 'string' ? b.updatedAt : (b.updatedAt as any).toISOString()) : "";
        return dateB.localeCompare(dateA);
    });
}

export async function deleteProjectFromCloud(projectId: string) {
    await deleteDoc(doc(db, "projects", projectId));
}

export async function renameProjectInCloud(projectId: string, newName: string) {
    await updateDoc(doc(db, "projects", projectId), { name: newName });
}

// ============================================
// Storage Helpers
// ============================================

export async function uploadVideoToFirebase(file: File, userId: string, projectId: string) {
    const fileExt = file.name.split('.').pop() || 'mp4';
    const storageRef = ref(storage, `videos/${userId}/${projectId}/${Date.now()}.${fileExt}`);
    
    const snapshot = await uploadBytes(storageRef, file);
    const downloadURL = await getDownloadURL(snapshot.ref);
    
    return downloadURL;
}

export async function loadProjectFromCloud(projectId: string) {
    const docRef = doc(db, "projects", projectId);
    const snap = await getDoc(docRef);
    return snap.exists() ? snap.data() : null;
}

// ============================================
// Model Persistence (Storage)
// ============================================

export async function saveModelToCloud(projectId: string, serializedModel: Record<string, unknown>) {
    const folderRef = `models/${projectId}`;

    // 1. Upload model payload (JSON containing topology and base64 weights)
    const jsonRef = ref(storage, `${folderRef}/model.json`);
    const modelPayload = JSON.stringify(serializedModel);
    await uploadString(jsonRef, modelPayload);
    const modelUrl = await getDownloadURL(jsonRef);

    // 2. Update record in Firestore
    await saveProjectToCloud(projectId, {
        modelUrl,
        hasModel: true
    });

    return modelUrl;
}

export async function loadModelFromCloud(modelUrl: string) {
    try {
        // Attempt direct fetch first (faster, no server overhead)
        const response = await fetch(modelUrl);
        if (response.ok) {
            return await response.json();
        }
    } catch (err) {
        console.warn("Direct fetch failed (likely CORS), falling back to proxy:", err);
    }

    // Fallback to our server-side proxy
    const proxyUrl = `/api/model-proxy?url=${encodeURIComponent(modelUrl)}`;
    const response = await fetch(proxyUrl);
    if (!response.ok) {
        throw new Error(`Failed to load model through proxy: ${response.statusText}`);
    }
    return await response.json();
}
