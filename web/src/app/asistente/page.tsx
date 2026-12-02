import { ChatArgus } from "@/components/app/chat-argus";
import { Reveal } from "@/components/app/motion";

export const metadata = { title: "Pregúntale a Argus · Argus Audit" };

export default function AsistentePage() {
  return (
    <>
      <Reveal className="mb-12 text-center">
        <div className="text-[17px] font-semibold tracking-[-0.02em] text-alerta">Asistente</div>
        <h1 className="display mx-auto mt-3 text-[52px] leading-[1.04] md:text-[68px]">
          Pregúntale a <span className="text-azul-gradient">Argus.</span>
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-[19px] leading-[1.45] tracking-[-0.015em] text-gris">
          Responde con los datos de auditoría y te enseña de dónde salió cada respuesta.
        </p>
      </Reveal>
      <ChatArgus />
    </>
  );
}
