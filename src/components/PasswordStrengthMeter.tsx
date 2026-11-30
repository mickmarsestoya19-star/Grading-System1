import { Check, X } from 'lucide-react';
import { getPasswordStrength } from '../shared/validation';

export function PasswordStrengthMeter({ password }: { password: string }) {
  if (!password) return null;
  const { score, label, checks } = getPasswordStrength(password);

  const barColors = [
    'bg-red-500',
    'bg-red-500',
    'bg-amber-500',
    'bg-blue-500',
    'bg-emerald-600',
  ];
  const labelColors: Record<string, string> = {
    Weak: 'text-red-600',
    Fair: 'text-amber-600',
    Good: 'text-blue-600',
    Strong: 'text-emerald-700',
  };

  return (
    <div className="mt-2.5 space-y-2 rounded-lg bg-slate-50 border border-slate-200 p-3">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-slate-600">Password Strength</span>
        <span className={`font-semibold ${labelColors[label]}`}>{label}</span>
      </div>
      <div className="grid grid-cols-5 gap-1.5">
        {[1, 2, 3, 4, 5].map((idx) => (
          <div
            key={idx}
            className={`h-1.5 rounded-full transition-colors ${
              score >= idx ? barColors[Math.min(score - 1, 4)] : 'bg-slate-200'
            }`}
          />
        ))}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-[11px] text-slate-600 pt-1">
        <CheckItem ok={checks.length} text="At least 8 characters" />
        <CheckItem ok={checks.upper} text="1 uppercase letter (A-Z)" />
        <CheckItem ok={checks.lower} text="1 lowercase letter (a-z)" />
        <CheckItem ok={checks.number} text="1 number (0-9)" />
        <CheckItem ok={checks.special} text="1 special character" />
      </div>
    </div>
  );
}

function CheckItem({ ok, text }: { ok: boolean; text: string }) {
  return (
    <div className={`flex items-center gap-1.5 ${ok ? 'text-emerald-700' : 'text-slate-500'}`}>
      {ok ? <Check className="w-3.5 h-3.5 shrink-0" /> : <X className="w-3.5 h-3.5 shrink-0 text-slate-400" />}
      <span>{text}</span>
    </div>
  );
}
