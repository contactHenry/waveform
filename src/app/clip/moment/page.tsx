import { Suspense } from "react";
import { MomentPage } from "./moment-client";
export const metadata = { title: "Pick your moment · WaveForm" };
export default function Page() { return <Suspense><MomentPage /></Suspense>; }
