"use client";

import AppLayout from "@/components/app-layout";
import { useI18n } from "@/i18n/i18n";

export default function Home() {
  const { t } = useI18n();

  return (
    <AppLayout>
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center">
        <h1 className="text-4xl font-bold mb-4">{t("home.title")}</h1>
        <p className="text-muted-foreground max-w-xl mb-8">
          {t("home.description")}
        </p>
        <div className="grid grid-cols-2 gap-4 max-w-lg w-full">
          <a
            href="/models"
            className="p-6 rounded-xl border border-border hover:border-primary transition-colors text-left"
          >
            <h3 className="font-semibold mb-2">{t("home.models")}</h3>
            <p className="text-sm text-muted-foreground">
              {t("home.models.desc")}
            </p>
          </a>
          <a
            href="/builder"
            className="p-6 rounded-xl border border-border hover:border-primary transition-colors text-left"
          >
            <h3 className="font-semibold mb-2">{t("home.builder")}</h3>
            <p className="text-sm text-muted-foreground">
              {t("home.builder.desc")}
            </p>
          </a>
          <a
            href="/execution"
            className="p-6 rounded-xl border border-border hover:border-primary transition-colors text-left"
          >
            <h3 className="font-semibold mb-2">{t("home.execution")}</h3>
            <p className="text-sm text-muted-foreground">
              {t("home.execution.desc")}
            </p>
          </a>
          <a
            href="/results"
            className="p-6 rounded-xl border border-border hover:border-primary transition-colors text-left"
          >
            <h3 className="font-semibold mb-2">{t("home.results")}</h3>
            <p className="text-sm text-muted-foreground">
              {t("home.results.desc")}
            </p>
          </a>
        </div>
      </div>
    </AppLayout>
  );
}
