"use client";

import { useI18n, type Language } from "@/i18n/i18n";
import { Button } from "@/components/ui/button";
import { Globe } from "lucide-react";

const langLabels: Record<Language, string> = {
  "zh-CN": "中",
  "en-US": "EN",
};

const nextLang: Record<Language, Language> = {
  "zh-CN": "en-US",
  "en-US": "zh-CN",
};

export default function LanguageSwitcher() {
  const { language, setLanguage } = useI18n();

  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={() => setLanguage(nextLang[language])}
      className="gap-1.5 text-xs font-medium"
      title={language === "zh-CN" ? "Switch to English" : "切换到中文"}
    >
      <Globe className="h-3.5 w-3.5" />
      {langLabels[language]}
    </Button>
  );
}
