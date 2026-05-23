"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import AppLayout from "@/components/app-layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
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
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { toast } from "sonner";
import { Plus, Trash2, Wifi, Loader2, CircleAlert, Eye, EyeOff } from "lucide-react";
import type { ModelConfig, ModelConfigForm } from "@/types";
import * as api from "@/lib/api";
import { useI18n } from "@/i18n/i18n";

const PROVIDER_PRESETS = [
  { id: "bedrock", provider: "bedrock", label: "AWS Bedrock", base_url: "", models: ["anthropic.claude-sonnet-4-v1", "anthropic.claude-3-5-sonnet-v2", "anthropic.claude-3-opus-v1", "meta.llama4-maverick-v1", "amazon.nova-pro-v1"] },
  { id: "anthropic", provider: "anthropic", label: "Anthropic", base_url: "https://api.anthropic.com", models: ["claude-sonnet-4-20250514", "claude-3-5-sonnet-20241022", "claude-3-5-haiku-20241022", "claude-3-opus-20240229", "claude-3-haiku-20240307"] },
  { id: "openai", provider: "openai", label: "OpenAI", base_url: "https://api.openai.com/v1", models: ["gpt-4o", "gpt-4o-mini", "gpt-4-turbo", "gpt-4", "gpt-3.5-turbo", "o1", "o1-mini", "o3-mini"] },
  { id: "gemini", provider: "gemini", label: "Google (Gemini)", base_url: "https://generativelanguage.googleapis.com/v1beta", models: ["gemini-2.5-flash", "gemini-2.5-pro", "gemini-2.0-flash", "gemini-1.5-pro", "gemini-1.5-flash"] },
  { id: "xai", provider: "xai", label: "xAI (Grok)", base_url: "https://api.x.ai/v1", models: ["grok-3-beta", "grok-3-mini-beta"] },
  { id: "openrouter", provider: "openrouter", label: "OpenRouter", base_url: "https://openrouter.ai/api/v1", models: ["openai/gpt-4o", "anthropic/claude-sonnet-4", "google/gemini-2.5-pro", "deepseek/deepseek-chat", "meta-llama/llama-4-maverick"] },
  { id: "vercel", provider: "openai", label: "Vercel AI Gateway", base_url: "https://api.vercel.ai/v1", models: ["gpt-4o", "gpt-4o-mini", "claude-sonnet-4", "gemini-2.0-flash"] },
  { id: "ollama", provider: "ollama", label: "Ollama", base_url: "http://localhost:11434/v1", models: ["llama3.3", "qwen3", "deepseek-r1", "mistral", "gemma3"] },
  { id: "minimax_cn", provider: "minimax", label: "MiniMax CN (Hailuo)", base_url: "https://api.minimax.chat/v1", models: ["minimax-text-01", "abab6.5s-chat", "abab6.5t-chat"] },
  { id: "minimax_global", provider: "openai", label: "MiniMax Global (Hailuo)", base_url: "https://api.minimax.chat/v1", models: ["minimax-text-01", "abab6.5s-chat", "abab6.5t-chat"] },
  { id: "zhipu_cn", provider: "zhipu", label: "Bigmodel (Zhipu AI)", base_url: "https://open.bigmodel.cn/api/paas/v4", models: ["glm-4", "glm-4-flash", "glm-4-plus", "glm-4-air", "glm-4-long"] },
  { id: "zhipu_global", provider: "zhipu", label: "Z.ai (Zhipu Global)", base_url: "https://open.bigmodel.cn/api/paas/v4", models: ["glm-4", "glm-4-flash", "glm-4-plus", "glm-4-air"] },
  { id: "kimi_cn", provider: "moonshot", label: "Kimi CN (Moonshot)", base_url: "https://api.moonshot.cn/v1", models: ["moonshot-v1-8k", "moonshot-v1-32k", "moonshot-v1-128k", "kimi-latest"] },
  { id: "kimi_global", provider: "openai", label: "Kimi Global (Moonshot)", base_url: "https://api.moonshot.cn/v1", models: ["moonshot-v1-8k", "moonshot-v1-32k", "moonshot-v1-128k", "kimi-latest"] },
  { id: "deepseek", provider: "deepseek", label: "DeepSeek", base_url: "https://api.deepseek.com/v1", models: ["deepseek-v4-flash", "deepseek-v4-pro", "deepseek-chat", "deepseek-reasoner"] },
  { id: "volcano", provider: "openai", label: "Volcano Ark (ByteDance)", base_url: "https://ark.cn-beijing.volces.com/api/v3", models: ["doubao-pro-32k", "doubao-pro-128k", "doubao-lite-32k", "doubao-lite-128k", "deepseek-r1-2501", "deepseek-v3-2503"] },
  { id: "aliyun", provider: "openai", label: "Aliyun (DashScope/Qwen)", base_url: "https://dashscope.aliyuncs.com/compatible-mode/v1", models: ["qwen-max", "qwen-plus", "qwen-turbo", "qwen2.5-72b-instruct", "qwen2.5-32b-instruct", "qwen2.5-7b-instruct"] },
  { id: "tencent", provider: "openai", label: "Tencent Cloud (Hunyuan)", base_url: "https://api.hunyuan.cloud.tencent.com/v1", models: ["hunyuan-turbo", "hunyuan-turbos-latest", "hunyuan-large", "hunyuan-standard"] },
  { id: "modelscope", provider: "openai", label: "ModelScope (MoLiFangZhou)", base_url: "https://api.modelscope.cn/v1", models: ["Qwen/Qwen3-235B-A22B-Instruct", "deepseek-ai/DeepSeek-R1", "LLM-Research/Meta-Llama-4-Maverick-17B"] },
  { id: "siliconflow", provider: "openai", label: "SiliconFlow", base_url: "https://api.siliconflow.cn/v1", models: ["Qwen/Qwen3-235B-A22B", "deepseek-ai/DeepSeek-V3", "deepseek-ai/DeepSeek-R1", "Pro/Qwen/Qwen3-235B-A22B", "THUDM/GLM-4-9B-Chat"] },
  { id: "ppio", provider: "openai", label: "PPIO", base_url: "https://api.ppio.ai/v1", models: ["deepseek-r1", "deepseek-v3", "qwen-max", "qwen3-235b"] },
  { id: "novita", provider: "openai", label: "Novita", base_url: "https://api.novita.ai/v3/openai", models: ["deepseek/deepseek-r1", "deepseek/deepseek-v3", "meta-llama/llama-4-maverick", "qwen/qwen3-235b"] },
  { id: "byteplus", provider: "openai", label: "BytePlus", base_url: "https://api.byteplus.com/v1", models: ["doubao-pro-32k", "doubao-lite-32k", "deepseek-r1", "deepseek-v3"] },
  { id: "infinigence_cn", provider: "openai", label: "Infinigence CN (WuWen)", base_url: "https://api.infinigence.cn/v1", models: ["Qwen3-235B-A22B", "DeepSeek-R1", "DeepSeek-V3", "glm-4-plus"] },
  { id: "infinigence_global", provider: "openai", label: "Infinigence Global (WuWen)", base_url: "https://api.infinigence.ai/v1", models: ["Qwen3-235B-A22B", "DeepSeek-R1", "DeepSeek-V3", "Llama-4-Maverick"] },
  { id: "custom", provider: "", label: "Custom / Other", base_url: "", models: [] },
];

const defaultForm: ModelConfigForm = {
  provider: "openai",
  model_id: "",
  base_url: "https://api.openai.com/v1",
  api_key: "",
  temperature: 0.0,
  top_p: 1.0,
  n_sampling: 1,
  force_stateless: true,
};

export default function ModelsPage() {
  const { t } = useI18n();
  const [models, setModels] = useState<ModelConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ModelConfigForm>(defaultForm);
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [customModelId, setCustomModelId] = useState("");
  const [showKey, setShowKey] = useState(false);

  const fetchModels = useCallback(async () => {
    try {
      const data = await api.getModels();
      setModels(data.items);
    } catch {
      toast.error(t("models.toast.loadFailed"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    fetchModels();
  }, [fetchModels]);

  const currentProviderPreset = useMemo(
    () =>
      PROVIDER_PRESETS.find(
        (p) =>
          p.provider === form.provider &&
          p.base_url === (form.base_url || "")
      ) || PROVIDER_PRESETS.find((p) => p.provider === form.provider),
    [form.provider, form.base_url]
  );

  const currentModels = currentProviderPreset?.models || [];

  const currentProviderId = useMemo(() => {
    return currentProviderPreset?.id || form.provider;
  }, [currentProviderPreset, form.provider]);

  const getProviderLabel = (model?: ModelConfig) => {
    if (!model) return "";
    if (!model.provider) return t("models.provider.custom");
    const preset =
      PROVIDER_PRESETS.find(
        (p) =>
          p.provider === model.provider &&
          p.base_url === (model.base_url || "")
      ) || PROVIDER_PRESETS.find((p) => p.provider === model.provider);
    return preset?.label || model.provider;
  };

  const isCustomProvider = currentProviderId === "custom";

  const openCreate = () => {
    setEditingId(null);
    setForm(defaultForm);
    setCustomModelId("");
    setShowKey(false);
    setDialogOpen(true);
  };

  const openEdit = (model: ModelConfig) => {
    setEditingId(model.id);
    setForm({
      provider: model.provider,
      model_id: model.model_id,
      base_url: model.base_url || "",
      api_key: model.api_key,
      temperature: model.temperature,
      top_p: model.top_p,
      n_sampling: model.n_sampling,
      force_stateless: model.force_stateless,
    });
    setCustomModelId("");
    setShowKey(false);
    setDialogOpen(true);
  };

  const handleProviderChange = (providerId: string) => {
    const preset = PROVIDER_PRESETS.find((p) => p.id === providerId);
    setForm({
      ...form,
      provider: preset?.provider || "",
      model_id: "",
      base_url: preset?.base_url || "",
    });
    setCustomModelId("");
  };

  const handleModelChange = (value: string) => {
    if (value === "__custom__") {
      setCustomModelId("");
      setForm({ ...form, model_id: "" });
    } else {
      setForm({ ...form, model_id: value });
    }
  };

  const handleCustomModelIdChange = (value: string) => {
    setCustomModelId(value);
    setForm({ ...form, model_id: value });
  };

  const handleSave = async () => {
    if (!form.model_id || !form.api_key) {
      toast.error(t("models.toast.required"));
      return;
    }
    setSaving(true);
    try {
      if (editingId) {
        await api.updateModel(editingId, form);
        toast.success(t("models.toast.updated"));
      } else {
        await api.createModel(form);
        toast.success(t("models.toast.created"));
      }
      setDialogOpen(false);
      fetchModels();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("models.toast.saveFailed"));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await api.deleteModel(id);
      toast.success(t("models.toast.deleted"));
      fetchModels();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("models.toast.deleteFailed"));
    }
  };

  const handleTestConnection = async () => {
    if (!form.model_id || !form.api_key) {
      toast.error(t("models.toast.required"));
      return;
    }
    setTesting(true);
    try {
      const result = await api.testConnection(form);
      if (result.success) {
        toast.success(t("models.toast.connectionSuccess"));
      } else {
        toast.error(result.message);
      }
    } catch (e) {
      toast.error(
        e instanceof Error ? e.message : t("models.toast.connectionFail")
      );
    } finally {
      setTesting(false);
    }
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold">{t("models.title")}</h2>
            <p className="text-muted-foreground">{t("models.description")}</p>
          </div>
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger
              onClick={openCreate}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-transparent bg-primary text-primary-foreground text-sm font-medium whitespace-nowrap transition-all outline-none h-8 px-2.5 hover:bg-primary/80 active:translate-y-px disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4"
            >
              <Plus className="h-4 w-4" />
              {t("models.add")}
            </DialogTrigger>
            <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>
                  {editingId ? t("models.edit") : t("models.addNew")}
                </DialogTitle>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center gap-1">
                      <Label>{t("models.provider")}</Label>
                      <Tooltip>
                        <TooltipTrigger>
                          <CircleAlert className="h-3.5 w-3.5 text-muted-foreground cursor-help" />
                        </TooltipTrigger>
                        <TooltipContent>{t("models.provider.tip")}</TooltipContent>
                      </Tooltip>
                    </div>
                    <Select
                      value={currentProviderId}
                      onValueChange={(v) => handleProviderChange(v || "openai")}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder={t("models.provider.placeholder")} />
                      </SelectTrigger>
                      <SelectContent>
                        {PROVIDER_PRESETS.map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            {p.id === "custom"
                              ? t("models.provider.custom")
                              : p.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center gap-1">
                      <Label>{t("models.model")}</Label>
                      <Tooltip>
                        <TooltipTrigger>
                          <CircleAlert className="h-3.5 w-3.5 text-muted-foreground cursor-help" />
                        </TooltipTrigger>
                        <TooltipContent>{t("models.model.tip")}</TooltipContent>
                      </Tooltip>
                    </div>
                    {isCustomProvider ? (
                      <Input
                        value={form.model_id}
                        onChange={(e) =>
                          setForm({ ...form, model_id: e.target.value })
                        }
                        placeholder={t("models.model.custom.placeholder")}
                      />
                    ) : (
                      <>
                        <Select
                          value={
                            currentModels.includes(form.model_id)
                              ? form.model_id
                              : "__custom__"
                          }
                          onValueChange={(v) => handleModelChange(v || "")}
                        >
                          <SelectTrigger>
                            <SelectValue
                              placeholder={t("models.model.placeholder")}
                            />
                          </SelectTrigger>
                          <SelectContent>
                            {currentModels.map((m) => (
                              <SelectItem key={m} value={m}>
                                {m}
                              </SelectItem>
                            ))}
                            <SelectItem value="__custom__">
                              {t("models.model.custom")}
                            </SelectItem>
                          </SelectContent>
                        </Select>
                        {(!currentModels.includes(form.model_id) ||
                          !form.model_id) && (
                          <Input
                            className="mt-2"
                            value={customModelId || form.model_id}
                            onChange={(e) =>
                              handleCustomModelIdChange(e.target.value)
                            }
                            placeholder={t("models.model.custom.placeholder")}
                          />
                        )}
                      </>
                    )}
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center gap-1">
                    <Label>{t("models.baseUrl")}</Label>
                    <Tooltip>
                      <TooltipTrigger>
                        <CircleAlert className="h-3.5 w-3.5 text-muted-foreground cursor-help" />
                      </TooltipTrigger>
                      <TooltipContent>{t("models.baseUrl.tip")}</TooltipContent>
                    </Tooltip>
                  </div>
                  <Input
                    value={form.base_url}
                    onChange={(e) =>
                      setForm({ ...form, base_url: e.target.value })
                    }
                    placeholder="https://api.openai.com/v1"
                  />
                </div>
                <div className="space-y-2">
                  <div className="flex items-center gap-1">
                    <Label>{t("models.apiKey")}</Label>
                    <Tooltip>
                      <TooltipTrigger>
                        <CircleAlert className="h-3.5 w-3.5 text-muted-foreground cursor-help" />
                      </TooltipTrigger>
                      <TooltipContent>{t("models.apiKey.tip")}</TooltipContent>
                    </Tooltip>
                  </div>
                  <div className="relative">
                    <Input
                      type={showKey ? "text" : "password"}
                      value={form.api_key}
                      onChange={(e) =>
                        setForm({ ...form, api_key: e.target.value })
                      }
                      placeholder="sk-..."
                      className="pr-9"
                    />
                    <Button
                      variant="ghost"
                      size="icon"
                      className="absolute right-0 top-0 h-full px-2"
                      onClick={() => setShowKey(!showKey)}
                      type="button"
                    >
                      {showKey ? (
                        <EyeOff className="h-4 w-4 text-muted-foreground" />
                      ) : (
                        <Eye className="h-4 w-4 text-muted-foreground" />
                      )}
                    </Button>
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center gap-1">
                    <Label>
                      {t("models.temperature")} ({form.temperature})
                    </Label>
                    <Tooltip>
                      <TooltipTrigger>
                        <CircleAlert className="h-3.5 w-3.5 text-muted-foreground cursor-help" />
                      </TooltipTrigger>
                      <TooltipContent className="max-w-xs">{t("models.temperature.tip")}</TooltipContent>
                    </Tooltip>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {t("models.temperature.desc")}
                  </p>
                  <Slider
                    value={[form.temperature]}
                    onValueChange={(v) =>
                      setForm({
                        ...form,
                        temperature: Array.isArray(v) ? v[0] : v,
                      })
                    }
                    min={0}
                    max={1}
                    step={0.1}
                  />
                </div>
                <div className="space-y-2">
                  <div className="flex items-center gap-1">
                    <Label>
                      {t("models.topP")} ({form.top_p})
                    </Label>
                    <Tooltip>
                      <TooltipTrigger>
                        <CircleAlert className="h-3.5 w-3.5 text-muted-foreground cursor-help" />
                      </TooltipTrigger>
                      <TooltipContent>{t("models.topP.tip")}</TooltipContent>
                    </Tooltip>
                  </div>
                  <Slider
                    value={[form.top_p]}
                    onValueChange={(v) =>
                      setForm({ ...form, top_p: Array.isArray(v) ? v[0] : v })
                    }
                    min={0}
                    max={1}
                    step={0.05}
                  />
                </div>
                <div className="space-y-2">
                  <div className="flex items-center gap-1">
                    <Label>
                      {t("models.nSampling")} ({form.n_sampling})
                    </Label>
                    <Tooltip>
                      <TooltipTrigger>
                        <CircleAlert className="h-3.5 w-3.5 text-muted-foreground cursor-help" />
                      </TooltipTrigger>
                      <TooltipContent className="max-w-xs">{t("models.nSampling.tip")}</TooltipContent>
                    </Tooltip>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {t("models.nSampling.desc")}
                  </p>
                  <Slider
                    value={[form.n_sampling]}
                    onValueChange={(v) =>
                      setForm({
                        ...form,
                        n_sampling: Array.isArray(v) ? v[0] : v,
                      })
                    }
                    min={1}
                    max={10}
                    step={1}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-1">
                      <Label>{t("models.forceStateless")}</Label>
                      <Tooltip>
                        <TooltipTrigger>
                          <CircleAlert className="h-3.5 w-3.5 text-muted-foreground cursor-help" />
                        </TooltipTrigger>
                        <TooltipContent className="max-w-xs">{t("models.forceStateless.tip")}</TooltipContent>
                      </Tooltip>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {t("models.forceStateless.desc")}
                    </p>
                  </div>
                  <Switch
                    checked={form.force_stateless}
                    onCheckedChange={(v) =>
                      setForm({ ...form, force_stateless: v })
                    }
                  />
                </div>
                <div className="flex gap-2 pt-2">
                  <div className="flex-1 relative">
                    <Button
                      variant="outline"
                      onClick={handleTestConnection}
                      disabled={testing}
                      className="w-full"
                    >
                      {testing ? (
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      ) : (
                        <Wifi className="h-4 w-4 mr-2" />
                      )}
                      {t("models.testConnection")}
                    </Button>
                    <Tooltip>
                      <TooltipTrigger className="absolute right-1 top-1/2 -translate-y-1/2">
                        <CircleAlert className="h-3.5 w-3.5 text-muted-foreground/60 cursor-help" />
                      </TooltipTrigger>
                      <TooltipContent>{t("models.testConnection.tip")}</TooltipContent>
                    </Tooltip>
                  </div>
                  <Button
                    onClick={handleSave}
                    disabled={saving}
                    className="flex-1"
                  >
                    {saving ? (
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    ) : null}
                    {editingId ? t("models.update") : t("models.create")}
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {loading ? (
          <div className="text-center py-12 text-muted-foreground">
            {t("models.loading")}
          </div>
        ) : models.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center py-12">
              <p className="text-muted-foreground mb-4">
                {t("models.noModels")}
              </p>
              <Button onClick={openCreate} variant="outline">
                <Plus className="h-4 w-4 mr-2" />
                {t("models.addFirst")}
              </Button>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("models.table.provider")}</TableHead>
                  <TableHead>{t("models.table.modelId")}</TableHead>
                  <TableHead>{t("models.table.temperature")}</TableHead>
                  <TableHead>{t("models.table.nSampling")}</TableHead>
                  <TableHead>{t("models.table.stateless")}</TableHead>
                  <TableHead className="w-24">
                    {t("models.table.actions")}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {models.map((model) => (
                  <TableRow
                    key={model.id}
                    className="cursor-pointer"
                    onClick={() => openEdit(model)}
                  >
                    <TableCell>
                      <Badge variant="outline">
                        {getProviderLabel(model)}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono text-sm">
                      {model.model_id}
                    </TableCell>
                    <TableCell>{model.temperature}</TableCell>
                    <TableCell>{model.n_sampling}</TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          model.force_stateless ? "default" : "secondary"
                        }
                      >
                        {model.force_stateless ? t("models.yes") : t("models.no")}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDelete(model.id);
                        }}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        )}
      </div>
    </AppLayout>
  );
}
