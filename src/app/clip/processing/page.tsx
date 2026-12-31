import { Suspense } from "react";
import { ProcessingPage } from "./processing-client";
export const metadata = { title: "Getting your episode ready · WaveForm" };
export default function Page() { return <Suspense><ProcessingPage /></Suspense>; }
