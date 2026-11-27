/**
 * Componentes base estilo shadcn/ui (Radix + cva + Tailwind), escritos a mano en el proyecto
 * como recomienda shadcn: el código es nuestro y se puede ajustar. Estética clara inspirada en apple.com.
 */
"use client";

import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import * as TabsPrimitive from "@radix-ui/react-tabs";
import * as TooltipPrimitive from "@radix-ui/react-tooltip";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import * as LabelPrimitive from "@radix-ui/react-label";
import { cva, type VariantProps } from "class-variance-authority";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

/* ---------- Button ---------- */
export const buttonVariants = cva(
  "relative inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full text-[14px] font-medium tracking-[-0.01em] transition-all duration-200 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-azul/25 disabled:pointer-events-none disabled:opacity-40 [&_svg]:size-4 [&_svg]:shrink-0 active:scale-[0.98]",
  {
    variants: {
      variant: {
        default: "bg-azul text-white hover:bg-azul-hover",
        oscuro: "bg-tinta text-white hover:bg-black",
        signal: "bg-alerta text-white hover:bg-[#ff453a]",
        destructive: "bg-alerta text-white hover:bg-[#ff453a]",
        outline: "border border-black/[0.12] bg-white text-tinta hover:border-black/25 hover:bg-gris-suave",
        secondary: "bg-black/[0.05] text-tinta hover:bg-black/[0.08]",
        ghost: "text-azul-texto hover:bg-azul/[0.07]",
        link: "text-azul-texto underline-offset-4 hover:underline",
      },
      size: { default: "h-10 px-5", sm: "h-8 px-3.5 text-[13px]", lg: "h-12 px-7 text-[16px]", icon: "h-9 w-9" },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}
export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, asChild = false, ...props }, ref) => {
  const Comp = asChild ? Slot : "button";
  return <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />;
});
Button.displayName = "Button";

/* ---------- Card ---------- */
export function Card({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("relative rounded-4xl bg-white text-card-foreground shadow-tile", className)} {...p} />;
}
export function CardHeader({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("flex flex-col gap-1.5 p-8 pb-4", className)} {...p} />;
}
export function CardTitle({ className, ...p }: React.HTMLAttributes<HTMLHeadingElement>) {
  return <h3 className={cn("text-[21px] font-semibold leading-tight tracking-[-0.02em] text-tinta", className)} {...p} />;
}
export function CardDescription({ className, ...p }: React.HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn("text-[14px] leading-relaxed text-gris", className)} {...p} />;
}
export function CardContent({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("p-8 pt-0", className)} {...p} />;
}

/* ---------- Badge ---------- */
export const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full px-2.5 py-[3px] text-[12px] font-medium leading-none",
  {
    variants: {
      variant: {
        default: "bg-azul/10 text-azul-texto",
        secondary: "bg-black/[0.05] text-gris",
        outline: "border border-black/[0.12] text-tinta",
        critico: "bg-alerta/10 text-alerta-texto",
        alerta: "bg-ambar/15 text-ambar-texto",
        bueno: "bg-verde/15 text-verde-texto",
        serio: "bg-[#ff6a00]/10 text-[#c44e00]",
      },
    },
    defaultVariants: { variant: "default" },
  },
);
export function Badge({ className, variant, ...p }: React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ variant }), className)} {...p} />;
}

/* ---------- Inputs ---------- */
const campo =
  "rounded-xl border border-black/[0.12] bg-white text-[14px] text-tinta transition placeholder:text-gris-claro hover:border-black/25 focus-visible:border-azul focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-azul/15 disabled:opacity-50";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(({ className, ...p }, ref) => (
  <input ref={ref} className={cn("flex h-10 w-full px-3.5 py-1", campo, className)} {...p} />
));
Input.displayName = "Input";

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(({ className, ...p }, ref) => (
  <textarea ref={ref} className={cn("flex min-h-[88px] w-full px-3.5 py-3 leading-relaxed", campo, className)} {...p} />
));
Textarea.displayName = "Textarea";

export const NativeSelect = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(({ className, ...p }, ref) => (
  <select
    ref={ref}
    className={cn(
      "h-10 cursor-pointer appearance-none bg-[length:10px] bg-[right_0.9rem_center] bg-no-repeat pl-3.5 pr-9",
      "bg-[url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 6'><path d='M1 1l4 4 4-4' stroke='%2386868b' stroke-width='1.5' fill='none' stroke-linecap='round'/></svg>\")]",
      campo,
      className,
    )}
    {...p}
  />
));
NativeSelect.displayName = "NativeSelect";

export function Label({ className, ...p }: React.ComponentPropsWithoutRef<typeof LabelPrimitive.Root>) {
  return <LabelPrimitive.Root className={cn("mb-1.5 block text-[13px] font-medium text-tinta", className)} {...p} />;
}

/* ---------- Table ---------- */
export function Table({ className, ...p }: React.HTMLAttributes<HTMLTableElement>) {
  return (
    <div className="relative w-full overflow-auto">
      <table className={cn("w-full caption-bottom text-[14px]", className)} {...p} />
    </div>
  );
}
export const THead = (p: React.HTMLAttributes<HTMLTableSectionElement>) => <thead {...p} className={cn("[&_tr]:border-b [&_tr]:border-black/[0.08] [&_tr:hover]:bg-transparent", p.className)} />;
export const TBody = (p: React.HTMLAttributes<HTMLTableSectionElement>) => <tbody {...p} className={cn("[&_tr:last-child]:border-0", p.className)} />;
export const TR = (p: React.HTMLAttributes<HTMLTableRowElement>) => <tr {...p} className={cn("border-b border-black/[0.06] transition-colors hover:bg-gris-suave", p.className)} />;
export const TH = (p: React.ThHTMLAttributes<HTMLTableCellElement>) => (
  <th {...p} className={cn("h-11 px-4 text-left align-middle text-[12px] font-semibold text-gris", p.className)} />
);
export const TD = (p: React.TdHTMLAttributes<HTMLTableCellElement>) => <td {...p} className={cn("px-4 py-3.5 align-middle", p.className)} />;

/* ---------- Tabs ---------- */
export const Tabs = TabsPrimitive.Root;
export function TabsList({ className, ...p }: React.ComponentPropsWithoutRef<typeof TabsPrimitive.List>) {
  return <TabsPrimitive.List className={cn("inline-flex h-9 items-center rounded-full bg-black/[0.05] p-1 text-gris", className)} {...p} />;
}
export function TabsTrigger({ className, ...p }: React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      className={cn("inline-flex items-center justify-center whitespace-nowrap rounded-full px-4 py-1 text-[13px] font-medium transition-all data-[state=active]:bg-white data-[state=active]:text-tinta data-[state=active]:shadow-sm", className)}
      {...p}
    />
  );
}
export const TabsContent = TabsPrimitive.Content;

/* ---------- Tooltip ---------- */
export const TooltipProvider = TooltipPrimitive.Provider;
export function Tip({ children, content, side }: { children: React.ReactNode; content: React.ReactNode; side?: "top" | "right" | "bottom" | "left" }) {
  return (
    <TooltipPrimitive.Root delayDuration={120}>
      <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Content
          side={side}
          sideOffset={8}
          className="glass z-[60] max-w-xs rounded-xl border border-black/[0.08] px-3 py-2 text-[13px] leading-snug text-tinta shadow-flota animate-in fade-in-0 zoom-in-95"
        >
          {content}
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  );
}

/* ---------- Dialog ---------- */
export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;
export function DialogContent({ className, children, title, description }: { className?: string; children: React.ReactNode; title: string; description?: string }) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/25 backdrop-blur-sm data-[state=open]:animate-in data-[state=open]:fade-in-0" />
      <DialogPrimitive.Content
        className={cn(
          "fixed left-1/2 top-1/2 z-50 grid w-full max-w-lg -translate-x-1/2 -translate-y-1/2 gap-5 rounded-4xl bg-white p-8 shadow-flota data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95",
          className,
        )}
      >
        <div>
          <DialogPrimitive.Title className="text-[24px] font-semibold leading-tight tracking-[-0.025em] text-tinta">{title}</DialogPrimitive.Title>
          {description && <DialogPrimitive.Description className="mt-1.5 text-[15px] text-gris">{description}</DialogPrimitive.Description>}
        </div>
        {children}
        <DialogPrimitive.Close className="absolute right-5 top-5 grid h-8 w-8 place-items-center rounded-full bg-black/[0.05] text-gris transition hover:bg-black/10 hover:text-tinta">
          <X className="h-4 w-4" />
          <span className="sr-only">Cerrar</span>
        </DialogPrimitive.Close>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

/* ---------- Varios ---------- */
export function Separator({ className }: { className?: string }) {
  return <div className={cn("h-px w-full bg-black/[0.08]", className)} />;
}
export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-shimmer rounded-xl bg-[linear-gradient(90deg,#f5f5f7,#ebebef,#f5f5f7)] bg-[length:200%_100%]", className)} />;
}
