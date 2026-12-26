import { useState, type FormEvent } from "react";
import "./FriendChat.css";

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

type Props = {
  onStartGame: () => void;
};

type ChatResponse = {
  content?: string;
  detail?: string;
};

function FriendChat({ onStartGame }: Props) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      content: "Hi Aicha! I'm here to chat with you 💗",
    },
  ]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const text = input.trim();
    if (!text || isLoading) return;

    const userMessage: ChatMessage = {
      role: "user",
      content: text,
    };

    setMessages((current) => [...current, userMessage]);
    setInput("");

    const wantsToPlay =
      /let'?s play|play a game|rock.paper.scissors/i.test(text);

    if (wantsToPlay) {
      onStartGame();
    }

    setIsLoading(true);

    try {
      const response = await fetch("/api/v1/chat/", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          provider: "gemini",
          strategy: "balanced",
          fallback: false,
          messages: [
            {
              role: "user",
              content: [
                "You are Mochi, Aicha's friendly AI companion.",
                "Be warm, clever, playful, and helpful.",
                "Keep replies fairly short and natural.",
                "If she asks to play rock-paper-scissors, tell her to use the game button and show a hand sign to the camera.",
                ...messages.slice(-8).map(
                  (message) => `${message.role}: ${message.content}`
                ),
                `user: ${text}`,
              ].join("\n\n"),
            },
          ],
        }),
      });

      const data = (await response.json()) as ChatResponse;

      if (!response.ok) {
        throw new Error(data.detail || `Request failed (${response.status})`);
      }

      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          content: data.content || "Hmm, I couldn't think of a reply.",
        },
      ]);
    } catch (error) {
      console.error("Friend chat error:", error);

      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          content: "I couldn't connect to NexusAI. Is it still running?",
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <section className="friend-chat">
      <h2>💬 Chat with Mochi</h2>

      <div className="friend-messages" aria-live="polite">
        {messages.map((message, index) => (
          <p
            key={`${message.role}-${index}`}
            className={`friend-message ${message.role}`}
          >
            {message.content}
          </p>
        ))}

        {isLoading && (
          <p className="friend-message assistant">Mochi is thinking…</p>
        )}
      </div>

      <form className="friend-chat-form" onSubmit={handleSubmit}>
        <input
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="Say something to Mochi..."
          aria-label="Message Mochi"
          disabled={isLoading}
        />
        <button type="submit" disabled={isLoading || !input.trim()}>
          Send
        </button>
      </form>

      <small>
        Your chat messages go to Gemini through your local NexusAI server.
      </small>
    </section>
  );
}

export default FriendChat;