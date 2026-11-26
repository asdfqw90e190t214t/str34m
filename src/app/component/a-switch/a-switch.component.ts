import { Component, input } from '@angular/core';
import { FormControl } from '../../form/form-control';
import { AsyncPipe } from '@angular/common';
import { AButtonComponent } from '../a-button/a-button.component';

@Component({
  imports: [AsyncPipe, AButtonComponent],
  selector: 'a-switch',
  styleUrl: './a-switch.component.scss',
  templateUrl: './a-switch.component.html',
  host: {
    '[class.checked]': 'formControl().get() === true',
  },
})
export class ASwitchComponent {
  public readonly label = input<string | undefined>();
  public readonly formControl = input.required<FormControl<boolean>>();
  public readonly orientation = input<'horizontal' | 'vertical'>('vertical');

  public toggle() {
    this.formControl().set(!this.formControl().get());
  }
}
