import { Suspense } from "react";
import { SharePage } from "./share-client";
export const metadata = { title: "Listen · WaveForm" };
export default function Page() { return <Suspense><SharePage /></Suspense>; }
