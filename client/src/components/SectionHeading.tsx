import { ArrowUpRight } from "lucide-react";
import { Link } from "wouter";

type SectionHeadingProps = {
  index: string;
  label: string;
  title: string;
  accent?: string;
  description?: string;
  link?: { href: string; label: string };
  align?: "left" | "center";
};

export default function SectionHeading({
  index,
  label,
  title,
  accent,
  description,
  link,
  align = "left",
}: SectionHeadingProps) {
  return (
    <div
      className={`flex flex-col gap-6 md:flex-row md:items-end md:justify-between ${
        align === "center" ? "text-center md:text-left" : ""
      }`}
    >
      <div className="max-w-2xl">
        <div className="flex items-center gap-3">
          <span className="eyebrow text-gold">{index}</span>
          <span className="h-px w-10 bg-gold/50" />
          <span className="eyebrow">{label}</span>
        </div>
        <h2 className="display mt-5 text-[clamp(2.6rem,5.4vw,4.6rem)] text-ivory">
          {title} {accent ? <span className="gold-text">{accent}</span> : null}
        </h2>
        {description ? (
          <p className="mt-5 max-w-xl text-sm leading-relaxed text-ivory/60 md:text-base">
            {description}
          </p>
        ) : null}
      </div>

      {link ? (
        <Link
          href={link.href}
          className="group inline-flex w-fit items-center gap-2 border-b border-ivory/25 pb-1 text-xs font-bold uppercase tracking-[0.16em] text-ivory transition-colors hover:border-gold hover:text-gold"
        >
          {link.label}
          <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
        </Link>
      ) : null}
    </div>
  );
}
