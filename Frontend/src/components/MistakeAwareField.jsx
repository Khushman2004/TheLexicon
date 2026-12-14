import { forwardRef, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { AlertCircle } from "lucide-react";
import { describeIssue, detectWritingIssues } from "../ai/mistakeDetector.js";
import { useMistakeContext } from "../ai/MistakeContext.jsx";

function getIssueText(issue) {
  return describeIssue(issue);
}

export function MistakeAwareTextarea({ value = "", onChange, className = "", wrapperClassName = "", ...props }) {
  const { entries } = useMistakeContext();
  const [checkedValue, setCheckedValue] = useState(value);
  const [scroll, setScroll] = useState({ top: 0, left: 0 });
  const [textLayout, setTextLayout] = useState(null);
  const controlRef = useRef(null);
  const text = String(value ?? "");

  useEffect(() => {
    const timer = window.setTimeout(() => setCheckedValue(text), 300);
    return () => window.clearTimeout(timer);
  }, [text]);

  useLayoutEffect(() => syncTextLayout(controlRef.current, setTextLayout), [className]);

  const issues = useMemo(
    () => checkedValue === text ? detectWritingIssues(text, entries) : [],
    [checkedValue, text, entries],
  );

  function selectIssue(event, issue) {
    event.preventDefault();
    controlRef.current?.focus();
    controlRef.current?.setSelectionRange(issue.start, issue.end);
  }

  function syncScroll(event) {
    const { scrollTop, scrollLeft } = event.currentTarget;
    setScroll({ top: scrollTop, left: scrollLeft });
  }

  return (
    <span className={`mistake-field mistake-field-multiline ${wrapperClassName}`.trim()}>
      <span
        className="mistake-field-overlay"
        aria-hidden="true"
        style={{ ...textLayout, transform: `translate(${-scroll.left}px, ${-scroll.top}px)` }}
      >
        {renderDecoratedText(text, issues, selectIssue)}
        {text.endsWith("\n") && <br />}
      </span>
      <textarea
        {...props}
        ref={controlRef}
        className={`mistake-field-control ${className}`.trim()}
        value={text}
        onChange={onChange}
        onScroll={syncScroll}
        title={issues.map(getIssueText).join("\n")}
        spellCheck
      />
      {issues.length > 0 && (
        <span className="mistake-field-count" aria-label={`${issues.length} possible writing ${issues.length === 1 ? "issue" : "issues"}`}>
          <AlertCircle size={13} /> {issues.length}
        </span>
      )}
    </span>
  );
}

export const MistakeAwareInput = forwardRef(function MistakeAwareInput(
  { value = "", onChange, className = "", wrapperClassName = "", ...props },
  forwardedRef,
) {
  const { entries } = useMistakeContext();
  const [checkedValue, setCheckedValue] = useState(value);
  const [scrollLeft, setScrollLeft] = useState(0);
  const [textLayout, setTextLayout] = useState(null);
  const controlRef = useRef(null);
  const text = String(value ?? "");

  useEffect(() => {
    const timer = window.setTimeout(() => setCheckedValue(text), 300);
    return () => window.clearTimeout(timer);
  }, [text]);

  useLayoutEffect(() => syncTextLayout(controlRef.current, setTextLayout), [className]);

  const issues = useMemo(
    () => checkedValue === text ? detectWritingIssues(text, entries) : [],
    [checkedValue, text, entries],
  );
  const decoratedText = useMemo(
    () => renderDecoratedText(text, issues, selectIssue),
    [text, issues],
  );

  function selectIssue(event, issue) {
    event.preventDefault();
    controlRef.current?.focus();
    controlRef.current?.setSelectionRange(issue.start, issue.end);
  }

  return (
    <span className={`mistake-field mistake-field-singleline ${wrapperClassName}`.trim()}>
      <span
        className="mistake-field-overlay"
        aria-hidden="true"
        style={{ ...textLayout, transform: `translate(${-scrollLeft}px, 0)` }}
      >
        {decoratedText}
      </span>
      <input
        {...props}
        ref={(node) => {
          controlRef.current = node;
          if (typeof forwardedRef === "function") forwardedRef(node);
          else if (forwardedRef) forwardedRef.current = node;
        }}
        className={`mistake-field-control ${className}`.trim()}
        value={text}
        onChange={onChange}
        onScroll={(event) => setScrollLeft(event.currentTarget.scrollLeft)}
        title={issues.map(getIssueText).join("\n")}
        spellCheck
      />
      {issues.length > 0 && (
        <span className="mistake-field-count" aria-label={`${issues.length} possible writing ${issues.length === 1 ? "issue" : "issues"}`}>
          <AlertCircle size={13} /> {issues.length}
        </span>
      )}
    </span>
  );
});

function syncTextLayout(control, setTextLayout) {
  if (!control) return undefined;
  const updateLayout = () => {
    const styles = window.getComputedStyle(control);
    setTextLayout({
      position: "absolute",
      top: `${parseFloat(styles.borderTopWidth) || 0}px`,
      left: `${parseFloat(styles.borderLeftWidth) || 0}px`,
      width: `${control.clientWidth}px`,
      height: `${control.clientHeight}px`,
      boxSizing: "border-box",
      paddingTop: styles.paddingTop,
      paddingRight: styles.paddingRight,
      paddingBottom: styles.paddingBottom,
      paddingLeft: styles.paddingLeft,
      fontFamily: styles.fontFamily,
      fontSize: styles.fontSize,
      fontWeight: styles.fontWeight,
      fontStyle: styles.fontStyle,
      lineHeight: styles.lineHeight,
      letterSpacing: styles.letterSpacing,
      textAlign: styles.textAlign,
      textIndent: styles.textIndent,
      textTransform: styles.textTransform,
      whiteSpace: control instanceof HTMLTextAreaElement ? "pre-wrap" : "pre",
      overflow: "hidden",
      pointerEvents: "none",
    });
  };
  updateLayout();
  const observer = new ResizeObserver(updateLayout);
  observer.observe(control);
  return () => observer.disconnect();
}

function renderDecoratedText(text, issues, selectIssue) {
  if (!issues.length) return text || "\u200b";
  const parts = [];
  let cursor = 0;
  for (const issue of issues) {
    if (issue.start > cursor) parts.push(text.slice(cursor, issue.start));
    parts.push(
      <span
        className="mistake-highlight"
        key={`${issue.start}-${issue.end}`}
        data-mistake="true"
        title={getIssueText(issue)}
        onMouseDown={(event) => selectIssue(event, issue)}
      >
        {text.slice(issue.start, issue.end)}
      </span>,
    );
    cursor = issue.end;
  }
  if (cursor < text.length) parts.push(text.slice(cursor));
  return parts;
}
