import { adminDb } from "./admin";
import type { Project, Model, TrainingSample, User } from "@/types";
import { FieldValue } from "firebase-admin/firestore";

// ============================================
// Projects Collection
// ============================================

const projectsRef = adminDb.collection("projects");
const modelsRef = adminDb.collection("models");
const samplesRef = adminDb.collection("samples");
const usersRef = adminDb.collection("users");

export async function createProject(
    data: Omit<Project, "id" | "createdAt" | "updatedAt">
): Promise<Project> {
    const now = new Date();
    const docRef = await projectsRef.add({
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
    const doc = await projectsRef.doc(id).get();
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
    const snapshot = await projectsRef
        .where("userId", "==", userId)
        .orderBy("createdAt", "desc")
        .get();

    return snapshot.docs.map((doc) => {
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
    await projectsRef.doc(id).update({
        ...data,
        updatedAt: FieldValue.serverTimestamp(),
    });
}

export async function deleteProject(id: string): Promise<void> {
    // Delete associated samples
    const samplesSnapshot = await samplesRef
        .where("projectId", "==", id)
        .get();

    const batch = adminDb.batch();
    samplesSnapshot.docs.forEach((doc) => batch.delete(doc.ref));
    batch.delete(projectsRef.doc(id));

    await batch.commit();
}

// ============================================
// Models Collection
// ============================================

export async function createModel(
    data: Omit<Model, "createdAt"> & { id?: string }
): Promise<Model> {
    const now = new Date().toISOString();
    const modelData = {
        ...data,
        createdAt: now,
    };

    if (data.id) {
        // Use provided ID
        await modelsRef.doc(data.id).set(modelData);
        return { ...modelData, id: data.id } as Model;
    } else {
        // Auto-generate ID
        const docRef = await modelsRef.add(modelData);
        return { ...modelData, id: docRef.id } as Model;
    }
}

export async function getModel(id: string): Promise<Model | null> {
    const doc = await modelsRef.doc(id).get();
    if (!doc.exists) return null;

    const data = doc.data()!;
    return {
        id: doc.id,
        ...data,
        createdAt: data.createdAt?.toDate?.()?.toISOString() || data.createdAt,
    } as Model;
}

export async function getModelByShareSlug(slug: string): Promise<Model | null> {
    const snapshot = await modelsRef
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
    const snapshot = await modelsRef
        .where("userId", "==", userId)
        .orderBy("createdAt", "desc")
        .get();

    return snapshot.docs.map((doc) => {
        const data = doc.data();
        return {
            id: doc.id,
            ...data,
            createdAt: data.createdAt?.toDate?.()?.toISOString() || data.createdAt,
        } as Model;
    });
}

export async function deleteModel(id: string): Promise<void> {
    await modelsRef.doc(id).delete();
}

// ============================================
// Training Samples Collection
// ============================================

export async function addTrainingSamples(
    samples: Omit<TrainingSample, "id" | "createdAt">[]
): Promise<TrainingSample[]> {
    const now = new Date();
    const batch = adminDb.batch();
    const results: TrainingSample[] = [];

    for (const sample of samples) {
        const docRef = samplesRef.doc();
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
    const snapshot = await samplesRef
        .where("projectId", "==", projectId)
        .orderBy("createdAt", "asc")
        .get();

    return snapshot.docs.map((doc) => {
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
    await usersRef.doc(user.uid).set(
        {
            ...user,
            createdAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
    );
}

export async function getUser(uid: string): Promise<User | null> {
    const doc = await usersRef.doc(uid).get();
    if (!doc.exists) return null;

    const data = doc.data()!;
    return {
        ...data,
        createdAt: data.createdAt?.toDate(),
    } as User;
}
