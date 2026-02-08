import type { Variants } from "framer-motion";

// ================================
// Fade Variants
// ================================
export const fadeIn: Variants = {
    hidden: { opacity: 0 },
    visible: {
        opacity: 1,
        transition: { duration: 0.4 }
    },
    exit: {
        opacity: 0,
        transition: { duration: 0.2 }
    }
};

export const fadeInUp: Variants = {
    hidden: { opacity: 0, y: 20 },
    visible: {
        opacity: 1,
        y: 0,
        transition: { duration: 0.5, ease: [0.16, 1, 0.3, 1] }
    },
    exit: {
        opacity: 0,
        y: -20,
        transition: { duration: 0.3 }
    }
};

export const fadeInDown: Variants = {
    hidden: { opacity: 0, y: -20 },
    visible: {
        opacity: 1,
        y: 0,
        transition: { duration: 0.5, ease: [0.16, 1, 0.3, 1] }
    }
};

export const fadeInLeft: Variants = {
    hidden: { opacity: 0, x: -20 },
    visible: {
        opacity: 1,
        x: 0,
        transition: { duration: 0.5, ease: [0.16, 1, 0.3, 1] }
    }
};

export const fadeInRight: Variants = {
    hidden: { opacity: 0, x: 20 },
    visible: {
        opacity: 1,
        x: 0,
        transition: { duration: 0.5, ease: [0.16, 1, 0.3, 1] }
    }
};

// ================================
// Scale Variants
// ================================
export const scaleIn: Variants = {
    hidden: { opacity: 0, scale: 0.9 },
    visible: {
        opacity: 1,
        scale: 1,
        transition: { duration: 0.4, ease: [0.16, 1, 0.3, 1] }
    },
    exit: {
        opacity: 0,
        scale: 0.95,
        transition: { duration: 0.2 }
    }
};

export const scaleInBounce: Variants = {
    hidden: { opacity: 0, scale: 0.5 },
    visible: {
        opacity: 1,
        scale: 1,
        transition: {
            type: "spring",
            stiffness: 300,
            damping: 20
        }
    }
};

// ================================
// Slide Variants
// ================================
export const slideInFromBottom: Variants = {
    hidden: { opacity: 0, y: "100%" },
    visible: {
        opacity: 1,
        y: 0,
        transition: { duration: 0.5, ease: [0.16, 1, 0.3, 1] }
    },
    exit: {
        opacity: 0,
        y: "100%",
        transition: { duration: 0.3 }
    }
};

export const slideInFromTop: Variants = {
    hidden: { opacity: 0, y: "-100%" },
    visible: {
        opacity: 1,
        y: 0,
        transition: { duration: 0.5, ease: [0.16, 1, 0.3, 1] }
    }
};

// ================================
// Stagger Container
// ================================
export const staggerContainer: Variants = {
    hidden: { opacity: 0 },
    visible: {
        opacity: 1,
        transition: {
            staggerChildren: 0.1,
            delayChildren: 0.1
        }
    }
};

export const staggerContainerFast: Variants = {
    hidden: { opacity: 0 },
    visible: {
        opacity: 1,
        transition: {
            staggerChildren: 0.05,
            delayChildren: 0.05
        }
    }
};

// ================================
// List Items
// ================================
export const listItem: Variants = {
    hidden: { opacity: 0, y: 10 },
    visible: {
        opacity: 1,
        y: 0,
        transition: { duration: 0.3 }
    }
};

// ================================
// Page Transition
// ================================
export const pageTransition: Variants = {
    initial: { opacity: 0, y: 20 },
    enter: {
        opacity: 1,
        y: 0,
        transition: {
            duration: 0.5,
            ease: [0.16, 1, 0.3, 1],
            when: "beforeChildren"
        }
    },
    exit: {
        opacity: 0,
        y: -20,
        transition: { duration: 0.3 }
    }
};

// ================================
// Hover Effects
// ================================
export const hoverScale = {
    scale: 1.02,
    transition: { duration: 0.2 }
};

export const hoverLift = {
    y: -4,
    boxShadow: "0 12px 40px rgba(0, 0, 0, 0.1)",
    transition: { duration: 0.2 }
};

export const tapScale = {
    scale: 0.98
};

// ================================
// Pulse Animation
// ================================
export const pulse: Variants = {
    initial: { scale: 1 },
    animate: {
        scale: [1, 1.05, 1],
        transition: {
            duration: 2,
            repeat: Infinity,
            repeatType: "loop"
        }
    }
};

// ================================
// Loader Animation
// ================================
export const loader: Variants = {
    initial: { rotate: 0 },
    animate: {
        rotate: 360,
        transition: {
            duration: 1,
            repeat: Infinity,
            ease: "linear"
        }
    }
};

// ================================
// Progress Bar
// ================================
export const progressBar = (progress: number): Variants => ({
    initial: { width: 0 },
    animate: {
        width: `${progress}%`,
        transition: { duration: 0.5, ease: "easeOut" }
    }
});

// ================================
// Typewriter Effect (for text)
// ================================
export const typewriter = (length: number): Variants => ({
    hidden: { width: 0 },
    visible: {
        width: "auto",
        transition: {
            duration: length * 0.05,
            ease: "linear"
        }
    }
});

// ================================
// Notification / Toast
// ================================
export const notification: Variants = {
    hidden: { opacity: 0, y: -50, scale: 0.9 },
    visible: {
        opacity: 1,
        y: 0,
        scale: 1,
        transition: {
            type: "spring",
            stiffness: 300,
            damping: 24
        }
    },
    exit: {
        opacity: 0,
        x: 100,
        transition: { duration: 0.2 }
    }
};

// ================================
// Card Hover
// ================================
export const cardHover = {
    rest: { scale: 1, y: 0 },
    hover: {
        scale: 1.02,
        y: -4,
        transition: { duration: 0.2, ease: "easeOut" }
    }
};
