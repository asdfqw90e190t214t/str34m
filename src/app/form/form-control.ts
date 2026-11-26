import { BehaviorSubject, Observable } from 'rxjs';

export interface FormControlLike {
  get(): unknown;
  valueChanges(): Observable<unknown>;
}

export class BaseFormControl<T> implements FormControlLike {
  protected readonly state$: BehaviorSubject<T | undefined>;

  public constructor();
  public constructor(value: T);
  public constructor(value?: T) {
    this.state$ = new BehaviorSubject<T | undefined>(value);
  }

  public set(value: T | undefined): void {
    this.state$.next(value);
  }

  public get(): T | undefined {
    return this.state$.getValue();
  }

  public valueChanges(): Observable<T | undefined> {
    return this.state$.asObservable();
  }
}

export class StringFormControl extends BaseFormControl<string> {}

export class NumberFormControl extends BaseFormControl<number> {}

export class BooleanFormControl extends BaseFormControl<boolean> {}

export class ArrayFormControl<T extends string | number> extends BaseFormControl<T[]> {
  public push(value: T): void {
    this.set([...(this.get() ?? []), value]);
  }

  override valueChanges() {
    return this.state$.asObservable() as Observable<T[] | undefined>;
  }
}

export type FormControl<T> = T extends string
  ? StringFormControl
  : T extends number
    ? NumberFormControl
    : T extends boolean
      ? BooleanFormControl
      : T extends (infer U)[]
        ? U extends string | number
          ? ArrayFormControl<U>
          : never
        : never;
