import { useState } from 'react';
import { MessageSquare, X } from 'lucide-react';
import { NPCDialogueState } from '../game/types';

interface DialogueModalProps {
  dialogue: NPCDialogueState;
  onClose: () => void;
}

export function DialogueModal({ dialogue, onClose }: DialogueModalProps) {
  const [replyText, setReplyText] = useState<string>(dialogue.greeting);

  return (
    <div className="fixed inset-x-0 bottom-8 z-30 flex justify-center px-4">
      <div className="w-full max-w-xl rounded-xl border border-zinc-700 bg-zinc-950/95 p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-400">
              <MessageSquare className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-zinc-100">{dialogue.name}</h3>
              <p className="text-xs text-zinc-400 capitalize">
                {dialogue.category.replace('_', ' ')} · {dialogue.personality}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md bg-zinc-900 hover:bg-zinc-800 text-zinc-400"
            aria-label="Close Dialogue"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="mt-4 text-sm text-zinc-200 leading-relaxed bg-zinc-900/70 border border-zinc-800 rounded-lg p-3.5">
          "{replyText}"
        </p>

        <div className="mt-4 flex flex-wrap gap-2">
          {dialogue.responses.map((r, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => {
                if (r.action === 'close') {
                  onClose();
                } else {
                  setReplyText(r.reply);
                }
              }}
              className="px-3.5 py-2 text-xs font-medium rounded-lg border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 hover:border-amber-400/50 text-zinc-100 transition-colors"
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
