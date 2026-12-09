import { Directive, effect, input, signal } from '@angular/core';
import { BaseFormControl } from '../form/form-control';

@Directive({
  selector: '[aValidated]',
  standalone: true,
  host: {
    '[class.invalid]': 'isInvalid()',
    '[class.valid]': '!isInvalid()',
  },
})
export class ValidatedDirective {
  public readonly formControl = input.required<BaseFormControl<any>>();

  protected readonly isInvalid = signal<boolean>(false);

  constructor() {
    effect((onCleanup) => {
      const control = this.formControl();

      const subscription = control.isInvalid().subscribe({
        next: (invalid) => {
          this.isInvalid.set(invalid);
        },
        error: () => this.isInvalid.set(false),
      });

      onCleanup(() => subscription.unsubscribe());
    });
  }
}
