import { adminDb } from "./admin";
import type { Project, Model, TrainingSample, User } from "@/types";
import { FieldValue, QueryDocumentSnapshot } from "firebase-admin/firestore";

// ============================================
// Projects Collection
// ============================================

// Safe check for build phase
const isBuild = process.env.NEXT_PHASE === "phase-production-build" || !adminDb;

const getProjectsRef = () => adminDb?.collection("projects");
const getModelsRef = () => adminDb?.collection("models");
const getSamplesRef = () => adminDb?.collection("samples");
const getUsersRef = () => adminDb?.collection("users");

export async function createProject(
    data: Omit<Project, "id" | "createdAt" | "updatedAt">
): Promise<Project> {
    if (isBuild) return {} as Project;

    const now = new Date();
    const docRef = await getProjectsRef()!.add({
        ...data,
        createdAt: now,
        updatedAt: now,
    });

    return {
        id: docRef.id,
        ...data,
        createdAt: now,
        updatedAt: now,
    };
}

export async function getProject(id: string): Promise<Project | null> {
    if (isBuild) return null;
    const doc = await getProjectsRef()!.doc(id).get();
    if (!doc.exists) return null;

    const data = doc.data()!;
    return {
        id: doc.id,
        ...data,
        createdAt: data.createdAt?.toDate(),
        updatedAt: data.updatedAt?.toDate(),
    } as Project;
}

export async function getUserProjects(userId: string): Promise<Project[]> {
    if (isBuild) return [];
    const snapshot = await getProjectsRef()!
        .where("userId", "==", userId)
        .orderBy("createdAt", "desc")
        .get();

    return snapshot.docs.map((doc: QueryDocumentSnapshot) => {
        const data = doc.data();
        return {
            id: doc.id,
            ...data,
            createdAt: data.createdAt?.toDate(),
            updatedAt: data.updatedAt?.toDate(),
        } as Project;
    });
}

export async function updateProject(
    id: string,
    data: Partial<Omit<Project, "id" | "createdAt">>
): Promise<void> {
    if (isBuild) return;
    await getProjectsRef()!.doc(id).update({
        ...data,
        updatedAt: FieldValue.serverTimestamp(),
    });
}

export async function deleteProject(id: string): Promise<void> {
    if (isBuild) return;
    // Delete associated samples
    const samplesSnapshot = await getSamplesRef()!
        .where("projectId", "==", id)
        .get();

    const batch = adminDb.batch();
    samplesSnapshot.docs.forEach((doc: QueryDocumentSnapshot) => batch.delete(doc.ref));
    batch.delete(getProjectsRef()!.doc(id));

    await batch.commit();
}

// ============================================
// Models Collection
// ============================================

export async function createModel(
    data: Omit<Model, "createdAt"> & { id?: string }
): Promise<Model> {
    if (isBuild) return {} as Model;
    const now = new Date().toISOString();
    const modelData = {
        ...data,
        createdAt: now,
    };

    if (data.id) {
        // Use provided ID
        await getModelsRef()!.doc(data.id).set(modelData);
        return { ...modelData, id: data.id } as Model;
    } else {
        // Auto-generate ID
        const docRef = await getModelsRef()!.add(modelData);
        return { ...modelData, id: docRef.id } as Model;
    }
}

export async function getModel(id: string): Promise<Model | null> {
    if (isBuild) return null;
    const doc = await getModelsRef()!.doc(id).get();
    if (!doc.exists) return null;

    const data = doc.data()!;
    return {
        id: doc.id,
        ...data,
        createdAt: data.createdAt?.toDate?.()?.toISOString() || data.createdAt,
    } as Model;
}

export async function getModelByShareSlug(slug: string): Promise<Model | null> {
    if (isBuild) return null;
    const snapshot = await getModelsRef()!
        .where("shareSlug", "==", slug)
        .where("isPublic", "==", true)
        .limit(1)
        .get();

    if (snapshot.empty) return null;

    const doc = snapshot.docs[0];
    const data = doc.data();
    return {
        id: doc.id,
        ...data,
        createdAt: data.createdAt?.toDate?.()?.toISOString() || data.createdAt,
    } as Model;
}

export async function getUserModels(userId: string): Promise<Model[]> {
    if (isBuild) return [];
    const snapshot = await getModelsRef()!
        .where("userId", "==", userId)
        .orderBy("createdAt", "desc")
        .get();

    return snapshot.docs.map((doc: QueryDocumentSnapshot) => {
        const data = doc.data();
        return {
            id: doc.id,
            ...data,
            createdAt: data.createdAt?.toDate?.()?.toISOString() || data.createdAt,
        } as Model;
    });
}

export async function deleteModel(id: string): Promise<void> {
    if (isBuild) return;
    await getModelsRef()!.doc(id).delete();
}

// ============================================
// Training Samples Collection
// ============================================

export async function addTrainingSamples(
    samples: Omit<TrainingSample, "id" | "createdAt">[]
): Promise<TrainingSample[]> {
    if (isBuild) return [];
    const now = new Date();
    const batch = adminDb.batch();
    const results: TrainingSample[] = [];

    for (const sample of samples) {
        const docRef = getSamplesRef()!.doc();
        const sampleWithMeta = {
            ...sample,
            createdAt: now,
        };
        batch.set(docRef, sampleWithMeta);
        results.push({
            id: docRef.id,
            ...sampleWithMeta,
        });
    }

    await batch.commit();
    return results;
}

export async function getProjectSamples(
    projectId: string
): Promise<TrainingSample[]> {
    if (isBuild) return [];
    const snapshot = await getSamplesRef()!
        .where("projectId", "==", projectId)
        .orderBy("createdAt", "asc")
        .get();

    return snapshot.docs.map((doc: QueryDocumentSnapshot) => {
        const data = doc.data();
        return {
            id: doc.id,
            ...data,
            createdAt: data.createdAt?.toDate(),
        } as TrainingSample;
    });
}

// Alias for getProjectSamples
export const getTrainingSamples = getProjectSamples;

// ============================================
// Users Collection
// ============================================

export async function createOrUpdateUser(user: User): Promise<void> {
    if (isBuild) return;
    await getUsersRef()!.doc(user.uid).set(
        {
            ...user,
            createdAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
    );
}

export async function getUser(uid: string): Promise<User | null> {
    if (isBuild) return null;
    const doc = await getUsersRef()!.doc(uid).get();
    if (!doc.exists) return null;

    const data = doc.data()!;
    return {
        ...data,
        createdAt: data.createdAt?.toDate(),
    } as User;
}
