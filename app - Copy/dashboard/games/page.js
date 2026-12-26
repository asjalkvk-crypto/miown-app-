"use client";
import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

const GAMES = [
  { id: "memory", label: "Memory Match", icon: "🧠", color: "#355E2E" },
  { id: "tictactoe", label: "Tic-Tac-Toe", icon: "⭕", color: "#6B8F43" },
  { id: "quiz", label: "Quick Quiz", icon: "❓", color: "#B07A2C" },
  { id: "reflex", label: "Tap Dash", icon: "⚡", color: "#E3AE12" },
  { id: "scramble", label: "Word Scramble", icon: "🔤", color: "#8C826E" },
];

export default function GamesPage() {
  const supabase = createClient();
  const [active, setActive] = useState(null);
  const [bests, setBests] = useState({});
  const [userId, setUserId] = useState(null);

  async function loadBests() {
    const { data: { session } } = await supabase.auth.getSession(); const user = session?.user;
    setUserId(user?.id);
    const { data } = await supabase.from("game_scores").select("game, score");
    const map = {};
    (data || []).forEach(r => {
      const better = r.game === "memory" ? (map[r.game] == null || r.score < map[r.game]) : (map[r.game] == null || r.score > map[r.game]);
      if (better) map[r.game] = r.score;
    });
    setBests(map);
  }
  useEffect(() => { loadBests(); }, []);

  async function saveScore(game, score) {
    if (!userId) return;
    await supabase.from("game_scores").insert({ user_id: userId, game, score });
    loadBests();
  }

  if (active) {
    const g = GAMES.find(x => x.id === active);
    return (
      <div>
        <div className="backrow" onClick={() => setActive(null)} style={{ cursor: "pointer", color: "var(--muted)", fontWeight: 600, marginBottom: 8 }}>‹ Games</div>
        <h1>{g.icon} {g.label}</h1>
        <div style={{ marginTop: 14 }}>
          {active === "memory" && <MemoryGame onFinish={(s) => saveScore("memory", s)} best={bests.memory} />}
          {active === "tictactoe" && <TicTacToe onFinish={(s) => saveScore("tictactoe", s)} best={bests.tictactoe} />}
          {active === "quiz" && <QuizGame onFinish={(s) => saveScore("quiz", s)} best={bests.quiz} />}
          {active === "reflex" && <ReflexGame onFinish={(s) => saveScore("reflex", s)} best={bests.reflex} />}
          {active === "scramble" && <ScrambleGame onFinish={(s) => saveScore("scramble", s)} best={bests.scramble} />}
        </div>
      </div>
    );
  }

  return (
    <div>
      <h1>Games</h1>
      <p className="muted small" style={{ marginTop: 4 }}>Five quick, colorful games — a short break whenever you need one.</p>
      <div className="lib-grid" style={{ marginTop: 16 }}>
        {GAMES.map(g => (
          <div key={g.id} className="game-card" onClick={() => setActive(g.id)} style={{ background: g.color + "1a", borderColor: g.color + "40" }}>
            <span className="game-ic">{g.icon}</span>
            <b>{g.label}</b>
            <span className="meta">{bests[g.id] != null ? `Best: ${bests[g.id]}` : "Play now"}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------------- Memory Match ----------------
function MemoryGame({ onFinish, best }) {
  const emojis = ["🍓", "🍋", "🍇", "🍊", "🍉", "🥝"];
  const [cards, setCards] = useState(() => shuffle([...emojis, ...emojis].map((e, i) => ({ id: i, e, flipped: false, matched: false }))));
  const [open, setOpen] = useState([]);
  const [moves, setMoves] = useState(0);
  const [done, setDone] = useState(false);

  function shuffle(a) { return a.map(v => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map(v => v[1]); }

  function flip(i) {
    if (done || cards[i].flipped || cards[i].matched || open.length === 2) return;
    const next = cards.map((c, idx) => idx === i ? { ...c, flipped: true } : c);
    setCards(next);
    const newOpen = [...open, i];
    setOpen(newOpen);
    if (newOpen.length === 2) {
      setMoves(m => m + 1);
      const [a, b] = newOpen;
      if (next[a].e === next[b].e) {
        setTimeout(() => {
          setCards(cs => cs.map((c, idx) => (idx === a || idx === b) ? { ...c, matched: true } : c));
          setOpen([]);
        }, 350);
      } else {
        setTimeout(() => {
          setCards(cs => cs.map((c, idx) => (idx === a || idx === b) ? { ...c, flipped: false } : c));
          setOpen([]);
        }, 650);
      }
    }
  }

  useEffect(() => {
    if (cards.every(c => c.matched) && !done) {
      setDone(true);
      onFinish(moves);
    }
  }, [cards]);

  return (
    <div>
      <p className="small muted">Moves: {moves}{best != null ? ` · Best: ${best}` : ""}</p>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 8, marginTop: 10, maxWidth: 320 }}>
        {cards.map((c, i) => (
          <button key={c.id} onClick={() => flip(i)} style={{
            aspectRatio: "1", fontSize: 24, borderRadius: 10, border: "1px solid var(--line)",
            background: c.flipped || c.matched ? "var(--paper)" : "var(--wood-soft)", cursor: "pointer",
          }}>
            {c.flipped || c.matched ? c.e : ""}
          </button>
        ))}
      </div>
      {done && <p style={{ marginTop: 14, fontWeight: 700 }}>🎉 Solved in {moves} moves!</p>}
    </div>
  );
}

// ---------------- Tic-Tac-Toe (vs simple computer) ----------------
function TicTacToe({ onFinish, best }) {
  const [board, setBoard] = useState(Array(9).fill(null));
  const [turn, setTurn] = useState("X");
  const [msg, setMsg] = useState("");
  const [wins, setWins] = useState(0);

  function winner(b) {
    const lines = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
    for (const [a, b1, c] of lines) if (b[a] && b[a] === b[b1] && b[a] === b[c]) return b[a];
    return b.every(Boolean) ? "draw" : null;
  }

  function computerMove(b) {
    const empty = b.map((v, i) => v ? null : i).filter(v => v !== null);
    if (!empty.length) return b;
    const i = empty[Math.floor(Math.random() * empty.length)];
    const nb = [...b]; nb[i] = "O"; return nb;
  }

  function play(i) {
    if (board[i] || msg) return;
    let nb = [...board]; nb[i] = "X";
    let w = winner(nb);
    if (!w) { nb = computerMove(nb); w = winner(nb); }
    setBoard(nb);
    if (w === "X") { setMsg("You win! 🎉"); setWins(x => { onFinish(x + 1); return x + 1; }); }
    else if (w === "O") setMsg("Computer wins — try again!");
    else if (w === "draw") setMsg("Draw!");
  }
  function reset() { setBoard(Array(9).fill(null)); setMsg(""); }

  return (
    <div>
      <p className="small muted">Wins this session: {wins}{best != null ? ` · Best total: ${best}` : ""}</p>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 8, marginTop: 10, maxWidth: 240 }}>
        {board.map((v, i) => (
          <button key={i} onClick={() => play(i)} style={{
            aspectRatio: "1", fontSize: 28, fontWeight: 700, borderRadius: 10, border: "1px solid var(--line)",
            background: "var(--paper)", color: v === "X" ? "var(--wood)" : "var(--accent)", cursor: "pointer",
          }}>{v}</button>
        ))}
      </div>
      {msg && <p style={{ marginTop: 12, fontWeight: 700 }}>{msg}</p>}
      {msg && <button className="btn small" style={{ marginTop: 8 }} onClick={reset}>Play again</button>}
    </div>
  );
}

// ---------------- Quick Quiz ----------------
const QUIZ = [
  { q: "What is the capital of France?", o: ["Paris", "Rome", "Berlin", "Madrid"], a: 0 },
  { q: "How many continents are there?", o: ["5", "6", "7", "8"], a: 2 },
  { q: "What planet is known as the Red Planet?", o: ["Venus", "Mars", "Jupiter", "Saturn"], a: 1 },
  { q: "Who wrote 'Romeo and Juliet'?", o: ["Dickens", "Shakespeare", "Austen", "Twain"], a: 1 },
  { q: "What is the largest ocean on Earth?", o: ["Atlantic", "Indian", "Arctic", "Pacific"], a: 3 },
];
function QuizGame({ onFinish, best }) {
  const [i, setI] = useState(0);
  const [score, setScore] = useState(0);
  const [picked, setPicked] = useState(null);
  const [done, setDone] = useState(false);

  function pick(idx) {
    if (picked != null) return;
    setPicked(idx);
    const correct = idx === QUIZ[i].a;
    setTimeout(() => {
      const newScore = score + (correct ? 1 : 0);
      setScore(newScore);
      if (i + 1 < QUIZ.length) { setI(i + 1); setPicked(null); }
      else { setDone(true); onFinish(newScore); }
    }, 500);
  }

  if (done) return <p style={{ fontWeight: 700 }}>🎉 You scored {score}/{QUIZ.length}{best != null ? ` · Best: ${best}/${QUIZ.length}` : ""}</p>;

  const q = QUIZ[i];
  return (
    <div>
      <p className="small muted">Question {i + 1} of {QUIZ.length}</p>
      <p style={{ fontWeight: 700, margin: "10px 0" }}>{q.q}</p>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {q.o.map((opt, idx) => (
          <button key={idx} onClick={() => pick(idx)} className="btn ghost" style={{
            textAlign: "left",
            borderColor: picked != null ? (idx === q.a ? "var(--accent)" : idx === picked ? "#c0392b" : "var(--line)") : "var(--line)",
          }}>{opt}</button>
        ))}
      </div>
    </div>
  );
}

// ---------------- Tap Dash (reflex) ----------------
function ReflexGame({ onFinish, best }) {
  const [running, setRunning] = useState(false);
  const [timeLeft, setTimeLeft] = useState(20);
  const [score, setScore] = useState(0);
  const [dot, setDot] = useState(null);
  const timerRef = useRef(null);

  function start() {
    setRunning(true); setScore(0); setTimeLeft(20);
    placeDot();
    timerRef.current = setInterval(() => {
      setTimeLeft(t => {
        if (t <= 1) { clearInterval(timerRef.current); setRunning(false); setDot(null); onFinish(score); return 0; }
        return t - 1;
      });
    }, 1000);
  }
  function placeDot() { setDot(Math.floor(Math.random() * 9)); }
  function tap(i) {
    if (!running || i !== dot) return;
    setScore(s => s + 1);
    placeDot();
  }
  useEffect(() => () => clearInterval(timerRef.current), []);

  return (
    <div>
      <p className="small muted">{running ? `Time left: ${timeLeft}s · Score: ${score}` : `Tap the glowing dot as fast as you can!${best != null ? ` · Best: ${best}` : ""}`}</p>
      {!running && <button className="btn small" style={{ marginTop: 10 }} onClick={start}>Start</button>}
      {running && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 8, marginTop: 14, maxWidth: 260 }}>
          {Array.from({ length: 9 }).map((_, i) => (
            <button key={i} onClick={() => tap(i)} style={{
              aspectRatio: "1", borderRadius: 12, border: "1px solid var(--line)",
              background: dot === i ? "var(--wood)" : "var(--bg)", cursor: "pointer", transition: "background .1s",
            }} />
          ))}
        </div>
      )}
    </div>
  );
}

// ---------------- Word Scramble ----------------
const WORDS = ["GARDEN", "PLANET", "JOURNEY", "LIBRARY", "SUNRISE", "CANDLE", "RIVER", "WHISPER"];
function scramble(w) {
  let a = w.split("");
  do { a = a.map(v => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map(v => v[1]); } while (a.join("") === w);
  return a.join("");
}
function ScrambleGame({ onFinish, best }) {
  const [i, setI] = useState(0);
  const [puzzle, setPuzzle] = useState(scramble(WORDS[0]));
  const [guess, setGuess] = useState("");
  const [score, setScore] = useState(0);
  const [msg, setMsg] = useState("");
  const [done, setDone] = useState(false);

  function submit(e) {
    e.preventDefault();
    const correct = guess.trim().toUpperCase() === WORDS[i];
    if (correct) { setScore(s => s + 1); setMsg("Correct! 🎉"); } else setMsg(`Not quite — it was ${WORDS[i]}`);
    setTimeout(() => {
      setMsg("");
      setGuess("");
      if (i + 1 < WORDS.length) { setI(i + 1); setPuzzle(scramble(WORDS[i + 1])); }
      else { setDone(true); onFinish(correct ? score + 1 : score); }
    }, 900);
  }

  if (done) return <p style={{ fontWeight: 700 }}>🎉 You got {score}/{WORDS.length}{best != null ? ` · Best: ${best}/${WORDS.length}` : ""}</p>;

  return (
    <div>
      <p className="small muted">Word {i + 1} of {WORDS.length} · Score: {score}</p>
      <p style={{ fontSize: 28, fontWeight: 700, letterSpacing: 4, margin: "14px 0" }}>{puzzle}</p>
      <form onSubmit={submit} className="row" style={{ gap: 8 }}>
        <input value={guess} onChange={e => setGuess(e.target.value)} placeholder="Unscramble it…" autoFocus />
        <button className="btn small" type="submit">Check</button>
      </form>
      {msg && <p style={{ marginTop: 8, fontWeight: 600 }}>{msg}</p>}
    </div>
  );
}
