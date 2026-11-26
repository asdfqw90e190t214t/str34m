import { Component, contentChildren, effect, input, signal } from '@angular/core';
import { ATabBodyComponent } from '../a-tab-body/a-tab-body.component';
import { ATabButtonComponent } from '../a-tab-button/a-tab-button.component';
import { ArgumentOutOfRangeError } from 'rxjs';

@Component({
  imports: [],
  selector: 'a-tab-group',
  styleUrl: './a-tab-group.component.scss',
  templateUrl: './a-tab-group.component.html',
  host: {
    '[attr.class]': "'tab-position-' + tabPosition() + ' tab-button-size-' + tabFillStrategy()",
  },
})
export class ATabGroupComponent {
  public readonly tabFillStrategy = input<'min-content' | 'stretch'>('stretch');
  public readonly tabPosition = input<'top' | 'bottom' | 'left' | 'right'>('left');

  private readonly selectedTab = signal(0);

  private readonly tabButtons = contentChildren(ATabButtonComponent);
  private readonly tabBodies = contentChildren(ATabBodyComponent);

  constructor() {
    effect(() => {
      if (this.tabBodies().length !== this.tabButtons().length) {
        throw new RangeError('Tab bodies and tab buttons must have same coutn');
      }

      this.tabButtons().at(0)?.activeTab.set(true);
    });

    effect(() => {
      const selected = this.selectedTab();

      this.tabBodies().forEach((tab, index) => {
        tab.tabClass.set(index === selected ? 'active' : 'inactive');
      });
    });

    effect(() => {
      this.tabButtons().forEach((button, index) => {
        button.onClick.subscribe(() => {
          this.selectedTab.set(index);

          this.tabButtons().forEach((button, idx) => {
            button.activeTab.set(idx === index);
          });
        });
      });
    });
  }
}
