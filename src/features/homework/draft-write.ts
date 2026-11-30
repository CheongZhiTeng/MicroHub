import { homework, type Detail } from './api';

type DraftStep = {
  revision: number;
  matches: (detail: Detail) => boolean;
  commit: (revision: number) => void;
};

// Keep the intended write until its acknowledgement arrives. Every mutation
// still checks its expected revision in PostgreSQL.
export class DraftWrite {
  private pending?: DraftStep;

  async reconcile(id: string) {
    const step = this.pending;
    if (!step) return;
    const detail = await homework('hw_detail', { p_id: id });
    if (!detail && step.revision === 0) {
      this.pending = undefined;
      return;
    }
    const a = detail?.assignment;
    if (
      !detail ||
      !a ||
      a.id !== id ||
      detail.can_manage === false ||
      a.lifecycle !== 'draft'
    )
      throw Error('This draft is unavailable for editing.');
    if (a.revision === step.revision + 1 && step.matches(detail))
      step.commit(a.revision);
    else if (a.revision !== step.revision)
      throw Error('Assignment changed. Reload the saved draft.');
    this.pending = undefined;
  }

  async write(step: DraftStep, send: () => Promise<unknown>) {
    this.pending = step;
    await send();
    step.commit(step.revision + 1);
    this.pending = undefined;
  }
}
