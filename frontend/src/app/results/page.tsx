"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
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
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import {
  Download,
  Eye,
  FileJson,
  FileSpreadsheet,
  ChevronDown,
  ChevronRight,
  CheckCircle,
  Layers,
  Square,
  CheckSquare,
} from "lucide-react";
import type { ModelConfig, PromptTemplate, TestResult, TestCase } from "@/types";
import * as api from "@/lib/api";
import { useI18n } from "@/i18n/i18n";

interface ExperimentGroup {
  key: string;
  modelId: string;
  templateId: string;
  modelName: string;
  templateName: string;
  results: TestResult[];
  variableGroups: VariableSubGroup[];
}

interface VariableSubGroup {
  label: string;
  tags: Record<string, string>;
  results: TestResult[];
  successCount: number;
  failCount: number;
  avgLength: number;
}

export default function ResultsPage() {
  const { t } = useI18n();
  const [models, setModels] = useState<ModelConfig[]>([]);
  const [templates, setTemplates] = useState<PromptTemplate[]>([]);
  const [results, setResults] = useState<TestResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedModel, setSelectedModel] = useState<string>("all");
  const [selectedTemplate, setSelectedTemplate] = useState<string>("all");
  const [debugResult, setDebugResult] = useState<TestResult | null>(null);
  const [debugOpen, setDebugOpen] = useState(false);
  const [expandedExperiments, setExpandedExperiments] = useState<Set<string>>(
    new Set()
  );
  const [expandedVarGroups, setExpandedVarGroups] = useState<Set<string>>(
    new Set()
  );
  const [checkedExps, setCheckedExps] = useState<Set<string>>(new Set());
  const [tcTagMap, setTcTagMap] = useState<
    Record<string, Record<string, string>>
  >({});
  const [tcTemplateMap, setTcTemplateMap] = useState<
    Record<string, string>
  >({});

  const modelMap = useMemo(() => {
    const map: Record<string, ModelConfig> = {};
    for (const m of models) map[m.id] = m;
    return map;
  }, [models]);

  const templateMap = useMemo(() => {
    const map: Record<string, PromptTemplate> = {};
    for (const t of templates) map[t.id] = t;
    return map;
  }, [templates]);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = {};
      if (selectedModel !== "all") params.model_id = selectedModel;
      if (selectedTemplate !== "all") params.template_id = selectedTemplate;
      const data = await api.getResults({
        ...params,
        page_size: 500,
      } as never);
      setResults(data.items);
    } catch {
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, [selectedModel, selectedTemplate]);

  const loadMeta = useCallback(async () => {
    try {
      const [mList, tList] = await Promise.all([
        api.getModels({ page_size: 100 }),
        api.getTemplates({ page_size: 100 }),
      ]);
      setModels(mList.items);
      setTemplates(tList.items);
    } catch {
      /* ignore */
    }
  }, []);

  const loadAllTestCases = useCallback(async () => {
    const tagMap: Record<string, Record<string, string>> = {};
    const id2tpl: Record<string, string> = {};
    try {
      const tList = await api.getTemplates({ page_size: 100 });
      const templatesArr = tList.items;
      const promises = templatesArr.map((tpl) =>
        api
          .getTestCases({ template_id: tpl.id, page_size: 500 })
          .then((d) => {
            for (const tc of d.items) {
              tagMap[tc.id] = tc.tags_json;
              id2tpl[tc.id] = tpl.id;
            }
          })
          .catch(() => {})
      );
      await Promise.all(promises);
    } catch {
      /* ignore */
    }
    setTcTagMap(tagMap);
    setTcTemplateMap(id2tpl);
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  useEffect(() => {
    loadMeta();
    loadAllTestCases();
  }, [loadMeta, loadAllTestCases]);

  const experiments = useMemo(() => {
    const groups: Record<string, ExperimentGroup> = {};

    for (const r of results) {
      const tplId = tcTemplateMap[r.test_case_id] || "unknown";
      const key = `${r.model_id}::${tplId}`;
      if (!groups[key]) {
        groups[key] = {
          key,
          modelId: r.model_id,
          templateId: tplId,
          modelName:
            modelMap[r.model_id]?.model_id ||
            r.model_id.substring(0, 8),
          templateName:
            templateMap[tplId]?.name || tplId.substring(0, 8),
          results: [],
          variableGroups: [],
        };
      }
      groups[key].results.push(r);
    }

    for (const exp of Object.values(groups)) {
      const subGroups: Record<string, VariableSubGroup> = {};
      for (const r of exp.results) {
        const tags = tcTagMap[r.test_case_id] || {};
        const keyParts: string[] = [];
        for (const k of Object.keys(tags).sort()) {
          keyParts.push(`${k}=${tags[k]}`);
        }
        const subKey = keyParts.join(", ") || "unknown";

        if (!subGroups[subKey]) {
          subGroups[subKey] = {
            label: subKey,
            tags,
            results: [],
            successCount: 0,
            failCount: 0,
            avgLength: 0,
          };
        }
        subGroups[subKey].results.push(r);
        if (r.status === "success") subGroups[subKey].successCount++;
        else subGroups[subKey].failCount++;
        const totalLen = subGroups[subKey].results.reduce(
          (sum, x) => sum + x.output_text.length,
          0
        );
        subGroups[subKey].avgLength = Math.round(
          totalLen / subGroups[subKey].results.length
        );
      }
      exp.variableGroups = Object.values(subGroups).sort((a, b) =>
        a.label.localeCompare(b.label)
      );
    }

    return Object.values(groups).sort((a, b) =>
      a.templateName.localeCompare(b.templateName)
    );
  }, [results, tcTagMap, tcTemplateMap, modelMap, templateMap]);

  const toggleExperiment = (key: string) => {
    setExpandedExperiments((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const toggleVarGroup = (key: string) => {
    setExpandedVarGroups((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const toggleCheckExp = (key: string) => {
    setCheckedExps((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const toggleAllChecks = () => {
    if (checkedExps.size === experiments.length) {
      setCheckedExps(new Set());
    } else {
      setCheckedExps(new Set(experiments.map((e) => e.key)));
    }
  };

  const checkedResultIds = useMemo(() => {
    const ids: string[] = [];
    for (const exp of experiments) {
      if (checkedExps.has(exp.key)) {
        for (const r of exp.results) ids.push(r.id);
      }
    }
    return ids;
  }, [checkedExps, experiments]);

  const openDebug = (result: TestResult) => {
    setDebugResult(result);
    setDebugOpen(true);
  };

  const handleExport = (format: "csv" | "jsonl") => {
    if (checkedExps.size === 0) {
      toast.error(t("results.selectFirst"));
      return;
    }
    const url = api.getExportUrl({
      format,
      result_ids: checkedResultIds,
    });
    window.open(url, "_blank");
  };

  const statusLabel = (status: string) => {
    const map: Record<string, string> = {
      success: t("results.status.success"),
      rate_limited: t("results.status.rateLimited"),
      failed: t("results.status.failed"),
    };
    return map[status] || status;
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold">{t("results.title")}</h2>
            <p className="text-muted-foreground">{t("results.description")}</p>
          </div>
          {checkedExps.size > 0 && (
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleExport("csv")}
              >
                <FileSpreadsheet className="h-4 w-4 mr-2" />
                {t("results.exportCsv")}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleExport("jsonl")}
              >
                <FileJson className="h-4 w-4 mr-2" />
                {t("results.exportJsonl")}
              </Button>
            </div>
          )}
        </div>

        <Card>
          <CardHeader>
            <CardTitle>{t("results.filters")}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>{t("results.model")}</Label>
                <Select
                  value={selectedModel}
                  onValueChange={(v) => setSelectedModel(v || "all")}
                >
                  <SelectTrigger>
                    <SelectValue placeholder={t("results.model.all")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t("results.model.all")}</SelectItem>
                    {models.map((m) => (
                      <SelectItem key={m.id} value={m.id}>
                        {m.model_id}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>{t("results.template")}</Label>
                <Select
                  value={selectedTemplate}
                  onValueChange={(v) => setSelectedTemplate(v || "all")}
                >
                  <SelectTrigger>
                    <SelectValue placeholder={t("results.template.all")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t("results.template.all")}</SelectItem>
                    {templates.map((tp) => (
                      <SelectItem key={tp.id} value={tp.id}>
                        {tp.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>

        {loading ? (
          <div className="text-center py-12 text-muted-foreground">
            {t("results.loading")}
          </div>
        ) : results.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center py-12">
              <p className="text-muted-foreground">{t("results.empty")}</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Layers className="h-4 w-4" />
                <span>{t("results.grouped.title")}</span>
                <Badge variant="outline">
                  {results.length} {t("results.resultsCount")}
                </Badge>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={toggleAllChecks}
              >
                {checkedExps.size === experiments.length ? (
                  <Square className="h-4 w-4 mr-1.5" />
                ) : (
                  <CheckSquare className="h-4 w-4 mr-1.5" />
                )}
                {checkedExps.size === experiments.length
                  ? t("results.deselectAll")
                  : t("results.selectAll")}
              </Button>
            </div>

            {experiments.map((exp) => {
              const isExpanded = expandedExperiments.has(exp.key);
              const isChecked = checkedExps.has(exp.key);
              const totalSuccess = exp.results.filter(
                (r) => r.status === "success"
              ).length;
              return (
                <Card
                  key={exp.key}
                  className={
                    isChecked
                      ? "border-primary/50 bg-primary/5"
                      : undefined
                  }
                >
                  <CardHeader className="py-3">
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="shrink-0 cursor-pointer"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleCheckExp(exp.key);
                          }}
                        >
                          {isChecked ? (
                            <CheckSquare className="h-5 w-5 text-primary" />
                          ) : (
                            <Square className="h-5 w-5 text-muted-foreground" />
                          )}
                        </div>
                        <div
                          className="flex items-center gap-3 min-w-0 cursor-pointer select-none flex-1"
                          onClick={() => toggleExperiment(exp.key)}
                        >
                          {isExpanded ? (
                            <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
                          ) : (
                            <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                          )}
                          <div className="flex items-center gap-2 flex-wrap min-w-0">
                            <span className="font-semibold text-sm">
                              {exp.templateName}
                            </span>
                            <Badge variant="secondary" className="text-xs">
                              {exp.modelName}
                            </Badge>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <CheckCircle className="h-3 w-3 text-green-500" />
                          {totalSuccess}/{exp.results.length}
                        </span>
                        <Badge variant="outline" className="text-xs">
                          {exp.variableGroups.length}{" "}
                          {t("results.grouped.variableGroup").toLowerCase()}
                        </Badge>
                      </div>
                    </div>
                  </CardHeader>
                  {isExpanded && (
                    <CardContent className="pt-0 pb-3 space-y-3">
                      {exp.variableGroups.map((vg) => {
                        const vgKey = `${exp.key}##${vg.label}`;
                        const isVgExpanded = expandedVarGroups.has(vgKey);
                        return (
                          <div
                            key={vgKey}
                            className="border rounded-lg"
                          >
                            <div
                              className="flex items-center justify-between px-3 py-2 cursor-pointer hover:bg-muted/30 transition-colors select-none"
                              onClick={() => toggleVarGroup(vgKey)}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                {isVgExpanded ? (
                                  <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                                ) : (
                                  <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                                )}
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  {Object.entries(vg.tags).map(([k, v]) => (
                                    <Badge
                                      key={k}
                                      variant="outline"
                                      className="text-xs"
                                    >
                                      {k}: {v}
                                    </Badge>
                                  ))}
                                </div>
                              </div>
                              <div className="flex items-center gap-3 shrink-0 text-xs text-muted-foreground">
                                <span className="flex items-center gap-1">
                                  <CheckCircle className="h-3 w-3 text-green-500" />
                                  {vg.successCount}/{vg.results.length}
                                </span>
                                <span>
                                  {t("results.grouped.avgLength")}:{" "}
                                  {vg.avgLength}
                                </span>
                              </div>
                            </div>
                            {isVgExpanded && (
                              <div className="border-t">
                                <Table>
                                  <TableHeader>
                                    <TableRow>
                                      <TableHead>#</TableHead>
                                      <TableHead>
                                        {t("results.table.status")}
                                      </TableHead>
                                      <TableHead>
                                        {t("results.table.output")}
                                      </TableHead>
                                      <TableHead>
                                        {t("results.table.iteration")}
                                      </TableHead>
                                      <TableHead className="w-16">
                                        {t("results.table.debug")}
                                      </TableHead>
                                    </TableRow>
                                  </TableHeader>
                                  <TableBody>
                                    {vg.results.map((r, i) => (
                                      <TableRow key={r.id}>
                                        <TableCell className="text-muted-foreground text-xs">
                                          {i + 1}
                                        </TableCell>
                                        <TableCell>
                                          <Badge
                                            variant={
                                              r.status === "success"
                                                ? "default"
                                                : r.status === "rate_limited"
                                                ? "secondary"
                                                : "destructive"
                                            }
                                          >
                                            {statusLabel(r.status)}
                                          </Badge>
                                        </TableCell>
                                        <TableCell className="max-w-md">
                                          <p className="text-sm truncate">
                                            {r.output_text}
                                          </p>
                                        </TableCell>
                                        <TableCell>
                                          {r.iteration_index}
                                        </TableCell>
                                        <TableCell>
                                          <Button
                                            variant="ghost"
                                            size="icon"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              openDebug(r);
                                            }}
                                          >
                                            <Eye className="h-4 w-4" />
                                          </Button>
                                        </TableCell>
                                      </TableRow>
                                    ))}
                                  </TableBody>
                                </Table>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </CardContent>
                  )}
                </Card>
              );
            })}
          </div>
        )}

        <Dialog open={debugOpen} onOpenChange={setDebugOpen}>
          <DialogContent className="!max-w-[95vw] h-[90vh] flex flex-col overflow-hidden">
            <DialogHeader className="shrink-0">
              <DialogTitle>{t("results.debug.title")}</DialogTitle>
            </DialogHeader>
            {debugResult && (
              <div className="flex-1 overflow-y-auto pr-1 space-y-4">
                <div>
                  <h4 className="font-semibold mb-2">
                    {t("results.debug.outputText")}
                  </h4>
                  <div className="p-4 bg-muted rounded-lg text-sm whitespace-pre-wrap">
                    {debugResult.output_text}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4 flex-1">
                  <div className="flex flex-col min-h-0">
                    <h4 className="font-semibold mb-2 shrink-0">
                      {t("results.debug.request")}
                    </h4>
                    <pre className="flex-1 p-4 bg-muted rounded-lg text-xs overflow-auto min-h-48">
                      {JSON.stringify(
                        debugResult.raw_request_payload,
                        null,
                        2
                      )}
                    </pre>
                  </div>
                  <div className="flex flex-col min-h-0">
                    <h4 className="font-semibold mb-2 shrink-0">
                      {t("results.debug.response")}
                    </h4>
                    <pre className="flex-1 p-4 bg-muted rounded-lg text-xs overflow-auto min-h-48">
                      {JSON.stringify(
                        debugResult.raw_response_payload,
                        null,
                        2
                      )}
                    </pre>
                  </div>
                </div>
                <div className="flex gap-2 shrink-0">
                  <Badge variant="outline">
                    {t("results.debug.status")}:{" "}
                    {statusLabel(debugResult.status)}
                  </Badge>
                  <Badge variant="outline">
                    {t("results.debug.iteration")}:{" "}
                    {debugResult.iteration_index}
                  </Badge>
                  <Badge variant="outline">
                    {t("results.debug.id")}: {debugResult.id}
                  </Badge>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </AppLayout>
  );
}
