import { useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchJson } from "../shared/api";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectValue,
} from "@/components/ui/select";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Pie,
  PieChart,
  Cell,
  XAxis,
  YAxis,
} from "recharts";

type Period = "today" | "week" | "month";

type Summary = {
  totalReviewed: number;
  approvedPercentage: number;
  rejectedPercentage: number;
  requestChangesPercentage: number;
  averageReviewTime: number;
};

type ActivityPoint = {
  date: string;
  approved: number;
  rejected: number;
  requestChanges: number;
};

type Decisions = {
  approved: number;
  rejected: number;
  requestChanges: number;
};

export default function Stats() {
  const [chartPeriod, setChartPeriod] = useState<Period>("week");
  const containerRef = useRef<HTMLDivElement | null>(null);

  const { data: summaryToday } = useQuery<Summary>({
    queryKey: ["stats-summary", { period: "today" }],
    queryFn: ({ signal }) =>
      fetchJson<Summary>(`/api/v1/stats/summary?period=today`, { signal }),
    staleTime: 10_000,
  });

  const { data: summaryWeek } = useQuery<Summary>({
    queryKey: ["stats-summary", { period: "week" }],
    queryFn: ({ signal }) =>
      fetchJson<Summary>(`/api/v1/stats/summary?period=week`, { signal }),
    staleTime: 10_000,
  });

  const { data: summaryMonth } = useQuery<Summary>({
    queryKey: ["stats-summary", { period: "month" }],
    queryFn: ({ signal }) =>
      fetchJson<Summary>(`/api/v1/stats/summary?period=month`, { signal }),
    staleTime: 10_000,
  });

  const { data: activity } = useQuery<ActivityPoint[]>({
    queryKey: ["stats-activity", { period: chartPeriod }],
    queryFn: ({ signal }) =>
      fetchJson<ActivityPoint[]>(
        `/api/v1/stats/chart/activity?period=${chartPeriod}`,
        { signal }
      ),
    staleTime: 10_000,
  });

  const { data: decisions } = useQuery<Decisions>({
    queryKey: ["stats-decisions", { period: chartPeriod }],
    queryFn: ({ signal }) =>
      fetchJson<Decisions>(
        `/api/v1/stats/chart/decisions?period=${chartPeriod}`,
        { signal }
      ),
    staleTime: 10_000,
  });

  const { data: categoriesObj } = useQuery<Record<string, number>>({
    queryKey: ["stats-categories", { period: chartPeriod }],
    queryFn: ({ signal }) =>
      fetchJson<Record<string, number>>(
        `/api/v1/stats/chart/categories?period=${chartPeriod}`,
        { signal }
      ),
    staleTime: 10_000,
  });

  const summaryByPeriod = useMemo(() => {
    return chartPeriod === "today"
      ? summaryToday
      : chartPeriod === "week"
      ? summaryWeek
      : summaryMonth;
  }, [chartPeriod, summaryToday, summaryWeek, summaryMonth]);

  const categories = useMemo(
    () =>
      Object.entries(categoriesObj || {}).map(([category, count]) => ({
        category,
        count,
      })),
    [categoriesObj]
  );

  const decisionsData = useMemo(() => {
    const d = decisions || { approved: 0, rejected: 0, requestChanges: 0 };
    const total = d.approved + d.rejected + d.requestChanges;
    const percent = (n: number) =>
      total > 0 ? Math.round((n / total) * 100) : 0;
    return [
      {
        name: "Одобрено",
        key: "approved",
        fill: "var(--chart-approved)",
        value: Math.round(d.approved),
        percent: percent(d.approved),
      },
      {
        name: "Отклонено",
        key: "rejected",
        fill: "var(--chart-rejected)",
        value: Math.round(d.rejected),
        percent: percent(d.rejected),
      },
      {
        name: "На доработку",
        key: "requestChanges",
        fill: "var(--chart-revision)",
        value: Math.round(d.requestChanges),
        percent: percent(d.requestChanges),
      },
    ];
  }, [decisions]);

  const exportCsv = () => {
    const rows: string[] = [];
    const safe = (v: unknown) =>
      typeof v === "string" ? `"${v.replace(/"/g, '""')}"` : String(v ?? "");

    rows.push(
      "Сводка;Период;Всего проверено;Одобрено %;Отклонено %;На доработку %;Среднее время (сек)"
    );
    const summaries: Array<[string, Summary | undefined]> = [
      ["Сегодня", summaryToday],
      ["Неделя", summaryWeek],
      ["Месяц", summaryMonth],
    ];
    for (const [label, s] of summaries) {
      rows.push(
        [
          "Сводка",
          label,
          safe(s?.totalReviewed ?? 0),
          safe((s?.approvedPercentage ?? 0).toFixed(2)),
          safe((s?.rejectedPercentage ?? 0).toFixed(2)),
          safe((s?.requestChangesPercentage ?? 0).toFixed(2)),
          safe(Math.round(s?.averageReviewTime ?? 0)),
        ].join(";")
      );
    }
    rows.push("");

    rows.push("Активность;Дата;Одобрено;Отклонено;На доработку");
    for (const p of activity || []) {
      rows.push(
        [
          "Активность",
          safe(p.date),
          safe(p.approved),
          safe(p.rejected),
          safe(p.requestChanges),
        ].join(";")
      );
    }
    rows.push("");

    rows.push("Решения;Тип;Количество;Процент");
    for (const d of decisionsData) {
      rows.push(
        ["Решения", safe(d.name), safe(d.value), safe(d.percent)].join(";")
      );
    }
    rows.push("");

    rows.push("Категории;Категория;Количество");
    for (const c of categories) {
      rows.push(["Категории", safe(c.category), safe(c.count)].join(";"));
    }

    const EOL = "\r\n";
    const header = "sep=;" + EOL;
    const csvBody = rows.join(EOL);
    const csv = header + csvBody;

    const toUtf16Le = (str: string) => {
      const buf = new Uint8Array(2 + str.length * 2);
      buf[0] = 0xff;
      buf[1] = 0xfe;
      for (let i = 0; i < str.length; i++) {
        const code = str.charCodeAt(i);
        buf[2 + i * 2] = code & 0xff;
        buf[3 + i * 2] = (code >> 8) & 0xff;
      }
      return buf;
    };

    const bytes = toUtf16Le(csv);
    const blob = new Blob([bytes], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const date = new Date().toISOString().slice(0, 10);
    a.download = `stats_${chartPeriod}_${date}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportPdf = () => {
    window.print();
  };

  return (
    <div className="space-y-6" ref={containerRef}>
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Статистика модератора</h1>
        <div className="flex items-center gap-2">
          <Label>Период графиков</Label>
          <Select
            value={chartPeriod}
            onValueChange={(v) => setChartPeriod(v as Period)}
          >
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="today">Сегодня</SelectItem>
              <SelectItem value="week">Неделя</SelectItem>
              <SelectItem value="month">Месяц</SelectItem>
            </SelectContent>
          </Select>
          <Separator orientation="vertical" className="mx-2 h-6" />
          <Button variant="outline" onClick={exportCsv}>
            Экспорт CSV
          </Button>
          <Button variant="default" onClick={exportPdf}>
            PDF отчёт
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-4">
        <Card className="w-50">
          <CardHeader>
            <div className="text-sm text-muted-foreground">
              Проверено сегодня
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {summaryToday?.totalReviewed ?? 0}
            </div>
          </CardContent>
        </Card>
        <Card className="w-50">
          <CardHeader>
            <div className="text-sm text-muted-foreground">
              Проверено за неделю
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {summaryWeek?.totalReviewed ?? 0}
            </div>
          </CardContent>
        </Card>
        <Card className="w-50">
          <CardHeader>
            <div className="text-sm text-muted-foreground">
              Проверено за месяц
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {summaryMonth?.totalReviewed ?? 0}
            </div>
          </CardContent>
        </Card>
        <Card className="w-50">
          <CardHeader>
            <div className="text-sm text-muted-foreground">
              Ср. время проверки
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {summaryByPeriod
                ? summaryByPeriod.averageReviewTime >= 3600
                  ? `${Math.floor(
                      summaryByPeriod.averageReviewTime / 3600
                    )} ч ${Math.round(
                      (summaryByPeriod.averageReviewTime % 3600) / 60
                    )}`
                  : `${Math.round(summaryByPeriod.averageReviewTime / 60)}`
                : 0}{" "}
              мин
            </div>
            <div className="text-xs text-muted-foreground">
              за выбранный период
            </div>
          </CardContent>
        </Card>
        <Card className="w-50">
          <CardHeader>
            <div className="text-sm text-muted-foreground">
              Процент одобренных
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {(
                summaryByPeriod?.approvedPercentage ??
                decisionsData[0]?.percent ??
                0
              ).toFixed(2)}
              %
            </div>
            <div className="text-xs text-muted-foreground">
              за выбранный период
            </div>
          </CardContent>
        </Card>
        <Card className="w-50">
          <CardHeader>
            <div className="text-sm text-muted-foreground">
              Процент отклоненных
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {(
                summaryByPeriod?.rejectedPercentage ??
                decisionsData[1]?.percent ??
                0
              ).toFixed(2)}
              %
            </div>
            <div className="text-xs text-muted-foreground">
              за выбранный период
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Активность по дням</h2>
              <Badge variant="outline">
                Период:{" "}
                {chartPeriod === "today"
                  ? "Сегодня"
                  : chartPeriod === "week"
                  ? "Неделя"
                  : "Месяц"}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="h-64">
            <ChartContainer
              config={{
                approved: { label: "Одобрено", color: "var(--chart-approved)" },
                rejected: {
                  label: "Отклонено",
                  color: "var(--chart-rejected)",
                },
                requestChanges: {
                  label: "На доработку",
                  color: "var(--chart-revision)",
                },
              }}
              className="h-full w-full"
            >
              <BarChart data={activity || []}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <ChartLegend content={<ChartLegendContent />} />
                <Bar dataKey="approved" fill="var(--color-approved)" />
                <Bar dataKey="rejected" fill="var(--color-rejected)" />
                <Bar dataKey="requestChanges" fill="var(--color-revision)" />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <h2 className="text-lg font-semibold">Распределение решений</h2>
          </CardHeader>
          <CardContent>
            <ChartContainer
              config={{
                approved: { label: "Одобрено", color: "var(--chart-approved)" },
                rejected: {
                  label: "Отклонено",
                  color: "var(--chart-rejected)",
                },
                requestChanges: {
                  label: "На доработку",
                  color: "var(--chart-revision)",
                },
              }}
              className="h-full w-full my-2"
            >
              <PieChart>
                <ChartTooltip content={<ChartTooltipContent />} />
                <Pie
                  data={decisionsData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={80}
                  label={({ name, percent }) => `${name}: ${percent}%`}
                />
                {decisionsData.map((d) => () => {
                  return <Cell key={d.key} fill={d.fill} />;
                })}
              </PieChart>
            </ChartContainer>
          </CardContent>
        </Card>
      </div>

      <Separator />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-3">
          <CardHeader>
            <h2 className="text-lg font-semibold">
              Проверенные объявления по категориям
            </h2>
          </CardHeader>
          <CardContent className="h-64">
            <ChartContainer
              config={{
                count1: { label: "Кол-во", color: `var(--chart-1)` },
                count2: { label: "Кол-во", color: `var(--chart-2)` },
                count3: { label: "Кол-во", color: `var(--chart-3)` },
                count4: { label: "Кол-во", color: `var(--chart-4)` },
                count5: { label: "Кол-во", color: `var(--chart-5)` },
                count6: { label: "Кол-во", color: `var(--chart-6)` },
                count7: { label: "Кол-во", color: `var(--chart-7)` },
                count8: { label: "Кол-во", color: `var(--chart-8)` },
              }}
              className="h-full w-full"
            >
              <BarChart data={categories}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="category" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar dataKey="count">
                  {categories.map((entry, index) => (
                    <Cell
                      key={`count${entry.category}`}
                      fill={`var(--color-count${index + 1})`}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
