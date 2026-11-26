import { Component, signal } from '@angular/core';

@Component({
  imports: [],
  selector: 'a-tab-body',
  styleUrl: './a-tab-body.component.scss',
  templateUrl: './a-tab-body.component.html',
  host: {
    '[attr.class]': 'tabClass()'
  }
})
export class ATabBodyComponent {
  public readonly tabClass = signal<string>('inactive')
}
