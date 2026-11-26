import { Component } from '@angular/core';
import { ShadowedDirective } from '../../directive/shadowed.directive';

@Component({
  imports: [],
  selector: 'a-chip',
  styleUrl: './a-chip.component.scss',
  templateUrl: './a-chip.component.html',
})
export class AChipComponent extends ShadowedDirective {}
