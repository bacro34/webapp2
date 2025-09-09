"use client";
import { useState, useEffect } from "react";
// Flashcards component
function Flashcards({ content }: { content: string }) {
  // Parse flashcards: expect each card as "Q: ...\nA: ..." separated by double newlines
  const cards = content
    .split(/\n\n+/)
    .map(card => {
      const [q, a] = card.split(/\nA:/);
      return {
        question: q?.replace(/^Q:/, '').trim(),
        answer: a?.trim() || '',
      };
    })
    .filter(card => card.question);
  const [current, setCurrent] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [confetti, setConfetti] = useState(false);
  const [pop, setPop] = useState(false);
  const [hasFlipped, setHasFlipped] = useState(false);
  if (!cards.length) return <div className="bg-gray-900 rounded-lg p-6 w-full max-w-xl shadow-lg mt-6 text-gray-300">No flashcards found.</div>;
  // Confetti burst on first flip
  const handleFlip = () => {
    setFlipped(f => !f);
    if (!hasFlipped) {
      setConfetti(true);
      setHasFlipped(true);
      setTimeout(() => setConfetti(false), 1200);
    }
  };
  // Pop effect on navigation
  const handleNav = (dir: number) => {
    setCurrent(c => Math.max(0, Math.min(cards.length - 1, c + dir)));
    setFlipped(false);
    setPop(true);
    setTimeout(() => setPop(false), 300);
  };
  return (
    <div className="flex flex-col items-center w-full max-w-xl mx-auto mt-8">
      <div className="relative w-full h-72 flex items-center justify-center" style={{ perspective: '1800px' }}>
        <div
          className={`w-full h-72 rounded-3xl shadow-2xl cursor-pointer flashcard-3d ${flipped ? 'flashcard-flip' : ''} ${pop ? 'flashcard-pop' : ''}`}
          onClick={handleFlip}
        >
          <div className="flashcard-face flashcard-front">
            <div className="flex flex-col items-center justify-center h-full px-8 py-6 text-center text-2xl font-bold text-emerald-300">
              {cards[current].question}
            </div>
          </div>
          <div className="flashcard-face flashcard-back">
            <div className="flex flex-col items-center justify-center h-full px-8 py-6 text-center text-2xl font-bold text-white">
              {cards[current].answer}
            </div>
          </div>
          {/* Animated glowing border */}
          <div className={`absolute inset-0 rounded-3xl pointer-events-none flashcard-glow ${flipped ? 'flashcard-glow-animate' : ''}`}></div>
          {/* Animated gradient background */}
          <div className={`absolute inset-0 rounded-3xl pointer-events-none flashcard-gradient ${flipped ? 'flashcard-gradient-animate' : ''}`}></div>
          {/* Confetti burst */}
          {confetti && <div className="absolute inset-0 z-50 pointer-events-none">
            {[...Array(30)].map((_, i) => (
              <span key={i} className="confetti" style={{ left: `${Math.random()*100}%`, top: `${Math.random()*100}%`, background: `hsl(${Math.random()*360},80%,60%)` }}></span>
            ))}
          </div>}
        </div>
      </div>
      <div className="flex items-center justify-between w-full mt-8">
        <button
          className={`px-8 py-3 rounded-2xl shadow-2xl font-extrabold text-2xl transition-transform hover:scale-110 disabled:opacity-40 focus:outline-none focus:ring-4 focus:ring-emerald-400 ${flipped ? 'bg-gradient-to-r from-emerald-400 to-blue-400 text-white' : 'bg-[#232336] text-emerald-300'}`}
          style={{ boxShadow: '0 4px 24px 0 #34d39955' }}
          onClick={() => handleNav(-1)}
          disabled={current === 0}
        >Prev</button>
        <span className="text-gray-200 font-bold text-xl drop-shadow-lg">{current + 1} / {cards.length}</span>
        <button
          className={`px-8 py-3 rounded-2xl shadow-2xl font-extrabold text-2xl transition-transform hover:scale-110 disabled:opacity-40 focus:outline-none focus:ring-4 focus:ring-blue-400 ${flipped ? 'bg-gradient-to-r from-blue-400 to-emerald-400 text-white' : 'bg-[#232336] text-blue-300'}`}
          style={{ boxShadow: '0 4px 24px 0 #60a5fa55' }}
          onClick={() => handleNav(1)}
          disabled={current === cards.length - 1}
        >Next</button>
      </div>
      <div className="mt-4 text-sm text-gray-400">Tap the card to flip between question and answer.</div>
      <style jsx>{`
        .flashcard-3d {
          transform-style: preserve-3d;
          position: relative;
          transition: box-shadow 0.4s, transform 0.7s cubic-bezier(.23,1.01,.32,1);
        }
        .flashcard-flip {
          transform: rotateY(180deg) scale(1.04);
          box-shadow: 0 0 32px 8px #34d39999, 0 8px 32px 0 rgba(31,38,135,0.37);
          transition: box-shadow 0.4s, transform 0.7s cubic-bezier(.23,1.01,.32,1);
        }
        .flashcard-pop {
          animation: pop 0.3s cubic-bezier(.17,.67,.83,.67);
        }
        @keyframes pop {
          0% { transform: scale(1); }
          50% { transform: scale(1.08); }
          100% { transform: scale(1); }
        }
        .flashcard-face {
          width: 100%;
          height: 100%;
          position: absolute;
          top: 0;
          left: 0;
          backface-visibility: hidden;
          border-radius: 1.5rem;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .flashcard-back {
          transform: rotateY(180deg);
          background: linear-gradient(135deg, #232336 60%, #18181b 100%);
        }
        .flashcard-glow {
          box-shadow: 0 0 0 0 #34d399, 0 0 0 0 #60a5fa;
          transition: box-shadow 0.5s;
        }
        .flashcard-glow-animate {
          box-shadow: 0 0 32px 8px #34d39999, 0 0 32px 8px #60a5fa99;
        }
        .flashcard-gradient {
          opacity: 0;
          transition: opacity 0.5s;
        }
        .flashcard-gradient-animate {
          opacity: 1;
          background: linear-gradient(120deg, #34d399 0%, #60a5fa 100%);
          mix-blend-mode: screen;
        }
        .confetti {
          position: absolute;
          width: 10px;
          height: 10px;
          border-radius: 50%;
          animation: confetti-burst 1.2s ease-out forwards;
        }
        @keyframes confetti-burst {
          0% { opacity: 1; transform: scale(1) translateY(0); }
          80% { opacity: 1; transform: scale(1.2) translateY(-60px); }
          100% { opacity: 0; transform: scale(0.8) translateY(-120px); }
        }
      `}</style>
    </div>
  );
}
import { useParams } from "next/navigation";

type StudySession = {
  id: string;
  parent_id?: string;
  project_id?: string;
  type?: string;
  title?: string;
  text?: string;
  result?: { text?: string };
};

// Removed duplicate ModeType declaration
type ChildSessionMap = {
  [key in ModeType]?: string;
};

type ModeType = "flashcards" | "quiz" | "summarize";

const MODES: { type: ModeType; label: string }[] = [
  { type: "flashcards", label: "Flashcards" },
  { type: "quiz", label: "Quiz" },
  { type: "summarize", label: "Summarize" },
];

export default function StudyMainSessionPage() {
  const params = useParams();
  const mainSessionId = typeof params?.mainSessionId === "string" ? params.mainSessionId : Array.isArray(params?.mainSessionId) ? params.mainSessionId[0] : "";
  const [projectId, setProjectId] = useState<string>("");
  const [childSessionMap, setChildSessionMap] = useState<ChildSessionMap>({});
  const [loading, setLoading] = useState<boolean>(true);
  const [activeMode, setActiveMode] = useState<ModeType | null>(null);
  const [modeContent, setModeContent] = useState<string>("");

  useEffect(() => {
    async function fetchMainAndChildSessions() {
      setLoading(true);
      // Fetch main session to get projectId
      let mainData: StudySession | null = null;
      try {
        const mainResp = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/study-session/main/${mainSessionId}`);
        if (mainResp.ok) mainData = await mainResp.json();
      } catch {
        mainData = null;
      }
      if (!mainData || !mainData.project_id) {
        setLoading(false);
        return;
      }
      setProjectId(mainData.project_id);
      // Fetch all sessions for this project, then filter by type
      let allData: StudySession[] = [];
      try {
        const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://vgmxuhmfyaefcwhlnfmx.supabase.co";
        const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
        const allResp = await fetch(`${supabaseUrl}/rest/v1/study_sessions?project_id=eq.${mainData.project_id}`,
          {
            headers: {
              'apikey': supabaseKey ?? '',
              'Authorization': `Bearer ${supabaseKey ?? ''}`,
            } as HeadersInit,
          }
        );
        if (allResp.ok) allData = await allResp.json();
      } catch {
        allData = [];
      }
      // Filter for child sessions by type
  const childData = allData.filter(s => MODES.map(m => m.type).includes(s.type as ModeType));
      const map: ChildSessionMap = {};
      childData.forEach((s) => {
        if (s.type && s.id) {
          map[s.type as ModeType] = s.id;
        }
      });
      setChildSessionMap(map);
      setLoading(false);
    }
    if (mainSessionId) fetchMainAndChildSessions();
  }, [mainSessionId]);

  async function handleModeSelect(type: ModeType) {
    setActiveMode(type);
    setLoading(true);
    setModeContent("");
    const childId = childSessionMap[type];
    if (!childId) {
      setModeContent("No data found for this mode.");
      setLoading(false);
      return;
    }
    try {
      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://vgmxuhmfyaefcwhlnfmx.supabase.co";
      const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      const resp = await fetch(`${supabaseUrl}/rest/v1/study_sessions?id=eq.${childId}`,
        {
          headers: {
            'apikey': supabaseKey ?? '',
            'Authorization': `Bearer ${supabaseKey ?? ''}`,
          } as HeadersInit,
        }
      );
        if (resp.ok) {
          const data = await resp.json();
          const session = data[0];
          // For quiz mode, use structured quiz data
          if (activeMode === "quiz" && session?.result?.quiz) {
            setModeContent(session.result.quiz);
          } else {
            setModeContent(session?.result?.text || session?.text || "No data found for this mode.");
          }
      } else {
        setModeContent("Failed to fetch data for this mode.");
      }
    } catch {
      setModeContent("Error fetching data for this mode.");
    }
    setLoading(false);
  }

  function renderModeContent() {
    if (!activeMode) return <p className="text-gray-300">Select a study mode to begin.</p>;
    if (activeMode === "quiz") {
      let quizArr: Array<{ question: string; choices: string[]; answer: number }> = [];
      if (typeof modeContent === "string") {
        try {
          quizArr = JSON.parse(modeContent);
        } catch {
          quizArr = [];
        }
      } else if (Array.isArray(modeContent)) {
        quizArr = modeContent;
      }
      return <Quiz quizData={quizArr} />;
    }
    if (activeMode === "flashcards") {
      return <Flashcards content={modeContent} />;
    }
    // ...existing code for other modes...
    return (
      <div className="bg-gray-900 rounded-lg p-6 w-full max-w-2xl shadow-lg mt-6">
        <h2 className="text-2xl font-bold text-emerald-400 mb-4">{MODES.find(m => m.type === activeMode)?.label}</h2>
        <pre className="text-gray-200 whitespace-pre-wrap">{modeContent}</pre>
      </div>
    );
  }

  // Main component return
  return (
    <div className="min-h-screen bg-gradient-to-br from-[#18181b] via-[#232336] to-[#18181b] flex flex-row">
      {/* Sidebar */}
      <aside className="sticky top-0 h-screen w-72 bg-gradient-to-b from-[#232336] to-[#18181b] border-r border-[#2d2d44] flex flex-col py-12 px-6 gap-6 shadow-xl z-20">
        <h2 className="text-3xl font-extrabold text-emerald-400 mb-8 text-center tracking-tight">Study Modes</h2>
        <div className="flex flex-col gap-4">
          {MODES.map((mode) => (
            <button
              key={mode.type}
              className={`w-full flex flex-row items-center gap-4 p-5 rounded-xl border-2 shadow-md transition-all font-semibold text-lg focus:outline-none
                ${activeMode === mode.type ? "border-emerald-400 bg-[#18181b] text-emerald-400 shadow-emerald-400/30" : "border-[#2d2d44] bg-[#232336] text-gray-200 hover:border-emerald-400 hover:shadow-lg"}`}
              onClick={() => handleModeSelect(mode.type)}
              disabled={loading}
            >
              <span className="text-4xl">
                {mode.type === "flashcards" && "🃏"}
                {mode.type === "quiz" && "❓"}
                {mode.type === "summarize" && "💡"}
              </span>
              <span className="flex flex-col items-start">
                <span className="font-bold text-xl">{mode.label}</span>
                <span className="text-xs text-gray-400 mt-1">
                  {mode.type === "flashcards" && "Quick review"}
                  {mode.type === "quiz" && "Test yourself"}
                  {mode.type === "summarize" && "AI summary"}
                </span>
                {activeMode === mode.type && <span className="mt-2 px-2 py-1 bg-emerald-400 text-black rounded text-xs font-bold shadow">Selected</span>}
              </span>
            </button>
          ))}
        </div>
        <div className="border-t border-[#2d2d44] mt-8 pt-6 text-center text-xs text-gray-500">Switch modes anytime to explore different study experiences.</div>
      </aside>
      {/* Main content */}
      <main className="flex-1 flex flex-col items-center justify-center px-12 py-16">
        <div className="w-full max-w-2xl bg-[#232336] rounded-2xl shadow-2xl p-10">
          <h1 className="text-4xl font-extrabold text-emerald-400 mb-4 tracking-tight">Study Project</h1>
          <p className="text-lg text-gray-300 mb-8">Choose a study mode from the sidebar to get started.</p>
          <div className="mb-8">
            {loading ? (
              <div className="flex flex-col items-center justify-center">
                <div className="animate-spin rounded-full h-16 w-16 border-t-4 border-emerald-400 border-solid mb-4"></div>
                <span className="text-gray-300 text-base font-semibold">Loading...</span>
              </div>
            ) : (
              renderModeContent()
            )}
          </div>
        </div>
      </main>
    </div>
  );
// Removed stray closing brace
}

function Quiz({ quizData }: { quizData: Array<{ question: string; choices: string[]; answer: number }> }) {
  const [current, setCurrent] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [showResult, setShowResult] = useState(false);
  const [correct, setCorrect] = useState(false);
  const [score, setScore] = useState(0);
  if (!quizData || !quizData.length) return <div className="bg-gray-900 rounded-lg p-6 w-full max-w-xl shadow-lg mt-6 text-gray-300">No quiz questions found.</div>;
  const handleSubmit = () => {
    if (selected == null) return;
    const isCorrect = selected === quizData[current].answer;
    setCorrect(isCorrect);
    setShowResult(true);
    if (isCorrect) setScore(s => s + 1);
  };
  const handleNext = () => {
    setSelected(null);
    setShowResult(false);
    setCurrent(c => c + 1);
  };
  const handlePrev = () => {
    setSelected(null);
    setShowResult(false);
    setCurrent(c => (c > 0 ? c - 1 : 0));
  };
  return (
    <div className="flex flex-col items-center w-full max-w-xl mx-auto mt-8">
      <div className="w-full rounded-xl bg-[#232336] shadow-lg p-8 mb-6">
        <div className="text-2xl font-bold text-emerald-300 mb-6">{quizData[current].question}</div>
        <div className="flex flex-col gap-4 w-full max-w-md mx-auto">
          {quizData[current].choices.map((choice, idx) => (
            <button
              key={idx}
              className={`px-6 py-3 rounded-lg font-semibold text-lg border-2 transition-all focus:outline-none
                ${selected === idx ? (showResult ? (correct ? 'border-emerald-400 bg-emerald-400 text-black' : 'border-red-400 bg-red-400 text-black') : 'border-blue-400 bg-blue-400 text-white') : 'border-[#2d2d44] bg-[#232336] text-gray-200 hover:border-blue-400 hover:bg-blue-400 hover:text-white'}`}
              onClick={() => !showResult && setSelected(idx)}
              disabled={showResult}
            >{choice}</button>
          ))}
        </div>
        {!showResult && (
          <button
            className="mt-8 px-6 py-2 bg-gradient-to-r from-blue-400 to-emerald-400 text-white rounded-lg font-bold text-lg shadow transition-transform hover:scale-105"
            onClick={handleSubmit}
            disabled={selected == null}
          >Submit</button>
        )}
        {showResult && (
          <div className={`mt-8 text-xl font-bold ${correct ? 'text-emerald-400' : 'text-red-400'}`}>{correct ? 'Correct!' : 'Incorrect!'}</div>
        )}
        {showResult && (
          <div className="mt-4 text-base text-gray-300">Correct answer: <span className="font-bold text-emerald-400">{quizData[current].choices[quizData[current].answer]}</span></div>
        )}
      </div>
      <div className="flex items-center justify-between w-full mb-4">
        <button
          className="px-8 py-3 rounded-xl font-extrabold text-xl transition-transform hover:scale-110 disabled:opacity-40 focus:outline-none focus:ring-4 focus:ring-blue-400 bg-[#232336] text-blue-300"
          onClick={handlePrev}
          disabled={current === 0}
        >Prev</button>
        <span className="text-gray-200 font-bold text-xl">{current + 1} / {quizData.length}</span>
        <button
          className="px-8 py-3 rounded-xl font-extrabold text-xl transition-transform hover:scale-110 disabled:opacity-40 focus:outline-none focus:ring-4 focus:ring-emerald-400 bg-[#232336] text-emerald-300"
          onClick={handleNext}
          disabled={current === quizData.length - 1 || !showResult}
        >Next</button>
      </div>
      <div className="mt-2 text-sm text-gray-400">Score: <span className="font-bold text-emerald-400">{score}</span> / {quizData.length}</div>
    </div>
  );
}
