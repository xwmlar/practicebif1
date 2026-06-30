import { Modal } from './Modal.jsx';
import { SectionTitle } from './SectionTitle.jsx';

export function ConfirmationDialog({ open, onClose, onConfirm, title, description, confirmLabel = 'Подтвердить', cancelLabel = 'Отмена', danger = false }) {
  return (
    <Modal open={open} onClose={onClose} className="confirm-dialog" title={title}>
      <SectionTitle title={title} subtitle={description} />
      <div className="confirm-dialog-actions">
        <button type="button" className="btn ghost" onClick={onClose}>{cancelLabel}</button>
        <button type="button" className={danger ? 'btn danger' : 'btn primary'} onClick={onConfirm}>{confirmLabel}</button>
      </div>
    </Modal>
  );
}
