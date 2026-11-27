import { useCallback, useEffect, useState } from "react";
import Cropper, { type Area, type Point } from "react-easy-crop";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { getCroppedImageFile } from "./cropImage";

export type ImageCropDialogProps = {
  open: boolean;
  imageSrc: string | null;
  /** Crop frame ratio matching the landing container (e.g. 3/4 or 1). */
  aspect: number;
  title?: string;
  description?: string;
  confirmLabel?: string;
  onOpenChange: (open: boolean) => void;
  onCropped: (file: File) => void | Promise<void>;
};

export function ImageCropDialog({
  open,
  imageSrc,
  aspect,
  title = "Recadrer l’image",
  description = "Déplacez et zoomez pour cadrer la photo dans le cadre d’affichage.",
  confirmLabel = "Appliquer",
  onOpenChange,
  onCropped,
}: ImageCropDialogProps) {
  const [crop, setCrop] = useState<Point>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setCroppedAreaPixels(null);
    setBusy(false);
  }, [open, imageSrc]);

  const onCropComplete = useCallback((_area: Area, pixels: Area) => {
    setCroppedAreaPixels(pixels);
  }, []);

  const handleConfirm = async () => {
    if (!imageSrc || !croppedAreaPixels) return;
    setBusy(true);
    try {
      const file = await getCroppedImageFile(imageSrc, croppedAreaPixels);
      await onCropped(file);
      onOpenChange(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Échec du recadrage");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[92vh] max-w-xl flex-col gap-4 overflow-hidden sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <div className="relative h-[min(52vh,22rem)] w-full overflow-hidden rounded-xl bg-muted">
          {imageSrc ? (
            <Cropper
              image={imageSrc}
              crop={crop}
              zoom={zoom}
              aspect={aspect}
              onCropChange={setCrop}
              onZoomChange={setZoom}
              onCropComplete={onCropComplete}
              objectFit="contain"
              showGrid
            />
          ) : null}
        </div>

        <div className="space-y-2 px-1">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="image-crop-zoom">Zoom</Label>
            <span className="text-xs tabular-nums text-muted-foreground">{zoom.toFixed(1)}×</span>
          </div>
          <Slider
            id="image-crop-zoom"
            min={1}
            max={3}
            step={0.05}
            value={[zoom]}
            onValueChange={(v) => setZoom(v[0] ?? 1)}
            aria-label="Zoom de l’image"
          />
          <p className="text-xs text-muted-foreground">
            Glissez pour déplacer · molette ou curseur pour zoomer · cadre = format d’affichage
          </p>
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button type="button" variant="outline" disabled={busy} onClick={() => onOpenChange(false)}>
            Annuler
          </Button>
          <Button
            type="button"
            disabled={busy || !imageSrc || !croppedAreaPixels}
            onClick={() => void handleConfirm()}
          >
            {busy ? "Traitement…" : confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
