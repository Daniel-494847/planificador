import { Injectable, inject } from '@angular/core';
import { Firestore, collectionData } from '@angular/fire/firestore';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  updateDoc,
  where,
} from 'firebase/firestore';
import { Observable } from 'rxjs';
import type { EstadoPdc, PlanificadorDocument } from '../models/pdc.model';

@Injectable({ providedIn: 'root' })
export class PlanificadorService {
  private readonly firestore = inject(Firestore);
  private readonly col = collection(this.firestore, 'planificadores');

  /** Lista los documentos del usuario autenticado. */
  listarPorUid(uid: string): Observable<PlanificadorDocument[]> {
    const q = query(this.col, where('uid', '==', uid));
    return collectionData(q, { idField: 'id' }) as Observable<PlanificadorDocument[]>;
  }

  /** Obtiene el primer documento del usuario (o null). */
  async obtenerPorUid(uid: string): Promise<(PlanificadorDocument & { id: string }) | null> {
    const q = query(this.col, where('uid', '==', uid));
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const d = snap.docs[0];
    return { id: d.id, ...(d.data() as Omit<PlanificadorDocument, 'id'>) };
  }

  /** Crea un documento nuevo para el usuario. */
  async crear(uid: string, estado: EstadoPdc): Promise<string> {
    const ahora = Date.now();
    const ref = await addDoc(this.col, {
      uid,
      estado,
      createdAt: ahora,
      updatedAt: ahora,
    } satisfies Omit<PlanificadorDocument, 'id'>);
    return ref.id;
  }

  /** Actualiza un documento existente (solo campos permitidos). */
  async actualizar(id: string, uid: string, estado: EstadoPdc): Promise<void> {
    const ref = doc(this.firestore, 'planificadores', id);
    await updateDoc(ref, {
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
    await deleteDoc(doc(this.firestore, 'planificadores', id));
  }
}
