import { Database, Info, Sparkles } from 'lucide-react';
import { Spinner } from '../common/ui';

export const SUGGESTED_QUESTIONS = [
  'What are the symptoms of tomato early blight?',
  'How can I prevent potato late blight?',
  'What causes powdery mildew on grapes?',
  'How do I tell if my corn leaf is healthy?',
];

const sourceMeta = {
  database: { label: 'From disease database', icon: Database, cls: 'bg-forest-50 text-forest-700 dark:bg-forest-900 dark:text-forest-200' },
  llm: { label: 'AI-generated answer', icon: Sparkles, cls: 'bg-violet-50 text-violet-700 dark:bg-violet-950 dark:text-violet-300' },
  none: { label: 'No verified information', icon: Info, cls: 'bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300' },
  system: { label: 'System', icon: Info, cls: 'bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-300' },
};

export function SourceBadge({ sourceType }) {
  const meta = sourceMeta[sourceType];
  if (!meta) return null;
  const Icon = meta.icon;
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${meta.cls}`}>
      <Icon className="h-3 w-3" /> {meta.label}
    </span>
  );
}

export function MessageBubble({ message }) {
  const isUser = message.role === 'user';
  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`max-w-[85%] rounded-3xl px-4 py-3 text-sm leading-relaxed shadow-soft sm:max-w-[75%] ${
          isUser
            ? 'rounded-br-lg bg-forest-700 text-white dark:bg-leaf-500 dark:text-forest-950'
            : 'card rounded-bl-lg'
        }`}
      >
        <p className="whitespace-pre-wrap">{message.message}</p>
        {!isUser && message.sourceType && (
          <div className="mt-2"><SourceBadge sourceType={message.sourceType} /></div>
        )}
      </div>
    </div>
  );
}

export function TypingIndicator() {
  return (
    <div className="flex justify-start" role="status" aria-label="Assistant is thinking">
      <div className="card flex items-center gap-2 rounded-3xl rounded-bl-lg px-4 py-3 text-sm">
        <Spinner className="h-4 w-4 text-forest-600 dark:text-leaf-400" />
        <span className="muted">Checking the disease database…</span>
      </div>
    </div>
  );
}
