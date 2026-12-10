// @ts-nocheck
"use client";
import { useEffect, useRef, useState } from "react";
import { BOOKING_URL } from "../site";
import { captureInbound } from "./inbound";
import { useSpamTrap } from "../useSpamTrap";

// One booking form per page, so fixed ids are safe.
const idp = "av";

// The intake is emailed (api/advisory-intake) when the visitor asks for a
// time, then the booking button opens the Proton booking page in a new tab.
// Proton can't be embedded or prefilled and doesn't report bookings back, so
// the email is the only record of the intake and its campaign tags.
const PROBLEM_MAX = 2000;
const SHORT_MAX = 100;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const THANKS = "Thank you for your submission. We strive to respond to all inquiries within 1 business day.";

const AREAS = ["M&A", "Troubled program", "IT controls", "AI", "Something else"];

export function ConversationBooking() {
  const [fields, setFields] = useState({ name: "", email: "", organization: "", role: "", problem: "", area: "" });
  const [inbound, setInbound] = useState({});
  // True once the intake has been sent (or tried): the booking button shows.
  const [ready, setReady] = useState(false);
  // Whether the last send reached us: shows the thank-you or a fallback.
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  // The intake last emailed, so resubmitting only re-sends after a change.
  const lastSent = useRef("");
  const { trap, spamFields } = useSpamTrap();

  useEffect(() => {
    setInbound(captureInbound());
  }, []);

  const set = (key) => (e) => setFields((f) => ({ ...f, [key]: e.target.value }));
  // After a failed submit, flag each required field that is still empty.
  const invalid = (key) => (error && !fields[key].trim() ? { "aria-invalid": true, "aria-describedby": `${idp}-error` } : {});

  const emailOk = EMAIL_RE.test(fields.email.trim());
  const invalidEmail = error && !emailOk ? { "aria-invalid": true, "aria-describedby": `${idp}-error` } : {};

  const onSubmit = async (e) => {
    e.preventDefault();
    if (sending) return;
    const missing = !fields.name.trim() ? "name" : !emailOk ? "email" : !fields.problem.trim() ? "problem" : null;
    if (missing) {
      setError("Please add your name, your email, and a few words about the governance problem.");
      document.getElementById(`${idp}-${missing}`)?.focus();
      return;
    }
    setError("");

    // Email the full intake, then show the booking link. Only a validation
    // error stops here; if the email can't be sent, booking still goes ahead
    // and the panel says the details didn't reach us.
    const key = JSON.stringify(fields);
    // Unchanged since the last successful send: nothing new to email.
    if (key === lastSent.current) setSent(true);
    if (key !== lastSent.current) {
      setSending(true);
      try {
        const res = await fetch("/api/advisory-intake", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ ...fields, inbound, ...spamFields() }),
        });
        if (res.status === 400) {
          const data = await res.json().catch(() => ({}));
          setError(data.error || "Please check the form and try again.");
          return;
        }
        if (res.ok) lastSent.current = key;
        setSent(res.ok);
      } catch {
        // Network trouble: let them book anyway.
        setSent(false);
      } finally {
        setSending(false);
      }
    }
    setReady(true);
  };

  // Once the details reach us the form is replaced by the thank-you, so move
  // focus there; if they didn't, focus the booking link beside the form.
  useEffect(() => {
    if (!ready) return;
    document.getElementById(sent ? `${idp}-done` : `${idp}-book`)?.focus();
  }, [ready, sent]);

  const edit = () => {
    setReady(false);
    setSent(false);
    requestAnimationFrame(() => document.getElementById(`${idp}-name`)?.focus());
  };

  if (ready && sent) {
    return (
      <div className="av-card av-done" id={`${idp}-done`} role="status" aria-live="polite" tabIndex={-1}>
        <h2>Thank you</h2>
        <p className="av-cal-thanks">{THANKS}</p>
        <p>Next, choose a time on our booking page. It opens in a new tab and asks for your name and email once more.</p>
        <a id={`${idp}-book`} className="case-form-btn av-book-btn" href={BOOKING_URL} target="_blank" rel="noopener noreferrer">
          Choose a time<span className="sr-only"> (opens in a new tab)</span>
        </a>
        <p className="av-done-edit">
          <button type="button" className="av-link-btn" onClick={edit}>Change your details</button>
        </p>
      </div>
    );
  }

  return (
    <div className="av-book">
      <div className="av-card">
        <h2>Before we talk</h2>
        <p>A few details so the conversation starts in the right place. Then choose a time.</p>
        <form className="case-form av-form" onSubmit={onSubmit} noValidate>
          {trap}
          <div className="av-form-grid">
            <div>
              <label className="case-form-label" htmlFor={`${idp}-name`}>Name</label>
              <input id={`${idp}-name`} className="case-form-input" type="text" required aria-required="true" autoComplete="name" maxLength={SHORT_MAX} value={fields.name} onChange={set("name")} {...invalid("name")} />
            </div>
            <div>
              <label className="case-form-label" htmlFor={`${idp}-email`}>Email</label>
              <input id={`${idp}-email`} className="case-form-input" type="email" required aria-required="true" autoComplete="email" maxLength={254} value={fields.email} onChange={set("email")} {...invalidEmail} />
            </div>
            <div>
              <label className="case-form-label" htmlFor={`${idp}-org`}>Organization <span className="case-form-optional">(optional)</span></label>
              <input id={`${idp}-org`} className="case-form-input" type="text" autoComplete="organization" maxLength={SHORT_MAX} value={fields.organization} onChange={set("organization")} />
            </div>
            <div>
              <label className="case-form-label" htmlFor={`${idp}-role`}>Role <span className="case-form-optional">(optional)</span></label>
              <input id={`${idp}-role`} className="case-form-input" type="text" autoComplete="organization-title" maxLength={SHORT_MAX} value={fields.role} onChange={set("role")} />
            </div>
            <div>
              <label className="case-form-label" htmlFor={`${idp}-area`}>Area <span className="case-form-optional">(optional)</span></label>
              <select id={`${idp}-area`} className="case-form-input" value={fields.area} onChange={set("area")}>
                <option value="">Choose one</option>
                {AREAS.map((a) => <option key={a} value={a}>{a}</option>)}
              </select>
            </div>
          </div>

          <label className="case-form-label" htmlFor={`${idp}-problem`}>
            What&rsquo;s the governance problem? <span className="case-form-optional">({PROBLEM_MAX - fields.problem.length} characters left)</span>
          </label>
          <textarea id={`${idp}-problem`} className="case-form-textarea" rows={5} required aria-required="true" maxLength={PROBLEM_MAX} value={fields.problem} onChange={set("problem")} {...invalid("problem")} />

          <div id={`${idp}-error`} role="alert" aria-live="assertive" className="case-form-msg">{error}</div>

          <button type="submit" className="case-form-btn" disabled={sending} aria-busy={sending}>
            {sending ? "One moment…" : ready ? "Try again" : "Continue to choose a time"}
          </button>
        </form>
      </div>

      <div className="av-cal" id={`${idp}-cal`}>
        <p className="sr-only" role="status" aria-live="polite">
          {ready ? "We couldn't send your details. You can still choose a time on our booking page." : ""}
        </p>
        {ready ? (
          <div className="av-cal-ready">
            <h2>Choose a time</h2>
            <p className="av-cal-thanks">
              We couldn&rsquo;t send your details just now. You can still choose a time, or email{" "}
              <a href="mailto:hello@betransformidable.com">hello@betransformidable.com</a>.
            </p>
            <p>Pick a time on our booking page; it opens in a new tab and asks for your name and email once more.</p>
            <a id={`${idp}-book`} className="case-form-btn av-book-btn" href={BOOKING_URL} target="_blank" rel="noopener noreferrer">
              Choose a time<span className="sr-only"> (opens in a new tab)</span>
            </a>
          </div>
        ) : (
          <p className="av-cal-wait">Tell us a little about the problem, then choose a time on our booking page.</p>
        )}
      </div>
    </div>
  );
}
