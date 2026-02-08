"use client";

interface ContainerProps {
    children: React.ReactNode;
    size?: "sm" | "md" | "lg" | "xl" | "full";
    className?: string;
    as?: React.ElementType;
}

const sizeStyles = {
    sm: "max-w-3xl",
    md: "max-w-5xl",
    lg: "max-w-6xl",
    xl: "max-w-7xl",
    full: "max-w-[1400px]"
};

export function Container({
    children,
    size = "full",
    className = "",
    as: Component = "div"
}: ContainerProps) {
    return (
        <Component className={`mx-auto px-6 md:px-12 ${sizeStyles[size]} ${className}`}>
            {children}
        </Component>
    );
}

export default Container;
