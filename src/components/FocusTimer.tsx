import { useEffect, useState } from "react";
import "./FocusTimer.css";

type Phase = "focus" | "break";

const FOCUS_SECONDS = 25 * 60;
const BREAK_SECONDS = 5 * 60;

function FocusTimer() {
  const [phase, setPhase] = useState<Phase>("focus");
  const [secondsLeft, setSecondsLeft] = useState(FOCUS_SECONDS);
  const [isRunning, setIsRunning] = useState(false);
  const [status, setStatus] = useState("Ready when you are!");

  useEffect(() => {
    if (!isRunning) return;

    const timerId = window.setInterval(() => {
      setSecondsLeft((current) => Math.max(0, current - 1));
    }, 1000);

    return () => window.clearInterval(timerId);
  }, [isRunning]);

  useEffect(() => {
    if (secondsLeft !== 0 || !isRunning) return;

    setIsRunning(false);

    if (phase === "focus") {
      setPhase("break");
      setSecondsLeft(BREAK_SECONDS);
      setStatus("Lovely work! Time for a little break ☕");
    } else {
      setPhase("focus");
      setSecondsLeft(FOCUS_SECONDS);
      setStatus("Break finished! Ready for another focus session? ✨");
    }
  }, [secondsLeft, isRunning, phase]);

  function handleReset() {
    setIsRunning(false);
    setPhase("focus");
    setSecondsLeft(FOCUS_SECONDS);
    setStatus("Timer reset. Ready when you are!");
  }

  const minutes = Math.floor(secondsLeft / 60)
    .toString()
    .padStart(2, "0");

  const seconds = (secondsLeft % 60).toString().padStart(2, "0");

  const totalSeconds = phase === "focus" ? FOCUS_SECONDS : BREAK_SECONDS;
  const progress = ((totalSeconds - secondsLeft) / totalSeconds) * 100;

  return (
    <section className="focus-timer">
      <h2>🎯 Focus time</h2>

      <p className="timer-phase">
        {phase === "focus" ? "Study session" : "Break time"}
      </p>

      <div
        className="timer-ring"
        role="timer"
        aria-label={`${minutes} minutes and ${seconds} seconds remaining`}
        style={{ "--timer-progress": `${progress}%` } as React.CSSProperties}
      >
        <span>
          {minutes}:{seconds}
        </span>
      </div>

      <p className="timer-status" aria-live="polite">
        {status}
      </p>

      <div className="timer-controls">
        <button onClick={() => setIsRunning((running) => !running)}>
          {isRunning ? "Pause" : "Start"}
        </button>

        <button className="reset-button" onClick={handleReset}>
          Reset
        </button>
      </div>
    </section>
  );
}

export default FocusTimer;