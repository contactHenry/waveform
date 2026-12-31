import { Suspense } from "react";
import { FullPageSpinner } from "@/components/app/guard";
import { EditorPage } from "./editor-client";

export const metadata = { title: "Editor" };

export default function Page() {
  return <Suspense fallback={<FullPageSpinner />}><EditorPage /></Suspense>;
}
