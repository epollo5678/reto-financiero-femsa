import Link from "next/link";

export default function NotFound() {
  return (
    <div className="grid min-h-[60vh] place-items-center text-center">
      <div>
        <div className="eyebrow">404</div>
        <h1 className="display mt-4 text-[64px] leading-none">Fuera del <em className="text-signal-gradient">libro mayor</em></h1>
        <p className="mt-4 text-[14px] text-muted-foreground">Ese documento, usuario o cédula no existe.</p>
        <Link href="/" className="mt-8 inline-flex h-10 items-center rounded-full bg-bone px-5 text-[13px] font-medium text-ink transition hover:bg-white">Volver al resumen</Link>
      </div>
    </div>
  );
}
