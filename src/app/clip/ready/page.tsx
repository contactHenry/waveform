import { Suspense } from "react";
import { ReadyPage } from "./ready-client";
export const metadata = { title: "Your clips are ready · WaveForm" };
export default function Page() { return <Suspense><ReadyPage /></Suspense>; }
