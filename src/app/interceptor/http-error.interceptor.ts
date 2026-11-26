import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { AlertService } from '../service/alert.service';
import { ErrorAlertComponent } from '../component/error-alert-component/error-alert.component';

export const httpErrorInterceptor: HttpInterceptorFn = (req, next) => {
  const alertService = inject(AlertService);

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      alertService.create('error', `HTTP Error ${error.status}`, ErrorAlertComponent, {
        lifetime: 0,
        error,
      });

      return throwError(() => error);
    }),
  );
};
