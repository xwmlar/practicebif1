import { useEffect, useState } from 'react';
import { Eye, Plus, Search, UsersRound } from 'lucide-react';
import { api, assessmentStatusOptions, getVisualStatus, MAX_EXP, statusClass, visualStatusLabels } from '../../api.js';
import { GameSelect } from '../../components/forms/GameSelect.jsx';
import {
  Avatar, Badge, Card, EmptyState, ProgressBar, SectionTitle, TableSkeleton
} from '../../components/ui/index.js';
import { AdminDataProvider, useAdminData } from '../../hooks/useAdminData.jsx';
import { useToast } from '../../hooks/useToast.jsx';
import { getLevelInfo } from '../../utils/gamification.js';
import { cn } from '../../utils/cn.js';
import { ProfileCard } from '../profile/ProfileCard.jsx';
import { ProfileModal } from '../profile/ProfileModal.jsx';

function TraineesTab() {
  const toast = useToast();
  const { trainees, groups, load, loading, error, groupOptions } = useAdminData();
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('rating');
  const [form, setForm] = useState({ fullName: '', username: '', groupId: '' });
  const [localError, setLocalError] = useState(null);
  const [profile, setProfile] = useState(null);

  useEffect(() => {
    const id = setTimeout(() => load({ search, sort }), 220);
    return () => clearTimeout(id);
  }, [search, sort, load]);

  async function createTrainee(e) {
    e.preventDefault();
    try {
      await api('/api/admin/trainees', { method: 'POST', body: { ...form, groupId: form.groupId || null } });
      setForm({ fullName: '', username: '', groupId: '' });
      toast.success('Практикант создан');
      await load({ search, sort });
    } catch (e) { setLocalError(e); toast.error(e.message); }
  }

  const sortOptions = [
    { value: 'rating', label: 'По рейтингу', meta: 'сильнейшие сверху' },
    { value: 'alphabet', label: 'По алфавиту', meta: 'А → Я' }
  ];

  return (
    <>
      {profile ? <ProfileModal user={profile} onClose={() => setProfile(null)} /> : null}
      <section className="two-col">
        <Card className="wide">
          <div className="toolbar">
            <label className="search"><Search size={18} /><input placeholder="Поиск по ФИО" value={search} onChange={e => setSearch(e.target.value)} /></label>
            <GameSelect className="toolbar-select" value={sort} onChange={setSort} options={sortOptions} />
          </div>
          {error ? <div className="alert error">{error.message}</div> : null}
          {loading ? <TableSkeleton rows={6} cols={8} /> : null}
          {!loading && !trainees.length ? (
            <EmptyState icon={UsersRound} title="Практикантов не найдено" description="Добавьте первого практиканта или измените параметры поиска." />
          ) : null}
          {!loading && trainees.length ? (
            <div className="table-wrap sticky-table">
              <table>
                <thead><tr><th>#</th><th>ФИО</th><th>Группа</th><th>EXP</th><th>Уровень</th><th>Награды</th><th>Задачи</th><th>Статус</th><th>Профиль</th></tr></thead>
                <tbody>
                  {trainees.map((t, index) => {
                    const lvl = getLevelInfo(t.expTotal);
                    const medal = index === 0 ? 'gold' : index === 1 ? 'silver' : index === 2 ? 'bronze' : null;
                    return (
                      <tr key={t.id} className={cn(medal && `rank-${medal}`)}>
                        <td><strong className="rank-badge">#{index + 1}</strong></td>
                        <td>
                          <div className="rating-user-cell">
                            <Avatar name={t.fullName} size="sm" rank={medal} />
                            <div><strong>{t.fullName}</strong><span>@{t.username || '—'}</span></div>
                          </div>
                        </td>
                        <td>{t.groupName || 'Без группы'}</td>
                        <td><b>{t.expTotal}/{MAX_EXP}</b></td>
                        <td>{lvl.name}</td>
                        <td><Badge variant={t.pendingExp ? 'reward' : 'muted'}>{t.pendingExp || 0}</Badge></td>
                        <td>{t.tasksApproved}/{t.tasksTotal}</td>
                        <td><Badge variant={lvl.completed ? 'success' : 'info'}>{lvl.completed ? 'Финал' : 'В процессе'}</Badge></td>
                        <td><button className="btn small ghost" type="button" onClick={() => setProfile(t)}><Eye size={15} /> Открыть</button></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : null}
        </Card>
        <form className="card form-card" onSubmit={createTrainee}>
          <SectionTitle title="Добавить практиканта" />
          <input required placeholder="ФИО" value={form.fullName} onChange={e => setForm({ ...form, fullName: e.target.value })} />
          <input placeholder="Telegram username" value={form.username} onChange={e => setForm({ ...form, username: e.target.value })} />
          <GameSelect value={form.groupId} onChange={value => setForm({ ...form, groupId: value })} options={groupOptions} placeholder="Выберите группу" />
          <button type="submit" className="btn primary"><Plus size={16} /> Создать</button>
          {localError ? <div className="alert error">{localError.message}</div> : null}
        </form>
      </section>
    </>
  );
}

function GroupsTab() {
  const toast = useToast();
  const { groups, load, loading, error } = useAdminData();
  const [form, setForm] = useState({ name: '', description: '' });
  const [localError, setLocalError] = useState(null);

  async function createGroup(e) {
    e.preventDefault();
    try {
      await api('/api/admin/groups', { method: 'POST', body: form });
      setForm({ name: '', description: '' });
      toast.success('Группа создана');
      await load();
    } catch (e) { setLocalError(e); toast.error(e.message); }
  }

  return (
    <section className="two-col">
      <Card className="wide grid-list compact">
        <SectionTitle title="Группы практикантов" />
        {error ? <div className="alert error">{error.message}</div> : null}
        {loading ? <TableSkeleton rows={4} cols={2} /> : null}
        {!loading && !groups.length ? <EmptyState icon={UsersRound} title="Групп пока нет" description="Создайте первую группу в форме справа." /> : null}
        {groups.map(g => (
          <article key={g.id} className="mini-card">
            <div><strong>{g.name}</strong><span>{g.description || 'Без описания'}</span></div>
            <Badge variant="scope">{g.membersCount} чел.</Badge>
          </article>
        ))}
      </Card>
      <form className="card form-card" onSubmit={createGroup}>
        <SectionTitle title="Новая группа" />
        <input required placeholder="Название группы" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
        <textarea placeholder="Описание" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
        <button type="submit" className="btn primary"><Plus size={16} /> Создать группу</button>
        {localError ? <div className="alert error">{localError.message}</div> : null}
      </form>
    </section>
  );
}

function ChecklistsTab() {
  const toast = useToast();
  const { trainees, groups, groupOptions, traineeOptions } = useAdminData();
  const [checklists, setChecklists] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [form, setForm] = useState({ title: '', description: '', scope: 'group', groupId: '', traineeId: '' });
  const [itemForms, setItemForms] = useState({});

  async function loadChecklists() {
    setLoading(true);
    try { setChecklists((await api('/api/admin/checklists')).checklists); setError(null); }
    catch (e) { setError(e); }
    finally { setLoading(false); }
  }
  useEffect(() => { loadChecklists(); }, []);

  async function createChecklist(e) {
    e.preventDefault();
    try {
      const body = { ...form, groupId: form.scope === 'group' ? form.groupId : null, traineeId: form.scope === 'personal' ? form.traineeId : null };
      await api('/api/admin/checklists', { method: 'POST', body });
      setForm({ title: '', description: '', scope: 'group', groupId: '', traineeId: '' });
      toast.success('Чек-лист создан');
      await loadChecklists();
    } catch (e) { setError(e); toast.error(e.message); }
  }

  async function addItem(checklistId) {
    const item = itemForms[checklistId] || { title: '', description: '', exp: 10 };
    try {
      await api(`/api/admin/checklists/${checklistId}/items`, { method: 'POST', body: { ...item, exp: Number(item.exp) } });
      setItemForms({ ...itemForms, [checklistId]: { title: '', description: '', exp: 10 } });
      toast.success('Задача добавлена');
      await loadChecklists();
    } catch (e) { toast.error(e.message); }
  }

  const scopeOptions = [
    { value: 'group', label: 'Для группы', meta: 'общий квест' },
    { value: 'personal', label: 'Личный', meta: 'индивидуальный квест' }
  ];

  return (
    <section className="two-col">
      <Card className="wide">
        <SectionTitle title="Чек-листы" />
        {error ? <div className="alert error">{error.message}</div> : null}
        {loading ? <TableSkeleton rows={4} cols={3} /> : null}
        <div className="grid-list compact">
          {!loading && !checklists.length ? <EmptyState icon={UsersRound} title="Чек-листов пока нет" description="Создайте первый чек-лист в форме справа." /> : null}
          {checklists.map(ch => (
            <article key={ch.id} className="mini-card vertical">
              <div className="card-head">
                <div><strong>{ch.title}</strong><span>{ch.scope === 'group' ? `Группа: ${ch.groupName}` : `Лично: ${ch.traineeName}`}</span></div>
                <b>{ch.totalExp} EXP</b>
              </div>
              <p>{ch.description}</p>
              <div className="tiny-list">{ch.items.map(i => <span key={i.id}>{i.title} · {i.exp} EXP</span>)}</div>
              <div className="item-form">
                <input placeholder="Новая задача" value={itemForms[ch.id]?.title || ''} onChange={e => setItemForms({ ...itemForms, [ch.id]: { ...(itemForms[ch.id] || {}), title: e.target.value } })} />
                <input type="number" min="0" max="100" value={itemForms[ch.id]?.exp ?? 10} onChange={e => setItemForms({ ...itemForms, [ch.id]: { ...(itemForms[ch.id] || {}), exp: e.target.value } })} />
                <button className="btn small" onClick={() => addItem(ch.id)} type="button">Добавить</button>
              </div>
            </article>
          ))}
        </div>
      </Card>
      <form className="card form-card" onSubmit={createChecklist}>
        <SectionTitle title="Создать чек-лист" />
        <input required placeholder="Название" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} />
        <textarea placeholder="Описание" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
        <GameSelect value={form.scope} onChange={value => setForm({ ...form, scope: value })} options={scopeOptions} />
        {form.scope === 'group' ? (
          <GameSelect value={form.groupId} onChange={value => setForm({ ...form, groupId: value })} options={groupOptions} placeholder="Выберите группу" />
        ) : (
          <GameSelect value={form.traineeId} onChange={value => setForm({ ...form, traineeId: value })} options={traineeOptions} placeholder="Выберите практиканта" />
        )}
        <button type="submit" className="btn primary"><Plus size={16} /> Создать</button>
      </form>
    </section>
  );
}

function AssessmentItem({ item, onSave }) {
  const toast = useToast();
  const [status, setStatus] = useState(item.status === 'approved' ? 'approved' : 'in_progress');
  const [awardedExp, setAwardedExp] = useState(item.rewardExp);
  const [comment, setComment] = useState(item.adminComment || '');
  const visualStatus = getVisualStatus({ status, claimedAt: item.claimedAt });

  async function save() {
    try {
      await onSave(item.progressId, { status, awardedExp: Number(awardedExp), adminComment: comment });
      toast.success('Изменения сохранены');
    } catch (e) {
      toast.error(e.message);
    }
  }

  return (
    <div className="assessment-item">
      <div><strong>{item.title}</strong><span>{item.description}</span></div>
      <div className="assessment-status-stack">
        <Badge variant={statusClass[visualStatus]}>{visualStatusLabels[visualStatus]}</Badge>
        <small>{item.claimedAt ? 'Практикант уже забрал EXP' : 'После сохранения статус обновится у практиканта'}</small>
      </div>
      <GameSelect value={status} onChange={setStatus} options={assessmentStatusOptions} disabled={Boolean(item.claimedAt)} />
      <input type="number" min="0" max="100" value={awardedExp} onChange={e => setAwardedExp(e.target.value)} />
      <input placeholder="Комментарий" value={comment} onChange={e => setComment(e.target.value)} />
      <button type="button" className="btn small primary" onClick={save}>Сохранить</button>
    </div>
  );
}

function AssessmentTab() {
  const { trainees, traineeOptions } = useAdminData();
  const [selected, setSelected] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  async function load(traineeId = selected) {
    if (!traineeId) return;
    setLoading(true);
    try { setData(await api(`/api/admin/progress/${traineeId}`)); setError(null); }
    catch (e) { setError(e); }
    finally { setLoading(false); }
  }

  useEffect(() => { if (selected) load(selected); }, [selected]);

  async function update(progressId, patch) {
    await api(`/api/admin/progress/${progressId}`, { method: 'PATCH', body: patch });
    await load();
  }

  return (
    <Card>
      <div className="toolbar">
        <SectionTitle title="Проверка задач" className="toolbar-title" />
        <GameSelect className="toolbar-select" value={selected} onChange={setSelected} options={traineeOptions} placeholder="Выберите практиканта" />
      </div>
      {error ? <div className="alert error">{error.message}</div> : null}
      {data?.trainee ? <div className="assessment-head"><strong>{data.trainee.fullName}</strong><ProgressBar value={data.trainee.expTotal} /></div> : null}
      {loading ? <TableSkeleton rows={3} cols={4} /> : null}
      <div className="grid-list compact">
        {!loading && selected && !(data?.checklists || []).length ? (
          <EmptyState icon={UsersRound} title="Задач для оценки нет" description="У выбранного практиканта пока нет назначенных чек-листов." />
        ) : null}
        {(data?.checklists || []).map(ch => (
          <article key={ch.id} className="mini-card vertical">
            <strong>{ch.title}</strong>
            {ch.items.map(item => <AssessmentItem key={item.progressId} item={item} onSave={update} />)}
          </article>
        ))}
      </div>
    </Card>
  );
}

function AdminPanelInner({ user, tab }) {
  return (
    <main className="content admin-content">
      <div className="tab-panel" key={tab}>
        {tab === 'trainees' && <TraineesTab />}
        {tab === 'groups' && <GroupsTab />}
        {tab === 'checklists' && <ChecklistsTab />}
        {tab === 'assessment' && <AssessmentTab />}
        {tab === 'profile' && (
          <section className="hero admin-hero">
            <ProfileCard user={user} title="Личный кабинет администратора" />
          </section>
        )}
      </div>
    </main>
  );
}

export function AdminPanel({ user, tab }) {
  return (
    <AdminDataProvider>
      <AdminPanelInner user={user} tab={tab} />
    </AdminDataProvider>
  );
}
