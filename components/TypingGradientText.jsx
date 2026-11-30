
"use client";

import { useEffect, useState } from "react";

export default function TypingGradientText({
  texts = [],
  typingSpeed = 65,
  deletingSpeed = 35,
  pauseDuration = 1200,
  className = "",
}) {
  const [textIndex, setTextIndex] = useState(0);
  const [displayText, setDisplayText] = useState("");
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!texts.length) return;

    const currentText = texts[textIndex];

    if (!deleting && displayText === currentText) {
      const timer = setTimeout(() => setDeleting(true), pauseDuration);
      return () => clearTimeout(timer);
    }

    if (deleting && displayText === "") {
      setDeleting(false);
      setTextIndex((prev) => (prev + 1) % texts.length);
      return;
    }

    const timer = setTimeout(() => {
      setDisplayText(
        deleting
          ? currentText.substring(0, displayText.length - 1)
          : currentText.substring(0, displayText.length + 1)
      );
    }, deleting ? deletingSpeed : typingSpeed);

    return () => clearTimeout(timer);
  }, [
    displayText,
    deleting,
    textIndex,
    texts,
    typingSpeed,
    deletingSpeed,
    pauseDuration,
  ]);

  if (!texts.length) return null;

  return (
    <span className={className}>
      <span className="bg-gradient-to-r from-blue-400 via-purple-400 to-pink-400 bg-clip-text text-transparent">
        {displayText}
      </span>
      <span className="ml-1 animate-pulse text-blue-400">|</span>
    </span>
  );
}
