import { useEffect, useState, type RefObject } from "react";
import { FaceLandmarker, FilesetResolver } from "@mediapipe/tasks-vision";

type Props = {
  videoRef: RefObject<HTMLVideoElement | null>;
  onSmile: () => void;
};

function SmileDetector({ videoRef, onSmile }: Props) {
  const [error, setError] = useState("");
  const [status, setStatus] = useState("Loading face detection...");

  useEffect(() => {
    let detector: FaceLandmarker | undefined;
    let frameId = 0;
    let cancelled = false;
    let smiling = false;
    let lastTime = -1;
    let lastCheck = 0;

    async function start() {
      try {
        const vision = await FilesetResolver.forVisionTasks(
          "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/wasm"
        );

        if (cancelled) return;

        const model = await FaceLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath:
              "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task",
          },
          runningMode: "VIDEO",
          numFaces: 1,
          outputFaceBlendshapes: true,
        });

        if (cancelled) {
          model.close();
          return;
        }

        detector = model;
        setStatus("Model ready · Waiting for camera...");
        frameId = requestAnimationFrame(detect);
      } catch (error) {
        console.error("MediaPipe loading error:", error);

        if (!cancelled) {
          setError("Could not load smile detection. Check the console.");
        }
      }
    }

    function detect(timestamp: number) {
      if (cancelled) return;

      const video = videoRef.current;

      if (
        detector &&
        video &&
        video.readyState >= 2 &&
        video.currentTime !== lastTime &&
        timestamp - lastCheck > 150
      ) {
        lastTime = video.currentTime;
        lastCheck = timestamp;

        try {
          const result = detector.detectForVideo(video, timestamp);
          const scores = result.faceBlendshapes[0]?.categories ?? [];

          const left =
            scores.find((s) => s.categoryName === "mouthSmileLeft")
              ?.score ?? 0;

          const right =
            scores.find((s) => s.categoryName === "mouthSmileRight")
              ?.score ?? 0;

          const smileScore = (left + right) / 2;

          setStatus(
            result.faceBlendshapes.length
              ? `Face detected · Smile: ${Math.round(smileScore * 100)}%`
              : "No face detected"
          );

          if (smileScore > 0.35 && !smiling) {
            smiling = true;
            onSmile();
          }

          if (smileScore < 0.2) {
            smiling = false;
          }
        } catch (error) {
          console.error("MediaPipe detection error:", error);
          setError("Smile detection stopped. Try enabling the camera again.");
          return;
        }
      }

      frameId = requestAnimationFrame(detect);
    }

    start();

    return () => {
      cancelled = true;
      cancelAnimationFrame(frameId);
      detector?.close();
    };
  }, [videoRef, onSmile]);

  return (
    <p style={{ color: "#e7c7ff", fontSize: "14px" }}>
      {error || status}
    </p>
  );
}

export default SmileDetector;