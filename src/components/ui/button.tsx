import * as React from 'react'
import { Slot } from 'radix-ui'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const buttonVariants = cva(
  'inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-[6px] text-sm font-medium transition-[background-color,border-color,color,box-shadow,transform] duration-150 ease-out enabled:active:scale-[0.96] disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground shadow-[inset_0_1px_0_rgb(255_255_255/0.14)] hover:bg-primary-hover',
        accent: 'bg-up-maroon text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.18),0_1px_2px_rgb(139_19_53/0.2)] hover:bg-accent-hover',
        outline: 'border border-border-strong bg-background text-foreground hover:border-up-maroon hover:text-up-maroon',
        mono: 'border border-foreground bg-background text-foreground hover:border-up-maroon hover:text-up-maroon',
        ghost: 'text-foreground hover:bg-surface-alt',
        link: 'h-auto px-0 text-up-maroon underline-offset-4 hover:underline',
      },
      size: {
        default: 'min-h-11 px-5',
        sm: 'min-h-11 px-3.5 text-caption sm:min-h-9 pointer-coarse:min-h-11',
        lg: 'min-h-12 px-6 text-base',
        icon: 'size-11',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
)

function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<'button'> & VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : 'button'
  return <Comp data-slot="button" className={cn(buttonVariants({ variant, size, className }))} {...props} />
}

export { Button, buttonVariants }
