/** The account's subscription. Free accounts and trials keep the watermark; only an active paid plan removes it. */
export type PlanId = "free" | "creator" | "studio";
export interface Plan {
  id: PlanId;
  /** "trialing" while a paid plan is on its free trial; "active" once it is paid (or for Free). */
  status: "active" | "trialing";
  trialEndsAt?: number;
}

export const FREE_PLAN: Plan = { id: "free", status: "active" };
export const PLAN_NAME: Record<PlanId, string> = { free: "Free", creator: "Creator", studio: "Studio" };

export const isPaid = (p: Plan) => p.id !== "free" && p.status === "active";
export const watermarkRequired = (p: Plan) => !isPaid(p);
