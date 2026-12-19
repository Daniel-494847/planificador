import { Injectable } from '@angular/core';
import { getApp } from 'firebase/app';
import { Observable } from 'rxjs';
import type { EstadoPdc, PlanificadorDocument } from '../models/pdc.model';

@Injectable({ providedIn: 'root' })
export class PlanificadorService {
  private async firestoreApi() {
    const api = await import('firebase/firestore');
    return { api, db: api.getFirestore(getApp()) };
  }

  /** Lista los documentos del usuario autenticado. */
  listarPorUid(uid: string): Observable<PlanificadorDocument[]> {
    return new Observable((subscriber) => {
      let unsubscribe: (() => void) | undefined;
      let activo = true;

      void this.firestoreApi()
        .then(({ api, db }) => {
          if (!activo) return;
          const q = api.query(
            api.collection(db, 'planificadores'),
            api.where('uid', '==', uid)
          );
          unsubscribe = api.onSnapshot(
            q,
            (snapshot) =>
              subscriber.next(
                snapshot.docs.map((documento) => ({
                  ...documento.data(),
                  id: documento.id,
                })) as PlanificadorDocument[]
              ),
            (error) => subscriber.error(error)
          );
        })
        .catch((error: unknown) => subscriber.error(error));

      return () => {
        activo = false;
        unsubscribe?.();
      };
    });
  }

  /** Obtiene el primer documento del usuario (o null). */
  async obtenerPorUid(uid: string): Promise<(PlanificadorDocument & { id: string }) | null> {
    const { api, db } = await this.firestoreApi();
    const q = api.query(
      api.collection(db, 'planificadores'),
      api.where('uid', '==', uid)
    );
    const snap = await api.getDocs(q);
    if (snap.empty) return null;
    const d = snap.docs[0];
    return { id: d.id, ...(d.data() as Omit<PlanificadorDocument, 'id'>) };
  }

  /** Crea un documento nuevo para el usuario. */
  async crear(uid: string, estado: EstadoPdc): Promise<string> {
    const { api, db } = await this.firestoreApi();
    const ahora = Date.now();
    const ref = await api.addDoc(api.collection(db, 'planificadores'), {
      uid,
      estado,
      createdAt: ahora,
      updatedAt: ahora,
    } satisfies Omit<PlanificadorDocument, 'id'>);
    return ref.id;
  }

  /** Actualiza un documento existente (solo campos permitidos). */
  async actualizar(id: string, uid: string, estado: EstadoPdc): Promise<void> {
    const { api, db } = await this.firestoreApi();
    const ref = api.doc(db, 'planificadores', id);
    await api.updateDoc(ref, {
      uid,
      estado,
      updatedAt: Date.now(),
    });
  }

  /** Guarda (crea o actualiza) el estado del usuario. */
  async guardarEstado(uid: string, estado: EstadoPdc): Promise<string> {
    const existente = await this.obtenerPorUid(uid);
    if (existente) {
      await this.actualizar(existente.id, uid, estado);
      return existente.id;
    }
    return this.crear(uid, estado);
  }

  /** Elimina un documento del usuario. */
  async eliminar(id: string): Promise<void> {
    const { api, db } = await this.firestoreApi();
    await api.deleteDoc(api.doc(db, 'planificadores', id));
  }
}
