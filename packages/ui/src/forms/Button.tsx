import type { ButtonHTMLAttributes, ReactNode } from "react";

export function Button({
  children,
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  children: ReactNode;
  variant?: "primary" | "secondary" | "danger" | "quiet";
}) {
  return (
    <button className={`ol-button ol-button-${variant} ${className}`} {...props}>
      {children}
    </button>
  );
}
