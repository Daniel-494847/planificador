import { Component, inject } from '@angular/core';
import { AvisoService } from './aviso.service';

/** Contenedor de avisos flotantes (toasts). */
@Component({
  selector: 'app-avisos',
  template: `
    <div class="avisos" role="status" aria-live="polite">
      @for (aviso of aviso.avisos(); track aviso.id) {
        <div
          class="aviso"
          [class]="['aviso-' + aviso.tipo]"
          (click)="quitar(aviso.id)"
        >
          {{ aviso.mensaje }}
        </div>
      }
    </div>
  `,
  styles: `
    .avisos {
      position: fixed;
      top: 1rem;
      right: 1rem;
      z-index: 2000;
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
      max-width: 320px;
    }
    .aviso {
      padding: 0.7rem 1rem;
      border-radius: 8px;
      font-size: 0.9rem;
      color: #fff;
      cursor: pointer;
      box-shadow: 0 4px 14px rgba(0, 0, 0, 0.2);
      animation: aparecer 0.2s ease;
    }
    .aviso-info { background: #1a5276; }
    .aviso-ok { background: #1e8449; }
    .aviso-error { background: #c0392b; }
    @keyframes aparecer {
      from { opacity: 0; transform: translateY(-6px); }
      to { opacity: 1; transform: translateY(0); }
    }
  `,
})
export class AvisosComponent {
  protected readonly aviso = inject(AvisoService);

  protected quitar(id: number): void {
    this.aviso.quitar(id);
  }
}
