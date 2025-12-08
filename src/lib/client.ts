import { treaty } from "@elysiajs/eden";
import type { App } from "../app/api/[[...slugs]]/route";

const origin =
  typeof window === "undefined"
    ? process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"
    : window.location.origin;

export const client = treaty<App>(origin).api;
