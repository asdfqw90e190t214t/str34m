import { Component, output, signal } from '@angular/core';

@Component({
  imports: [],
  selector: 'a-tab-button',
  styleUrl: './a-tab-button.component.scss',
  templateUrl: './a-tab-button.component.html',
  host: {
    '(click)': 'onClick.emit($event);',
    '[class.active]': 'activeTab()'
  },
})
export class ATabButtonComponent {
  public readonly onClick = output<MouseEvent>();

  public readonly activeTab = signal<boolean>(false);
}
