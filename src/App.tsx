import { useState, useEffect, useCallback, useRef } from "react";
import MochiGhost from "./components/MochiGhost";
import CameraPanel from "./components/CameraPanel";
import StudyLibrary from "./components/StudyLibrary";
import FocusTimer from "./components/FocusTimer";
import RockPaperScissors from "./components/RockPaperScissors";
import FriendChat from "./components/FriendChat";
import type { RpsChoice } from "./components/HandGameDetector";
import "./App.css";

type Mode = "friend" | "teacher" | "focus";

const modeNames: Record<Mode, string> = {
  friend: "🩷 Friend",
  teacher: "📚 Teacher",
  focus: "🎯 Focus",
};

const reactions: Record<Mode, string[]> = {
  friend: [
    "Hi Aicha! Ready to hang out? 💗",
    "Hehe, that tickles!",
    "Make a sign in the camera and let's play! ✊",
    "You make me happy! ✨",
  ],
  teacher: [
    "Ready to learn together? 📚",
    "Take your time. You can do it! ✨",
    "Raise your hand if you need help. ✋",
    "Let's understand it step by step! 💡",
  ],
  focus: [
    "Let's focus together 🎯",
    "One little step at a time!",
    "You're doing great. Keep going! ✨",
    "Remember to take a break when you need one ☕",
  ],
};

function App() {
  const [mode, setMode] = useState<Mode>("friend");
  const [messageIndex, setMessageIndex] = useState(0);
  const [isTalking, setIsTalking] = useState(false);
  const [cameraMessage, setCameraMessage] = useState("");
  const [isGamePlaying, setIsGamePlaying] = useState(false);
  const handleHeart = useCallback(() => {
  setCameraMessage("Aww, a heart for me! 💗");
  setIsTalking(true);
}, []);
  const [gameRound, setGameRound] = useState<{
    choice: RpsChoice;
    id: number;
  } | null>(null);

  const isGamePlayingRef = useRef(false);
  const message = cameraMessage || reactions[mode][messageIndex];

  const handleGameGesture = useCallback((choice: RpsChoice) => {
  if (!isGamePlayingRef.current) return;

  setGameRound((current) => ({
    choice,
    id: (current?.id ?? 0) + 1,
  }));

  setIsTalking(true);
}, []);

  const handleSmile = useCallback(() => {
    if (mode !== "teacher") return;

    setCameraMessage("You're smiling! I'm smiling too! 💗");
    setIsTalking(true);
  }, [mode]);

  const handleHandRaise = useCallback(() => {
    if (mode !== "teacher") return;

    setCameraMessage("Yes, Aicha? Need help? ✋📚");
    setIsTalking(true);
  }, [mode]);

  function handleModeChange(newMode: Mode) {
    isGamePlayingRef.current = false;
    setIsGamePlaying(false);
    setMode(newMode);
    setMessageIndex(0);
    setCameraMessage("");
    setGameRound(null);
    setIsTalking(true);
  }

  function handleStartGame() {
    isGamePlayingRef.current = true;
    setIsGamePlaying(true);
    setGameRound(null);
    setCameraMessage("");
  }

  function handleStopGame() {
    isGamePlayingRef.current = false;
    setIsGamePlaying(false);
  }

  function handleMochiClick() {
    setCameraMessage("");
    setMessageIndex(
      (previous) => (previous + 1) % reactions[mode].length
    );
    setIsTalking(true);
  }

  useEffect(() => {
    if (!isTalking) return;

    const timer = window.setTimeout(() => {
      setIsTalking(false);
    }, 1400);

    return () => window.clearTimeout(timer);
  }, [isTalking, messageIndex, cameraMessage, mode]);

  return (
    <main className="app">
      <header className="app-header">
        <div>
          <h1>Mochi</h1>
          <p>Your little desktop companion</p>
        </div>

        <nav className="mode-selector" aria-label="Choose Mochi's mode">
          {(Object.keys(modeNames) as Mode[]).map((item) => (
            <button
              key={item}
              className={`mode-button ${mode === item ? "active" : ""}`}
              onClick={() => handleModeChange(item)}
              aria-pressed={mode === item}
            >
              {modeNames[item]}
            </button>
          ))}
        </nav>
      </header>

      <section className="workspace">
        <aside className="workspace-panel camera-card">
          {mode !== "focus" ? (
            <>
              <h2>
                {mode === "friend" ? "🎮 Camera game" : "📷 Camera"}
              </h2>
              <p>
                {mode === "friend"
                  ? "Enable the camera, then show rock, paper or scissors."
                  : "Mochi can notice your smile and raised hand."}
              </p>

              <CameraPanel
  mode={mode}
  onSmile={handleSmile}
  onHandRaise={handleHandRaise}
  onGameGesture={handleGameGesture}
  onHeart={handleHeart}
/>
            </>
          ) : (
            <>
              <h2>📷 Camera</h2>
              <p>Camera reactions are available in Friend and Teacher modes.</p>
            </>
          )}
        </aside>

        <section className="mochi-stage">
          <div
            key={`${mode}-${message}`}
            className="speech-bubble"
            aria-live="polite"
          >
            {message}
          </div>

          <button
            className={`mochi-button ${isTalking ? "is-talking" : ""}`}
            onClick={handleMochiClick}
            aria-label="Talk to Mochi"
          >
            <MochiGhost />
          </button>

          <p className="hint">Click Mochi for another message</p>
        </section>

        <aside className="workspace-panel study-card">
          {mode === "teacher" ? (
            <StudyLibrary />
          ) : mode === "focus" ? (
            <FocusTimer />
          ) : (
            <>
              <RockPaperScissors
                round={gameRound}
                isPlaying={isGamePlaying}
                onStart={handleStartGame}
                onStop={handleStopGame}
              />
              <FriendChat onStartGame={handleStartGame} />
            </>
          )}
        </aside>
      </section>
    </main>
  );
}

export default App;