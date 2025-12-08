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
    <main className="flex min-h-screen flex-col items-center justify-center p-4 bg-background">
      <div className="w-full max-w-md">
        {errorMessage && (
          <div className="mb-3 rounded-lg border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {errorMessage}
          </div>
        )}
        <div className="border border-border bg-card/50 p-6 rounded-lg backdrop-blur-md">
          <div className="space-y-5">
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
              />
            </div>
            <Button
              size="lg"
              className="w-full cursor-pointer"
              onClick={() => createRoom()}
            >
              CREATE SECURE ROOM
            </Button>
          </div>
        </div>
      </div>
    </main>
  );
}
