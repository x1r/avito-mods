import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchJson } from "../shared/api";
import { Ad } from "@/components/ad";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectValue,
} from "@/components/ui/select";
import { Kbd } from "@/components/ui/kbd";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Check,
  ChevronsUpDown,
  Link as LinkIcon,
  Save,
  Trash,
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

type ModerationEntry = {
  id: number;
  moderatorId: number;
  moderatorName: string;
  action: "approved" | "rejected" | "requestChanges";
  reason: string | null;
  comment: string;
  timestamp: string;
};

type Advertisement = {
  id: number;
  title: string;
  description: string;
  price: number;
  category: string;
  categoryId: number;
  status: "pending" | "approved" | "rejected" | "draft";
  priority: "normal" | "urgent";
  createdAt: string;
  updatedAt: string;
  images: string[];
  seller: {
    id: number;
    name: string;
    rating: string;
    totalAds: number;
    registeredAt: string;
  };
  characteristics: Record<string, string>;
  moderationHistory: ModerationEntry[];
};

type AdsResponse = {
  ads: Advertisement[];
  pagination: {
    currentPage: number;
    totalPages: number;
    totalItems: number;
    itemsPerPage: number;
  };
};

// Список из всех категорий из апи
const ALL_CATEGORIES: { id: number; name: string }[] = [
  { id: 0, name: "Электроника" },
  { id: 1, name: "Недвижимость" },
  { id: 2, name: "Транспорт" },
  { id: 3, name: "Работа" },
  { id: 4, name: "Услуги" },
  { id: 5, name: "Животные" },
  { id: 6, name: "Мода" },
  { id: 7, name: "Детское" },
];

export default function Ads() {
  type Status = "pending" | "approved" | "rejected" | "draft";
  type SortBy = "createdAt" | "price" | "priority";
  type SortOrder = "asc" | "desc";

  const [isFiltersOpen, setIsFiltersOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [selectedStatuses, setSelectedStatuses] = useState<Status[]>([]);
  const [categoryId, setCategoryId] = useState<number | "">("");
  const [minPrice, setMinPrice] = useState<string>("");
  const [maxPrice, setMaxPrice] = useState<string>("");
  const [searchRaw, setSearchRaw] = useState<string>("");
  const [debouncedSearch, setDebouncedSearch] = useState<string>("");
  const [sortBy, setSortBy] = useState<SortBy>("createdAt");
  const [sortOrder, setSortOrder] = useState<SortOrder>("desc");
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [limit, setLimit] = useState<number>(10);
  const [presets, setPresets] = useState<{ name: string; params: string }[]>(
    []
  );
  const [selectedPresetName, setSelectedPresetName] = useState<string>("");
  const [newPresetName, setNewPresetName] = useState<string>("");
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const queryParams = useMemo(() => {
    const params = new URLSearchParams();
    params.set("page", String(page));
    params.set("limit", String(limit));
    selectedStatuses.forEach((s) => params.append("status", s));
    if (categoryId !== "") params.set("categoryId", String(categoryId));
    if (minPrice) params.set("minPrice", minPrice);
    if (maxPrice) params.set("maxPrice", maxPrice);
    if (debouncedSearch) params.set("search", debouncedSearch);
    params.set("sortBy", sortBy);
    params.set("sortOrder", sortOrder);
    return params.toString();
  }, [
    page,
    selectedStatuses,
    categoryId,
    minPrice,
    maxPrice,
    debouncedSearch,
    sortBy,
    sortOrder,
    limit,
  ]);

  const { data, isLoading, isError, error } = useQuery<AdsResponse>({
    queryKey: [
      "ads",
      {
        page,
        limit,
        status: selectedStatuses,
        categoryId,
        minPrice,
        maxPrice,
        search: debouncedSearch,
        sortBy,
        sortOrder,
      },
    ],
    queryFn: ({ signal }) =>
      fetchJson<AdsResponse>(`/api/v1/ads?${queryParams}`, { signal }),
    placeholderData: (prev) => prev as AdsResponse | undefined,
    staleTime: 10_000,
  });

  const allowedStatuses: Status[] = useMemo(
    () => ["pending", "approved", "rejected", "draft"],
    []
  );

  const applyParamsToState = useCallback(
    (params: URLSearchParams) => {
      const pageParam = params.get("page");
      const limitParam = params.get("limit");
      const categoryParam = params.get("categoryId");
      const minPriceParam = params.get("minPrice") || "";
      const maxPriceParam = params.get("maxPrice") || "";
      const searchParam = params.get("search") || "";
      const sortByParam = (params.get("sortBy") || "createdAt") as SortBy;
      const sortOrderParam = (params.get("sortOrder") || "desc") as SortOrder;
      const statusesParam = params.getAll("status") as Status[];

      setPage(pageParam ? Math.max(1, Number(pageParam)) : 1);
      {
        const allowedLimits = [10, 20, 50, 100];
        const nextLimit = limitParam ? Number(limitParam) : 10;
        setLimit(allowedLimits.includes(nextLimit) ? nextLimit : 10);
      }
      setCategoryId(
        categoryParam !== null && categoryParam !== ""
          ? Number(categoryParam)
          : ""
      );
      setMinPrice(minPriceParam);
      setMaxPrice(maxPriceParam);
      setSearchRaw(searchParam);
      setDebouncedSearch(searchParam);
      setSortBy(
        ["createdAt", "price", "priority"].includes(sortByParam)
          ? sortByParam
          : "createdAt"
      );
      setSortOrder(
        ["asc", "desc"].includes(sortOrderParam) ? sortOrderParam : "desc"
      );
      setSelectedStatuses(
        statusesParam.filter((s) => allowedStatuses.includes(s))
      );
    },
    [allowedStatuses]
  );

  useEffect(() => {
    const id = setTimeout(() => {
      setDebouncedSearch(searchRaw.length >= 3 ? searchRaw : "");
    }, 400);
    return () => clearTimeout(id);
  }, [searchRaw]);

  useEffect(() => {
    const initialParams = new URLSearchParams(window.location.search);
    if ([...initialParams.keys()].length > 0) {
      queueMicrotask(() => applyParamsToState(initialParams));
    }
    try {
      const raw = localStorage.getItem("adsFilterPresets");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          queueMicrotask(() => setPresets(parsed));
        }
      }
    } catch {
      console.error("Ошибка при загрузке пресетов фильтров из LocalStorage");
    }
  }, [applyParamsToState]);

  useEffect(() => {
    navigate({ search: queryParams }, { replace: true });
  }, [queryParams, navigate]);

  const bulkApproveSelected = useCallback(async () => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    await Promise.all(
      ids.map((id) =>
        fetchJson(`/api/v1/ads/${id}/approve`, {
          method: "POST",
        })
      )
    );
    setSelectedIds(new Set());
    await queryClient.invalidateQueries({ queryKey: ["ads"] });
  }, [selectedIds, queryClient]);

  const bulkRejectSelected = useCallback(async () => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    await Promise.all(
      ids.map((id) =>
        fetchJson(`/api/v1/ads/${id}/reject`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            reason: "Неверная категория",
            comment: "Массовое отклонение",
          }),
        })
      )
    );
    setSelectedIds(new Set());
    await queryClient.invalidateQueries({ queryKey: ["ads"] });
  }, [selectedIds, queryClient]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "/") {
        e.preventDefault();
        searchInputRef.current?.focus();
        return;
      }

      // Игнорируем хоткеи, если фокус на элементах ввода
      const target = e.target as HTMLElement | null;
      const isInteractive = target?.closest(
        "input, textarea, select, [contenteditable='true']"
      );
      if (isInteractive || e.ctrlKey || e.metaKey || e.altKey) return;

      if ((e.key === "a" || e.key === "A") && selectedIds.size > 0) {
        e.preventDefault();
        bulkApproveSelected();
        return;
      }
      if ((e.key === "d" || e.key === "D") && selectedIds.size > 0) {
        e.preventDefault();
        bulkRejectSelected();
        return;
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedIds.size, bulkApproveSelected, bulkRejectSelected]);

  const resetFilters = () => {
    setSelectedStatuses([]);
    setCategoryId("");
    setMinPrice("");
    setMaxPrice("");
    setSearchRaw("");
    setDebouncedSearch("");
    setSortBy("createdAt");
    setSortOrder("desc");
    setPage(1);
  };

  const saveCurrentFiltersAsPreset = () => {
    const name = newPresetName.trim();
    if (!name) return;
    const params = queryParams;
    setPresets((prev) => {
      const next = [...prev];
      const idx = next.findIndex((p) => p.name === name);
      if (idx >= 0) next[idx] = { name, params };
      else next.push({ name, params });
      try {
        localStorage.setItem("adsFilterPresets", JSON.stringify(next));
      } catch {
        console.error("Ошибка при сохранении пресета фильтров в LocalStorage");
      }
      return next;
    });
    setSelectedPresetName(name);
  };

  const applySelectedPreset = () => {
    if (!selectedPresetName) return;
    const preset = presets.find((p) => p.name === selectedPresetName);
    if (!preset) return;
    const params = new URLSearchParams(preset.params);
    applyParamsToState(params);
  };

  const deleteSelectedPreset = () => {
    if (!selectedPresetName) return;
    setPresets((prev) => {
      const next = prev.filter((p) => p.name !== selectedPresetName);
      try {
        localStorage.setItem("adsFilterPresets", JSON.stringify(next));
      } catch {
        console.error("Ошибка при удалении пресета фильтров из LocalStorage");
      }
      return next;
    });
    setSelectedPresetName("");
  };

  const copyCurrentFiltersLink = () => {
    const url = new URL(window.location.href);
    url.search = queryParams;
    navigator.clipboard.writeText(url.toString());
  };

  return (
    <div className="space-y-6 py-0">
      <Collapsible
        defaultOpen={false}
        open={isFiltersOpen}
        onOpenChange={setIsFiltersOpen}
      >
        <div className="flex items-center">
          <Label>Настройки фильтров</Label>
          <CollapsibleTrigger asChild>
            <Button variant="ghost" size="icon" className="size-6">
              <ChevronsUpDown />
              <span className="sr-only">
                Открыть/закрыть настройки фильтров
              </span>
            </Button>
          </CollapsibleTrigger>
        </div>
        <CollapsibleContent>
          <div className="rounded-md border p-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <Label className="mb-2 block">Статус</Label>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    ["pending", "approved", "rejected", "draft"] as Status[]
                  ).map((s) => (
                    <div key={s} className="flex items-center gap-2 text-sm">
                      <Checkbox
                        checked={selectedStatuses.includes(s)}
                        onCheckedChange={(checked) => {
                          setPage(1);
                          setSelectedStatuses((prev) =>
                            checked ? [...prev, s] : prev.filter((x) => x !== s)
                          );
                        }}
                        id={`status-${s}`}
                      />
                      <Label htmlFor={`status-${s}`}>
                        {s === "pending"
                          ? "На модерации"
                          : s === "approved"
                          ? "Одобрено"
                          : s === "rejected"
                          ? "Отклонено"
                          : "Черновик"}
                      </Label>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <Label className="mb-2 block">Категория</Label>
                <Select
                  value={categoryId === "" ? "" : String(categoryId)}
                  onValueChange={(val) => {
                    setPage(1);
                    setCategoryId(val === "none" ? "" : Number(val));
                  }}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Все категории" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Все категории</SelectItem>
                    {ALL_CATEGORIES.map((c) => (
                      <SelectItem key={c.id} value={String(c.id)}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label className="mb-2 block">Диапазон цен</Label>
                <div className="flex items-center gap-2">
                  <Input
                    type="number"
                    placeholder="от"
                    value={minPrice}
                    onChange={(e) => {
                      setPage(1);
                      setMinPrice(e.target.value);
                    }}
                  />
                  <Input
                    type="number"
                    placeholder="до"
                    value={maxPrice}
                    onChange={(e) => {
                      setPage(1);
                      setMaxPrice(e.target.value);
                    }}
                  />
                </div>
              </div>

              <div>
                <Label className="mb-2 block">Поиск по названию</Label>
                <Input
                  type="text"
                  placeholder="Введите название"
                  value={searchRaw}
                  ref={searchInputRef}
                  onChange={(e) => {
                    setPage(1);
                    setSearchRaw(e.target.value);
                  }}
                />
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
              <div>
                <Label className="mb-2 block">Сортировка по</Label>
                <Select
                  value={sortBy}
                  onValueChange={(val) => {
                    setPage(1);
                    setSortBy(val as SortBy);
                  }}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="createdAt">Дате создания</SelectItem>
                    <SelectItem value="price">Цене</SelectItem>
                    <SelectItem value="priority">Приоритету</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label className="mb-2 block">Порядок</Label>
                <Select
                  value={sortOrder}
                  onValueChange={(val) => {
                    setPage(1);
                    setSortOrder(val as SortOrder);
                  }}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="asc">Возрастание</SelectItem>
                    <SelectItem value="desc">Убывание</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex gap-2">
                <Button variant="secondary" onClick={resetFilters}>
                  Сбросить фильтры
                </Button>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
              <div className="md:col-span-1 w-full">
                <Label className="mb-2 block">Наборы фильтров</Label>
                <div className="flex flex-nowrap items-center gap-2">
                  <Select
                    value={selectedPresetName}
                    onValueChange={(val) => setSelectedPresetName(val)}
                  >
                    <SelectTrigger className="flex-1 min-w-16">
                      <SelectValue placeholder="Выберите набор" />
                    </SelectTrigger>
                    <SelectContent>
                      {presets.length === 0 && (
                        <SelectItem value="none" disabled>
                          Нет сохранённых наборов
                        </SelectItem>
                      )}
                      {presets.map((p) => (
                        <SelectItem key={p.name} value={p.name}>
                          {p.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button variant="default" onClick={applySelectedPreset}>
                    <Check className="size-4" />
                  </Button>
                  <Button variant="destructive" onClick={deleteSelectedPreset}>
                    <Trash className="size-4" />
                  </Button>
                </div>
              </div>
              <div className="md:col-span-1">
                <Label className="mb-2 block">Сохранить текущие фильтры</Label>
                <div className="flex flex-nowrap items-center gap-2">
                  <Input
                    className="flex-1 min-w-0"
                    placeholder="Название набора"
                    value={newPresetName}
                    onChange={(e) => setNewPresetName(e.target.value)}
                  />
                  <Button variant="default" onClick={copyCurrentFiltersLink}>
                    <LinkIcon className="size-4" />
                  </Button>
                  <Button
                    variant="outline"
                    onClick={saveCurrentFiltersAsPreset}
                  >
                    <Save className="size-4" />
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </CollapsibleContent>
      </Collapsible>

      <div>
        {isLoading && (
          <>
            <div className="text-sm text-muted-foreground flex items-center justify-between mb-4">
              <div className="flex flex-row gap-4">
                <Skeleton className="h-5 w-40" />
                <div className="flex flex-row items-center gap-2">
                  <Skeleton className="h-5 w-32" />
                  <Skeleton className="h-8 w-24" />
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Skeleton className="h-8 w-32" />
                <Skeleton className="h-8 w-32" />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {Array.from({ length: limit }).map((_, idx) => (
                <div key={idx} className="rounded-md border p-4">
                  <Skeleton className="h-40 w-full mb-4" />
                  <div className="space-y-2">
                    <Skeleton className="h-5 w-3/4" />
                    <Skeleton className="h-5 w-1/3" />
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-5/6" />
                  </div>
                  <div className="mt-4 flex items-center justify-between">
                    <Skeleton className="h-8 w-24" />
                    <Skeleton className="h-8 w-24" />
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-6 flex items-center justify-between">
              <Skeleton className="h-9 w-32" />
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-9 w-32" />
            </div>
          </>
        )}
        {isError && (
          <p className="text-red-600">Ошибка: {(error as Error)?.message}</p>
        )}
        {data && data.ads.length === 0 && (
          <p>Ничего не найдено. Попробуйте изменить параметры поиска.</p>
        )}
        {data && data.ads.length > 0 && (
          <>
            <div className="text-sm text-muted-foreground flex items-center justify-between mb-4">
              <div className="flex flex-row gap-4">
                <span className="text-foreground py-2">
                  Всего объявлений: {data.pagination.totalItems}
                </span>
                <div className="flex flex-row items-center gap-2">
                  <Label className="mb-2">Количество на странице</Label>
                  <Select
                    value={String(limit)}
                    onValueChange={(val) => {
                      setPage(1);
                      setLimit(Number(val));
                    }}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="10">10</SelectItem>
                      <SelectItem value="20">20</SelectItem>
                      <SelectItem value="50">50</SelectItem>
                      <SelectItem value="100">100</SelectItem>
                      <SelectItem value={String(data.pagination.totalItems)}>
                        Все
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              {selectedIds.size > 0 && (
                <div className="flex items-center gap-3">
                  <span>Выбрано: {selectedIds.size}</span>
                  <Button
                    className="bg-green-400 hover:bg-green-500 text-black"
                    variant="default"
                    size="sm"
                    onClick={() => void bulkApproveSelected()}
                  >
                    Одобрить выбранные <Kbd>A</Kbd>
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => void bulkRejectSelected()}
                  >
                    Отклонить выбранные <Kbd>D</Kbd>
                  </Button>
                </div>
              )}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {data.ads.map((ad) => (
                <Ad
                  key={ad.id}
                  ad={ad}
                  selected={selectedIds.has(ad.id)}
                  onSelectedChange={(checked) => {
                    setSelectedIds((prev) => {
                      const next = new Set(prev);
                      if (checked) next.add(ad.id);
                      else next.delete(ad.id);
                      return next;
                    });
                  }}
                  onClick={() => navigate(`/item/${ad.id}`)}
                />
              ))}
            </div>

            <div className="mt-6 flex items-center justify-between">
              <Button
                variant="outline"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Предыдущая
              </Button>
              <div className="text-sm">
                Страница {data.pagination.currentPage} из{" "}
                {data.pagination.totalPages}
              </div>
              <Button
                variant="outline"
                disabled={
                  data.pagination.currentPage >= data.pagination.totalPages
                }
                onClick={() =>
                  setPage((p) => Math.min(data.pagination.totalPages, p + 1))
                }
              >
                Следующая
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
