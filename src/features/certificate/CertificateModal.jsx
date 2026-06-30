import { useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { Modal, SectionTitle } from '../../components/ui/index.js';
import { MAX_EXP } from '../../utils/gamification.js';

export function CertificateModal({ user, onClose }) {
  const today = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState({ fullName: user.fullName || '', university: '', startedAt: '', endedAt: today });
  const ready = form.fullName.trim() && form.university.trim() && form.startedAt && form.endedAt;

  return (
    <Modal open onClose={onClose} className="certificate-modal" title="Генерация грамоты">
      <SectionTitle title="Генерация грамоты" subtitle="Заполните данные — грамота появится ниже. Её можно распечатать или сохранить как PDF." />
      <div className="certificate-form">
        <input placeholder="ФИО" value={form.fullName} onChange={e => setForm({ ...form, fullName: e.target.value })} />
        <input placeholder="Университет" value={form.university} onChange={e => setForm({ ...form, university: e.target.value })} />
        <label><span>Дата начала</span><input type="date" value={form.startedAt} onChange={e => setForm({ ...form, startedAt: e.target.value })} /></label>
        <label><span>Дата окончания</span><input type="date" value={form.endedAt} onChange={e => setForm({ ...form, endedAt: e.target.value })} /></label>
      </div>
      {ready ? (
        <>
          <div className="certificate-print-zone">
            <div className="certificate">
              <div className="certificate-frame">
                <div className="certificate-kicker">Школа 21</div>
                <h1>Грамота</h1>
                <p className="certificate-subtitle">подтверждает успешное прохождение практики</p>
                <div className="certificate-name">{form.fullName}</div>
                <p>обучающийся(аяся) в</p>
                <div className="certificate-university">{form.university}</div>
                <p>успешно прошёл(ла) практику в период</p>
                <div className="certificate-dates">с {form.startedAt} по {form.endedAt}</div>
                <div className="certificate-footer">
                  <span>Всего получено: {MAX_EXP} EXP</span>
                  <span>Уровень завершения: 3/3</span>
                </div>
              </div>
            </div>
          </div>
          <div className="certificate-actions no-print">
            <button type="button" className="btn primary" onClick={() => window.print()}><Printer size={18} /> Распечатать / сохранить PDF</button>
            <button type="button" className="btn ghost" onClick={onClose}><Download size={18} /> Закрыть</button>
          </div>
        </>
      ) : <div className="alert warning">Заполните ФИО, университет и даты прохождения практики.</div>}
    </Modal>
  );
}
