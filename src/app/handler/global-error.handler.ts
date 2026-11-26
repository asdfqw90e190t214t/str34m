import { ErrorHandler, Injectable, inject } from '@angular/core';
import { AlertService } from '../service/alert.service';
import { ErrorAlertComponent } from '../component/error-alert-component/error-alert.component';

@Injectable()
export class GlobalErrorHandler implements ErrorHandler {
  private readonly alertService = inject(AlertService);

  public handleError(error: unknown): void {
    this.alertService.create('error', 'Application Error', ErrorAlertComponent, {
      lifetime: 0,
      error,
    });
  }
}
