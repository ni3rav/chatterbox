"use client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { client } from "@/lib/client";
import { useMutation } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { useAlias } from "@/hooks/useAlias";
import { Suspense } from "react";

export default function Page() {
  return (
    <Suspense>
      <Home />
    </Suspense>
  );
}

function Home() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const alias = useAlias();

  const errorParam = searchParams.get("error");

  const errorMessages: Record<string, string> = {
    "room-not-found": "That room could not be found.",
    "room-full": "That room is full (limit reached).",
    "no-match": "Invalid room URL.",
    destroyed: "This room has been destroyed.",
    unauthorized: "You are not authorized to access that room.",
    expired: "This room has expired.",
  };

  const errorMessage =
    (errorParam && errorMessages[errorParam]) ||
    (errorParam
      ? `Something went wrong (${errorParam}). Please try again.`
      : null);

  const { mutate: createRoom } = useMutation({
    mutationFn: async () => {
      const res = await client.rooms.create.post();

      if (res.status === 200) {
        router.push(`/room/${res?.data?.roomId}`);
      }
    },
  });

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-10 sm:py-16">
      <div className="w-full max-w-md space-y-4 rounded-2xl border border-border/80 bg-card/70 p-6 shadow-lg backdrop-blur">
        <div className="space-y-1 text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            Chatterbox
          </p>
          <h1 className="text-2xl font-semibold text-foreground">Create a room</h1>
        </div>
        {errorMessage && (
          <div className="mb-3 rounded-lg border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {errorMessage}
          </div>
        )}
        <div className="space-y-5 rounded-xl border border-border bg-card/60 p-5 backdrop-blur-md">
          <div className="space-y-2">
            <Label htmlFor="identity" className="text-muted-foreground">
              Your Identity
            </Label>
            <Input
              value={alias}
              disabled
              id="identity"
              type="text"
              placeholder=""
              className="bg-background/60"
            />
          </div>
          <Button
            size="lg"
            className="w-full cursor-pointer uppercase tracking-[0.12em]"
            onClick={() => createRoom()}
          >
            Create secure room
          </Button>
        </div>
      </div>
    </main>
  );
}
