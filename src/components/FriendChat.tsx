import { useEffect, useState, type FormEvent } from "react";
import "./FriendChat.css";

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

type ChatSession = {
  id: string;
  title: string;
  updatedAt: number;
  messages: ChatMessage[];
};

type SavedChats = {
  activeSessionId: string;
  sessions: ChatSession[];
};

type Props = {
  onStartGame: () => void;
};

type ChatResponse = {
  content?: string;
  detail?: string;
};

const STORAGE_KEY = "mochi-friend-chats-v1";

function createSession(): ChatSession {
  return {
    id:
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `chat-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    title: "New chat",
    updatedAt: Date.now(),
    messages: [
      {
        role: "assistant",
        content: "Hi Aicha! I'm here to chat with you 💗",
      },
    ],
  };
}

function loadChats(): SavedChats {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);

    if (raw) {
      const parsed = JSON.parse(raw) as SavedChats;

      if (Array.isArray(parsed.sessions) && parsed.sessions.length > 0) {
        const activeExists = parsed.sessions.some(
          (session) => session.id === parsed.activeSessionId
        );

        return {
          sessions: parsed.sessions,
          activeSessionId: activeExists
            ? parsed.activeSessionId
            : parsed.sessions[0].id,
        };
      }
    }
  } catch (error) {
    console.warn("Could not load Mochi friend chat history:", error);
  }

  const session = createSession();
  return {
    activeSessionId: session.id,
    sessions: [session],
  };
}

function cleanReply(text: string): string {
  return text
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/^#{1,6}\s*/gm, "")
    .replace(/^\s*[-*]\s+/gm, "• ")
    .trim();
}
function currentDateInParis(): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Paris",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());
}

function isDateQuestion(text: string): boolean {
  return /\b(today'?s date|what(?:'s| is) (?:the )?date(?: today)?|what date is it(?: today)?|what day is it(?: today)?)\b/i.test(
    text
  );
}

function FriendChat({ onStartGame }: Props) {
  const [savedChats, setSavedChats] = useState<SavedChats>(loadChats);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const activeSession =
    savedChats.sessions.find(
      (session) => session.id === savedChats.activeSessionId
    ) ?? savedChats.sessions[0];

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(savedChats));
    } catch (error) {
      console.warn("Could not save Mochi friend chat history:", error);
    }
  }, [savedChats]);

  function updateSession(
    sessionId: string,
    update: (session: ChatSession) => ChatSession
  ) {
    setSavedChats((current) => ({
      ...current,
      sessions: current.sessions.map((session) =>
        session.id === sessionId ? update(session) : session
      ),
    }));
  }

  function startNewChat() {
    const session = createSession();

    setSavedChats((current) => ({
      activeSessionId: session.id,
      sessions: [session, ...current.sessions],
    }));

    setInput("");
  }

  function handleSelectChat(sessionId: string) {
    setSavedChats((current) => ({
      ...current,
      activeSessionId: sessionId,
    }));
    setInput("");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const text = input.trim();
    if (!text || isLoading) return;

    const sessionId = activeSession.id;
    const userMessage: ChatMessage = {
      role: "user",
      content: text,
    };

    const wantsToPlay =
      /\b(let'?s play|play a game|rock.paper.scissors|can we play)\b/i.test(
        text
      );

    if (wantsToPlay) {
      onStartGame();
    }

    const recentConversation = activeSession.messages
      .slice(-10)
      .map((message) => `${message.role}: ${message.content}`)
      .join("\n");

    updateSession(sessionId, (session) => ({
      ...session,
      title:
        session.title === "New chat" ? text.slice(0, 38) : session.title,
      updatedAt: Date.now(),
      messages: [...session.messages, userMessage],
    }));

    setInput("");
    if (isDateQuestion(text)) {
  updateSession(sessionId, (session) => ({
    ...session,
    updatedAt: Date.now(),
    messages: [
      ...session.messages,
      {
        role: "assistant",
        content: `Today is ${currentDateInParis()}.`,
      },
    ],
  }));
  return;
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
                "You are Mochi, Aicha's friendly desktop companion.",
                "Be warm, clever, playful, and helpful. Sound natural.",
                "Reply directly and keep most replies to 1 to 3 sentences.",
                "Do not greet her again in every reply or introduce yourself.",
                "Remember the recent conversation and answer the latest message.",
                "If she asks to play rock-paper-scissors, tell her the game is ready and to show a hand sign to the camera.",
                recentConversation
                  ? `Recent conversation:\n${recentConversation}`
                  : "",
                `Latest message: ${text}`,
                `Today's date in Paris is ${currentDateInParis()}. Use it when dates matter.`,
"Answer the actual question, use relevant chat context, and say when you are unsure instead of inventing facts.",
              ]
                .filter(Boolean)
                .join("\n\n"),
            },
          ],
        }),
      });

      const data = (await response.json()) as ChatResponse;

      if (!response.ok) {
        throw new Error(data.detail || `Request failed (${response.status})`);
      }

      updateSession(sessionId, (session) => ({
        ...session,
        updatedAt: Date.now(),
        messages: [
          ...session.messages,
          {
            role: "assistant",
            content: cleanReply(
              data.content || "Hmm, I couldn't think of a reply. Try again?"
            ),
          },
        ],
      }));
    } catch (error) {
      console.error("Friend chat error:", error);

      updateSession(sessionId, (session) => ({
        ...session,
        messages: [
          ...session.messages,
          {
            role: "assistant",
            content: "I couldn't get a reply just now. Please try again.",
          },
        ],
      }));
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <section className="friend-chat">
      <h2>💬 Chat with Mochi</h2>

      <div className="friend-chat-toolbar">
        <select
          value={activeSession.id}
          onChange={(event) => handleSelectChat(event.target.value)}
          aria-label="Previous chats"
        >
          {savedChats.sessions.map((session) => (
            <option key={session.id} value={session.id}>
              {session.title}
            </option>
          ))}
        </select>

        <button type="button" onClick={startNewChat}>
          ＋ New chat
        </button>
      </div>

      <div className="friend-messages" aria-live="polite">
        {activeSession.messages.map((message, index) => (
          <p
            key={`${activeSession.id}-${index}`}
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

      <small>Mochi uses your messages to keep the conversation going.</small>
    </section>
  );
}

export default FriendChat;