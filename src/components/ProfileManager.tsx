import { useEffect, useMemo, useState } from 'react';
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
import { PlayerProgress } from '../types/game';
import {
  CloudConflictError,
  CloudNetworkError,
  changeCloudPassword,
  getCloudSessionState,
  loginCloudAccount,
  logoutCloudAccount,
  markPendingSync,
  pushCloudProfile,
  registerCloudAccount,
  setCloudServerUrl,
  subscribeCloudState,
} from '../services/profileSync';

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
          <button
            className={mode === 'login' ? primaryCls : btnCls}
            disabled={!profiles.length}
            onClick={() => {
              setMode('login');
              setError(null);
              setForgot(false);
            }}
          >
            Login
          </button>
          <button
            className={mode === 'create' ? primaryCls : btnCls}
            onClick={() => {
              setMode('create');
              setError(null);
              setForgot(false);
            }}
          >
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
                  <span className="w-7 h-7 rounded bg-slate-700 flex items-center justify-center font-bold">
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
            <button
              className="text-xs text-cyan-300 hover:underline cursor-pointer"
              onClick={() => {
                setForgot(true);
                setError(null);
              }}
            >
              Forgot password?
            </button>
          </div>
        )}

        {mode === 'login' && forgot && (
          <div className="space-y-3">
            {selectedQuestion ? (
              <>
                <p className="text-sm text-slate-200">{selectedQuestion}</p>
                <input
                  className={inputCls}
                  placeholder="Your answer"
                  value={recAnswer}
                  onChange={(e) => setRecAnswer(e.target.value)}
                />
                <input
                  type="password"
                  className={inputCls}
                  placeholder="New password (min. 4)"
                  value={recNewPw}
                  onChange={(e) => setRecNewPw(e.target.value)}
                />
                <input
                  type="password"
                  className={inputCls}
                  placeholder="Confirm new password"
                  value={recConfirm}
                  onChange={(e) => setRecConfirm(e.target.value)}
                />
                <button
                  className={`${primaryCls} w-full`}
                  disabled={busy || !recAnswer || !recNewPw}
                  onClick={submitRecovery}
                >
                  Reset Password
                </button>
              </>
            ) : (
              <p className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded p-2">
                This profile has no recovery question, so its password can&apos;t be reset. Profiles created
                before recovery was added can&apos;t use it.
              </p>
            )}
            <button
              className="text-xs text-cyan-300 hover:underline cursor-pointer"
              onClick={() => {
                setForgot(false);
                setError(null);
              }}
            >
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
            <input
              className={inputCls}
              placeholder="Username (2–16 characters)"
              maxLength={16}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
            <input
              type="password"
              className={inputCls}
              placeholder="Password (min. 4 characters)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <input
              type="password"
              className={inputCls}
              placeholder="Confirm password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
            />
            <div className="space-y-1.5 border-t border-slate-800 pt-3">
              <div className="text-xs text-slate-400">Recovery question (used if you forget your password)</div>
              <select className={inputCls} value={question} onChange={(e) => setQuestion(e.target.value)}>
                {RECOVERY_QUESTIONS.map((q) => (
                  <option key={q} value={q}>
                    {q}
                  </option>
                ))}
              </select>
              <input
                className={inputCls}
                placeholder="Answer (not case-sensitive)"
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && !busy && submitCreate()}
              />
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

/** Profile menu opened from the Lobby: stats, cloud sync, change password, delete, logout. */
export function ProfileManagerModal({
  profileId,
  progress,
  onSyncNow,
  onApplyCloudProfile,
  onCloudConflict,
  onClose,
  onLogout,
}: {
  profileId: string;
  progress: PlayerProgress;
  onSyncNow: () => Promise<{ ok: boolean; text: string }>;
  onApplyCloudProfile: (cloudProfile: Partial<PlayerProgress> | null, cloudVersion: number) => void;
  onCloudConflict: (conflict: {
    cloudVersion: number;
    cloudProfile: Partial<PlayerProgress> | null;
    updatedAt?: number;
  }) => void;
  onClose: () => void;
  onLogout: () => void;
}) {
  const profile = listProfiles().find((p) => p.id === profileId);
  const [oldPw, setOldPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [delPw, setDelPw] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Cloud sync form state
  const [cloudState, setCloudState] = useState(() => getCloudSessionState(profileId));
  const [serverUrlInput, setServerUrlInput] = useState(() => getCloudSessionState(profileId).serverUrl);
  const [cloudAuthMode, setCloudAuthMode] = useState<'login' | 'register'>('login');
  const [cloudUsername, setCloudUsername] = useState(
    () => cloudState.linkedUsername || profile?.username || ''
  );
  const [cloudPassword, setCloudPassword] = useState('');
  const [cloudOldPw, setCloudOldPw] = useState('');
  const [cloudNewPw, setCloudNewPw] = useState('');
  const [cloudBusy, setCloudBusy] = useState(false);
  const [cloudMsg, setCloudMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    setCloudState(getCloudSessionState(profileId));
    return subscribeCloudState(() => {
      setCloudState(getCloudSessionState(profileId));
    });
  }, [profileId]);

  const lvl = applyXp(progress.level ?? 1, progress.xp ?? 0, 0);
  const next = xpToNextLevel(lvl.level);

  const doChangePassword = async () => {
    const res = await changePassword(profileId, oldPw, newPw);
    setMsg(res.ok ? { ok: true, text: 'Local password changed.' } : { ok: false, text: res.error });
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

  const doCloudRegister = async () => {
    setCloudBusy(true);
    setCloudMsg(null);
    setCloudServerUrl(profileId, serverUrlInput);
    try {
      const res = await registerCloudAccount(profileId, cloudUsername, cloudPassword, progress);
      onApplyCloudProfile(progress, res.version);
      setCloudPassword('');
      setCloudMsg({ ok: true, text: `Cloud account registered & synced (v${res.version}).` });
    } catch (err) {
      setCloudMsg({
        ok: false,
        text: err instanceof Error ? err.message : 'Failed to register cloud account.',
      });
    } finally {
      setCloudBusy(false);
    }
  };

  const doCloudLogin = async () => {
    setCloudBusy(true);
    setCloudMsg(null);
    setCloudServerUrl(profileId, serverUrlInput);
    try {
      const res = await loginCloudAccount(profileId, cloudUsername, cloudPassword);
      setCloudPassword('');

      if (!res.profile) {
        // Cloud account has no save yet — push local save up.
        const pushed = await pushCloudProfile(profileId, progress, res.version);
        onApplyCloudProfile(progress, pushed.version);
        setCloudMsg({ ok: true, text: `Signed in & uploaded local save (v${pushed.version}).` });
        return;
      }

      const localIsBlankStarter =
        (progress.syncVersion ?? 0) === 0 &&
        progress.victories === 0 &&
        progress.gold === 0 &&
        !cloudState.pendingSync;

      if (localIsBlankStarter) {
        onApplyCloudProfile(res.profile, res.version);
        setCloudMsg({ ok: true, text: `Signed in & loaded cloud save (v${res.version}).` });
      } else if ((progress.syncVersion ?? 0) === res.version && !cloudState.pendingSync) {
        onApplyCloudProfile(res.profile, res.version);
        setCloudMsg({ ok: true, text: `Signed in & in sync (v${res.version}).` });
      } else if (cloudState.pendingSync) {
        try {
          const pushed = await pushCloudProfile(profileId, progress, progress.syncVersion ?? 0);
          onApplyCloudProfile(progress, pushed.version);
          setCloudMsg({ ok: true, text: `Signed in & flushed offline changes (v${pushed.version}).` });
        } catch (err) {
          if (err instanceof CloudConflictError) {
            onCloudConflict({
              cloudVersion: err.cloudVersion,
              cloudProfile: err.cloudProfile,
              updatedAt: err.updatedAt,
            });
            setCloudMsg({ ok: false, text: 'Save version conflict detected — pick a version to keep.' });
          } else {
            throw err;
          }
        }
      } else {
        onCloudConflict({
          cloudVersion: res.version,
          cloudProfile: res.profile,
          updatedAt: res.updatedAt,
        });
        setCloudMsg({
          ok: false,
          text: `Cloud save v${res.version} differs from local save — choose which to keep.`,
        });
      }
    } catch (err) {
      if (err instanceof CloudNetworkError) {
        markPendingSync(profileId, true);
      }
      setCloudMsg({
        ok: false,
        text: err instanceof Error ? err.message : 'Cloud sign in failed.',
      });
    } finally {
      setCloudBusy(false);
    }
  };

  const doCloudSyncNow = async () => {
    setCloudBusy(true);
    setCloudMsg(null);
    setCloudServerUrl(profileId, serverUrlInput);
    const res = await onSyncNow();
    setCloudMsg(res);
    setCloudBusy(false);
  };

  const doChangeCloudPassword = async () => {
    setCloudBusy(true);
    setCloudMsg(null);
    try {
      await changeCloudPassword(profileId, cloudOldPw, cloudNewPw);
      setCloudOldPw('');
      setCloudNewPw('');
      setCloudMsg({ ok: true, text: 'Cloud password updated.' });
    } catch (err) {
      setCloudMsg({
        ok: false,
        text: err instanceof Error ? err.message : 'Failed to update cloud password.',
      });
    } finally {
      setCloudBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[80] bg-black/75 flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="w-full max-w-lg max-h-[88dvh] overflow-y-auto bg-slate-900 border border-slate-700 rounded-lg p-5 space-y-4"
        onClick={(e) => e.stopPropagation()}
        onWheel={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div>
            <div className="text-base font-bold text-slate-100">{profile?.username ?? 'Profile'}</div>
            <div className="text-xs text-slate-400">
              Level {lvl.level} · {lvl.xp.toLocaleString()} / {next.toLocaleString()} XP · Sync v
              {progress.syncVersion ?? 0}
            </div>
          </div>
          <button className={btnCls} onClick={onClose}>
            Close
          </button>
        </div>

        <div className="h-1.5 bg-slate-800 rounded overflow-hidden">
          <div className="h-full bg-cyan-400" style={{ width: `${Math.min(100, (lvl.xp / next) * 100)}%` }} />
        </div>

        {/* Hybrid Cloud Sync Panel */}
        <div className="space-y-3 border-t border-slate-800 pt-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-semibold text-cyan-300 uppercase tracking-wider">
                Cloud Profile Sync
              </div>
              <div className="text-[11px] text-slate-400">
                {cloudState.authenticated
                  ? `Signed in as ${cloudState.linkedUsername}`
                  : cloudState.linkedUsername
                    ? `Linked to ${cloudState.linkedUsername} (sign in to sync across devices)`
                    : 'Not signed in — offline local progress remains active'}
              </div>
            </div>
            {cloudState.pendingSync && (
              <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/40 text-[11px] font-mono text-amber-300">
                Pending Sync
              </span>
            )}
          </div>

          <div className="space-y-1">
            <label className="text-[11px] text-slate-400 block">
              Sync Server URL (leave blank for this server)
            </label>
            <input
              type="text"
              className={inputCls}
              placeholder="Same-origin (/api/*) or https://your-sync-host"
              value={serverUrlInput}
              onChange={(e) => setServerUrlInput(e.target.value)}
              onBlur={() => setCloudServerUrl(profileId, serverUrlInput)}
            />
          </div>

          {!cloudState.authenticated ? (
            <div className="space-y-2.5 bg-slate-950/60 border border-slate-800 rounded p-3">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setCloudAuthMode('login');
                    setCloudMsg(null);
                  }}
                  className={cloudAuthMode === 'login' ? primaryCls : btnCls}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCloudAuthMode('register');
                    setCloudMsg(null);
                  }}
                  className={cloudAuthMode === 'register' ? primaryCls : btnCls}
                >
                  Register Cloud Account
                </button>
              </div>
              <input
                type="text"
                className={inputCls}
                placeholder="Cloud username"
                value={cloudUsername}
                onChange={(e) => setCloudUsername(e.target.value)}
              />
              <input
                type="password"
                className={inputCls}
                placeholder="Cloud password (min. 4)"
                value={cloudPassword}
                onChange={(e) => setCloudPassword(e.target.value)}
              />
              <button
                type="button"
                disabled={cloudBusy || !cloudUsername.trim() || cloudPassword.length < 4}
                onClick={cloudAuthMode === 'login' ? doCloudLogin : doCloudRegister}
                className={`${primaryCls} w-full`}
              >
                {cloudBusy
                  ? 'Connecting...'
                  : cloudAuthMode === 'login'
                    ? 'Sign In & Sync'
                    : 'Register & Upload Save'}
              </button>
            </div>
          ) : (
            <div className="space-y-3 bg-slate-950/60 border border-slate-800 rounded p-3">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={cloudBusy}
                  onClick={doCloudSyncNow}
                  className={primaryCls}
                >
                  {cloudBusy ? 'Syncing...' : 'Sync Now'}
                </button>
                <button
                  type="button"
                  disabled={cloudBusy}
                  onClick={() => {
                    logoutCloudAccount(profileId);
                    setCloudMsg({ ok: true, text: 'Signed out of cloud sync.' });
                  }}
                  className={btnCls}
                >
                  Sign Out Cloud
                </button>
              </div>

              <div className="space-y-2 border-t border-slate-800 pt-2.5">
                <div className="text-[11px] font-semibold text-slate-300">Change Cloud Password</div>
                <input
                  type="password"
                  className={inputCls}
                  placeholder="Current cloud password"
                  value={cloudOldPw}
                  onChange={(e) => setCloudOldPw(e.target.value)}
                />
                <input
                  type="password"
                  className={inputCls}
                  placeholder="New cloud password (min. 4)"
                  value={cloudNewPw}
                  onChange={(e) => setCloudNewPw(e.target.value)}
                />
                <button
                  type="button"
                  disabled={cloudBusy || !cloudOldPw || cloudNewPw.length < 4}
                  onClick={doChangeCloudPassword}
                  className={btnCls}
                >
                  Update Cloud Password
                </button>
              </div>
            </div>
          )}

          {cloudMsg && (
            <p className={`text-xs ${cloudMsg.ok ? 'text-emerald-300' : 'text-rose-300'}`}>
              {cloudMsg.text}
            </p>
          )}
        </div>

        {/* Local Password */}
        <div className="space-y-2 border-t border-slate-800 pt-3">
          <div className="text-xs font-semibold text-slate-300">Change Local Profile Password</div>
          <input
            type="password"
            className={inputCls}
            placeholder="Current password"
            value={oldPw}
            onChange={(e) => setOldPw(e.target.value)}
          />
          <input
            type="password"
            className={inputCls}
            placeholder="New password (min. 4)"
            value={newPw}
            onChange={(e) => setNewPw(e.target.value)}
          />
          <button className={btnCls} disabled={!oldPw || !newPw} onClick={doChangePassword}>
            Change Password
          </button>
        </div>

        <div className="space-y-2 border-t border-slate-800 pt-3">
          <div className="text-xs font-semibold text-rose-300">Delete Local Profile</div>
          <input
            type="password"
            className={inputCls}
            placeholder="Password to delete"
            value={delPw}
            onChange={(e) => setDelPw(e.target.value)}
          />
          {!confirmDelete ? (
            <button className={btnCls} disabled={!delPw} onClick={() => setConfirmDelete(true)}>
              Delete Profile…
            </button>
          ) : (
            <button
              className="px-4 py-2 rounded text-sm font-semibold border border-rose-500/60 bg-rose-500/20 text-rose-200 cursor-pointer"
              onClick={doDelete}
            >
              Yes, permanently delete {profile?.username}
            </button>
          )}
        </div>

        <div className="border-t border-slate-800 pt-3 flex justify-between items-center">
          <span className="text-xs text-slate-500">Export/Import the save from the Lobby.</span>
          <button className={btnCls} onClick={onLogout}>
            Switch / Logout
          </button>
        </div>

        {msg && <p className={`text-xs ${msg.ok ? 'text-emerald-300' : 'text-rose-300'}`}>{msg.text}</p>}
      </div>
    </div>
  );
}
