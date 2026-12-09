import { Component, input, signal, OnDestroy, effect } from '@angular/core';
import { ArrayFormControl, NumberFormControl, StringFormControl } from '../../form/form-control';
import { ATextInputComponent } from '../a-text-input/a-text-input.component';
import { ACardComponent } from '../a-card/a-card.component';
import { AButtonComponent } from '../a-button/a-button.component';
import { deepEquals } from '../../utility/object.utility';
import { toObservable } from '@angular/core/rxjs-interop';
import { Subscription } from 'rxjs';
import { ANumberInputComponent } from '../a-number-input/a-number-input.component';
import { AChipComponent } from '../a-chip/a-chip.component';
import { ValidatedDirective } from '../../directive/validated.directive';

@Component({
  imports: [
    ATextInputComponent,
    ACardComponent,
    AButtonComponent,
    ANumberInputComponent,
    AChipComponent,
    ValidatedDirective,
  ],
  selector: 'a-multi-input',
  styleUrl: './a-multi-input.component.scss',
  templateUrl: './a-multi-input.component.html',
})
export class AMultiInputComponent<
  T extends 'string' | 'number' = 'string' | 'number',
> implements OnDestroy {
  public readonly type = input<T>('string' as T);
  public readonly pattern = input<T extends 'string' ? RegExp | undefined : never>();

  public readonly min = input<T extends 'number' ? number | undefined : never>();
  public readonly max = input<T extends 'number' ? number | undefined : never>();

  public readonly floatingLabel = input<string | undefined>();

  public readonly formControl = input.required<
    ArrayFormControl<string> | ArrayFormControl<number>
  >();

  protected readonly formControls = signal<Array<StringFormControl | NumberFormControl>>([]);

  private readonly controlSubscriptions = new Map<
    StringFormControl | NumberFormControl,
    Subscription
  >();

  private readonly controlsSubscription = new Subscription();

  protected readonly stringControls = () => {
    if (this.type() !== 'string') {
      throw new TypeError(`Invalid multi input type: ${this.type()}`);
    }

    return this.formControls() as StringFormControl[];
  };

  protected readonly numberControls = () => {
    if (this.type() !== 'number') {
      throw new TypeError(`Invalid multi input type: ${this.type()}`);
    }

    return this.formControls() as NumberFormControl[];
  };

  constructor() {
    effect(() => {
      const control = this.formControl();
      const type = this.type();

      const initialValues = control.get() ?? [];

      this.formControls.set(
        initialValues.map((value) =>
          type === 'string'
            ? new StringFormControl(value as string)
            : new NumberFormControl(value as number),
        ),
      );
    });

    this.controlsSubscription.add(
      toObservable(this.formControls).subscribe((controls) => {
        const currentControls = new Set(controls);

        for (const [control, subscription] of this.controlSubscriptions) {
          if (!currentControls.has(control)) {
            subscription.unsubscribe();
            this.controlSubscriptions.delete(control);
          }
        }

        for (const control of controls) {
          if (!this.controlSubscriptions.has(control)) {
            this.controlSubscriptions.set(control, this.subscribeToControl(control));
          }
        }

        this.emitValues();
      }),
    );
  }

  private subscribeToControl(control: StringFormControl | NumberFormControl): Subscription {
    if (control instanceof StringFormControl) {
      return control.valueChanges().subscribe(() => this.emitValues());
    }

    return control.valueChanges().subscribe(() => this.emitValues());
  }

  private emitValues(): void {
    const control = this.formControl();
    const controls = this.formControls();

    if (this.type() === 'string') {
      (control as ArrayFormControl<string>).set(controls.map((ctrl) => String(ctrl.get() ?? '')));
    } else {
      (control as ArrayFormControl<number>).set(controls.map((ctrl) => Number(ctrl.get() ?? 0)));
    }
  }

  protected addControl(): void {
    this.formControls.update((prev) => [
      ...prev,
      this.type() === 'string' ? new StringFormControl() : new NumberFormControl(),
    ]);
  }

  protected remove(index: number): void {
    this.formControls.update((prev) => prev.filter((_, i) => i !== index));
  }

  protected removeControl(control: StringFormControl | NumberFormControl): void {
    this.formControls.update((prev) => prev.filter((ctrl) => !deepEquals(ctrl, control)));
  }

  protected throwInvalidMultiInputType(): string {
    throw new TypeError(`Invalid multi input type: ${this.type()}`);
  }

  ngOnDestroy(): void {
    this.controlsSubscription.unsubscribe();

    for (const subscription of this.controlSubscriptions.values()) {
      subscription.unsubscribe();
    }

    this.controlSubscriptions.clear();
  }
}
