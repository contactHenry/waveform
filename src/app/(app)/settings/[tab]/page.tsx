import { SettingsPage } from "./settings-client";

export const dynamicParams = false;
export function generateStaticParams() {
  return ["profile", "billing", "notifications", "accounts"].map((tab) => ({ tab }));
}

export default function Page() { return <SettingsPage />; }
