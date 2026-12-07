import type { ComponentChildren } from 'preact';

/** `children` are rendered inside the dialog (errors that occur while it is open). */
export function ConfirmDialog({ text, yes, onYes, onNo, children }: {
  text: string; yes: string; onYes: () => void; onNo: () => void; children?: ComponentChildren;
}) {
  return (
    <div class="dialog-backdrop">
      <div class="dialog" role="alertdialog" aria-modal="true">
        <p class="dialog-text">{text}</p>
        {children}
        <div class="dialog-actions">
          <button type="button" class="btn" data-testid="confirm-no" onClick={onNo}>Cancel</button>
          <button type="button" class="btn btn-primary" data-testid="confirm-yes" onClick={onYes}>{yes}</button>
        </div>
      </div>
    </div>
  );
}
