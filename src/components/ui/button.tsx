import * as React from "react";
import { cn } from "@/lib/utils";

const variantStyles: Record<
  "default" | "secondary" | "outline" | "ghost" | "destructive" | "link",
  string
> = {
  default:
    "bg-blue-600 text-white shadow hover:bg-blue-700 focus-visible:outline-blue-500",
  secondary:
    "bg-slate-100 text-slate-900 hover:bg-slate-200 focus-visible:outline-slate-400",
  outline:
    "border border-slate-300 bg-white text-slate-900 hover:bg-slate-50 focus-visible:outline-blue-500",
  ghost: "text-slate-900 hover:bg-slate-100 focus-visible:outline-blue-500",
  destructive:
    "bg-red-600 text-white hover:bg-red-700 focus-visible:outline-red-500",
  link: "text-blue-700 underline-offset-4 hover:underline",
};

const sizeStyles: Record<"sm" | "md" | "lg" | "icon", string> = {
  sm: "h-9 px-3 text-sm",
  md: "h-10 px-4 text-sm",
  lg: "h-11 px-6 text-base",
  icon: "h-10 w-10",
};

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: keyof typeof variantStyles;
  size?: keyof typeof sizeStyles;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "default", size = "md", ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(
          "inline-flex items-center justify-center gap-2 rounded-md font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:pointer-events-none disabled:opacity-60",
          variantStyles[variant],
          sizeStyles[size],
          className,
        )}
        {...props}
      />
    );
  },
);

Button.displayName = "Button";
