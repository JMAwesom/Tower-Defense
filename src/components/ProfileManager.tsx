import { useMemo, useState } from 'react';
import {
  listProfiles,
  createProfile,
  checkPassword,
  changePassword,
  deleteProfile,
  hasLegacyProgress,
  recoveryQuestionFor,
  resetPasswordWithAnswer,
  RECOVERY_QUESTIONS,
} from '../profiles/profileStore';
import { applyXp, xpToNextLevel } from '../profiles/progression';

const inputCls =
  'w-full bg-slate-900 border border-slate-700 rounded px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-cyan-500';
const btnCls =
  'px-4 py-2 rounded text-sm font-semibold border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700 cursor-pointer disabled:opacity-40';
const primaryCls =
  'px-4 py-2 rounded text-sm font-semibold border border-cyan-500/50 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25 cursor-pointer disabled:opacity-40';

/** Full-screen gate shown before the Lobby when no profile is active. */
export function ProfileGate({ onReady }: { onReady: (profileId: string) => void }) {
  const profiles = useMemo(() => listProfiles(), []);
  const [mode, setMode] = useState<'login' | 'create'>(profiles.length ? 'login' : 'create');
  const [selectedId, setSelectedId] = useState<string>(profiles[0]?.id ?? '');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [question, setQuestion] = useState<string>(RECOVERY_QUESTIONS[0]);
  const [answer, setAnswer] = useState('');
  const [forgot, setForgot] = useState(false);
  const [recAnswer, setRecAnswer] = useState('');
  const [recNewPw, setRecNewPw] = useState('');
  const [recConfirm, setRecConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const selectedQuestion = forgot ? recoveryQuestionFor(selectedId) : null;

  const submitLogin = async () => {
    setBusy(true);
    setError(null);
    const ok = await checkPassword(selectedId, password);
    setBusy(false);
    if (ok) onReady(selectedId);
    else setError('Wrong password.');
  };

  const submitCreate = async () => {
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    setError(null);
    const res = await createProfile(username, password, question, answer);
    setBusy(false);
    if (res.ok) onReady(res.id);
    else setError(res.error);
  };

  const submitRecovery = async () => {
    if (recNewPw !== recConfirm) {
      setError('New passwords do not match.');
      return;
    }
    setBusy(true);
    setError(null);
    const res = await resetPasswordWithAnswer(selectedId, recAnswer, recNewPw);
    setBusy(false);
    if (res.ok) {
      // Password is now reset; sign in with the new one.
      setForgot(false);
      setPassword('');
      setRecAnswer('');
      setRecNewPw('');
      setRecConfirm('');
      setError('Password reset. Log in with your new password.');
    } else {
      setError(res.error);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-slate-950 p-4">
      <div className="w-full max-w-md bg-slate-900 border border-slate-700 rounded-lg p-6 space-y-5">
        <div>
          <h1 className="text-lg font-bold text-slate-100">GDA Tactical: TDX Strategy</h1>
          <p className="text-xs text-slate-400 mt-1">Choose a profile to continue.</p>
        </div>

        <div className="flex gap-2">
          <button className={mode === 'login' ? primaryCls : btnCls} disabled={!profiles.length} onClick={() => { setMode('login'); setError(null); setForgot(false); }}>
            Login
          </button>
          <button className={mode === 'create' ? primaryCls : btnCls} onClick={() => { setMode('create'); setError(null); setForgot(false); }}>
            Create Profile
          </button>
        </div>

        {mode === 'login' && !forgot && (
          <div className="space-y-3">
            <div className="flex flex-col gap-1.5">
              {profiles.map((p) => (
                <button
                  key={p.id}
                  onClick={() => setSelectedId(p.id)}
                  className={`flex items-center gap-3 px-3 py-2 rounded border text-left text-sm cursor-pointer ${
                    selectedId === p.id
                      ? 'border-cyan-500/60 bg-cyan-500/10 text-cyan-100'
                      : 'border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  <span className="w-7 h-7 rounded-full bg-slate-700 flex items-center justify-center font-bold">
                    {p.username.charAt(0).toUpperCase()}
                  </span>
                  {p.username}
                </button>
              ))}
            </div>
            <input
              type="password"
              className={inputCls}
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && !busy && submitLogin()}
            />
            <button className={`${primaryCls} w-full`} disabled={busy || !password} onClick={submitLogin}>
              Login
            </button>
            <button className="text-xs text-cyan-300 hover:underline cursor-pointer" onClick={() => { setForgot(true); setError(null); }}>
              Forgot password?
            </button>
          </div>
        )}

        {mode === 'login' && forgot && (
          <div className="space-y-3">
            {selectedQuestion ? (
              <>
                <p className="text-sm text-slate-200">{selectedQuestion}</p>
                <input className={inputCls} placeholder="Your answer" value={recAnswer} onChange={(e) => setRecAnswer(e.target.value)} />
                <input type="password" className={inputCls} placeholder="New password (min. 4)" value={recNewPw} onChange={(e) => setRecNewPw(e.target.value)} />
                <input type="password" className={inputCls} placeholder="Confirm new password" value={recConfirm} onChange={(e) => setRecConfirm(e.target.value)} />
                <button className={`${primaryCls} w-full`} disabled={busy || !recAnswer || !recNewPw} onClick={submitRecovery}>
                  Reset Password
                </button>
              </>
            ) : (
              <p className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded p-2">
                This profile has no recovery question, so its password can&apos;t be reset. Profiles created before recovery was added can&apos;t use it.
              </p>
            )}
            <button className="text-xs text-cyan-300 hover:underline cursor-pointer" onClick={() => { setForgot(false); setError(null); }}>
              Back to login
            </button>
          </div>
        )}

        {mode === 'create' && (
          <div className="space-y-3">
            {!profiles.length && hasLegacyProgress() && (
              <p className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded p-2">
                Your existing progress on this device will move into this first profile.
              </p>
            )}
            <input className={inputCls} placeholder="Username (2–16 characters)" maxLength={16} value={username} onChange={(e) => setUsername(e.target.value)} />
            <input type="password" className={inputCls} placeholder="Password (min. 4 characters)" value={password} onChange={(e) => setPassword(e.target.value)} />
            <input type="password" className={inputCls} placeholder="Confirm password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
            <div className="space-y-1.5 border-t border-slate-800 pt-3">
              <div className="text-xs text-slate-400">Recovery question (used if you forget your password)</div>
              <select className={inputCls} value={question} onChange={(e) => setQuestion(e.target.value)}>
                {RECOVERY_QUESTIONS.map((q) => (
                  <option key={q} value={q}>{q}</option>
                ))}
              </select>
              <input className={inputCls} placeholder="Answer (not case-sensitive)" value={answer} onChange={(e) => setAnswer(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && !busy && submitCreate()} />
            </div>
            <button className={`${primaryCls} w-full`} disabled={busy} onClick={submitCreate}>
              Create Profile
            </button>
          </div>
        )}

        {error && <p className="text-xs text-rose-300">{error}</p>}
      </div>
    </div>
  );
}

/** Profile menu opened from the Lobby: stats, change password, delete, logout. */
export function ProfileManagerModal({
  profileId,
  level,
  xp,
  onClose,
  onLogout,
}: {
  profileId: string;
  level: number;
  xp: number;
  onClose: () => void;
  onLogout: () => void;
}) {
  const profile = listProfiles().find((p) => p.id === profileId);
  const [oldPw, setOldPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [delPw, setDelPw] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const lvl = applyXp(level, xp, 0);
  const next = xpToNextLevel(lvl.level);

  const doChangePassword = async () => {
    const res = await changePassword(profileId, oldPw, newPw);
    setMsg(res.ok ? { ok: true, text: 'Password changed.' } : { ok: false, text: res.error });
    if (res.ok) {
      setOldPw('');
      setNewPw('');
    }
  };

  const doDelete = async () => {
    const res = await deleteProfile(profileId, delPw);
    if (res.ok) onLogout();
    else setMsg({ ok: false, text: res.error });
  };

  return (
    <div className="fixed inset-0 z-[80] bg-black/70 flex items-center justify-center p-4" onClick={onClose}>
      <div className="w-full max-w-md bg-slate-900 border border-slate-700 rounded-lg p-5 space-y-4" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <div>
            <div className="text-base font-bold text-slate-100">{profile?.username ?? 'Profile'}</div>
            <div className="text-xs text-slate-400">
              Level {lvl.level} · {lvl.xp.toLocaleString()} / {next.toLocaleString()} XP
            </div>
          </div>
          <button className={btnCls} onClick={onClose}>Close</button>
        </div>

        <div className="h-1.5 bg-slate-800 rounded overflow-hidden">
          <div className="h-full bg-cyan-400" style={{ width: `${Math.min(100, (lvl.xp / next) * 100)}%` }} />
        </div>

        <div className="space-y-2 border-t border-slate-800 pt-3">
          <div className="text-xs font-semibold text-slate-300">Change Password</div>
          <input type="password" className={inputCls} placeholder="Current password" value={oldPw} onChange={(e) => setOldPw(e.target.value)} />
          <input type="password" className={inputCls} placeholder="New password (min. 4)" value={newPw} onChange={(e) => setNewPw(e.target.value)} />
          <button className={btnCls} disabled={!oldPw || !newPw} onClick={doChangePassword}>Change Password</button>
        </div>

        <div className="space-y-2 border-t border-slate-800 pt-3">
          <div className="text-xs font-semibold text-rose-300">Delete Profile</div>
          <input type="password" className={inputCls} placeholder="Password to delete" value={delPw} onChange={(e) => setDelPw(e.target.value)} />
          {!confirmDelete ? (
            <button className={btnCls} disabled={!delPw} onClick={() => setConfirmDelete(true)}>Delete Profile…</button>
          ) : (
            <button className="px-4 py-2 rounded text-sm font-semibold border border-rose-500/60 bg-rose-500/20 text-rose-200 cursor-pointer" onClick={doDelete}>
              Yes, permanently delete {profile?.username}
            </button>
          )}
        </div>

        <div className="border-t border-slate-800 pt-3 flex justify-between items-center">
          <span className="text-xs text-slate-500">Export/Import the save from the Lobby.</span>
          <button className={btnCls} onClick={onLogout}>Switch / Logout</button>
        </div>

        {msg && <p className={`text-xs ${msg.ok ? 'text-emerald-300' : 'text-rose-300'}`}>{msg.text}</p>}
      </div>
    </div>
  );
}
