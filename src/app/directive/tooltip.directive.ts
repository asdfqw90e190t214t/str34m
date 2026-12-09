import { Directive, ElementRef, Renderer2, DestroyRef, inject, input, effect } from '@angular/core';

type TooltipPosition = 'top' | 'bottom' | 'left' | 'right';

@Directive({
  selector: '[aTooltip]',
  standalone: true,
  host: {
    '(mouseenter)': 'show()',
    '(mouseleave)': 'hide()',
    '(focus)': 'show()',
    '(blur)': 'hide()',
  },
})
export class TooltipDirective {
  private tooltip?: HTMLElement;

  private readonly renderer = inject(Renderer2);
  private readonly destroyRef = inject(DestroyRef);
  private readonly element = inject(ElementRef<HTMLElement>);

  public readonly aTooltip = input('');
  public readonly tooltipPosition = input<TooltipPosition>('top');

  constructor() {
    effect(() => {
      if (this.tooltip) {
        this.hide();
      }
    });

    this.destroyRef.onDestroy(() => this.hide());
  }

  public show(): void {
    const text = this.aTooltip();

    if (!text || this.tooltip) {
      return;
    }

    const tooltip = this.renderer.createElement('div') as HTMLElement;

    this.renderer.addClass(tooltip, 'a-tooltip');
    this.renderer.addClass(tooltip, `a-tooltip-${this.tooltipPosition()}`);
    this.renderer.setProperty(tooltip, 'textContent', text);
    this.renderer.appendChild(document.body, tooltip);
    this.tooltip = tooltip;

    this.position();
  }

  public hide(): void {
    if (!this.tooltip) {
      return;
    }

    this.renderer.removeChild(document.body, this.tooltip);
    this.tooltip = undefined;
  }

  private position(): void {
    if (!this.tooltip) {
      return;
    }

    const host = this.element.nativeElement.getBoundingClientRect();
    const tooltip = this.tooltip.getBoundingClientRect();
    const gap = 8;
    const margin = 8;

    const positions: Record<TooltipPosition, { top: number; left: number }> = {
      top: {
        top: host.top - tooltip.height - gap,
        left: host.left + (host.width - tooltip.width) / 2,
      },
      bottom: {
        top: host.bottom + gap,
        left: host.left + (host.width - tooltip.width) / 2,
      },
      left: {
        top: host.top + (host.height - tooltip.height) / 2,
        left: host.left - tooltip.width - gap,
      },
      right: {
        top: host.top + (host.height - tooltip.height) / 2,
        left: host.right + gap,
      },
    };

    const viewportWidth = document.documentElement.clientWidth;
    const viewportHeight = document.documentElement.clientHeight;

    const fits = (position: { top: number; left: number }): boolean =>
      position.top >= margin &&
      position.left >= margin &&
      position.top + tooltip.height <= viewportHeight - margin &&
      position.left + tooltip.width <= viewportWidth - margin;

    const preferred = this.tooltipPosition();

    const order: TooltipPosition[] = [
      preferred,
      ...(['top', 'bottom', 'left', 'right'] as TooltipPosition[]).filter(
        (position) => position !== preferred,
      ),
    ];

    const position = order.map((key) => positions[key]).find(fits) ?? positions[preferred];
    const top = Math.max(margin, Math.min(position.top, viewportHeight - tooltip.height - margin));
    const left = Math.max(margin, Math.min(position.left, viewportWidth - tooltip.width - margin));

    this.renderer.setStyle(this.tooltip, 'top', `${top}px`);
    this.renderer.setStyle(this.tooltip, 'left', `${left}px`);
  }
}
