"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import type { ChatMessage } from "@/lib/types";
import { createClient } from "@/lib/supabase/client";

export function useChat() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [sessionLoading, setSessionLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const sessionCreated = useRef(false);

  const startNewSession = useCallback(async () => {
    setSessionLoading(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        setError("အကောင့်အချက်အလက် မရရှိပါ။ ပြန်လည်ဝင်ရောက်ပါ။");
        return;
      }

      const { data, error: sessionError } = await supabase
        .from("chat_sessions")
        .insert({
          user_id: user.id,
          title: "New conversation",
        })
        .select()
        .single();

      if (sessionError || !data) {
        throw new Error("စကားပြောခန်း စတင်၍မရပါ။");
      }

      if (data) {
        setSessionId(data.id);
        setMessages([]);
        setError(null);
      }
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "စကားပြောခန်း စတင်၍မရပါ။",
      );
    } finally {
      setSessionLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!sessionCreated.current) {
      sessionCreated.current = true;
      startNewSession();
    }
  }, [startNewSession]);

  const sendMessage = useCallback(
    async (message: string, lat?: number, lng?: number) => {
      const trimmedMessage = message.trim();
      if (!sessionId || !trimmedMessage || loading) return;

      const tempUserMsg: ChatMessage = {
        id: crypto.randomUUID(),
        session_id: sessionId,
        role: "user",
        content: trimmedMessage,
        metadata: { lat, lng },
        created_at: new Date().toISOString(),
      };

      setMessages((prev) => [...prev, tempUserMsg]);
      setLoading(true);
      setError(null);

      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: trimmedMessage,
            session_id: sessionId,
            lat,
            lng,
          }),
        });

        const data = (await res.json().catch(() => ({}))) as Record<
          string,
          unknown
        >;
        if (!res.ok) {
          const reason =
            (typeof data.reply === "string" && data.reply) ||
            (typeof data.error === "string" && data.error) ||
            "တောင်းဆိုမှု မအောင်မြင်ပါ။ ထပ်မံကြိုးစားပါ။";
          throw new Error(reason);
        }

        const reply = typeof data.reply === "string" ? data.reply : "";
        const rawComponents = Array.isArray(data.ui_components) ? data.ui_components : [];
        const places = Array.isArray(data.places) ? data.places : [];

        const components = rawComponents.length > 0
          ? rawComponents.map((c: Record<string, unknown>) => {
              const type = c.type || "text";
              const props = c.props && typeof c.props === "object" ? c.props : {};
              return { type, props };
            })
          : [{ type: "text" as const, props: { content: reply || "..." } }];

        const assistantMsg: ChatMessage = {
          id: crypto.randomUUID(),
          session_id: sessionId,
          role: "assistant",
          content: reply,
          metadata: { ui_components: components, places },
          created_at: new Date().toISOString(),
        };

        setMessages((prev) => [...prev, assistantMsg]);
        if (typeof data.session_id === "string") {
          setSessionId(data.session_id);
        }
      } catch (err) {
        const reason = err instanceof Error ? err.message : "တစ်ခုခုမှားယွင်းသွားပါသည်။";
        setError(reason);
        const errorMsg: ChatMessage = {
          id: crypto.randomUUID(),
          session_id: sessionId,
          role: "assistant",
          content: reason,
          metadata: {
            ui_components: [{ type: "text", props: { content: reason } }],
            error: true,
          },
          created_at: new Date().toISOString(),
        };
        setMessages((prev) => [...prev, errorMsg]);
      } finally {
        setLoading(false);
      }
    },
    [loading, sessionId]
  );

  return {
    messages,
    loading,
    sessionLoading,
    error,
    sessionId,
    sendMessage,
    startNewSession,
  };
}
