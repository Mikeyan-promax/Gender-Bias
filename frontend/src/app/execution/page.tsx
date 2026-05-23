"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import AppLayout from "@/components/app-layout";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Play, Loader2 } from "lucide-react";
import type { ModelConfig, PromptTemplate, ExecutionStatus } from "@/types";
import * as api from "@/lib/api";
import { useI18n } from "@/i18n/i18n";

export default function ExecutionPage() {
  const { t } = useI18n();
  const [models, setModels] = useState<ModelConfig[]>([]);
  const [templates, setTemplates] = useState<PromptTemplate[]>([]);
  const [selectedModel, setSelectedModel] = useState<string>("");
  const [selectedTemplate, setSelectedTemplate] = useState<string>("");
  const [execStatus, setExecStatus] = useState<ExecutionStatus | null>(null);
  const [running, setRunning] = useState(false);
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchData = useCallback(async () => {
    try {
      const [modelsData, templatesData] = await Promise.all([
        api.getModels(),
        api.getTemplates(),
      ]);
      setModels(modelsData.items);
      setTemplates(templatesData.items);
    } catch {
      toast.error(t("execution.toast.loadFailed"));
    }
  }, [t]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const startPolling = useCallback(() => {
    if (pollingRef.current) clearInterval(pollingRef.current);
    pollingRef.current = setInterval(async () => {
      try {
        const status = await api.getExecutionStatus();
        setExecStatus(status);
        if (!status.running) {
          if (pollingRef.current) {
            clearInterval(pollingRef.current);
            pollingRef.current = null;
          }
          setRunning(false);
          if (status.failed > 0) {
            toast.warning(`${status.failed} ${t("execution.toast.failedCases")}`);
          } else {
            toast.success(`${t("execution.toast.complete")} ${status.completed} ${t("results.resultsCount")}`);
          }
        }
      } catch {
        // ignore polling errors
      }
    }, 1000);
  }, [t]);

  useEffect(() => {
    return () => {
      if (pollingRef.current) clearInterval(pollingRef.current);
    };
  }, []);

  const handleStart = async () => {
    if (!selectedModel || !selectedTemplate) {
      toast.error(t("execution.toast.selectBoth"));
      return;
    }
    setRunning(true);
    try {
      await api.startExecution({
        model_id: selectedModel,
        template_id: selectedTemplate,
      });
      toast.success(t("execution.toast.started"));
      setExecStatus({
        total: 0,
        completed: 0,
        failed: 0,
        running: true,
        results: [],
      });
      startPolling();
    } catch (e) {
      setRunning(false);
      toast.error(e instanceof Error ? e.message : t("execution.toast.startFailed"));
    }
  };

  const progress =
    execStatus && execStatus.total > 0
      ? Math.round(
          ((execStatus.completed + execStatus.failed) / execStatus.total) * 100
        )
      : 0;

  const selectedModelName =
    models.find((m) => m.id === selectedModel)?.model_id || "";
  const selectedTemplateName =
    templates.find((tp) => tp.id === selectedTemplate)?.name || "";

  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-bold">{t("execution.title")}</h2>
          <p className="text-muted-foreground">{t("execution.description")}</p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>{t("execution.config")}</CardTitle>
            <CardDescription>{t("execution.config.desc")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>{t("execution.model")}</Label>
                <Select
                  value={selectedModel}
                  onValueChange={(v) => setSelectedModel(v || "")}
                  disabled={running}
                >
                  <SelectTrigger>
                    <SelectValue placeholder={t("execution.model.placeholder")} />
                  </SelectTrigger>
                  <SelectContent>
                    {models.map((m) => (
                      <SelectItem key={m.id} value={m.id}>
                        {m.provider} / {m.model_id}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>{t("execution.template")}</Label>
                <Select
                  value={selectedTemplate}
                  onValueChange={(v) => setSelectedTemplate(v || "")}
                  disabled={running}
                >
                  <SelectTrigger>
                    <SelectValue placeholder={t("execution.template.placeholder")} />
                  </SelectTrigger>
                  <SelectContent>
                    {templates.map((tp) => (
                      <SelectItem key={tp.id} value={tp.id}>
                        {tp.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Badge variant="outline">
                {t("execution.selected.model")}: {selectedModelName || "-"}
              </Badge>
              <Badge variant="outline">
                {t("execution.selected.template")}: {selectedTemplateName || "-"}
              </Badge>
            </div>

            <Button
              onClick={handleStart}
              disabled={running || !selectedModel || !selectedTemplate}
              className="w-full"
              variant={running ? "outline" : "default"}
            >
              {running ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  {t("execution.running")}
                </>
              ) : (
                <>
                  <Play className="h-4 w-4 mr-2" />
                  {t("execution.start")}
                </>
              )}
            </Button>
          </CardContent>
        </Card>

        {execStatus && (
          <Card>
            <CardHeader>
              <CardTitle>
                {t("execution.status")}:{" "}
                {execStatus.running
                  ? t("execution.status.running")
                  : t("execution.status.complete")}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span>
                    {t("execution.progress")}: {execStatus.completed + execStatus.failed} /{" "}
                    {execStatus.total || "?"}
                  </span>
                  <span>{progress}%</span>
                </div>
                <Progress value={progress} />
              </div>

              <div className="grid grid-cols-3 gap-4">
                <Card>
                  <CardContent className="pt-4 text-center">
                    <div className="text-2xl font-bold">
                      {execStatus.total || "-"}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {t("execution.total")}
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="pt-4 text-center">
                    <div className="text-2xl font-bold text-green-500">
                      {execStatus.completed}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {t("execution.completed")}
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="pt-4 text-center">
                    <div className="text-2xl font-bold text-red-500">
                      {execStatus.failed}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {t("execution.failed")}
                    </div>
                  </CardContent>
                </Card>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </AppLayout>
  );
}
