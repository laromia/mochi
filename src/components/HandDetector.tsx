import { useEffect, useState, type RefObject } from "react";
import {
  GestureRecognizer,
  FilesetResolver,
} from "@mediapipe/tasks-vision";

type Props = {
  videoRef: RefObject<HTMLVideoElement | null>;
  onHandRaise: () => void;
};

function HandDetector({ videoRef, onHandRaise }: Props) {
  const [status, setStatus] = useState("Loading hand detection...");

  useEffect(() => {
    let recognizer: GestureRecognizer | undefined;
    let frameId = 0;
    let cancelled = false;
    let handRaised = false;
    let raisedSince = 0;
    let lastCheck = 0;
    let lastTime = -1;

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
          numHands: 1,
        });

        if (cancelled) {
          model.close();
          return;
        }

        recognizer = model;
        setStatus("Show your open hand ✋");
        frameId = requestAnimationFrame(detect);
      } catch (error) {
        console.error("Hand loading error:", error);

        if (!cancelled) {
          setStatus("Could not load hand detection.");
        }
      }
    }

    function detect(timestamp: number) {
      if (cancelled) return;

      const video = videoRef.current;

      if (
        recognizer &&
        video &&
        video.readyState >= 2 &&
        video.currentTime !== lastTime &&
        timestamp - lastCheck > 150
      ) {
        lastCheck = timestamp;
        lastTime = video.currentTime;

        try {
          const result = recognizer.recognizeForVideo(video, timestamp);

          const gesture = result.gestures[0]?.[0];
          const wrist = result.landmarks[0]?.[0];

          const isRaised =
            gesture?.categoryName === "Open_Palm" &&
            gesture.score > 0.65 &&
            !!wrist &&
            wrist.y < 0.65;

          if (isRaised) {
            setStatus("Open hand detected ✋");

            if (raisedSince === 0) raisedSince = timestamp;

            if (!handRaised && timestamp - raisedSince > 500) {
              handRaised = true;
              onHandRaise();
            }
          } else {
            raisedSince = 0;
            handRaised = false;
            setStatus("Show your open hand ✋");
          }
        } catch (error) {
          console.error("Hand detection error:", error);
          setStatus("Hand detection stopped.");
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
  }, [videoRef, onHandRaise]);

  return <p className="hand-status">{status}</p>;
}

export default HandDetector;