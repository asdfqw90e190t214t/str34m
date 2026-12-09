import { Component, contentChild, effect, input } from '@angular/core';
import { FormControl } from '../../form/form-control';
import { AAutocompleteComponent } from '../a-autocomplete/a-autocomplete.component';
import { BehaviorSubject } from 'rxjs';
import { AsyncPipe } from '@angular/common';
import { ShadowedDirective } from '../../directive/shadowed.directive';

@Component({
  imports: [AsyncPipe],
  selector: 'a-text-input',
  styleUrl: './a-text-input.component.scss',
  templateUrl: './a-text-input.component.html',
  host: {
    '(keyup.arrowup)': "handleArrow('up')",
    '(keyup.arrowdown)': "handleArrow('down')",
    '(keyup.enter)': 'handleEnter($any($event))',
  },
})
export class ATextInputComponent<T = string> extends ShadowedDirective {
  public readonly pattern = input<string | RegExp | undefined>();
  public readonly floatingLabel = input<string | undefined>();
  public readonly formControl = input.required<FormControl<string>>();
  public readonly displayWith =
    input<T extends string ? undefined : keyof T | ((t: T) => string)>();

  public readonly emitAndClear = input<(value: T) => void>();

  protected readonly selectedOption$ = new BehaviorSubject<T | undefined>(undefined);

  protected readonly autocomplete = contentChild(AAutocompleteComponent<T>);

  public ngOnInit(): void {
    this.formControl()
      .valueChanges()
      .subscribe((value) => {
        const pattern = this.pattern() || /.*/;
        this.formControl().setInvalid(!this.matchesPattern(value || '', pattern));
      });

    const autocomplete = this.autocomplete();

    if (!autocomplete) {
      return;
    }

    autocomplete.selectedOption$.subscribe((value) => {
      const emitter = this.emitAndClear();

      if (emitter && value) {
        emitter(value);
        autocomplete.selectedOption$.next(undefined);
        return;
      }

      this.selectedOption$.next(value);

      if (value === undefined) {
        return;
      }

      const displayWith = this.displayWith();

      if (!displayWith) {
        this.handleInput(String(value));
        return;
      }

      const displayValue =
        typeof displayWith === 'function'
          ? displayWith(value)
          : String(value?.[displayWith as keyof T] ?? '');

      this.handleInput(displayValue);
    });
  }

  public clear() {
    this.formControl().set('');
    this.selectedOption$.next(undefined);
  }

  protected handleInput(value: string) {
    this.formControl().set(value);
  }

  protected handleEnter($event: KeyboardEvent) {
    const autocomplete = this.autocomplete();

    if (!autocomplete) {
      return;
    }

    $event.preventDefault();

    autocomplete.addKeyOvered();
  }

  protected handleArrow(arrow: 'up' | 'down') {
    const autocomplete = this.autocomplete();

    if (!autocomplete) {
      return;
    }

    if (arrow === 'up') {
      autocomplete.keyOverPrevious();
    } else {
      autocomplete.keyOverNext();
    }
  }

  private matchesPattern(value: string, pattern: string | RegExp): boolean {
    const regex = typeof pattern === 'string' ? new RegExp(pattern) : pattern;

    regex.lastIndex = 0;

    return regex.test(value);
  }
}
