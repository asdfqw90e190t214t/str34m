import { BehaviorSubject, map, merge, Observable, pairwise, Subscription } from 'rxjs';

import {
  ArrayFormControl,
  BaseFormControl,
  BooleanFormControl,
  FormControlLike,
  NumberFormControl,
  StringFormControl,
} from './form-control';
import { deepEquals } from '../utility/object.utility';

export type SupportedFormControl =
  | StringFormControl
  | NumberFormControl
  | BooleanFormControl
  | ArrayFormControl<string>
  | ArrayFormControl<number>;

export type Controls<T extends object> = {
  [K in keyof T]: T[K] extends string
    ? StringFormControl
    : T[K] extends number
      ? NumberFormControl
      : T[K] extends boolean
        ? BooleanFormControl
        : T[K] extends (infer U)[]
          ? U extends string
            ? ArrayFormControl<string>
            : U extends number
              ? ArrayFormControl<number>
              : never
          : T[K] extends object
            ? FormGroup<T[K]>
            : never;
};

export class FormGroup<T extends object> {
  public readonly controls: Controls<T>;

  private readonly dirty$ = new BehaviorSubject(false);
  private readonly subscriptions = new Array<Subscription>();

  public constructor();
  public constructor(values: T);
  public constructor(values?: T) {
    this.controls = Object.fromEntries(
      Object.entries(values ?? {}).map(([name, value]) => [name, this.createControl(value)]),
    ) as Controls<T>;

    this.handleSubscriptions(this.controls);
  }

  [Symbol.dispose](): void {
    for (const subscription of this.subscriptions) {
      subscription.unsubscribe();
    }

    this.subscriptions.length = 0;
  }

  public add<K extends keyof T>(name: K, control: Controls<T>[K]): void {
    this.controls[name] = control;
    this.watchControl(control);
  }

  public get isDirty(): boolean {
    return this.dirty$.getValue();
  }

  public get(): T {
    return Object.fromEntries(
      (Object.keys(this.controls) as (keyof T)[]).map((name) => [name, this.controls[name].get()]),
    ) as T;
  }

  public valueChanges(): Observable<T> {
    const changes: Observable<unknown>[] = [];

    for (const name of Object.keys(this.controls) as (keyof T)[]) {
      changes.push(this.controls[name].valueChanges());
    }

    return changes.length ? merge(...changes).pipe(map(() => this.get())) : new Observable<T>();
  }

  private createControl(value: unknown): SupportedFormControl | FormGroup<any> {
    if (typeof value === 'string') {
      return new StringFormControl(value);
    }

    if (typeof value === 'number') {
      return new NumberFormControl(value);
    }

    if (typeof value === 'boolean') {
      return new BooleanFormControl(value);
    }

    if (Array.isArray(value)) {
      if (value.length === 0 || value.every((item: unknown) => typeof item === 'string')) {
        return new ArrayFormControl<string>(value);
      }

      if (value.every((item: unknown) => typeof item === 'number')) {
        return new ArrayFormControl<number>(value);
      }

      throw new TypeError('Array controls must contain only strings or numbers');
    }

    if (value !== null && typeof value === 'object') {
      return new FormGroup(value);
    }

    throw new TypeError(`Unsupported form control type: ${typeof value}`);
  }

  private watchControl(control: SupportedFormControl | FormGroup<any>): void {
    if (control instanceof FormGroup) {
      this.handleSubscriptions(control.controls);
      return;
    }

    this.watchBaseControl(control);
  }

  private watchBaseControl(control: FormControlLike): void {
    this.subscriptions.push(
      control
        .valueChanges()
        .pipe(pairwise())
        .subscribe(([oldValue, newValue]) => {
          if (!deepEquals(oldValue, newValue)) {
            this.dirty$.next(true);
          }
        }),
    );
  }

  private handleSubscriptions<U extends object>(controls: Controls<U>): void {
    const values = Object.values(controls) as (SupportedFormControl | FormGroup<any>)[];

    for (const control of values) {
      this.watchControl(control);
    }
  }
}
