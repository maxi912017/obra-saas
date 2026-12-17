import { useEffect, useState } from "react";
import { APP_SLUG } from "./cloud-sync";
import { getSupabaseClient } from "./supabase";

export interface LivePlan {
  id: string;
  label: string;
  priceArs: number;
  days: number;
  badge?: string;
}

export interface LiveAppPricing {
  trialDays: number;
  watermarkOnTrial: boolean;
  plans: LivePlan[];
}

const DEFAULT_PRICING: LiveAppPricing = {
  trialDays: 3,
  watermarkOnTrial: false,
  plans: [
    { id: "mensual_30", label: "Pase 30 días", priceArs: 40000, days: 30, badge: "Más elegido" },
    { id: "trimestral_90", label: "Pack 90 días", priceArs: 96000, days: 90, badge: "Ahorrás 20%" },
  ],
};

export function getCachedWatermarkOnTrial(): boolean {
  return cachedPricing?.watermarkOnTrial ?? false;
}

let cachedPricing: LiveAppPricing | null = null;

export function formatArsPrice(amount: number): string {
  return new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0,
  }).format(amount);
}

/**
 * Lee los planes y días de demo gratis en vivo desde `public.apps_catalog`.
 * Cualquier cambio en `/admin` se refleja automáticamente acá sin recompilar.
 */
export function useLiveAppPricing(): LiveAppPricing {
  const [pricing, setPricing] = useState<LiveAppPricing>(cachedPricing ?? DEFAULT_PRICING);

  useEffect(() => {
    const sb = getSupabaseClient();
    if (!sb) return;
    let alive = true;
    void sb
      .from("apps_catalog")
      .select("trial_days, plans")
      .eq("slug", APP_SLUG)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!alive || error || !data) return;
        const rawPlans = Array.isArray(data.plans) ? data.plans : [];
        const plans: LivePlan[] = rawPlans
          .filter((p): p is Record<string, unknown> => Boolean(p && typeof p === "object"))
          .map((p) => ({
            id: String(p["id"] ?? ""),
            label: String(p["label"] ?? ""),
            priceArs: Number(p["priceArs"] ?? 0),
            days: Number(p["days"] ?? 30),
            ...(typeof p["badge"] === "string" && p["badge"].trim()
              ? { badge: p["badge"].trim() }
              : {}),
          }))
          .filter((p) => p.id && p.label && Number.isFinite(p.priceArs) && p.priceArs > 0);
        const next: LiveAppPricing = {
          trialDays: Math.max(0, Number(data.trial_days ?? 3)),
          watermarkOnTrial: Boolean((data as Record<string, unknown>)["watermark_on_trial"] ?? false),
          plans: plans.length > 0 ? plans : DEFAULT_PRICING.plans,
        };
        cachedPricing = next;
        setPricing(next);
      });
    return () => {
      alive = false;
    };
  }, []);

  return pricing;
}
