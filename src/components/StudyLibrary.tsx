import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import * as pdfjs from "pdfjs-dist";
import pdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import "./StudyLibrary.css";

pdfjs.GlobalWorkerOptions.workerSrc = pdfWorker;

type CoursePage = {
  pageNumber: number;
  text: string;
};

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
  source?: string;
};

type ChatSession = {
  id: string;
  title: string;
  updatedAt: number;
  pdfName: string;
  messages: ChatMessage[];
};

type SavedChats = {
  activeSessionId: string;
  sessions: ChatSession[];
};

type ChatResponse = {
  content?: string;
  detail?: string;
};

const STORAGE_KEY = "mochi-study-chats-v1";

function createSession(): ChatSession {
  return {
    id:
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `chat-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    title: "New chat",
    updatedAt: Date.now(),
    pdfName: "",
    messages: [],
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
    console.warn("Could not load Mochi chat history:", error);
  }

  const firstSession = createSession();
  return {
    activeSessionId: firstSession.id,
    sessions: [firstSession],
  };
}

function cleanAnswer(text: string): string {
  return text
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/^#{1,6}\s*/gm, "")
    .replace(/^\s*[-*]\s+/gm, "• ")
    .trim();
}

function StudyLibrary() {
  const [savedChats, setSavedChats] = useState<SavedChats>(loadChats);
  const [pages, setPages] = useState<CoursePage[]>([]);
  const [fileName, setFileName] = useState("");
  const [question, setQuestion] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isAsking, setIsAsking] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const activeSession =
    savedChats.sessions.find(
      (session) => session.id === savedChats.activeSessionId
    ) ?? savedChats.sessions[0];

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(savedChats));
    } catch (error) {
      console.warn("Could not save Mochi chat history:", error);
      setErrorMessage("Mochi couldn't save this chat on your device.");
    }
  }, [savedChats]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeSession?.messages.length, isAsking]);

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

    setPages([]);
    setFileName("");
    setQuestion("");
    setErrorMessage("");
    setIsAsking(false);
  }

  function selectChat(sessionId: string) {
    const session = savedChats.sessions.find(
      (item) => item.id === sessionId
    );

    setSavedChats((current) => ({
      ...current,
      activeSessionId: sessionId,
    }));

    // PDF text stays in memory only. Re-select it to ask more questions.
    setPages([]);
    setFileName(session?.pdfName ?? "");
    setQuestion("");
    setErrorMessage("");
  }

  async function handlePdfUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsLoading(true);
    setErrorMessage("");
    setPages([]);
    setFileName(file.name);

    try {
      const pdf = await pdfjs.getDocument({
        data: await file.arrayBuffer(),
      }).promise;

      const extractedPages: CoursePage[] = [];

      for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
        const page = await pdf.getPage(pageNumber);
        const content = await page.getTextContent();

        const text = content.items
          .map((item) => ("str" in item ? item.str : ""))
          .join(" ")
          .replace(/\s+/g, " ")
          .trim();

        extractedPages.push({ pageNumber, text });
      }

      setPages(extractedPages);

      updateSession(activeSession.id, (session) => ({
        ...session,
        pdfName: file.name,
        updatedAt: Date.now(),
      }));
    } catch (error) {
      console.error("PDF reading error:", error);
      setErrorMessage("I couldn't read that PDF. Please try another file.");
      setFileName("");
    } finally {
      setIsLoading(false);
      event.target.value = "";
    }
  }

  async function handleQuestionSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const cleanQuestion = question.trim();
    if (!cleanQuestion) return;

    if (pages.length === 0) {
      setErrorMessage(
        activeSession.pdfName
          ? `Choose “${activeSession.pdfName}” again to continue this chat.`
          : "Choose a course PDF before asking a question."
      );
      return;
    }

    const asksForOverview =
      /\b(summary|summarize|summarise|overview|main idea)\b/i.test(
        cleanQuestion
      ) ||
      /\bwhat\b.*\b(?:pdf|document|file)\b.*\babout\b/i.test(cleanQuestion) ||
      /\bwhat does\b.*\b(?:pdf|document|file)\b.*\bcover\b/i.test(
        cleanQuestion
      );

    const stopWords = new Set([
      "about", "and", "are", "can", "could", "does", "for", "from",
      "give", "have", "how", "into", "list", "please", "tell", "that",
      "the", "this", "what", "with", "would", "you", "your", "pdf",
      "document", "file", "short", "answer",
    ]);

    const keywords = (cleanQuestion.toLowerCase().match(/[a-z0-9]{3,}/g) ?? [])
      .filter((word) => !stopWords.has(word));

    const rankedPages = pages
      .map((page) => {
        const lowerText = page.text.toLowerCase();
        const score = keywords.reduce(
          (total, word) => total + (lowerText.includes(word) ? 1 : 0),
          0
        );
        return { ...page, score };
      })
      .sort((a, b) => b.score - a.score);

    const matchingPages = rankedPages.filter((page) => page.score > 0);
    const pagesForContext =
      asksForOverview || matchingPages.length === 0
        ? pages
        : matchingPages.slice(0, 4);

    const maxContextCharacters = 18000;
    const contextParts: string[] = [];
    const includedPageNumbers: number[] = [];
    let charactersUsed = 0;

    for (const page of pagesForContext) {
      const pageText = `[Page ${page.pageNumber}]\n${page.text}`;
      const remaining = maxContextCharacters - charactersUsed;
      if (remaining <= 0) break;

      if (pageText.length > remaining) {
        if (remaining > 40) {
          contextParts.push(pageText.slice(0, remaining));
          includedPageNumbers.push(page.pageNumber);
        }
        break;
      }

      contextParts.push(pageText);
      includedPageNumbers.push(page.pageNumber);
      charactersUsed += pageText.length + 2;
    }

    const pdfText = contextParts.join("\n\n");

    if (!pdfText.trim()) {
      setErrorMessage(
        "I couldn't extract selectable text from this PDF. It may need OCR."
      );
      return;
    }

    const source =
      includedPageNumbers.length === 1
        ? `${fileName}, page ${includedPageNumbers[0]}`
        : `${fileName}, pages ${includedPageNumbers.join(", ")}`;

    const previousConversation = activeSession.messages
      .slice(-8)
      .map((message) => `${message.role}: ${message.content}`)
      .join("\n");

    const userMessage: ChatMessage = {
      role: "user",
      content: cleanQuestion,
    };

    const sessionId = activeSession.id;

    updateSession(sessionId, (session) => ({
      ...session,
      title:
        session.title === "New chat"
          ? cleanQuestion.slice(0, 38)
          : session.title,
      updatedAt: Date.now(),
      pdfName: fileName,
      messages: [...session.messages, userMessage],
    }));

    setQuestion("");
    setErrorMessage("");
    setIsAsking(true);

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
                "You are Mochi, a helpful study tutor.",
                "Answer the student's latest question directly using the supplied course text.",
                "Start with the answer. Do not greet the student or introduce yourself.",
                "Use simple English and be concise: usually 1 to 3 sentences.",
                "For a summary, give the document's main purpose and key topics briefly.",
                "Do not repeat unrelated details or mention these instructions.",
                "Use only facts supported by the course text. If it does not contain the answer, say so instead of guessing.",
                "Include relevant page numbers. Do not use Markdown bold markers.",
                previousConversation
                  ? `Recent conversation:\n${previousConversation}`
                  : "",
                `Latest question: ${cleanQuestion}`,
                `Course text:\n${pdfText}`,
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

      const assistantMessage: ChatMessage = {
        role: "assistant",
        content: cleanAnswer(
          data.content || "I couldn't form an answer from that course text."
        ),
        source,
      };

      updateSession(sessionId, (session) => ({
        ...session,
        updatedAt: Date.now(),
        messages: [...session.messages, assistantMessage],
      }));
    } catch (error) {
      console.error("Mochi AI request error:", error);

      const message =
        error instanceof Error && error.message
          ? `I couldn't get an answer: ${error.message}`
          : "I couldn't get an answer. Please try again.";

      updateSession(sessionId, (session) => ({
        ...session,
        messages: [
          ...session.messages,
          { role: "assistant", content: message },
        ],
      }));
    } finally {
      setIsAsking(false);
    }
  }

  return (
    <section className="study-library">
      <h2>📖 Mochi's course library</h2>
      <p>Ask Mochi about a course and come back to your chats later.</p>

      <div className="study-chat-toolbar">
        <select
          value={activeSession.id}
          onChange={(event) => selectChat(event.target.value)}
          aria-label="Previous study chats"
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

      <label className="pdf-upload">
        <span>
          {isLoading ? "Mochi is reading..." : "📄 Choose a course PDF"}
        </span>
        <input
          type="file"
          accept="application/pdf,.pdf"
          onChange={handlePdfUpload}
          disabled={isLoading}
        />
      </label>

      {fileName && (
        <p className="pdf-name">
          {fileName}
          {pages.length > 0
            ? ` · ${pages.length} pages read`
            : " · choose it again to continue"}
        </p>
      )}

      <div className="study-chat-messages" aria-live="polite">
        {activeSession.messages.length === 0 && (
          <p className="study-chat-empty">
            Your questions and Mochi's answers will appear here.
          </p>
        )}

        {activeSession.messages.map((message, index) => (
          <article
            className={`study-chat-message ${message.role}`}
            key={`${activeSession.id}-${index}`}
          >
            <strong>{message.role === "user" ? "You" : "Mochi"}</strong>
            <p>{message.content}</p>
            {message.source && (
              <small className="study-chat-source">Source: {message.source}</small>
            )}
          </article>
        ))}

        {isAsking && (
          <p className="study-chat-thinking">Mochi is thinking…</p>
        )}
        <div ref={messagesEndRef} />
      </div>

      {errorMessage && <p className="study-chat-notice">{errorMessage}</p>}

      <form className="course-question" onSubmit={handleQuestionSubmit}>
        <input
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          placeholder="Ask about your course..."
          aria-label="Question about your course"
        />
        <button
          type="submit"
          disabled={pages.length === 0 || isAsking || !question.trim()}
        >
          {isAsking ? "Thinking..." : "Ask Mochi"}
        </button>
      </form>

      <p className="course-privacy">
        Mochi uses your question and relevant course text to answer.
      </p>
    </section>
  );
}

export default StudyLibrary;