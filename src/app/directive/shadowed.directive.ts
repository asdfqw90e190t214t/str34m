import { booleanAttribute, Directive, input } from '@angular/core';

@Directive({
  host: {
    '[class.shadowed]': 'shadowed()',
  },
})
export class ShadowedDirective {
  public readonly shadowed = input(false, { transform: booleanAttribute });
}
