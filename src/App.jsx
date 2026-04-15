import { useEffect, useMemo, useRef, useState } from "react";
import {
  FaChartLine,
  FaCog,
  FaDownload,
  FaFingerprint,
  FaLayerGroup,
  FaMoon,
  FaRocket,
  FaSyncAlt,
  FaUndo,
  FaUpload,
} from "react-icons/fa";

const defaultProfiles = [
  { id: "sa", name: "SubhanAllah", ar: "سُبْحَانَ اللَّهِ", target: 33, count: 0, cycles: 0, autoCycle: true, autoCount: false, mode: "33", sound: false, vibe: true, volCount: true },
  { id: "ah", name: "Alhamdulillah", ar: "الْحَمْدُ لِلَّهِ", target: 33, count: 0, cycles: 0, autoCycle: true, autoCount: false, mode: "33", sound: false, vibe: true, volCount: true },
  { id: "ak", name: "Allahu Akbar", ar: "اللَّهُ أَكْبَرُ", target: 34, count: 0, cycles: 0, autoCycle: true, autoCount: false, mode: "33", sound: false, vibe: true, volCount: true },
  { id: "as", name: "Astaghfirullah", ar: "أَسْتَغْفِرُ اللَّهَ", target: 100, count: 0, cycles: 0, autoCycle: true, autoCount: false, mode: "100", sound: false, vibe: true, volCount: true },
];

const guidedModes = [
  { id: "33", name: "Tasbih 33", target: 33 },
  { id: "99", name: "Tasbih 99", target: 99 },
  { id: "100", name: "Istighfar 100", target: 100 },
  { id: "custom", name: "Custom", target: 33 },
];

const themes = [
  { id: "royal", label: "Royal", color: "#f59e0b" },
  { id: "emerald", label: "Emerald", color: "#10b981" },
  { id: "ocean", label: "Ocean", color: "#38bdf8" },
  { id: "rose", label: "Rose", color: "#fb7185" },
];

const tabItems = [
  { id: "counter", label: "Count", icon: FaFingerprint },
  { id: "profiles", label: "Profiles", icon: FaLayerGroup },
  { id: "stats", label: "Stats", icon: FaChartLine },
  { id: "settings", label: "Settings", icon: FaCog },
];
const settingsSections = [
  { id: "counting", title: "Counting" },
  { id: "reminders", title: "Reminders" },
  { id: "accessibility", title: "Accessibility" },
  { id: "backup", title: "Backup" },
  { id: "app", title: "App Info" },
];

const achievementList = [
  { id: "starter", label: "First 100", check: (s) => s.total >= 100 },
  { id: "dedicated", label: "1,000 Tasbih", check: (s) => s.total >= 1000 },
  { id: "consistent", label: "7 Day Streak", check: (s) => s.streak >= 7 },
  { id: "cycler", label: "50 Cycles", check: (s) => s.cycles >= 50 },
];

const getSaved = () => {
  try {
    return JSON.parse(localStorage.getItem("tasbih_state") || "{}");
  } catch {
    return {};
  }
};

const formatNum = (n) => {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}K`;
  return String(n);
};

const getAudioCtx = (() => {
  let ctx = null;
  return () => {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    return ctx;
  };
})();

const playBeep = () => {
  try {
    const ctx = getAudioCtx();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.connect(g);
    g.connect(ctx.destination);
    o.frequency.value = 900;
    g.gain.setValueAtTime(0.8, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.17);
    o.start(ctx.currentTime);
    o.stop(ctx.currentTime + 0.15);
  } catch {
    // no-op
  }
};

const MiniSparkline = ({ data = [] }) => {
  const max = Math.max(...data, 1);
  const points = data
    .map((v, i) => {
      const x = (i / Math.max(data.length - 1, 1)) * 100;
      const y = 100 - (v / max) * 100;
      return `${x},${y}`;
    })
    .join(" ");
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <polyline points={points} />
    </svg>
  );
};

export default function App() {
  const saved = getSaved();
  const touchStartRef = useRef({ x: 0, y: 0 });
  const [tab, setTab] = useState("counter");
  const [theme, setTheme] = useState(localStorage.getItem("tasbih_theme") || "royal");
  const [toast, setToast] = useState("");
  const [onboardingOpen, setOnboardingOpen] = useState(!localStorage.getItem("tasbih_onboarding_done"));
  const [ringPulse, setRingPulse] = useState(false);
  const [cycleFlash, setCycleFlash] = useState(false);
  const [openSettings, setOpenSettings] = useState("counting");
  const [state, setState] = useState({
    count: 0,
    total: saved.total || 0,
    cycles: saved.cycles || 0,
    target: saved.target || 33,
    dhikr: saved.dhikr || defaultProfiles[0].name,
    dhikrAr: saved.dhikrAr || defaultProfiles[0].ar,
    autoCycle: saved.autoCycle ?? true,
    autoCount: saved.autoCount ?? false,
    autoCountSec: Math.max(1, Number(saved.autoCountSec) || 1),
    vibe: saved.vibe ?? true,
    sound: saved.sound ?? false,
    volCount: saved.volCount ?? true,
    profiles: saved.profiles || defaultProfiles,
    todayCount: saved.todayCount || 0,
    weekData: saved.weekData || [0, 0, 0, 0, 0, 0, 0],
    reminderTime: saved.reminderTime || "",
    goal: saved.goal || 300,
    streak: saved.streak || 1,
    bestStreak: saved.bestStreak || 1,
    unlocked: saved.unlocked || [],
    favCounts: saved.favCounts || {},
    mode: saved.mode || "33",
    largeText: saved.largeText ?? false,
    highContrast: saved.highContrast ?? false,
    reminders: saved.reminders || [],
    sessions: saved.sessions || [],
  });
  const [newProfile, setNewProfile] = useState({ name: "", ar: "", target: 33 });
  const [appInfo, setAppInfo] = useState({ version: "Web Preview", packageId: "browser" });
  const prevCountRef = useRef(saved.count || 0);
  const prevCyclesRef = useRef(saved.cycles || 0);
  const incrementRef = useRef(() => {});

  useEffect(() => {
    document.body.className = `theme-${theme}${state.largeText ? " large-text" : ""}${state.highContrast ? " high-contrast" : ""}`;
    localStorage.setItem("tasbih_theme", theme);
  }, [theme, state.largeText, state.highContrast]);

  useEffect(() => {
    localStorage.setItem("tasbih_state", JSON.stringify(state));
  }, [state]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(""), 1900);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    const today = new Date().toDateString();
    const lastOpen = localStorage.getItem("tasbih_last_open");
    if (lastOpen !== today) {
      if (lastOpen) {
        const diff = (new Date(today) - new Date(lastOpen)) / 86400000;
        setState((s) => {
          const streak = diff <= 1.5 ? s.streak + 1 : 1;
          return { ...s, streak, bestStreak: Math.max(streak, s.bestStreak) };
        });
      }
      localStorage.setItem("tasbih_last_open", today);
    }
  }, []);

  useEffect(() => {
    if (!window.TasbihNative) return;
    try {
      const version = window.TasbihNative.getAppVersion?.();
      const packageId = window.TasbihNative.getAppId?.();
      setAppInfo({
        version: version || "Android Build",
        packageId: packageId || "com.graphicshop786.multitoolpro",
      });
    } catch {
      setAppInfo({ version: "Android Build", packageId: "com.graphicshop786.multitoolpro" });
    }
  }, []);

  useEffect(() => {
    const justUnlocked = achievementList.find((a) => a.check(state) && !state.unlocked.includes(a.id));
    if (justUnlocked) {
      setState((s) => ({ ...s, unlocked: [...s.unlocked, justUnlocked.id] }));
      setToast(`Achievement: ${justUnlocked.label}`);
    }
  }, [state]);

  useEffect(() => {
    if (!state.autoCount) return undefined;
    const delay = Math.max(1, Number(state.autoCountSec) || 1) * 1000;
    const timer = setInterval(() => {
      incrementRef.current?.();
    }, delay);
    return () => clearInterval(timer);
  }, [state.autoCount, state.autoCountSec]);

  useEffect(() => {
    if (!window.TasbihNative) return;
    try {
      window.TasbihNative.setVolumeCounting?.(!!state.volCount);
      window.TasbihNative.setSound?.(!!state.sound);
      window.TasbihNative.setVibration?.(!!state.vibe);
      window.TasbihNative.setLimit?.(Math.max(1, Number(state.target) || 1));
    } catch {
      // no-op
    }
  }, [state.volCount, state.sound, state.vibe, state.target]);

  useEffect(() => {
    if (!window.TasbihNative) return;
    if (!state.volCount) {
      setState((s) => ({ ...s, volCount: true }));
      window.TasbihNative.setVolumeCounting?.(true);
    }
  }, []);

  useEffect(() => {
    if (state.count === prevCountRef.current) return;
    prevCountRef.current = state.count;
    setRingPulse(true);
    const timer = setTimeout(() => setRingPulse(false), 180);
    return () => clearTimeout(timer);
  }, [state.count]);

  useEffect(() => {
    if (state.cycles <= prevCyclesRef.current) return;
    prevCyclesRef.current = state.cycles;
    setCycleFlash(true);
    const timer = setTimeout(() => setCycleFlash(false), 450);
    return () => clearTimeout(timer);
  }, [state.cycles]);

  useEffect(() => {
    incrementRef.current = increment;
  });

  const progress = Math.min((state.count / Math.max(state.target, 1)) * 100, 100);
  const avg = useMemo(() => {
    const activeDays = state.weekData.filter((n) => n > 0).length || 1;
    const totalWeek = state.weekData.reduce((a, b) => a + b, 0);
    return Math.round(totalWeek / activeDays);
  }, [state.weekData]);

  const goalProgress = Math.min((state.todayCount / Math.max(state.goal, 1)) * 100, 100);
  const remainingGoal = Math.max(0, state.goal - state.todayCount);
  const favDhikr = useMemo(() => {
    const entries = Object.entries(state.favCounts);
    if (!entries.length) return "—";
    return entries.sort((a, b) => b[1] - a[1])[0][0];
  }, [state.favCounts]);
  const activeTabIndex = tabItems.findIndex((t) => t.id === tab);

  const increment = () => {
    if (window.TasbihNative?.increment) {
      window.TasbihNative.increment();
      return;
    }

    setState((s) => {
      const day = new Date().getDay();
      const weekData = [...s.weekData];
      weekData[day] += 1;
      let count = s.count + 1;
      let cycles = s.cycles;
      if (count >= s.target) {
        cycles += 1;
        if (s.autoCycle) {
          count = 0;
          if (navigator.vibrate) navigator.vibrate([55, 25, 55]);
        }
      }
      if (s.vibe && navigator.vibrate) navigator.vibrate(25);
      if (s.sound) playBeep();
      return {
        ...s,
        count,
        cycles,
        total: s.total + 1,
        todayCount: s.todayCount + 1,
        weekData,
        favCounts: { ...s.favCounts, [s.dhikr]: (s.favCounts[s.dhikr] || 0) + 1 },
        sessions:
          cycles > s.cycles
            ? [{ at: Date.now(), dhikr: s.dhikr, target: s.target }, ...s.sessions].slice(0, 30)
            : s.sessions,
      };
    });
  };

  const undo = () => setState((s) => ({ ...s, count: Math.max(0, s.count - 1) }));
  const reset = () => setState((s) => ({ ...s, count: 0 }));

  const addProfile = () => {
    if (!newProfile.name.trim()) return;
    const next = {
      id: `c-${Date.now()}`,
      name: newProfile.name.trim(),
      ar: newProfile.ar.trim() || newProfile.name.trim(),
      target: Math.max(1, Number(newProfile.target) || 33),
      count: state.count,
      cycles: state.cycles,
      autoCycle: state.autoCycle,
      autoCount: state.autoCount,
      mode: state.mode,
      sound: state.sound,
      vibe: state.vibe,
      volCount: state.volCount,
    };
    setState((s) => ({ ...s, profiles: [...s.profiles, next] }));
    setNewProfile({ name: "", ar: "", target: 33 });
    setToast("Profile added");
  };

  const pickMode = (mode) => {
    const item = guidedModes.find((m) => m.id === mode);
    if (!item) return;
    setState((s) => ({ ...s, mode, target: mode === "custom" ? s.target : item.target, count: 0 }));
  };

  const setToggle = (key, value) => {
    setState((s) => ({ ...s, [key]: value }));
    if (key === "volCount" && window.TasbihNative?.setVolumeCounting) window.TasbihNative.setVolumeCounting(value);
    if (key === "sound" && window.TasbihNative?.setSound) window.TasbihNative.setSound(value);
    if (key === "vibe" && window.TasbihNative?.setVibration) window.TasbihNative.setVibration(value);
  };

  const saveReminder = () => {
    if (!state.reminderTime) return;
    const [h, m] = state.reminderTime.split(":").map(Number);
    if (window.TasbihNative?.setReminder) window.TasbihNative.setReminder(h, m, "Time for Dhikr");
    setState((s) => {
      if (s.reminders.includes(state.reminderTime)) return s;
      return { ...s, reminders: [...s.reminders, state.reminderTime].sort() };
    });
    setToast(`Reminder added: ${state.reminderTime}`);
  };

  const applyAllReminders = () => {
    if (!state.reminders.length) return;
    state.reminders.forEach((time) => {
      const [h, m] = time.split(":").map(Number);
      if (window.TasbihNative?.setReminder) window.TasbihNative.setReminder(h, m, "Time for Dhikr");
    });
    setToast("All reminders synced");
  };

  const removeReminder = (time) => {
    if (window.TasbihNative?.cancelReminder) {
      const [h, m] = time.split(":").map(Number);
      window.TasbihNative.cancelReminder(h, m);
    }
    setState((s) => ({ ...s, reminders: s.reminders.filter((t) => t !== time) }));
  };

  const exportData = () => {
    const json = JSON.stringify(state, null, 2);
    let copied = false;
    try {
      navigator.clipboard?.writeText(json);
      copied = true;
    } catch {
      copied = false;
    }

    try {
      const blob = new Blob([json], { type: "application/json" });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = "tasbih-backup.json";
      link.click();
      URL.revokeObjectURL(link.href);
    } catch {
      // no-op
    }

    setToast(copied ? "Backup copied + exported" : "Backup exported");
  };

  const importData = () => {
    const text = window.prompt("Paste backup JSON to restore");
    if (!text?.trim()) return;
    try {
      const parsed = JSON.parse(text);
      setState((s) => ({ ...s, ...parsed }));
      if (window.TasbihNative) {
        window.TasbihNative.setLimit?.(Math.max(1, Number(parsed.target) || 1));
        window.TasbihNative.setSound?.(!!parsed.sound);
        window.TasbihNative.setVibration?.(!!parsed.vibe);
        window.TasbihNative.setVolumeCounting?.(parsed.volCount ?? true);
        if (Array.isArray(parsed.reminders)) {
          parsed.reminders.forEach((time) => {
            const [h, m] = String(time).split(":").map(Number);
            if (Number.isInteger(h) && Number.isInteger(m)) {
              window.TasbihNative.setReminder?.(h, m, "Time for Dhikr");
            }
          });
        }
      }
      setToast("Backup restored");
    } catch {
      setToast("Invalid backup JSON");
    }
  };

  useEffect(() => {
    window.JSBridge = {
      increment: () => incrementRef.current?.(),
      undo,
      reset,
      setLimit: (v) => setState((s) => ({ ...s, target: Number(v) || s.target })),
      setVibration: (v) => setState((s) => ({ ...s, vibe: !!v })),
      setSound: (v) => setState((s) => ({ ...s, sound: !!v })),
      setVolumeCounting: (v) => setState((s) => ({ ...s, volCount: !!v })),
      setReminder: (h, m) =>
        setState((s) => ({ ...s, reminderTime: `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}` })),
    };
    window.updateTasbihUI = (c, t, cy, l, sound, vibe, vol) => {
      setState((s) => {
        const delta = Math.max(0, t - s.total);
        if (delta === 0) {
          return {
            ...s,
            count: c,
            total: t,
            cycles: cy,
            target: l,
            sound: !!sound,
            vibe: !!vibe,
            volCount: !!vol,
          };
        }
        const day = new Date().getDay();
        const weekData = [...s.weekData];
        weekData[day] += delta;
        const cycleDelta = Math.max(0, cy - s.cycles);
        const addedSessions =
          cycleDelta > 0
            ? Array.from({ length: cycleDelta }, () => ({ at: Date.now(), dhikr: s.dhikr, target: l }))
            : [];
        return {
          ...s,
          count: c,
          total: t,
          cycles: cy,
          target: l,
          sound: !!sound,
          vibe: !!vibe,
          volCount: !!vol,
          todayCount: s.todayCount + delta,
          weekData,
          favCounts: { ...s.favCounts, [s.dhikr]: (s.favCounts[s.dhikr] || 0) + delta },
          sessions: [...addedSessions, ...s.sessions].slice(0, 30),
        };
      });
    };
    window.TasbihNative?.onJSReady?.();
  }, []);

  const onTouchStart = (e) => {
    const t = e.touches[0];
    touchStartRef.current = { x: t.clientX, y: t.clientY };
  };

  const onTouchEnd = (e) => {
    const t = e.changedTouches[0];
    const dx = t.clientX - touchStartRef.current.x;
    const dy = t.clientY - touchStartRef.current.y;
    if (Math.abs(dx) > 70 && Math.abs(dy) < 55) {
      const i = tabItems.findIndex((x) => x.id === tab);
      const next = dx < 0 ? Math.min(i + 1, tabItems.length - 1) : Math.max(i - 1, 0);
      setTab(tabItems[next].id);
    }
  };

  return (
    <div className="app-shell" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
      {onboardingOpen && (
        <div className="onboarding">
          <div className="onboarding-card">
            <h3>Welcome to Tasbih Pro</h3>
            <p>Choose your preferred experience for daily dhikr.</p>
            <div className="themes">
              {themes.map((t) => (
                <button key={t.id} className={`theme-btn ${theme === t.id ? "active" : ""}`} onClick={() => setTheme(t.id)}>
                  <FaMoon /> {t.label}
                </button>
              ))}
            </div>
            <button
              className="tap-main"
              onClick={() => {
                localStorage.setItem("tasbih_onboarding_done", "1");
                setOnboardingOpen(false);
              }}
            >
              <FaRocket /> Start Dhikr
            </button>
          </div>
        </div>
      )}

      <header className="top-head">
        <div>
          <p className="tiny">Dhikr Counter</p>
          <h1>Tasbih Pro</h1>
        </div>
        <div className="chip">Cycle {state.cycles}</div>
      </header>

      {tab === "counter" && (
        <main className={`screen screen-${tab}`}>
          <section className="quick-stats">
            <article className="quick-stat">
              <small>Total</small>
              <strong>{formatNum(state.total)}</strong>
              <div className="mini-spark"><MiniSparkline data={state.weekData} /></div>
            </article>
            <article className="quick-stat">
              <small>Today</small>
              <strong>{formatNum(state.todayCount)}</strong>
              <div className="mini-spark"><MiniSparkline data={state.weekData} /></div>
            </article>
            <article className="quick-stat">
              <small>Goal</small>
              <strong>{Math.round(goalProgress)}%</strong>
              <div className="mini-spark"><MiniSparkline data={state.weekData} /></div>
            </article>
          </section>

          <section className={`hero-card ${ringPulse ? "pulse" : ""} ${cycleFlash ? "cycle-flash" : ""}`}>
            <div className="cycle-burst" />
            <div className="counter-headline">
              <p className="label">Session</p>
              <p className={`status-pill ${state.volCount ? "ok" : "warn"}`}>
                {state.volCount ? "Lock counting on" : "Lock counting off"}
              </p>
            </div>

            {state.autoCount && <p className="auto-chip">Auto count running</p>}
            <div className="auto-inline">
              <button className={`ghost ${state.autoCount ? "auto-on" : ""}`} onClick={() => setToggle("autoCount", !state.autoCount)}>
                {state.autoCount ? "Pause Auto" : "Start Auto"}
              </button>
              <input
                className="input auto-input"
                type="number"
                min={1}
                step={1}
                value={state.autoCountSec}
                onChange={(e) =>
                  setState((s) => ({
                    ...s,
                    autoCountSec: Math.max(1, Number(e.target.value) || 1),
                  }))
                }
                placeholder="sec"
              />
            </div>

            {!state.volCount && (
              <button className="ghost fix-btn" onClick={() => setToggle("volCount", true)}>
                Enable lock screen counting now
              </button>
            )}

            <div className="segment-control">
              {guidedModes.map((m) => (
                <button key={m.id} className={`segment-btn ${state.mode === m.id ? "active" : ""}`} onClick={() => pickMode(m.id)}>
                  {m.name}
                </button>
              ))}
            </div>
            <div className="ring" style={{ "--progress": `${progress}%` }}>
              <div className="ring-inner" />
              <div className="count">{state.count}</div>
            </div>
            <div className="target-chip">Target {state.target}</div>
            <button className="tap-main" onClick={increment}>
              Tap to Count
            </button>
            <p className="counter-note">Volume Up works on lock screen.</p>
            <div className="row row-icon">
              <button className="ghost ghost-icon" onClick={undo} aria-label="Undo" title="Undo">
                <FaUndo />
              </button>
              <button className="ghost ghost-icon" onClick={reset} aria-label="Reset" title="Reset">
                <FaSyncAlt />
              </button>
            </div>
          </section>

          <section className="card">
            <p className="label">Selected Dhikr</p>
            <h3 className="ar">{state.dhikrAr}</h3>
            <p className="name">{state.dhikr}</p>
            <div className="goal-line">
              <span>Daily Goal {state.goal}</span>
              <strong>{Math.round(goalProgress)}%</strong>
            </div>
            <div className="goal-bar">
              <div style={{ width: `${goalProgress}%` }} />
            </div>
            <p className="hint">{remainingGoal === 0 ? "Daily goal complete. Allah apko jazaye khair de." : `${remainingGoal} left for today. Consistency builds barakah.`}</p>
          </section>
        </main>
      )}

      {tab === "profiles" && (
        <main className={`screen screen-${tab}`}>
          <section className="card">
            <p className="label">Profiles</p>
            {state.profiles.map((p) => (
              <button
                key={p.id}
                className="profile"
                onClick={() => {
                  setState((s) => ({
                    ...s,
                    dhikr: p.name,
                    dhikrAr: p.ar,
                    target: p.target ?? s.target,
                    count: Number.isFinite(p.count) ? p.count : 0,
                    cycles: Number.isFinite(p.cycles) ? p.cycles : 0,
                    autoCycle: p.autoCycle ?? s.autoCycle,
                    autoCount: p.autoCount ?? false,
                    mode: p.mode || s.mode,
                    sound: p.sound ?? s.sound,
                    vibe: p.vibe ?? s.vibe,
                    volCount: p.volCount ?? true,
                  }));
                  window.TasbihNative?.setVolumeCounting?.(p.volCount ?? true);
                  window.TasbihNative?.setSound?.(!!p.sound);
                  window.TasbihNative?.setVibration?.(p.vibe ?? true);
                  window.TasbihNative?.setLimit?.(Math.max(1, Number(p.target) || 1));
                }}
              >
                <span>{p.name}</span>
                <small>x{p.target} • c{p.cycles ?? 0}</small>
              </button>
            ))}
          </section>
          <section className="card">
            <p className="label">Add Profile</p>
            <input
              className="input"
              placeholder="English name"
              value={newProfile.name}
              onChange={(e) => setNewProfile((s) => ({ ...s, name: e.target.value }))}
            />
            <input
              className="input"
              placeholder="Arabic text"
              value={newProfile.ar}
              onChange={(e) => setNewProfile((s) => ({ ...s, ar: e.target.value }))}
            />
            <input
              className="input"
              type="number"
              min={1}
              value={newProfile.target}
              onChange={(e) => setNewProfile((s) => ({ ...s, target: e.target.value }))}
            />
            <button className="tap-main" onClick={addProfile}>
              Save Profile
            </button>
          </section>
        </main>
      )}

      {tab === "stats" && (
        <main className={`screen screen-${tab}`}>
          <section className="streak-card">
            <p className="label">Consistency</p>
            <div className="streak-grid">
              <article>
                <strong>{state.streak}</strong>
                <span>Current Streak</span>
              </article>
              <article>
                <strong>{state.bestStreak}</strong>
                <span>Best Streak</span>
              </article>
            </div>
          </section>

          <section className="card">
            <p className="label">Today Progress</p>
            <div className="goal-line">
              <span>{state.todayCount} / {state.goal}</span>
              <strong>{Math.round(goalProgress)}%</strong>
            </div>
            <div className="goal-bar">
              <div style={{ width: `${goalProgress}%` }} />
            </div>
          </section>

          <section className="stats-grid">
            <article className="stat">
              <strong>{formatNum(state.total)}</strong>
              <span>Total</span>
            </article>
            <article className="stat">
              <strong>{formatNum(state.todayCount)}</strong>
              <span>Today</span>
            </article>
            <article className="stat">
              <strong>{formatNum(state.cycles)}</strong>
              <span>Cycles</span>
            </article>
            <article className="stat">
              <strong>{avg}</strong>
              <span>Daily Avg</span>
            </article>
          </section>

          <section className="card">
            <p className="label">This Week</p>
            <div className="week-bars">
              {state.weekData.map((v, i) => (
                <div key={i} className="week-item">
                  <div className="week-stick" style={{ height: `${Math.max(8, v * 3)}px` }} />
                  <small>{["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"][i]}</small>
                </div>
              ))}
            </div>
          </section>

          <section className="card">
            <p className="label">Recent Sessions</p>
            {state.sessions.length === 0 ? (
              <div className="setting-row setting-row-muted">
                <span>No completed sessions yet</span>
                <strong>—</strong>
              </div>
            ) : (
              state.sessions.slice(0, 5).map((s, i) => (
                <div key={`${s.at}-${i}`} className="setting-row setting-row-muted">
                  <span>{s.dhikr}</span>
                  <strong>
                    x{s.target} • {new Date(s.at).toLocaleDateString()}
                  </strong>
                </div>
              ))
            )}
          </section>

          <section className="card">
            <p className="label">Insights</p>
            <button className="setting-row setting-row-muted">
              <span>Current Streak</span>
              <strong>{state.streak} days</strong>
            </button>
            <button className="setting-row setting-row-muted">
              <span>Best Streak</span>
              <strong>{state.bestStreak} days</strong>
            </button>
            <button className="setting-row setting-row-muted">
              <span>Most Used Dhikr</span>
              <strong>{favDhikr}</strong>
            </button>
          </section>

          <section className="card">
            <p className="label">Achievements</p>
            {achievementList.map((a) => (
              <div key={a.id} className={`mini-chip ${state.unlocked.includes(a.id) ? "active" : ""}`}>
                {a.label}
              </div>
            ))}
          </section>
        </main>
      )}

      {tab === "settings" && (
        <main className={`screen screen-${tab}`}>
          <section className="card">
            <p className="label">Theme</p>
            <div className="themes">
              {themes.map((t) => (
                <button
                  key={t.id}
                  className={`theme-btn ${theme === t.id ? "active" : ""}`}
                  style={{ "--clr": t.color }}
                  onClick={() => setTheme(t.id)}
                >
                  <FaMoon /> {t.label}
                </button>
              ))}
            </div>
          </section>

          {settingsSections.map((section) => (
            <section key={section.id} className="card">
              <button className="accordion-head" onClick={() => setOpenSettings((s) => (s === section.id ? "" : section.id))}>
                <span>{section.title}</span>
                <strong>{openSettings === section.id ? "Hide" : "Show"}</strong>
              </button>

              {openSettings === section.id && section.id === "counting" && (
                <div className="accordion-body">
                  <p className="hint">Control tap, vibration, sound, and target behavior.</p>
                  <input
                    className="input"
                    type="number"
                    min={1}
                    value={state.target}
                    onChange={(e) => setState((s) => ({ ...s, target: Math.max(1, Number(e.target.value) || 1) }))}
                    placeholder="Counter target"
                  />
                  <input
                    className="input"
                    type="number"
                    min={1}
                    value={state.goal}
                    onChange={(e) => setState((s) => ({ ...s, goal: Math.max(1, Number(e.target.value) || 1) }))}
                    placeholder="Daily Goal"
                  />
                  <button className="setting-row" onClick={() => setToggle("volCount", !state.volCount)}>
                    <span>Volume Buttons Counting</span>
                    <strong>{state.volCount ? "ON" : "OFF"}</strong>
                  </button>
                  <button className="setting-row" onClick={() => setToggle("vibe", !state.vibe)}>
                    <span>Vibration</span>
                    <strong>{state.vibe ? "ON" : "OFF"}</strong>
                  </button>
                  <button className="setting-row" onClick={() => setToggle("sound", !state.sound)}>
                    <span>Sound</span>
                    <strong>{state.sound ? "ON" : "OFF"}</strong>
                  </button>
                  <button className="setting-row" onClick={() => setToggle("autoCycle", !state.autoCycle)}>
                    <span>Auto Cycle</span>
                    <strong>{state.autoCycle ? "ON" : "OFF"}</strong>
                  </button>
                  <button className="setting-row" onClick={() => setToggle("autoCount", !state.autoCount)}>
                    <span>Auto Count</span>
                    <strong>{state.autoCount ? "ON" : "OFF"}</strong>
                  </button>
                  <div className="setting-row setting-row-muted">
                    <span>Auto Count Speed</span>
                    <strong>{state.autoCountSec} sec</strong>
                  </div>
                  <input
                    className="input"
                    type="number"
                    min={1}
                    step={1}
                    value={state.autoCountSec}
                    onChange={(e) =>
                      setState((s) => ({
                        ...s,
                        autoCountSec: Math.max(1, Number(e.target.value) || 1),
                      }))
                    }
                    placeholder="Auto count seconds"
                  />
                </div>
              )}

              {openSettings === section.id && section.id === "reminders" && (
                <div className="accordion-body">
                  <p className="hint">Set one or multiple daily reminders for dhikr.</p>
                  <div className="row">
                    <input
                      className="input"
                      type="time"
                      value={state.reminderTime}
                      onChange={(e) => setState((s) => ({ ...s, reminderTime: e.target.value }))}
                    />
                    <button className="ghost" onClick={saveReminder}>
                      Save
                    </button>
                  </div>
                  <div className="mode-row" style={{ marginTop: "8px" }}>
                    {state.reminders.map((t) => (
                      <button key={t} className="mini-chip active" onClick={() => removeReminder(t)}>
                        {t} x
                      </button>
                    ))}
                  </div>
                  <button className="ghost" onClick={applyAllReminders}>
                    Sync All Reminders
                  </button>
                </div>
              )}

              {openSettings === section.id && section.id === "accessibility" && (
                <div className="accordion-body">
                  <p className="hint">Make text and contrast comfortable for longer sessions.</p>
                  <button className="setting-row" onClick={() => setToggle("largeText", !state.largeText)}>
                    <span>Large Text</span>
                    <strong>{state.largeText ? "ON" : "OFF"}</strong>
                  </button>
                  <button className="setting-row" onClick={() => setToggle("highContrast", !state.highContrast)}>
                    <span>High Contrast</span>
                    <strong>{state.highContrast ? "ON" : "OFF"}</strong>
                  </button>
                </div>
              )}

              {openSettings === section.id && section.id === "backup" && (
                <div className="accordion-body">
                  <p className="hint">Export data before updates. Export will also copy JSON for safe restore.</p>
                  <div className="row">
                    <button className="ghost" onClick={exportData}>
                      <FaDownload /> Export
                    </button>
                    <button className="ghost" onClick={importData}>
                      <FaUpload /> Paste Restore
                    </button>
                  </div>
                </div>
              )}

              {openSettings === section.id && section.id === "app" && (
                <div className="accordion-body">
                  <p className="hint">App details and creator information.</p>
                  <button className="setting-row setting-row-muted">
                    <span>Version</span>
                    <strong>{appInfo.version}</strong>
                  </button>
                  <button className="setting-row setting-row-muted">
                    <span>Package</span>
                    <strong>{appInfo.packageId}</strong>
                  </button>
                  <div className="setting-row setting-row-muted">
                    <span>Created By</span>
                    <strong>Bilal Hussain</strong>
                  </div>
                  <div className="setting-row setting-row-muted">
                    <span>Role</span>
                    <strong>Full Stack Web Developer & Designer</strong>
                  </div>
                  <div className="setting-row setting-row-muted">
                    <span>Company</span>
                    <strong>Graphic Shop</strong>
                  </div>
                  <a className="setting-row setting-row-link" href="https://graphicshopllc.com" target="_blank" rel="noreferrer">
                    <span>Website</span>
                    <strong>graphicshopllc.com</strong>
                  </a>
                </div>
              )}
            </section>
          ))}
        </main>
      )}

      <nav className="tabs">
        <div className="tab-indicator" style={{ transform: `translateX(${activeTabIndex * 100}%)` }} />
        {tabItems.map((item) => (
          <button key={item.id} className={tab === item.id ? "active" : ""} onClick={() => setTab(item.id)}>
            <span className="tab-glyph">
              <item.icon />
            </span>
            <span className="tab-label">{item.label}</span>
          </button>
        ))}
      </nav>

      <div className={`toast ${toast ? "show" : ""}`}>{toast}</div>
    </div>
  );
}
