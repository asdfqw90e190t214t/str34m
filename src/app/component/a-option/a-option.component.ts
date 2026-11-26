import { Component, inject, input } from '@angular/core';
import { AAutocompleteComponent } from '../a-autocomplete/a-autocomplete.component';
import { AIconComponent } from '../a-icon/a-icon.component';
import { AButtonComponent } from '../a-button/a-button.component';

@Component({
  imports: [AIconComponent, AButtonComponent],
  selector: 'a-option',
  styleUrl: './a-option.component.scss',
  templateUrl: './a-option.component.html',
  host: {
    '[class.hovered]': 'hovered()'
  }
})
export class AOptionComponent<T> {
  public readonly value = input.required<T>();
  public readonly hovered = input.required<boolean>();
  public readonly selected = input.required<boolean>();

  protected readonly host = inject(AAutocompleteComponent, {
    host: true,
  });

  protected onSelected() {
    this.host.emitSelected(this.value());
  }

  public get(): T {
    return this.value();
  }
}
