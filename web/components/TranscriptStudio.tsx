"use client";
import { useRef, useState } from "react";
import type { TranscriptSegment } from "../../src/types.ts";
import { GroundingBadge } from "./GroundingBadge.tsx";

interface AskResult {
  answer: string;
  citedSegmentIds: string[];
  confidence: number;
  flagged: boolean;
}

function clock(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.floor(sec % 60);
  const mm = String(m).padStart(2, "0");
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${m}:${ss}`;
}

export function TranscriptStudio({
  lectureId,
  segments,
  threshold,
  hasAudio,
}: {
  lectureId: string;
  segments: TranscriptSegment[];
  threshold: number;
  hasAudio: boolean;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [currentTime, setCurrentTime] = useState<number>(-1);
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [askSeg, setAskSeg] = useState<TranscriptSegment | null>(null);
  const [question, setQuestion] = useState("");
  const [asking, setAsking] = useState(false);
  const [askError, setAskError] = useState<string | null>(null);
  const [answer, setAnswer] = useState<AskResult | null>(null);

  const byId = new Map(segments.map((s) => [s.id, s]));
  const filtered = query.trim()
    ? segments.filter((s) => s.text.toLowerCase().includes(query.trim().toLowerCase()))
    : segments;

  const seekTo = (sec: number) => {
    const el = audioRef.current;
    if (!el) return;
    el.currentTime = Math.max(0, sec);
    el.play().catch(() => {});
  };

  const openAsk = (seg: TranscriptSegment | null) => {
    setAskSeg(seg);
    setAskError(null);
    setAnswer(null);
    if (seg && !question.trim()) {
      setQuestion("Explain this part clearly and summarize the key point.");
    }
  };

  const submitAsk = async (qText?: string) => {
    const q = (qText ?? question).trim();
    if (!q || asking) return;
    setAsking(true);
    setAskError(null);
    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          lectureId,
          segmentId: askSeg?.id ?? null,
          question: q,
        }),
      });
      const data = (await res.json()) as AskResult & { error?: string };
      if (!res.ok) {
        setAskError(data.error ?? "Could not answer that question.");
      } else {
        setAnswer(data);
      }
    } catch {
      setAskError("Network error while contacting VeriVox AI.");
    } finally {
      setAsking(false);
    }
  };

  return (
    <>
      <details className="card" open>
        <summary className="section-title" style={{ marginTop: 0, cursor: "pointer" }}>
          Audio recording
        </summary>
        {hasAudio ? (
          <div style={{ marginTop: 10 }}>
            <audio
              ref={audioRef}
              controls
              preload="metadata"
              src={`/lectures/${encodeURIComponent(lectureId)}/media`}
              onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
              style={{ width: "100%" }}
            />
            <div className="kpi" style={{ marginTop: 6 }}>
              Click any timestamp to jump audio to that exact second. Double-click any line to ask AI.
            </div>
          </div>
        ) : (
          <p className="muted" style={{ marginTop: 8 }}>
            No audio file is stored for this session (text/mock input). Double-click any transcript line below to ask AI.
          </p>
        )}
      </details>

      {askSeg !== undefined && (
        <div className="card ask-box" role="region" aria-label="Ask VeriVox AI">
          <div className="row">
            <div>
              <strong>Ask VeriVox AI</strong>
              <div className="kpi">
                {askSeg
                  ? `Focused on ${askSeg.id} (${clock(askSeg.start)}): "${askSeg.text.slice(0, 90)}${askSeg.text.length > 90 ? "…" : ""}"`
                  : "Ask anything about this session — answers are strictly grounded in the transcript."}
              </div>
            </div>
            {askSeg && (
              <button type="button" className="btn small ghost" onClick={() => setAskSeg(null)}>
                Whole session
              </button>
            )}
          </div>
          <div className="actions" style={{ marginTop: 10 }}>
            {["Explain this simply", "Key takeaway", "Give a quick example"].map((preset) => (
              <button
                key={preset}
                type="button"
                className="btn small ghost"
                onClick={() => {
                  setQuestion(preset);
                  void submitAsk(preset);
                }}
              >
                {preset}
              </button>
            ))}
          </div>
          <form
            className="ask-form"
            onSubmit={(e) => {
              e.preventDefault();
              void submitAsk();
            }}
          >
            <label htmlFor="ask-input" className="sr-only">Ask a question</label>
            <input
              id="ask-input"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask a question about this line or the session…"
              maxLength={600}
            />
            <button className="btn small" disabled={asking || !question.trim()}>
              {asking ? "Thinking…" : "Ask AI"}
            </button>
          </form>
          {askError && <div className="notice" role="alert" style={{ marginTop: 10 }}>{askError}</div>}
          {answer && (
            <div className="ask-answer">
              <div>{answer.answer}</div>
              <div className="kpi" style={{ marginTop: 8, display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
                <GroundingBadge confidence={answer.confidence} flagged={answer.flagged} />
                {answer.citedSegmentIds.map((id) => {
                  const seg = byId.get(id);
                  return (
                    <button
                      key={id}
                      type="button"
                      className="chip ts-btn"
                      onClick={() => {
                        if (seg) seekTo(seg.start);
                        document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "center" });
                      }}
                    >
                      ▶ {id}{seg ? ` (${clock(seg.start)})` : ""}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      <details className="card" open>
        <summary className="section-title" style={{ marginTop: 0, cursor: "pointer" }}>
          Transcript &amp; line summaries ({segments.length} segments)
        </summary>
        <div className="row" style={{ marginTop: 12, marginBottom: 12 }}>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter transcript lines…"
            aria-label="Filter transcript lines"
            style={{ maxWidth: 320 }}
          />
          <button
            type="button"
            className="btn small ghost"
            onClick={() => {
              const allOpen = filtered.every((s) => expanded[s.id]);
              const next: Record<string, boolean> = {};
              if (!allOpen) for (const s of filtered) next[s.id] = true;
              setExpanded(next);
            }}
          >
            {filtered.every((s) => expanded[s.id]) ? "Collapse all lines" : "Expand all lines"}
          </button>
        </div>

        {filtered.length === 0 ? (
          <p className="muted">No matching transcript lines.</p>
        ) : (
          filtered.map((s) => {
            const flagged = s.confidence < threshold;
            const active = currentTime >= s.start && currentTime <= s.end;
            const isOpen = Boolean(expanded[s.id]);
            return (
              <div
                className={`tline${flagged ? " flagged" : ""}${active ? " active-line" : ""}`}
                key={s.id}
                id={s.id}
                onDoubleClick={() => openAsk(s)}
                title="Click timestamp to play · Double-click to ask AI"
              >
                <button
                  type="button"
                  className="ts ts-btn"
                  onClick={() => seekTo(s.start)}
                  title={`Play from ${clock(s.start)}`}
                >
                  ▶ {clock(s.start)}
                </button>
                <div>
                  <div className="tline-main">
                    <div>
                      {s.speaker && <span className="who">{s.speaker}</span>}
                      <span>{s.text}</span>
                    </div>
                    <div className="tline-actions">
                      <button
                        type="button"
                        className="btn small ghost"
                        onClick={() => setExpanded((prev) => ({ ...prev, [s.id]: !prev[s.id] }))}
                      >
                        {isOpen ? "Hide" : "Summary"}
                      </button>
                      <button
                        type="button"
                        className="btn small ghost"
                        onClick={() => openAsk(s)}
                      >
                        Ask AI
                      </button>
                    </div>
                  </div>
                  {(flagged || isOpen) && (
                    <div className="tline-detail">
                      <GroundingBadge confidence={s.confidence} flagged={flagged} />{" "}
                      {isOpen && (
                        <span className="kpi">
                          Segment <code>{s.id}</code> · {clock(s.start)} – {clock(s.end)} ({Math.max(1, Math.round(s.end - s.start))}s)
                          {s.speaker ? ` · ${s.speaker}` : ""}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </details>
    </>
  );
}
