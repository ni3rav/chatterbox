"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAlias } from "@/hooks/useAlias";
import { client } from "@/lib/client";
import type { Message } from "@/lib/realtime";
import { useRealtime } from "@/lib/realtime-client";
import { cn } from "@/lib/utils";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Hourglass, Trash2 } from "lucide-react";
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
  const alias = useAlias();
  const inputRef = useRef<HTMLInputElement>(null);

  const router = useRouter();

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
  });

  const { data: messages = [], refetch: refetchMessages } = useQuery<Message[]>(
    {
      queryKey: ["messages", roomId],
      queryFn: async () => {
        const res = await client.messages.get({ query: { roomId } });
        return res.data as Message[];
      },
      initialData: [],
    }
  );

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
  };

  return (
    <main className="flex flex-col h-screen max-h-screen overflow-hidden bg-background">
      <div className="w-full max-w-7xl mx-auto flex flex-col h-full">
        <header className="border-b border-border bg-background">
          <div className="px-8 py-4 flex items-center justify-between">
            <div className="flex flex-col gap-1.5">
              <span className="text-xs uppercase text-muted-foreground font-medium tracking-wider">
                ROOM ID
              </span>
              <div className="flex items-center gap-3">
                <span className="text-base font-mono text-chart-4 font-medium">
                  {roomId}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleCopy}
                  className="h-7 px-2 text-xs uppercase bg-secondary text-secondary-foreground hover:bg-secondary/80"
                >
                  COPY
                </Button>
              </div>
            </div>

            <div className="flex flex-col gap-1.5 items-center">
              <div className="flex items-center gap-2">
                <Hourglass className="size-3.5 text-muted-foreground" />
                <span className="text-xs uppercase text-muted-foreground font-medium tracking-wider">
                  SELF-DESTRUCT
                </span>
              </div>
              <span
                className={cn(
                  "text-base font-mono font-medium transition-colors",
                  getTimerColor()
                )}
              >
                {formatRemainingTime(timeRemaining)}
              </span>
            </div>

            <Button
              variant="destructive"
              size="sm"
              className="gap-2 uppercase text-xs font-medium hover:bg-destructive/90"
              disabled={isDestroying}
              onClick={() => destroyRoom()}
            >
              <Trash2 className="size-3.5" />
              {isDestroying ? "DESTROYING..." : "DESTROY NOW"}
            </Button>
          </div>
        </header>

        <div className="flex-1 bg-background overflow-hidden px-8 py-6">
          <div className="h-full overflow-y-auto space-y-4 pr-2">
            {messages && messages.length > 0 ? (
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
                        "max-w-xl rounded-lg border border-border px-3 py-2 shadow-sm",
                        isSelf
                          ? "bg-primary text-primary-foreground"
                          : "bg-card text-card-foreground"
                      )}
                    >
                      <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground/80">
                        <span>{msg.sender}</span>
                        <span className="text-[10px]">
                          {formatMessageTime(msg.timestamp)}
                        </span>
                      </div>
                      <p className="mt-1 whitespace-pre-line text-sm leading-relaxed">
                        {msg.text}
                      </p>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="h-full flex items-center justify-center text-sm text-muted-foreground">
                No messages yet
              </div>
            )}
          </div>
        </div>

        <div className="border-t border-border bg-background px-8 py-4">
          <div className="flex items-center gap-3">
            <Input
              ref={inputRef}
              type="text"
              placeholder="Type message..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="flex-1 placeholder:text-chart-4 bg-transparent border-input"
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  sendMessage({ text: message });
                  inputRef.current?.focus();
                }
              }}
            />
            <Button
              variant="default"
              size="sm"
              className="uppercase text-xs font-medium"
              onClick={() => {
                sendMessage({ text: message });
                inputRef.current?.focus();
              }}
              disabled={!message.trim() || isPending}
            >
              SEND
            </Button>
          </div>
        </div>
      </div>
    </main>
  );
}

export default Page;
