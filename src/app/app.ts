import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component} from '@angular/core';

import { RouterOutlet } from '@angular/router';
import { SidebarComponent } from './component/sidebar/sidebar.component';
import { InfiniteScrollComponent } from './component/infinite-scroll/infinite-scroll.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, SidebarComponent, InfiniteScrollComponent],
  templateUrl: './app.html',
  styleUrl: './app.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  protected readonly title = 'STR34M';
}
