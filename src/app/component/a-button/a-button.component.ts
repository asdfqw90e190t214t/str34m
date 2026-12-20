import { ShadowedDirective } from '../../directive/shadowed.directive';
import { Component, ElementRef, inject } from '@angular/core';

@Component({
  imports: [],
  selector: 'a-button',
  styleUrl: './a-button.component.scss',
  templateUrl: './a-button.component.html',
})
export class AButtonComponent extends ShadowedDirective {
  public readonly elementRef = inject<ElementRef<HTMLElement>>(ElementRef);
}
