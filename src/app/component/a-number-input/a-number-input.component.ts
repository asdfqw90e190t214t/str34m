import { Component, input } from '@angular/core';
import { AsyncPipe } from '@angular/common';
import { ShadowedDirective } from '../../directive/shadowed.directive';
import { FormControl } from '../../form/form-control';

@Component({
  imports: [AsyncPipe],
  selector: 'a-number-input',
  styleUrl: './a-number-input.component.scss',
  templateUrl: './a-number-input.component.html',
})
export class ANumberInputComponent extends ShadowedDirective {
  public readonly min = input<number | undefined>();
  public readonly max = input<number | undefined>();
  public readonly floatingLabel = input<string | undefined>();
  public readonly formControl = input.required<FormControl<number>>();

  public ngOnInit() {
    const min = this.min(),
      max = this.max();

    if (min !== undefined && max !== undefined && min >= max) {
      throw new RangeError(`Min value must be less than max value`);
    }
  }

  public get value() {
    return this.formControl().get();
  }

  public get value$() {
    return this.formControl().valueChanges();
  }

  protected handleInput(value: string) {
    if(value.trim().length === 0){
      this.formControl().set(0);
      return;
    }

    const num = Number(value);

    if (Number.isNaN(num) || !Number.isFinite(num)) {
      throw new EvalError(`Invalid number: "${value}" evaluated to "${num}"`);
    }

    const min = this.min(),
      max = this.max();

    if (min !== undefined && max !== undefined) {
      this.formControl().set(Math.clamp(num, min, max));
      return;
    }

    if (min !== undefined) {
      this.formControl().set(Math.max(num, min));
      return;
    }

    if (max !== undefined) {
      this.formControl().set(Math.min(num, max));
      return;
    }

    this.formControl().set(num);
  }

  protected handlePaste($event: ClipboardEvent) {
    if($event.clipboardData === undefined) {
      $event.preventDefault();
      $event.stopPropagation();
      return;
    }

    const rawData = $event.clipboardData?.getData('text/plain');
    const num = Number(rawData);

    if(Number.isNaN(num) || !Number.isFinite(num)) {
      $event.preventDefault();
      $event.stopPropagation();
      return;
    }

    $event.preventDefault();
    $event.stopPropagation();
    this.formControl().set(num);
  }
}
