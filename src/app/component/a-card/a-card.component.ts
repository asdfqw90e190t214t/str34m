import { Component, ElementRef, inject } from '@angular/core';
import { ShadowedDirective } from '../../directive/shadowed.directive';

@Component({
  imports: [],
  selector: 'a-card',
  styleUrl: './a-card.component.scss',
  templateUrl: './a-card.component.html',
})
export class ACardComponent extends ShadowedDirective {
  public readonly elementRef = inject(ElementRef<HTMLElement>);
}
