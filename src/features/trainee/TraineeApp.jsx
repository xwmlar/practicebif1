import { useCallback, useEffect, useState } from 'react';
import { Trophy } from 'lucide-react';
import { api, crossedLevel } from '../../api.js';
import { LevelUpModal } from '../../components/gamification/LevelUpModal.jsx';
import { Spinner } from '../../components/ui/index.js';
import { useToast } from '../../hooks/useToast.jsx';
import { getLevelInfo } from '../../utils/gamification.js';
import { cn } from '../../utils/cn.js';
import { AchievementsView } from './AchievementsView.jsx';
import { DashboardView } from './DashboardView.jsx';
import { QuestsView } from './QuestsView.jsx';
import { RatingView } from './RatingView.jsx';
import { ProfileCard } from '../profile/ProfileCard.jsx';
import { CertificateModal } from '../certificate/CertificateModal.jsx';

export function TraineeApp({ currentUser, setUser, view }) {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [ratingData, setRatingData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reward, setReward] = useState(null);
  const [paintTheme, setPaintTheme] = useState(null);
  const [certificateOpen, setCertificateOpen] = useState(false);
  const [levelUp, setLevelUp] = useState(null);

  const load = useCallback(async () => {
    try {
      const [checklistsRes, ratingRes] = await Promise.all([
        api('/api/trainee/checklists'),
        api('/api/trainee/rating')
      ]);
      setData(checklistsRes);
      setRatingData(ratingRes);
      setUser(checklistsRes.user);
      setError(null);
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  }, [setUser]);

  useEffect(() => { load(); }, [load]);

  async function claim(progressId) {
    setError(null);
    try {
      const res = await api(`/api/trainee/claim/${progressId}`, { method: 'POST' });
      const transition = crossedLevel(res.before, res.after);
      setReward(res);
      toast.success(`+${res.reward} EXP получено`);
      if (transition) {
        setPaintTheme(transition);
        setLevelUp({ theme: transition, before: res.before, after: res.after });
        setTimeout(() => setPaintTheme(null), 3200);
        setTimeout(() => setLevelUp(null), 7200);
      }
      if (res.user) setUser(res.user);
      await load();
      setTimeout(() => setReward(null), 1900);
    } catch (e) {
      setError(e);
      toast.error(e.message || 'Не удалось забрать награду');
    }
  }

  if (loading) return <Spinner label="Загрузка данных…" className="page-spinner" />;

  const user = data?.user || currentUser;
  const level = getLevelInfo(user.expTotal);
  const allItems = data?.checklists?.flatMap(c => c.items) || [];
  const stats = {
    totalTasks: allItems.length,
    readyRewards: allItems.filter(i => i.claimedAt == null && i.status === 'approved').length,
    completedTasks: allItems.filter(i => i.claimedAt).length
  };

  return (
    <main className={cn('content', paintTheme && 'repaint', paintTheme && `repaint-${paintTheme}`)}>
      {reward ? <div className="reward-pop">+{reward.reward} EXP</div> : null}
      {certificateOpen ? <CertificateModal user={user} onClose={() => setCertificateOpen(false)} /> : null}
      {levelUp ? <LevelUpModal levelUp={levelUp} onClose={() => setLevelUp(null)} /> : null}

      {view === 'dashboard' ? (
        <>
          <section className="hero green-card dashboard-intro">
            <div>
              <p className="eyebrow">{level.name}</p>
              <h1>{level.completed ? 'Финальный режим открыт' : `До цели уровня: ${level.nextLabel}`}</h1>
              <p>{level.completed ? 'Все три уровня пройдены. Сформируйте грамоту о прохождении практики.' : 'Проходите задачи как квесты и меняйте уровень сайта.'}</p>
              {level.completed ? (
                <button type="button" className="btn primary finish-btn" onClick={() => setCertificateOpen(true)}>
                  <Trophy size={19} /> Завершить практику
                </button>
              ) : null}
            </div>
          </section>
          <DashboardView user={user} checklists={data?.checklists || []} rank={ratingData?.myRank} />
        </>
      ) : null}

      {view === 'quests' ? <QuestsView checklists={data?.checklists || []} onClaim={claim} /> : null}
      {view === 'achievements' ? <AchievementsView checklists={data?.checklists || []} expTotal={user.expTotal} /> : null}
      {view === 'rating' ? <RatingView currentUserId={user.id} /> : null}
      {view === 'profile' ? (
        <ProfileCard user={user} stats={stats} checklists={data?.checklists || []} onCertificate={() => setCertificateOpen(true)} />
      ) : null}

      {error ? <div className="alert error">{error.message || String(error)}</div> : null}
    </main>
  );
}
