import { useEffect, useState } from 'react';
import { Search, Trophy } from 'lucide-react';
import { api } from '../../api.js';
import { Avatar, Badge, Card, EmptyState, SectionTitle, TableSkeleton } from '../../components/ui/index.js';
import { GameSelect } from '../../components/forms/GameSelect.jsx';
import { getLevelInfo, MAX_EXP } from '../../utils/gamification.js';
import { cn } from '../../utils/cn.js';

function rankClass(rank) {
  if (rank === 1) return 'gold';
  if (rank === 2) return 'silver';
  if (rank === 3) return 'bronze';
  return null;
}

export function RatingView({ currentUserId }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [groupId, setGroupId] = useState('');

  useEffect(() => {
    const id = setTimeout(async () => {
      setLoading(true);
      try {
        const query = new URLSearchParams({ search, ...(groupId ? { groupId } : {}) }).toString();
        setData(await api(`/api/trainee/rating?${query}`));
        setError(null);
      } catch (e) {
        setError(e);
      } finally {
        setLoading(false);
      }
    }, 220);
    return () => clearTimeout(id);
  }, [search, groupId]);

  const groupOptions = [{ value: '', label: 'Все группы' }, ...(data?.groups || []).map(g => ({ value: g.id, label: g.name }))];

  return (
    <Card className="rating-view">
      <SectionTitle
        title="Рейтинг студентов"
        subtitle={data?.myRank ? `Ваше место: #${data.myRank}` : 'Соревнуйтесь с одногруппниками и всеми практикантами.'}
      />
      <div className="toolbar">
        <label className="search">
          <Search size={18} />
          <input placeholder="Поиск по имени" value={search} onChange={e => setSearch(e.target.value)} />
        </label>
        <GameSelect className="toolbar-select" value={groupId} onChange={setGroupId} options={groupOptions} />
      </div>
      {error ? <div className="alert error">{error.message}</div> : null}
      {loading ? <TableSkeleton rows={6} cols={5} /> : null}
      {!loading && !data?.trainees?.length ? (
        <EmptyState icon={Trophy} title="Рейтинг пуст" description="Практиканты появятся здесь после регистрации." />
      ) : null}
      {!loading && data?.trainees?.length ? (
        <div className="table-wrap rating-table-wrap">
          <table className="rating-table">
            <thead>
              <tr>
                <th>Место</th>
                <th>Студент</th>
                <th>XP</th>
                <th>Уровень</th>
                <th>Задания</th>
              </tr>
            </thead>
            <tbody>
              {data.trainees.map(row => {
                const lvl = getLevelInfo(row.expTotal);
                const medal = rankClass(row.rank);
                return (
                  <tr key={row.id} className={cn(row.id === currentUserId && 'is-me', medal && `rank-${medal}`)}>
                    <td><strong className="rank-badge">#{row.rank}</strong></td>
                    <td>
                      <div className="rating-user-cell">
                        <Avatar name={row.fullName} size="sm" rank={medal} />
                        <div>
                          <strong>{row.fullName}</strong>
                          <span>{row.groupName || 'Без группы'}</span>
                        </div>
                      </div>
                    </td>
                    <td><b>{row.expTotal}/{MAX_EXP}</b></td>
                    <td>{lvl.name}</td>
                    <td>
                      <Badge variant={lvl.completed ? 'success' : 'info'}>
                        {row.tasksCompleted}/{row.tasksTotal}
                      </Badge>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}
    </Card>
  );
}
