import { FolderOpen } from 'lucide-react';
import { Badge, Card, EmptyState, SectionTitle } from '../../components/ui/index.js';
import { getVisualStatus, statusClass, visualStatusLabels } from '../../utils/gamification.js';

export function QuestsView({ checklists, onClaim }) {
  return (
    <section className="grid-list">
      {!checklists?.length ? (
        <EmptyState
          icon={FolderOpen}
          title="Квестов пока нет"
          description="Администратор назначит чек-листы — они появятся здесь автоматически."
        />
      ) : null}
      {(checklists || []).map(checklist => (
        <Card key={checklist.id} className="checklist-card">
          <div className="card-head">
            <SectionTitle title={checklist.title} subtitle={checklist.description} />
            <Badge variant="scope">{checklist.scope === 'group' ? 'Групповой квест' : 'Личный квест'}</Badge>
          </div>
          <div className="task-list">
            {checklist.items.map(item => {
              const visualStatus = getVisualStatus(item);
              return (
                <div key={item.id} className="task-row">
                  <div className="task-main">
                    <strong>{item.title}</strong>
                    <span>{item.description}</span>
                    {item.adminComment ? <em>Комментарий администратора: {item.adminComment}</em> : null}
                  </div>
                  <div className="task-side">
                    <Badge variant={statusClass[visualStatus]}>{visualStatusLabels[visualStatus]}</Badge>
                    <b>{item.rewardExp} EXP</b>
                    {visualStatus === 'approved' ? (
                      <button type="button" className="btn primary small shimmer" onClick={() => onClaim(item.progressId)}>Забрать награду</button>
                    ) : visualStatus === 'done' ? <span className="claimed">EXP начислен</span> : null}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      ))}
    </section>
  );
}
