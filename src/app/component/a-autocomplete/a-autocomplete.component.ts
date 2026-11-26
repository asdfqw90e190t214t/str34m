import { Component, inject, input, signal } from '@angular/core';
import { defer, map, Observable, switchMap, of, BehaviorSubject, tap, take } from 'rxjs';
import { ATextInputComponent } from '../a-text-input/a-text-input.component';
import { AsyncPipe } from '@angular/common';
import { AOptionComponent } from '../a-option/a-option.component';
import { deepEquals } from '../../utility/object.utility';
import { PostService } from '../../service';

@Component({
  imports: [AsyncPipe, AOptionComponent],
  selector: 'a-autocomplete',
  styleUrl: './a-autocomplete.component.scss',
  templateUrl: './a-autocomplete.component.html',
})
export class AAutocompleteComponent<T> {
  private readonly postService = inject(PostService);

  public readonly filter = input.required<
    keyof T | ((t: T, value: string | undefined) => boolean)
  >();

  public readonly options = input.required<Array<T> | Observable<T[]>>();
  public readonly activeSet = input<Array<T> | Observable<T[]>>();
  public readonly displayWith = input.required<keyof T | ((t: T) => string)>();

  protected readonly currentFilteredOptions = signal<T[]>([]);
  protected readonly hoveredIndex = signal<number>(0);
  protected readonly maxHoverIndex = signal<number>(0);

  public readonly selectedOption$ = new BehaviorSubject<T | undefined>(undefined);

  private readonly selectedOptionObservable$ = this.selectedOption$.asObservable();

  private readonly host = inject(ATextInputComponent, {
    host: true,
  });

  protected readonly filteredOptions$ = defer(() => this.host.formControl().valueChanges()).pipe(
    switchMap((value) => {
      const options = this.options();

      return (Array.isArray(options) ? of(options) : options).pipe(
        map((optionsArray) => this.filterOptions(optionsArray, value)),
        tap((options) => {
          this.currentFilteredOptions.set(options);
          this.hoveredIndex.set(0);
          this.maxHoverIndex.set(options.length);
        }),
      );
    }),
  );

  protected readonly activeOptions$ = defer(() => {
    const activeSet = this.activeSet();

    if (!activeSet) {
      return of(false);
    }

    return Array.isArray(activeSet) ? of(activeSet) : activeSet;
  });

  public displayValue(option: T) {
    const displayer = this.displayWith();

    if (typeof displayer === 'function') {
      return displayer(option);
    } else {
      return String(option[displayer]);
    }
  }

  public emitSelected(option: T) {
    this.selectedOption$.next(option);
  }

  public valueChanges() {
    return this.selectedOptionObservable$;
  }

  public keyOverNext() {
    const max = this.maxHoverIndex();

    if (max === 0) {
      return;
    }

    this.hoveredIndex.update((index) => (index + 1) % max);
  }

  public keyOverPrevious() {
    const max = this.maxHoverIndex();

    if (max === 0) {
      return;
    }

    this.hoveredIndex.update((index) => (index + max - 1) % max);
  }

  public addKeyOvered() {
    const option = this.currentFilteredOptions().at(this.hoveredIndex());

    if (!option) {
      return;
    }

    this.emitSelected(option);
  }

  protected isSelected(entry: T) {
    return this.activeOptions$.pipe(
      map((options) => {
        return Array.isArray(options) ? options.some((other) => deepEquals(other, entry)) : false;
      }),
    );
  }

  private filterOptions(options: T[], value: string | undefined): T[] {
    const filter = this.filter();

    return options.filter((option) => {
      if (typeof filter === 'function') {
        return filter(option, value);
      }

      const property = option?.[filter];

      return String(property ?? '')
        .toLowerCase()
        .includes((value ?? '').toLowerCase());
    });
  }
}
