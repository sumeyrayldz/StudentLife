import './confirm-dialog.css';

type ConfirmDialogProps = {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
};

export default function ConfirmDialog({ open, title, message, confirmLabel, cancelLabel, onConfirm, onCancel }: ConfirmDialogProps) {
  if (!open) return null;

  return <div className="app-confirm-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onCancel(); }} onKeyDown={(event) => { if (event.key === 'Escape') onCancel(); }}>
    <section className="app-confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="app-confirm-title" aria-describedby="app-confirm-message">
      <span className="app-confirm-mark" aria-hidden="true">!</span>
      <div className="app-confirm-copy"><h2 id="app-confirm-title">{title}</h2><p id="app-confirm-message">{message}</p></div>
      <div className="app-confirm-actions"><button className="app-confirm-cancel" type="button" autoFocus onClick={onCancel}>{cancelLabel}</button><button className="app-confirm-accept" type="button" onClick={onConfirm}>{confirmLabel}</button></div>
    </section>
  </div>;
}
