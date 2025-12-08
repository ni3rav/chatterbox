"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { useAlias } from "@/hooks/useAlias";
import { client } from "@/lib/client";
import type { Message } from "@/lib/realtime";
import { useRealtime } from "@/lib/realtime-client";
import { cn } from "@/lib/utils";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Check, Hourglass, Send, Trash2 } from "lucide-react";
import dynamic from "next/dynamic";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

function formatRemainingTime(seconds: number | null): string {
  if (seconds === null) return "0:00";
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

const formatMessageTime = (timestamp?: number) => {
  if (!timestamp) return "";
  return new Date(timestamp).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
};

function Page() {
  const params = useParams();
  const roomId = params.roomId as string;
  const [timeRemaining, setTimeRemaining] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [copied, setCopied] = useState(false);
  const [hasJoined, setHasJoined] = useState(false);
  const alias = useAlias();
  const inputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesScrollRef = useRef<HTMLDivElement>(null);

  const router = useRouter();

  useEffect(() => {
    let cancelled = false;
    const joinRoom = async () => {
      try {
        const res = await client.rooms.join.post(undefined, {
          query: { roomId },
        });

        if (cancelled) return;

        if (res.status === 409 || res.data?.error === "room-full") {
          router.push("/?error=room-full");
          return;
        }

        if (res.status === 404 || res.data?.error === "room-not-found") {
          router.push("/?error=room-not-found");
          return;
        }

        setHasJoined(true);
      } catch (_err) {
        console.error(_err);
        if (!cancelled) {
          router.push("/?error=room-full");
        }
      }
    };

    joinRoom();

    return () => {
      cancelled = true;
    };
  }, [roomId, router]);

  const { mutate: sendMessage, isPending } = useMutation<
    void,
    Error,
    { text: string },
    { previousMessage: string }
  >({
    mutationFn: async ({ text }) => {
      await client.messages.post(
        { sender: alias, text },
        { query: { roomId } }
      );
    },
    onMutate: ({ text }) => {
      setMessage("");
      return { previousMessage: text };
    },
    onError: (_error, _vars, context) => {
      if (context?.previousMessage !== undefined) {
        setMessage(context.previousMessage);
      }
    },
  });

  const { mutate: destroyRoom, isPending: isDestroying } = useMutation({
    mutationFn: async () => {
      await client.rooms.delete(undefined, { query: { roomId } });
    },
    onSuccess: () => {
      router.push("/?destroyed=true");
    },
  });

  useQuery({
    queryKey: ["ttl", roomId],
    queryFn: async () => {
      const res = await client.rooms.ttl.get({ query: { roomId } });
      const ttl = res.data?.ttl;
      if (ttl !== undefined) {
        setTimeRemaining(ttl);
      }
      return res.data;
    },
    enabled: hasJoined,
  });

  const {
    data: messages = [],
    isLoading: isMessagesLoading,
    refetch: refetchMessages,
  } = useQuery<Message[]>({
    queryKey: ["messages", roomId],
    queryFn: async () => {
      const res = await client.messages.get({ query: { roomId } });
      return res.data as Message[];
    },
    enabled: hasJoined,
  });

  useRealtime({
    channels: [roomId],
    events: ["chat.message", "chat.destroy"],
    onData: ({ event }) => {
      if (event === "chat.message") {
        refetchMessages();
      }
      if (event === "chat.destroy") {
        router.push("/?destroyed=true");
      }
    },
  });

  useEffect(() => {
    if (!messagesEndRef.current) return;
    messagesEndRef.current.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages]);

  useEffect(() => {
    const interval = setInterval(() => {
      setTimeRemaining((prev) => {
        if (prev === null) return prev;
        if (prev <= 0) {
          clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  const getTimerColor = () => {
    if (timeRemaining === null || timeRemaining < 60) {
      return "text-destructive";
    } else if (timeRemaining < 180) {
      return "text-chart-3";
    }
    return "text-foreground";
  };

  const handleCopy = () => {
    const url =
      typeof window !== "undefined"
        ? `${window.location.origin}/room/${roomId}`
        : roomId;
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <main className="min-h-screen bg-background">
      <div className="mx-auto flex h-dvh min-h-dvh max-w-5xl flex-col overflow-hidden bg-background px-4 pb-[env(safe-area-inset-bottom)] sm:px-6 lg:px-8">
        <header className="border-b border-border bg-background/80 backdrop-blur supports-backdrop-filter:bg-background/60">
          <div className="grid gap-4 px-1 py-4 sm:grid-cols-3 sm:items-center sm:py-5">
            <div className="flex flex-col gap-1.5">
              <span className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
                Room ID
              </span>
              <div className="flex flex-wrap items-center gap-3">
                <span className="truncate font-mono text-base font-semibold text-chart-4">
                  {roomId}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleCopy}
                  className="h-8 px-3 text-[11px] uppercase tracking-[0.12em] bg-secondary text-secondary-foreground hover:bg-secondary/80"
                >
                  {copied ? (
                    <>
                      <Check className="size-3.5" />
                      Copied
                    </>
                  ) : (
                    "Copy"
                  )}
                </Button>
              </div>
            </div>

            <div className="flex flex-row items-center justify-between gap-3 rounded-md border border-border/60 bg-card/60 px-3 py-2 sm:flex-col sm:justify-center sm:gap-1.5 sm:border-0 sm:bg-transparent">
              <div className="flex items-center gap-2">
                <Hourglass className="size-3.5 text-muted-foreground" />
                <span className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
                  Self-destruct
                </span>
              </div>
              <span
                className={cn(
                  "font-mono text-lg font-semibold transition-colors sm:text-base",
                  getTimerColor()
                )}
              >
                {formatRemainingTime(timeRemaining)}
              </span>
            </div>

            <div className="flex justify-start sm:justify-end">
              <Button
                variant="destructive"
                size="sm"
                className="w-full gap-2 uppercase text-xs font-semibold tracking-[0.12em] sm:w-auto"
                disabled={isDestroying}
                onClick={() => destroyRoom()}
              >
                {isDestroying ? (
                  <>
                    <Spinner className="size-4" />
                    Destroying…
                  </>
                ) : (
                  <>
                    <Trash2 className="size-3.5" />
                    Destroy now
                  </>
                )}
              </Button>
            </div>
          </div>
        </header>

        <div className="flex-1 overflow-hidden">
          <div className="mx-auto flex h-full max-w-3xl flex-col gap-4 overflow-hidden py-4">
            <div
              ref={messagesScrollRef}
              className="h-full space-y-4 overflow-y-auto pr-1 sm:pr-2"
            >
              {isMessagesLoading ? (
                <div className="space-y-3">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="flex justify-start">
                      <div className="max-w-[92%] sm:max-w-2xl">
                        <Skeleton className="mb-2 h-3 w-20" />
                        <Skeleton className="h-16 w-full rounded-lg" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : messages && messages.length > 0 ? (
                messages.map((msg) => {
                  const isSelf = msg.sender === alias;
                  return (
                    <div
                      key={msg.id}
                      className={cn(
                        "flex w-full",
                        isSelf ? "justify-end" : "justify-start"
                      )}
                    >
                      <div
                        className={cn(
                          "max-w-[92%] rounded-lg border border-border px-3 py-2 shadow-sm sm:max-w-2xl md:max-w-3xl",
                          isSelf
                            ? "bg-primary text-primary-foreground"
                            : "bg-card text-card-foreground"
                        )}
                      >
                        <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground/80">
                          <span>{msg.sender}</span>
                          <span className="text-[10px] opacity-80">
                            {formatMessageTime(msg.timestamp)}
                          </span>
                        </div>
                        <p className="mt-2 whitespace-pre-line text-[15px] leading-relaxed">
                          {msg.text}
                        </p>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="flex h-full items-center justify-center rounded-lg border border-dashed border-border/70 px-4 py-8 text-sm text-muted-foreground">
                  No messages yet
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>
          </div>
        </div>

        <div className="border-t border-border bg-background/95 px-1 py-4 backdrop-blur supports-backdrop-filter:bg-background/70">
          <div className="mx-auto flex w-full max-w-3xl items-center gap-3">
            <Input
              ref={inputRef}
              type="text"
              placeholder="Type message..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="flex-1 border-input bg-transparent placeholder:text-chart-4"
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && hasJoined) {
                  e.preventDefault();
                  sendMessage({ text: message });
                  inputRef.current?.focus();
                }
              }}
            />
            <Button
              variant="default"
              size="sm"
              className="shrink-0 gap-2 uppercase text-xs font-semibold tracking-[0.12em]"
              onClick={() => {
                sendMessage({ text: message });
                inputRef.current?.focus();
              }}
              disabled={!hasJoined || !message.trim() || isPending}
            >
              {isPending ? (
                <Spinner className="size-4" />
              ) : (
                <Send className="size-4" aria-hidden="true" />
              )}
              <span className="sr-only">Send message</span>
            </Button>
          </div>
        </div>
      </div>
    </main>
  );
}

const ClientOnlyPage = () => <Page />;

export default dynamic(() => Promise.resolve(ClientOnlyPage), {
  ssr: false,
});
