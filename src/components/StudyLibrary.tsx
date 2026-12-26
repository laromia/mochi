import { useState, type ChangeEvent, type FormEvent } from "react";
import * as pdfjs from "pdfjs-dist";
import pdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import "./StudyLibrary.css";

pdfjs.GlobalWorkerOptions.workerSrc = pdfWorker;

type CoursePage = {
  pageNumber: number;
  text: string;
};

type ChatResponse = {
  content?: string;
  detail?: string;
};

function StudyLibrary() {
  const [pages, setPages] = useState<CoursePage[]>([]);
  const [fileName, setFileName] = useState("");
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [sourcePage, setSourcePage] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isAsking, setIsAsking] = useState(false);

  async function handlePdfUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsLoading(true);
    setAnswer("");
    setSourcePage("");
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
          .join(" ");

        extractedPages.push({ pageNumber, text });
      }

      setPages(extractedPages);
    } catch (error) {
      console.error("PDF reading error:", error);
      setAnswer("I couldn't read that PDF. Please try another file.");
      setFileName("");
    } finally {
      setIsLoading(false);
      event.target.value = "";
    }
  }

async function handleQuestionSubmit(event: FormEvent<HTMLFormElement>) {
  event.preventDefault();

  if (pages.length === 0) {
    setAnswer("Please add a text based PDF first.");
    return;
  }

  const keywords = question
    .toLowerCase()
    .split(/\W+/)
    .filter((word) => word.length > 2);

  const asksForOverview =
    /\b(summary|summarize|summarise|overview|main idea)\b/i.test(question) ||
    /\bwhat\b.*\babout\b/i.test(question);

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
      : matchingPages.slice(0, 3);

  const pdfText = pagesForContext
    .map((page) => `[Page ${page.pageNumber}]\n${page.text}`)
    .join("\n\n")
    .slice(0, 18000);

  if (!pdfText.trim()) {
    setAnswer(
      "I couldn't extract selectable text from this PDF. It may need OCR."
    );
    setSourcePage("");
    return;
  }

  const pageNumbers = pagesForContext
    .map((page) => page.pageNumber)
    .sort((a, b) => a - b);

  setSourcePage(
    pageNumbers.length === 1
      ? `page ${pageNumbers[0]}`
      : `pages ${pageNumbers.join(", ")}`
  );

  setIsAsking(true);
  setAnswer("");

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
              "You are Mochi, a friendly study helper.",
              "Answer the question in simple English using only the supplied PDF text.",
              "For summary questions, explain the main subject and important points.",
              "If the answer is not in the supplied text, say so.",
              "Mention the relevant PDF page number in your answer.",
              `Question: ${question}`,
              `PDF text:\n${pdfText}`,
            ].join("\n\n"),
          },
        ],
      }),
    });

    const data = (await response.json()) as ChatResponse;

    if (!response.ok) {
      throw new Error(data.detail || `Request failed (${response.status})`);
    }

    setAnswer(data.content || "Mochi didn't return an answer. Try again.");
  } catch (error) {
    console.error("NexusAI request error:", error);
    setAnswer(
      "I found your PDF text, but couldn't get an AI answer. Check that NexusAI is running."
    );
  } finally {
    setIsAsking(false);
  }
}

  return (
    <section className="study-library">
      <h2>📖 Mochi's course library</h2>
      <p>Add a course PDF, then ask a question about it.</p>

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
          {pages.length > 0 && ` · ${pages.length} pages read`}
        </p>
      )}

      <form className="course-question" onSubmit={handleQuestionSubmit}>
        <input
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          placeholder="Ask about your course..."
          aria-label="Question about your course"
        />
        <button type="submit" disabled={pages.length === 0 || isAsking}>
          {isAsking ? "Mochi is thinking..." : "Ask Mochi"}
        </button>
      </form>

      <p className="course-privacy">
        Mochi sends your question and a matching PDF passage to Gemini through
        your local NexusAI server.
      </p>

      {answer && (
        <div className="course-answer" aria-live="polite">
          <p>{answer}</p>
          {sourcePage && (
            <small>
                Source: {fileName}, {sourcePage}
            </small>
          )}
        </div>
      )}
    </section>
  );
}

export default StudyLibrary;