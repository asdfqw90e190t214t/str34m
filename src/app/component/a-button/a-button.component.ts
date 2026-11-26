import { Component } from '@angular/core';
import { ShadowedDirective } from '../../directive/shadowed.directive';

@Component({
  imports: [],
  selector: 'a-button',
  styleUrl: './a-button.component.scss',
  templateUrl: './a-button.component.html',
})
export class AButtonComponent extends ShadowedDirective {}
