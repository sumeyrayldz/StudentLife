export type TaskDeadlineStatus = 'is-due-today' | 'is-due-soon' | '';

export function taskDeadlineStatus(dueDate?: string, completed = false, now = new Date()): TaskDeadlineStatus {
  if (!dueDate || completed) return '';
  const key = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  const today = key(now);
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  if (dueDate === today) return 'is-due-today';
  return dueDate === key(tomorrow) ? 'is-due-soon' : '';
}
