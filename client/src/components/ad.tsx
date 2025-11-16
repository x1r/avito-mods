import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Calendar, Tag, Zap } from "lucide-react";
import { cn } from "@/lib/utils";
import { Checkbox } from "@/components/ui/checkbox";

export type AdStatus = "pending" | "approved" | "rejected" | "draft";
export type AdPriority = "normal" | "urgent";

export interface Ad {
  id: number;
  title: string;
  price: number;
  category: string;
  images: string[];
  createdAt: string;
  status: AdStatus;
  priority: AdPriority;
}

interface AdCardProps {
  ad: Ad;
  onClick?: () => void;
  active?: boolean;
  selected?: boolean;
  onSelectedChange?: (checked: boolean) => void;
}

const statusConfig: Record<
  AdStatus,
  {
    label: string;
    variant: "default" | "secondary" | "destructive" | "outline";
  }
> = {
  pending: { label: "На модерации", variant: "secondary" },
  approved: { label: "Одобрено", variant: "default" },
  rejected: { label: "Отклонено", variant: "destructive" },
  draft: { label: "Черновик", variant: "secondary" },
};

export function Ad({
  ad,
  onClick,
  active,
  selected = false,
  onSelectedChange,
}: AdCardProps) {
  const { variant: statusInfoVariant, label: statusInfoLabel } =
    statusConfig[ad.status];
  const formattedDate = new Date(ad.createdAt).toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  return (
    <Card
      className={cn(
        "overflow-hidden transition-all hover:shadow-lg cursor-pointer group py-0",
        ad.priority === "urgent" && "ring-2 ring-orange-500/20",
        active && "ring-2 ring-primary"
      )}
      onClick={onClick}
    >
      <CardHeader className="p-0 relative">
        <div className="aspect-video w-full overflow-hidden bg-muted">
          <img
            src={ad.images[0]}
            alt={ad.title}
            className="h-full w-full object-cover transition-transform group-hover:scale-105"
          />
        </div>
        <div className="absolute top-3 right-3 flex flex-row items-center gap-2">
          {ad.priority === "urgent" && (
            <Badge className="bg-orange-500 hover:bg-orange-600 text-white gap-1">
              <Zap className="h-3 w-3 fill-current" />
              Срочно
            </Badge>
          )}
          <div
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
          >
            <Checkbox
              className="h-4 w-4"
              checked={selected}
              onCheckedChange={(checked) => {
                if (onSelectedChange) {
                  onSelectedChange(Boolean(checked));
                }
              }}
              aria-label="Выбрать объявление"
            />
          </div>
        </div>
        <div className="absolute top-3 left-3">
          <Badge variant={statusInfoVariant}>{statusInfoLabel}</Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-3">
        <div>
          <h3 className="font-semibold text-lg line-clamp-2 mb-1 group-hover:text-primary transition-colors">
            {ad.title}
          </h3>
          <p className="text-2xl font-bold text-primary">
            {ad.price.toLocaleString("ru-RU")} ₽
          </p>
        </div>

        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Tag className="h-4 w-4" />
          <span>{ad.category}</span>
        </div>
      </CardContent>

      <CardFooter className=" pb-4 pt-0">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Calendar className="h-4 w-4" />
          <span>{formattedDate}</span>
        </div>
      </CardFooter>
    </Card>
  );
}
