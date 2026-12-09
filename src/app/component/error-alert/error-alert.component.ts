import { Component, input, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { AButtonComponent } from '../a-button/a-button.component';
import { AIconComponent } from '../a-icon/a-icon.component';

@Component({
  imports: [AButtonComponent, AIconComponent],
  selector: 'error-alert',
  styleUrl: './error-alert.component.scss',
  templateUrl: './error-alert.component.html',
  host: {
    '[class.details-wide-view]': 'wideView()',
  },
})
export class ErrorAlertComponent {
  public readonly lifetime = input(0);
  public readonly error = input.required<unknown>();

  public readonly wideView = signal(false);
  public readonly showDetails = signal(false);

  public readonly message = () => {
    const error = this.error();

    if (error instanceof HttpErrorResponse) {
      return error.error?.message ?? error.message;
    }

    if (error instanceof Error) {
      return error.message;
    }

    if (typeof error === 'string') {
      return error;
    }

    return 'An unexpected error occurred.';
  };

  public readonly details = () => {
    const error = this.error();

    if (error instanceof HttpErrorResponse) {
      return JSON.stringify(
        {
          status: error.status,
          url: error.url,
          error: error.error,
        },
        null,
        2,
      );
    }

    if (error instanceof Error) {
      return error.stack ?? error.message;
    }

    try {
      return JSON.stringify(error, null, 2);
    } catch {
      return String(error);
    }
  };
}
