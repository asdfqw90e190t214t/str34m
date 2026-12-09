import { Component, input, signal } from '@angular/core';
import { AButtonComponent } from '../a-button/a-button.component';
import { Confirmation } from '../../directive/confirmation.directive';

@Component({
  imports: [AButtonComponent],
  selector: 'confirmation-dialog',
  styleUrl: './confirmation-dialog.component.scss',
  templateUrl: './confirmation-dialog.component.html',
})
export class ConfirmationDialogComponent extends Confirmation<boolean> {
  public readonly text = input.required<string>();
}
