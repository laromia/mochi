import { useEffect, useState } from "react";
import type { RpsChoice } from "./HandGameDetector";
import "./RockPaperScissors.css";

type GameRound = {
  choice: RpsChoice;
  id: number;
} | null;

type Props = {
  round: GameRound;
  isPlaying: boolean;
  onStart: () => void;
  onStop: () => void;
};

const choices: { value: RpsChoice; emoji: string }[] = [
  { value: "rock", emoji: "✊" },
  { value: "paper", emoji: "✋" },
  { value: "scissors", emoji: "✌️" },
];

function RockPaperScissors({
  round,
  isPlaying,
  onStart,
  onStop,
}: Props) {
  const [computerChoice, setComputerChoice] =
    useState<RpsChoice | null>(null);
  const [result, setResult] = useState("Ask Mochi to play!");

  useEffect(() => {
    if (!round) return;

    const botChoice =
      choices[Math.floor(Math.random() * choices.length)].value;

    setComputerChoice(botChoice);

    if (round.choice === botChoice) {
      setResult("It's a tie! Want another round? 😊");
      return;
    }

    const playerWins =
      (round.choice === "rock" && botChoice === "scissors") ||
      (round.choice === "paper" && botChoice === "rock") ||
      (round.choice === "scissors" && botChoice === "paper");

    setResult(playerWins ? "You win! 🎉" : "Mochi wins! 👻");
  }, [round]);

  const playerEmoji = round
    ? choices.find((choice) => choice.value === round.choice)?.emoji
    : null;

  const computerEmoji = computerChoice
    ? choices.find((choice) => choice.value === computerChoice)?.emoji
    : null;

  return (
    <section className="rps-game">
      <h2>🩷 Rock-paper-scissors</h2>

      <p>
        {isPlaying
          ? "Show your hand sign to the camera!"
          : "Play with Mochi using your hand."}
      </p>

      <div className="rps-round">
        <p>You {playerEmoji ?? "❔"}</p>
        <span>vs.</span>
        <p>Mochi {computerEmoji ?? "❔"}</p>
      </div>

      <p className="rps-result" aria-live="polite">
        {isPlaying && !round ? "Show your hand sign!" : result}
      </p>

      <small>
        ✊ fist = rock · ✋ open palm = paper · ✌️ two fingers = scissors
      </small>

      <div className="rps-controls">
        {isPlaying ? (
          <button className="rps-stop" onClick={onStop}>
            Stop game
          </button>
        ) : (
          <button onClick={onStart}>🎮 Let’s play!</button>
        )}
      </div>
    </section>
  );
}

export default RockPaperScissors;