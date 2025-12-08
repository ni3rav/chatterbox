"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useParams } from "next/navigation";
import { Hourglass, Trash2 } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { useAlias } from "@/hooks/useAlias";
import { useMutation } from "@tanstack/react-query";
import { client } from "@/lib/client";

function formatRemainingTime(seconds: number | null): string {
  if (seconds === null) return "0:00";
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

function Page() {
  const params = useParams();
  const roomId = params.roomId as string;
  const [timeRemaining, setTimeRemaining] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const alias = useAlias();
  const inputRef = useRef<HTMLInputElement>(null);

  const { mutate: sendMessage, isPending } = useMutation({
    mutationFn: async ({ text }: { text: string }) => {
      await client.messages.post(
        { sender: alias, text },
        { query: { roomId } }
      );
    },
  });

  useEffect(() => {
    const interval = setInterval(() => {
      setTimeRemaining((prev) => {
        if (prev === null || prev <= 0) {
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
    navigator.clipboard.writeText(roomId);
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
            >
              <Trash2 className="size-3.5" />
              DESTROY NOW
            </Button>
          </div>
        </header>

        <div className="flex-1 bg-background overflow-hidden" />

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
