import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type IconName =
  | 'aperture'
  | 'search'
  | 'sliders'
  | 'check'
  | 'expand'
  | 'heart'
  | 'more'
  | 'play'
  | 'close'
  | 'plus'
  | 'chevron'
  | 'sparkles'
  | 'fullscreen-enter'
  | 'fullscreen-exit';

@Component({
  selector: 'a-icon',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './a-icon.component.html',
  styleUrls: ['./a-icon.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AIconComponent {
  public readonly name = input<IconName>('aperture');
  public readonly filled = input(false);
  public readonly animateHover = input(false);
}
