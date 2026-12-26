import { useEffect, useState, type RefObject } from "react";
import {
  FilesetResolver,
  GestureRecognizer,
} from "@mediapipe/tasks-vision";

export type RpsChoice = "rock" | "paper" | "scissors";

type Props = {
  videoRef: RefObject<HTMLVideoElement | null>;
  onGesture: (choice: RpsChoice) => void;
  onHeart: () => void;
};

type Landmark = {
  x: number;
  y: number;
};

const gestureChoices: Record<string, RpsChoice> = {
  Closed_Fist: "rock",
  Open_Palm: "paper",
  Victory: "scissors",
};

const choiceLabels: Record<RpsChoice, string> = {
  rock: "✊ Rock",
  paper: "✋ Paper",
  scissors: "✌️ Scissors",
};

function distance(first: Landmark, second: Landmark) {
  return Math.hypot(first.x - second.x, first.y - second.y);
}

function isTwoHandHeart(hands: Landmark[][]) {
  if (hands.length < 2) return false;

  const firstHand = hands[0];
  const secondHand = hands[1];

  if (!firstHand[4] || !firstHand[8] || !secondHand[4] || !secondHand[8]) {
    return false;
  }

  const indexTipsClose = distance(firstHand[8], secondHand[8]) < 0.18;
  const thumbTipsClose = distance(firstHand[4], secondHand[4]) < 0.18;

  const averageIndexY = (firstHand[8].y + secondHand[8].y) / 2;
  const averageThumbY = (firstHand[4].y + secondHand[4].y) / 2;
  const indexFingersAboveThumbs = averageIndexY < averageThumbY;

  return indexTipsClose && thumbTipsClose && indexFingersAboveThumbs;
}

function isFingerHeart(hand: Landmark[], gestureName: string) {
  if (!hand[4] || !hand[8] || gestureName === "Closed_Fist") return false;

  return distance(hand[4], hand[8]) < 0.1;
}

function HandGameDetector({ videoRef, onGesture, onHeart }: Props) {
  const [status, setStatus] = useState("Loading hand recognition...");
  const [lastChoice, setLastChoice] = useState<RpsChoice | null>(null);

  useEffect(() => {
    let recognizer: GestureRecognizer | undefined;
    let frameId = 0;
    let cancelled = false;
    let previousChoice: RpsChoice | null = null;
    let heartActive = false;
    let lastVideoTime = -1;
    let lastCheck = 0;

    async function start() {
      try {
        const vision = await FilesetResolver.forVisionTasks(
          "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/wasm"
        );

        if (cancelled) return;

        const model = await GestureRecognizer.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath:
              "https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task",
          },
          runningMode: "VIDEO",
          numHands: 2,
        });

        if (cancelled) {
          model.close();
          return;
        }

        recognizer = model;
        setStatus("Make a sign in the camera to play ✨");
        frameId = requestAnimationFrame(detect);
      } catch (error) {
        console.error("Hand recognition loading error:", error);
        setStatus("Couldn't load hand recognition.");
      }
    }

    function detect(timestamp: number) {
      if (cancelled) return;

      const video = videoRef.current;

      if (
        recognizer &&
        video &&
        video.readyState >= 2 &&
        video.currentTime !== lastVideoTime &&
        timestamp - lastCheck > 150
      ) {
        lastVideoTime = video.currentTime;
        lastCheck = timestamp;

        try {
          const result = recognizer.recognizeForVideo(video, timestamp);
          const hands = result.landmarks as Landmark[][];

          const twoHandHeart = isTwoHandHeart(hands);
          const firstGesture = result.gestures[0]?.[0];
          const fingerHeart =
            hands[0] &&
            isFingerHeart(
              hands[0],
              firstGesture?.categoryName ?? ""
            );

          if (twoHandHeart || fingerHeart) {
            previousChoice = null;
            setLastChoice(null);
            setStatus("Mochi sees your heart! 💗");

            if (!heartActive) {
              heartActive = true;
              onHeart();
            }
          } else {
            heartActive = false;

            const gesture = firstGesture;
            const choice = gestureChoices[gesture?.categoryName ?? ""];

            if (choice && (gesture?.score ?? 0) > 0.65) {
              setStatus(`Mochi sees ${choiceLabels[choice]}!`);

              if (choice !== previousChoice) {
                previousChoice = choice;
                setLastChoice(choice);
                onGesture(choice);
              }
            } else {
              previousChoice = null;
              setLastChoice(null);
              setStatus("Fist = rock · Open palm = paper · ✌️ = scissors");
            }
          }
        } catch (error) {
          console.error("Hand recognition error:", error);
          setStatus("Hand recognition stopped.");
          return;
        }
      }

      frameId = requestAnimationFrame(detect);
    }

    start();

    return () => {
      cancelled = true;
      cancelAnimationFrame(frameId);
      recognizer?.close();
    };
  }, [videoRef, onGesture, onHeart]);

  return (
    <p className="hand-game-status" aria-live="polite">
      {lastChoice ? `You chose ${choiceLabels[lastChoice]}` : status}
    </p>
  );
}

export default HandGameDetector;