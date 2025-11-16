import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchJson } from "../shared/api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectValue,
} from "@/components/ui/select";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
  type CarouselApi,
} from "@/components/ui/carousel";
import { Kbd } from "@/components/ui/kbd";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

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

const REJECT_TEMPLATES = [
  "Запрещенный товар",
  "Неверная категория",
  "Некорректное описание",
  "Проблемы с фото",
  "Подозрение на мошенничество",
  "Другое",
];

export default function Item() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const adId = Number(id);

  const { data, isLoading, isError, error } = useQuery<Advertisement>({
    queryKey: ["ad", adId],
    queryFn: ({ signal }) =>
      fetchJson<Advertisement>(`/api/v1/ads/${adId}`, { signal }),
    enabled: Number.isFinite(adId) && adId > 0,
    staleTime: 10_000,
  });

  const statusLabel = useMemo(() => {
    if (!data) return "";
    switch (data.status) {
      case "pending":
        return "На модерации";
      case "approved":
        return "Одобрено";
      case "rejected":
        return "Отклонено";
      case "draft":
        return "Черновик";
      default:
        return data.status;
    }
  }, [data]);

  const [rejectTemplate, setRejectTemplate] = useState("");
  const [rejectOtherReason, setRejectOtherReason] = useState("");
  const [rejectComment, setRejectComment] = useState("");

  const [changeTemplate, setChangeTemplate] = useState("");
  const [changeOtherReason, setChangeOtherReason] = useState("");
  const [changeComment, setChangeComment] = useState("");

  const [carouselApi, setCarouselApi] = useState<CarouselApi | null>(null);
  const [currentImageIndex, setCurrentImageIndex] = useState(1);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [changesOpen, setChangesOpen] = useState(false);

  const approveMutation = useMutation({
    mutationFn: async () => {
      return fetchJson<{ message: string; ad: Advertisement }>(
        `/api/v1/ads/${adId}/approve`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({}),
        }
      );
    },
    onSuccess: (res) => {
      queryClient.setQueryData(["ad", adId], res.ad);
    },
  });

  const rejectMutation = useMutation({
    mutationFn: async () => {
      const reason =
        rejectTemplate === "Другое" ? rejectOtherReason : rejectTemplate;
      return fetchJson<{ message: string; ad: Advertisement }>(
        `/api/v1/ads/${adId}/reject`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reason, comment: rejectComment }),
        }
      );
    },
    onSuccess: (res) => {
      queryClient.setQueryData(["ad", adId], res.ad);
      setRejectComment("");
      setRejectOtherReason("");
      setRejectTemplate("");
      setRejectOpen(false);
    },
  });

  const requestChangesMutation = useMutation({
    mutationFn: async () => {
      const reason =
        changeTemplate === "Другое" ? changeOtherReason : changeTemplate;
      return fetchJson<{ message: string; ad: Advertisement }>(
        `/api/v1/ads/${adId}/request-changes`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reason, comment: changeComment }),
        }
      );
    },
    onSuccess: (res) => {
      queryClient.setQueryData(["ad", adId], res.ad);
      setChangeComment("");
      setChangeOtherReason("");
      setChangeTemplate("");
      setChangesOpen(false);
    },
  });

  const canReject =
    (rejectTemplate && (rejectTemplate !== "Другое" || rejectOtherReason)) ??
    false;
  const canRequestChanges =
    (changeTemplate && (changeTemplate !== "Другое" || changeOtherReason)) ??
    false;

  const quickReject = useCallback(async () => {
    const res = await fetchJson<{ message: string; ad: Advertisement }>(
      `/api/v1/ads/${adId}/reject`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reason: "Неверная категория",
          comment: "Отклонено горячей клавишей",
        }),
      }
    );
    queryClient.setQueryData(["ad", adId], res.ad);
  }, [adId, queryClient]);

  useEffect(() => {
    const onKeyDown = async (e: KeyboardEvent) => {
      // Игнорируем хоткеи, если фокус на элементах ввода
      const target = e.target as HTMLElement | null;
      const isInteractive = target?.closest(
        "input, textarea, select, [contenteditable='true']"
      );
      if (isInteractive || e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key.toLowerCase() === "a") {
        e.preventDefault();
        approveMutation.mutate();
        return;
      }

      if (e.key.toLowerCase() === "d") {
        e.preventDefault();
        await quickReject();
        return;
      }

      if (e.key === "ArrowLeft") {
        if (Number.isFinite(adId) && adId > 1) {
          e.preventDefault();
          navigate(`/item/${adId - 1}`);
        }
        return;
      }

      if (e.key === "ArrowRight") {
        if (Number.isFinite(adId)) {
          e.preventDefault();
          navigate(`/item/${adId + 1}`);
        }
        return;
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [adId, navigate, approveMutation, quickReject]);

  useEffect(() => {
    if (!carouselApi) return;
    const updateIndex = () => {
      try {
        setCurrentImageIndex(carouselApi.selectedScrollSnap() + 1);
      } catch {
        console.error("Ошибка обновления индекса слайда");
      }
    };
    updateIndex();
    carouselApi.on("select", updateIndex);
    carouselApi.on("reInit", updateIndex);
    return () => {
      carouselApi.off("select", updateIndex);
      carouselApi.off("reInit", updateIndex);
    };
  }, [carouselApi]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Button variant="outline" onClick={() => navigate("/list")}>
          Назад к списку
        </Button>
        <div className="flex gap-2">
          <Button
            variant="outline"
            disabled={!Number.isFinite(adId) || adId <= 1}
            onClick={() => navigate(`/item/${adId - 1}`)}
          >
            Предыдущее <Kbd>←</Kbd>
          </Button>
          <Button
            variant="outline"
            onClick={() => navigate(`/item/${adId + 1}`)}
          >
            Следующее <Kbd>→</Kbd>
          </Button>
        </div>
      </div>

      {isLoading && <p>Загрузка объявления...</p>}
      {isError && (
        <p className="text-red-600">Ошибка: {(error as Error)?.message}</p>
      )}

      {data && (
        <div className="space-y-6">
          <Card className="py-6">
            <CardHeader className="space-y-2">
              <div className="flex items-center justify-between">
                <h1 className="text-xl font-semibold">{data.title}</h1>
                <div className="text-lg font-bold">
                  {data.price.toLocaleString("ru-RU")} ₽
                </div>
              </div>
              <div className="flex flex-wrap gap-2 text-sm text-muted-foreground">
                <Badge variant="secondary">{data.category}</Badge>
                <Badge>{statusLabel}</Badge>
                {data.priority === "urgent" && (
                  <Badge className="bg-orange-500 hover:bg-orange-600 text-white">
                    Срочно
                  </Badge>
                )}
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="relative">
                  <Carousel className="w-[90%] mx-auto" setApi={setCarouselApi}>
                    <CarouselContent className="">
                      {data.images.map((src, idx) => (
                        <CarouselItem key={idx}>
                          <div className="aspect-video w-full overflow-hidden bg-muted rounded-md">
                            <img
                              src={src}
                              alt={`${data.title} ${idx + 1}`}
                              className="h-full w-full object-cover"
                            />
                          </div>
                        </CarouselItem>
                      ))}
                    </CarouselContent>
                    <div className="absolute bottom-2 right-2 rounded bg-black/60 px-2 py-1 text-xs text-white">
                      Фото {currentImageIndex} из {data.images.length}
                    </div>
                    <CarouselPrevious />
                    <CarouselNext />
                  </Carousel>
                </div>

                <div className="space-y-4">
                  <div>
                    <Label className="mb-1 block">История модерации</Label>
                    {data.moderationHistory.length === 0 ? (
                      <p className="text-sm text-muted-foreground">
                        Пока нет действий модерации.
                      </p>
                    ) : (
                      <ScrollArea className="h-96">
                        {data.moderationHistory.map((m) => (
                          <div
                            key={m.id}
                            className="rounded-md border p-2 text-sm mb-2"
                          >
                            <div className="flex items-center justify-between">
                              <div className="font-medium">
                                {m.moderatorName}
                              </div>
                              <div className="text-muted-foreground">
                                {new Date(m.timestamp).toLocaleString("ru-RU")}
                              </div>
                            </div>
                            <div className="mt-1 flex flex-wrap gap-2">
                              <Badge variant="secondary">
                                {m.action === "approved"
                                  ? "Одобрено"
                                  : m.action === "rejected"
                                  ? "Отклонено"
                                  : "Запрос изменений"}
                              </Badge>
                              {m.reason && (
                                <Badge variant="outline">{m.reason}</Badge>
                              )}
                            </div>
                            {m.comment && (
                              <div className="mt-1">{m.comment}</div>
                            )}
                          </div>
                        ))}
                      </ScrollArea>
                    )}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
          <div className="space-y-4">
            <div>
              <Label className="mb-1 block">Описание</Label>
              <p className="text-sm leading-relaxed">{data.description}</p>
            </div>

            <div>
              <Label className="mb-1 block">Характеристики</Label>
              <div className="rounded-md border">
                <div className="divide-y">
                  {Object.entries(data.characteristics).map(([key, value]) => (
                    <div
                      key={key}
                      className="grid grid-cols-2 gap-2 p-2 text-sm"
                    >
                      <div className="text-muted-foreground">{key}</div>
                      <div>{value}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <Label className="mb-1 block">Продавец</Label>
              <div className="rounded-md border p-3 text-sm">
                <div className="flex items-center justify-between">
                  <div className="font-medium">{data.seller.name}</div>
                  <div className="text-muted-foreground">
                    Рейтинг: {data.seller.rating}
                  </div>
                </div>
                <div className="mt-2 flex items-center justify-between">
                  <div>Всего объявлений: {data.seller.totalAds}</div>
                  <div>
                    Зарегистрирован:{" "}
                    {new Date(data.seller.registeredAt).toLocaleDateString(
                      "ru-RU"
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-3 w-full justify-center">
              <Button
                className="bg-green-400 hover:bg-green-500 text-black"
                variant="default"
                onClick={() => approveMutation.mutate()}
                disabled={approveMutation.isPending}
              >
                Одобрить <Kbd>A</Kbd>
              </Button>
              <Button variant="destructive" onClick={() => setRejectOpen(true)}>
                Отклонить <Kbd>D</Kbd>
              </Button>
              <Button
                className="bg-yellow-400 hover:bg-yellow-500 text-black"
                variant="secondary"
                onClick={() => setChangesOpen(true)}
              >
                Вернуть на доработку
              </Button>
            </div>
            {approveMutation.isError && (
              <p className="text-sm text-red-600">Ошибка при одобрении</p>
            )}
          </div>
        </div>
      )}

      {/* Диалог: Отклонить */}
      <Dialog open={rejectOpen} onOpenChange={setRejectOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Отклонить объявление</DialogTitle>
            <DialogDescription>
              Укажите причину и при необходимости комментарий.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 mt-2">
            <div>
              <Label className="mb-2 block">Причина</Label>
              <Select
                value={rejectTemplate || undefined}
                onValueChange={setRejectTemplate}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Выберите причину" />
                </SelectTrigger>
                <SelectContent>
                  {REJECT_TEMPLATES.map((t) => (
                    <SelectItem key={t} value={t}>
                      {t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {rejectTemplate === "Другое" && (
              <Input
                placeholder="Укажите причину"
                value={rejectOtherReason}
                onChange={(e) => setRejectOtherReason(e.target.value)}
              />
            )}
            <div>
              <Label className="mb-2 block">Комментарий (необязательно)</Label>
              <Textarea
                className="w-full h-28"
                rows={3}
                value={rejectComment}
                onChange={(e) => setRejectComment(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectOpen(false)}>
              Отмена
            </Button>
            <Button
              variant="destructive"
              onClick={() => rejectMutation.mutate()}
              disabled={!canReject || rejectMutation.isPending}
            >
              Отклонить
            </Button>
          </DialogFooter>
          {rejectMutation.isError && (
            <p className="text-sm text-red-600 mt-2">Ошибка при отклонении</p>
          )}
        </DialogContent>
      </Dialog>

      {/* Диалог: Вернуть на доработку */}
      <Dialog open={changesOpen} onOpenChange={setChangesOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Вернуть на доработку</DialogTitle>
            <DialogDescription>
              Укажите причину и при необходимости комментарий.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 mt-2">
            <div>
              <Label className="mb-2 block">Причина</Label>
              <Select
                value={changeTemplate || undefined}
                onValueChange={setChangeTemplate}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Выберите причину" />
                </SelectTrigger>
                <SelectContent>
                  {REJECT_TEMPLATES.map((t) => (
                    <SelectItem key={t} value={t}>
                      {t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {changeTemplate === "Другое" && (
              <Input
                placeholder="Укажите причину"
                value={changeOtherReason}
                onChange={(e) => setChangeOtherReason(e.target.value)}
              />
            )}
            <div>
              <Label className="mb-2 block">Комментарий (необязательно)</Label>
              <Textarea
                className="w-full h-28"
                rows={3}
                value={changeComment}
                onChange={(e) => setChangeComment(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setChangesOpen(false)}>
              Отмена
            </Button>
            <Button
              className="bg-yellow-400 hover:bg-yellow-500 text-black"
              variant="secondary"
              onClick={() => requestChangesMutation.mutate()}
              disabled={!canRequestChanges || requestChangesMutation.isPending}
            >
              Вернуть на доработку
            </Button>
          </DialogFooter>
          {requestChangesMutation.isError && (
            <p className="text-sm text-red-600 mt-2">
              Ошибка при запросе изменений
            </p>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
