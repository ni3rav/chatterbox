"use client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { client } from "@/lib/client";
import { useMutation } from "@tanstack/react-query";
import { nanoid } from "nanoid";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export default function Home() {
  const ALPHABET_LIST = [
    "Alpha",
    "Bravo",
    "Charlie",
    "Delta",
    "Echo",
    "Foxtrot",
    "Golf",
    "Hotel",
    "India",
    "Juliett",
    "Kilo",
    "Lima",
    "Mike",
    "November",
    "Oscar",
    "Papa",
    "Quebec",
    "Romeo",
    "Sierra",
    "Tango",
    "Uniform",
    "Victor",
    "Whiskey",
    "Xray",
    "Yankee",
    "Zulu",
  ];

  const STORAGE_KEY = "chatter-box-key";

  const generateAlias = () => {
    const alias =
      ALPHABET_LIST[Math.floor(Math.random() * ALPHABET_LIST.length)];
    return `${alias}-${nanoid(5)}`.toLowerCase();
  };

  const router = useRouter();

  const [alias, setAlias] = useState("");

  useEffect(() => {
    const main = () => {
      const storedAlias = localStorage.getItem(STORAGE_KEY);

      if (storedAlias) {
        setAlias(storedAlias);
        return;
      }

      const generatedAlias = generateAlias();
      localStorage.setItem(STORAGE_KEY, generatedAlias);
      setAlias(generatedAlias);
    };

    main();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
