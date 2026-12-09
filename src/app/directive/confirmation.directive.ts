import { Directive, OnDestroy, signal } from '@angular/core';

@Directive({
  selector: '[appConfirmation]',
})
export class Confirmation<T> implements OnDestroy {
  protected readonly value = signal<T | undefined>(undefined);
  protected readonly confirmed = signal<boolean>(false);

  private readonly rejectCallbacks = new Set<(v?: T) => void>();
  private readonly confirmCallbacks = new Set<(v?: T) => void>();

  onConfirm(callback: (v?: T) => void) {
    this.confirmCallbacks.add(callback);
    return this;
  }

  onReject(callback: () => void) {
    this.rejectCallbacks.add(callback);
    return this;
  }

  ngOnDestroy() {
    if (this.confirmed()) {
      return;
    }

    for (const callback of this.rejectCallbacks) {
      callback(this.value());
    }
  }

  protected reject() {
    for (const callback of this.rejectCallbacks) {
      callback(this.value());
    }
  }

  protected confirm() {
    for (const callback of this.confirmCallbacks) {
      callback(this.value());
    }
  }
}
