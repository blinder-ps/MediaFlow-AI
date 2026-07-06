import { cn } from "./ui/utils";

type LogoProps = {
  className?: string;
  size?: "sm" | "md" | "lg";
};

const sizeClasses = {
  sm: "text-lg",
  md: "text-2xl",
  lg: "text-4xl",
};

export function Logo({ className, size = "md" }: LogoProps) {
  return (
    <span
      className={cn("font-bold tracking-tight text-foreground", sizeClasses[size], className)}
      aria-label="Allie"
    >
      Allie<span className="text-[#FF1E56]">.</span>
    </span>
  );
}
