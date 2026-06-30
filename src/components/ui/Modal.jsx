import { cn } from '../../utils/cn.js';

export function Modal({ open, onClose, children, className, title }) {
  if (!open) return null;
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <section
        className={cn('modal-card', className)}
        onClick={event => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <button type="button" className="modal-close" onClick={onClose} aria-label="Закрыть">×</button>
        {children}
      </section>
    </div>
  );
}
