"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { isSttSupported, isTtsSupported, listen, speak, stopSpeaking } from "@/lib/speech";

const noop = () => () => {};

/**
 * Mikrofon ile metne çevirme.
 * const { listening, text, start, stop } = useSpeechToText({ onDone: (t) => setPrompt(t) })
 */
export function useSpeechToText({ lang, onDone }: { lang?: string; onDone?: (text: string) => void } = {}) {
  const supported = useSyncExternalStore(noop, isSttSupported, () => false);
  const [listening, setListening] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const stopRef = useRef<() => void>(() => {});
  const textRef = useRef("");
  const onDoneRef = useRef(onDone);
  useEffect(() => {
    onDoneRef.current = onDone;
  });

  const start = useCallback(() => {
    setError(null);
    setText("");
    textRef.current = "";
    setListening(true);
    stopRef.current = listen({
      lang,
      onText: (t) => {
        textRef.current = t;
        setText(t);
      },
      onEnd: () => {
        setListening(false);
        if (textRef.current) onDoneRef.current?.(textRef.current);
      },
      onError: (e) => {
        setError(e);
        setListening(false);
      },
    });
  }, [lang]);

  const stop = useCallback(() => stopRef.current(), []);
  useEffect(() => () => stopRef.current(), []);

  return { supported, listening, text, setText, error, start, stop };
}

/** Metni sesli okuma. const { speaking, say, cancel } = useTextToSpeech() */
export function useTextToSpeech(lang?: string) {
  const supported = useSyncExternalStore(noop, isTtsSupported, () => false);
  const [speaking, setSpeaking] = useState(false);

  const say = useCallback(
    async (text: string) => {
      setSpeaking(true);
      try {
        await speak(text, { lang });
      } finally {
        setSpeaking(false);
      }
    },
    [lang],
  );
  const cancel = useCallback(() => {
    stopSpeaking();
    setSpeaking(false);
  }, []);
  useEffect(() => () => stopSpeaking(), []);

  return { supported, speaking, say, cancel };
}
