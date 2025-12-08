"use client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { client } from "@/lib/client";
import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useAlias } from "@/hooks/useAlias";

export default function Home() {
  const router = useRouter();
  const alias = useAlias();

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
