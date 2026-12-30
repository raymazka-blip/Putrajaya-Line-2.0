import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';

interface QrCodeViewProps {
  value: string;
  size?: number;
  label?: string;
}

export function QrCodeView({ value, size = 196, label = 'QR ticket code' }: QrCodeViewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    const canvas = canvasRef.current;
    if (!canvas) return;
    setFailed(false);
    QRCode.toCanvas(
      canvas,
      value,
      {
        width: size,
        margin: 2,
        errorCorrectionLevel: 'M',
        color: {
          dark: '#0f172a',
          light: '#ffffff',
        },
      },
      (error) => {
        if (active && error) {
          setFailed(true);
        }
      }
    );
    return () => {
      active = false;
    };
  }, [value, size]);

  if (failed) {
    return (
      <div
        className="flex items-center justify-center rounded-2xl bg-white p-4 text-center text-xs text-slate-600 border border-slate-200"
        style={{ width: size, height: size }}
      >
        Unable to render QR code for this ticket.
      </div>
    );
  }

  return (
    <div className="inline-flex rounded-2xl bg-white p-3 shadow-sm border border-slate-200/80">
      <canvas
        ref={canvasRef}
        width={size}
        height={size}
        aria-label={label}
        className="block rounded-lg"
      />
    </div>
  );
}
