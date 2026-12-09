import { Component } from '@angular/core';
import { AButtonComponent } from '../a-button/a-button.component';
import { ATextInputComponent } from '../a-text-input/a-text-input.component';
import { StringFormControl } from '../../form/form-control';
import { Confirmation } from '../../directive/confirmation.directive';
import { Subscription } from 'rxjs';

@Component({
  imports: [AButtonComponent, ATextInputComponent],
  selector: 'create-preset-dialog',
  styleUrl: './create-preset-dialog.component.scss',
  templateUrl: './create-preset-dialog.component.html',
})
export class CreatePresetDialog extends Confirmation<string> {
  private subscription$?: Subscription;

  protected readonly presetName = new StringFormControl('');

  ngOnInit() {
    this.subscription$ = this.presetName.valueChanges().subscribe((val) => {
      this.value.set(val);
    });
  }

  override ngOnDestroy() {
    super.ngOnDestroy();

    if (this.subscription$) {
      this.subscription$.unsubscribe();
    }
  }

  protected override confirm(): string | undefined {
    if (this.presetName.get()?.trim().length === 0) {
      return undefined;
    }

    super.confirm();
    return this.presetName.get();
  }
}
