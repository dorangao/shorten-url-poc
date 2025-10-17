"use client";

import { useState, type FormEvent } from "react";

import styles from "./page.module.css";

const benefits = [
  {
    title: "Space saving",
    description:
      "Short links leave more room for messaging on platforms with strict limits such as SMS or social posts.",
  },
  {
    title: "Click tracking",
    description:
      "Each shortened link can capture hit counts, letting you measure campaign performance without heavy analytics tooling.",
  },
  {
    title: "Shareable & trustworthy",
    description:
      "Readable slugs look professional in emails, print collateral, and presentations—making links easier to remember.",
  },
];

const scenarios = [
  {
    title: "Social media posts",
    description:
      "Keep your threads tidy and invite more clicks with concise URLs that fit within the character limit.",
  },
  {
    title: "Email campaigns",
    description:
      "Track which calls-to-action land with your audience by embedding short links that you own.",
  },
  {
    title: "Team knowledge sharing",
    description:
      "Create memorable shortcuts to internal tools or documents so teammates can recall them instantly.",
  },
];

export default function Home() {
  const [longUrl, setLongUrl] = useState("");
  const [shortUrl, setShortUrl] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [copyFeedback, setCopyFeedback] = useState("");

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSubmitting(true);
    setError("");
    setShortUrl(null);
    setCopyFeedback("");

    try {
      const response = await fetch("/api/shorten", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: longUrl }),
      });

      const data: unknown = await response.json();

      if (!response.ok) {
        const message =
          (data as { error?: string })?.error ??
          "We could not shorten that URL. Please try again.";
        throw new Error(message);
      }

      const nextShortUrl = (data as { shortUrl?: string })?.shortUrl;
      if (!nextShortUrl) {
        throw new Error("Unexpected response from the server.");
      }

      setShortUrl(nextShortUrl);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "We could not shorten that URL. Please try again.";
      setError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopy = async () => {
    if (!shortUrl) {
      return;
    }

    if (typeof navigator === "undefined" || !navigator.clipboard) {
      setCopyFeedback("Copy is unavailable in this browser.");
      return;
    }

    try {
      await navigator.clipboard.writeText(shortUrl);
      setCopyFeedback("Copied to clipboard!");
    } catch {
      setCopyFeedback("Copy failed—try manually selecting the link.");
    }

    setTimeout(() => setCopyFeedback(""), 2200);
  };

  return (
    <main className={styles.page}>
      <section className={styles.card}>
        <h1 className={styles.headline}>
          How to Build a Shortened URL Service from Scratch Using Docker and
          Next.js with TypeScript
        </h1>
        <p className={styles.lead}>
          Spin up Redis in Docker, scaffold a typed Next.js app, and wire
          everything together with a tiny API to transform long links into
          memorable slugs. Use this proof of concept as a launchpad for richer
          analytics, custom domains, and more.
        </p>

        <form className={styles.form} onSubmit={handleSubmit}>
          <div className={styles.inputRow}>
            <input
              className={styles.input}
              type="url"
              placeholder="https://example.com/very/long/path?with=params"
              value={longUrl}
              onChange={(event) => setLongUrl(event.target.value)}
              required
            />
            <button
              className={styles.button}
              type="submit"
              disabled={isSubmitting}
            >
              {isSubmitting ? "Shortening…" : "Shorten URL"}
            </button>
          </div>
          <p className={styles.helper}>
            Paste any absolute HTTP(S) link. The backend stores the mapping in
            Redis and returns a reusable short code.
          </p>
        </form>

        {shortUrl && (
          <div className={`${styles.status} ${styles.statusSuccess}`}>
            <div className={styles.resultRow}>
              <span>Your new short link:</span>
              <a
                className={styles.resultLink}
                href={shortUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                {shortUrl}
              </a>
              <button
                type="button"
                className={styles.copyButton}
                onClick={handleCopy}
              >
                Copy
              </button>
            </div>
            {copyFeedback && <p className={styles.helper}>{copyFeedback}</p>}
          </div>
        )}

        {error && (
          <div className={`${styles.status} ${styles.statusError}`}>
            {error}
          </div>
        )}

        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>Why shorten URLs?</h2>
          <div className={styles.list}>
            {benefits.map((benefit) => (
              <article key={benefit.title} className={styles.listItem}>
                <h3 className={styles.listHeading}>{benefit.title}</h3>
                <p className={styles.listDescription}>{benefit.description}</p>
              </article>
            ))}
          </div>
        </section>

        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>Where this shines</h2>
          <div className={styles.list}>
            {scenarios.map((scenario) => (
              <article key={scenario.title} className={styles.listItem}>
                <h3 className={styles.listHeading}>{scenario.title}</h3>
                <p className={styles.listDescription}>{scenario.description}</p>
              </article>
            ))}
          </div>
        </section>

        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>Build it yourself</h2>
          <ol className={styles.steps}>
            <li>Run Redis locally with Docker using the provided Dockerfile.</li>
            <li>Use the Redis client to store short code mappings.</li>
            <li>
              Extend the API route or redirect handler to track clicks, add auth,
              or connect a custom domain.
            </li>
          </ol>
        </section>
      </section>
    </main>
  );
}
