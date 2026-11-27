import Link from "next/link";

export default function NotFound() {
  return (
    <div className="grid min-h-[55vh] place-items-center text-center">
      <div>
        <h1 className="display text-[56px] leading-tight">No está en el libro mayor.</h1>
        <p className="mt-4 text-[19px] text-gris">Ese documento, usuario o cédula no existe.</p>
        <Link href="/" className="mt-8 inline-flex h-11 items-center rounded-full bg-azul px-6 text-[15px] font-medium text-white transition hover:bg-azul-hover">Volver al resumen</Link>
      </div>
    </div>
  );
}
