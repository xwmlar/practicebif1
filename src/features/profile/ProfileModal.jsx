import { Modal } from '../../components/ui/index.js';
import { getLevelInfo } from '../../utils/gamification.js';
import { ProfileCard } from './ProfileCard.jsx';

export function ProfileModal({ user, onClose }) {
  const level = getLevelInfo(user.expTotal || 0);
  const stats = {
    totalTasks: user.tasksTotal || 0,
    readyRewards: user.pendingExp ? 1 : 0,
    completedTasks: user.tasksApproved || 0
  };
  return (
    <Modal open onClose={onClose} className="profile-modal" title={`Профиль: ${user.fullName}`}>
      <ProfileCard user={{ ...user, role: 'trainee' }} stats={stats} title={`Профиль: ${level.name}`} />
    </Modal>
  );
}
