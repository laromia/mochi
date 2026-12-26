import { useEffect, useRef, useState } from "react";
import "./CameraPanel.css";
import SmileDetector from "./SmileDetector";
import HandDetector from "./HandDetector";
import HandGameDetector, {
  type RpsChoice,
} from "./HandGameDetector";

type Props = {
  mode: "friend" | "teacher";
  onSmile: () => void;
  onHeart: () => void;
  onHandRaise: () => void;
  onGameGesture: (choice: RpsChoice) => void;
};

function CameraPanel({
  mode,
  onSmile,
  onHeart,
  onHandRaise,
  onGameGesture,
}: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [cameraOn, setCameraOn] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!cameraOn) return;

    let stream: MediaStream | null = null;
    let cancelled = false;

    async function startCamera() {
      try {
        const cameraStream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });

        if (cancelled) {
          cameraStream.getTracks().forEach((track) => track.stop());
          return;
        }

        stream = cameraStream;

        if (videoRef.current) {
          videoRef.current.srcObject = cameraStream;
        }
      } catch (cameraError) {
        console.error("Camera error:", cameraError);

        if (!cancelled) {
          setError("Mochi couldn't access the camera. Check your permissions.");
          setCameraOn(false);
        }
      }
    }

    startCamera();

    return () => {
      cancelled = true;
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [cameraOn]);

  function toggleCamera() {
    setError("");
    setCameraOn((previous) => !previous);
  }

  return (
    <section className="camera-panel">
      <button className="camera-toggle" onClick={toggleCamera}>
        {cameraOn ? "📷 Turn camera off" : "✨ Enable camera"}
      </button>

      {cameraOn && (
        <>
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="camera-preview"
          />

          {mode === "teacher" && (
            <>
              <SmileDetector
                videoRef={videoRef}
                onSmile={onSmile}
              />
              <HandDetector
                videoRef={videoRef}
                onHandRaise={onHandRaise}
              />
            </>
          )}

          {mode === "friend" && (
            <HandGameDetector
              videoRef={videoRef}
              onGesture={onGameGesture}
              onHeart={onHeart}
            />
          )}
        </>
      )}

      {error && <p className="camera-error">{error}</p>}
    </section>
  );
}

export default CameraPanel;