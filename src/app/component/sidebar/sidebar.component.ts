import { ChangeDetectorRef, Component, ElementRef, inject, signal } from '@angular/core';
import { AIconComponent } from '../a-icon/a-icon.component';
import { ATextInputComponent } from '../a-text-input/a-text-input.component';
import { FormGroup } from '../../form/form-group';
import { AAutocompleteComponent } from '../a-autocomplete/a-autocomplete.component';
import { PostService, Setting, SettingsService } from '../../service';
import { debounceTime, switchMap } from 'rxjs';
import { SimpleTag } from '../../model';
import { ACardComponent } from '../a-card/a-card.component';
import { AChipComponent } from '../a-chip/a-chip.component';
import { ATabGroupComponent } from '../a-tab-group/a-tab-group.component';
import { ATabBodyComponent } from '../a-tab-body/a-tab-body.component';
import { ATabButtonComponent } from '../a-tab-button/a-tab-button.component';
import { AsyncPipe } from '@angular/common';
import { AButtonComponent } from '../a-button/a-button.component';
import { ANumberInputComponent } from '../a-number-input/a-number-input.component';
import { ASwitchComponent } from '../a-switch/a-switch.component';
import { AMultiInputComponent } from '../a-multi-input/a-multi-input.component';
import { StringFormControl } from '../../form/form-control';

@Component({
  imports: [
    AIconComponent,
    ATextInputComponent,
    AAutocompleteComponent,
    ACardComponent,
    AChipComponent,
    ATabGroupComponent,
    ATabBodyComponent,
    ATabButtonComponent,
    AsyncPipe,
    AButtonComponent,
    ANumberInputComponent,
    ASwitchComponent,
    AMultiInputComponent,
  ],
  selector: 'sidebar',
  styleUrl: './sidebar.component.scss',
  templateUrl: './sidebar.component.html',
})
export class SidebarComponent {
  private readonly elementRef = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly postService = inject(PostService);
  protected readonly settings = inject(SettingsService);
  protected readonly changeDetectorRef = inject(ChangeDetectorRef);

  protected readonly theme = signal<'light' | 'dark'>('dark');

  protected readonly form = new FormGroup<{
    includeQuery: string;
    excludeQuery: string;
  }>({
    includeQuery:'',
    excludeQuery: '',
  });

  protected readonly excludeAutocomplete$ = this.form.controls.excludeQuery.valueChanges().pipe(
    debounceTime(500),
    switchMap((value) => {
      return this.postService.getAutoComplete(SidebarComponent.underString(value ?? ''));
    }),
  );

  protected readonly includeAutocomplete$ = this.form.controls.includeQuery.valueChanges().pipe(
    debounceTime(500),
    switchMap((value) => {
      return this.postService.getAutoComplete(SidebarComponent.underString(value ?? ''));
    }),
  );

  constructor() {
    this.postService.includedTags.subscribe(() => {
      this.changeDetectorRef.markForCheck();
    });

    this.postService.excludedTags.subscribe(() => {
      this.changeDetectorRef.markForCheck();
    });
  }

  protected tagsFilter(t: SimpleTag, value: string | undefined) {
    return t.value.includes(SidebarComponent.underString(value ?? ''));
  }

  protected toggleTheme(): void {
    this.theme.update((value) => (value === 'light' ? 'dark' : 'light'));

    this.changeDetectorRef.detectChanges();

    this.refreshThemeContent();
  }

  protected setWindSpeed(speed: number) {
    const streaks = this.elementRef.nativeElement.querySelectorAll<HTMLElement>('.wind-streak');

    streaks.forEach((streak) => {
      streak.getAnimations().forEach((animation) => {
        animation.updatePlaybackRate(speed + Math.random() / 2.0);
      });
    });
  }

  private static underString(value?: string) {
    return (value || '').replaceAll(' ', '_');
  }

  private themeRefreshTimeout?: ReturnType<typeof setTimeout>;

  private refreshThemeContent(): void {
    const root = document.documentElement;
    root.classList.add('theme-refresh');

    void root.offsetHeight;

    clearTimeout(this.themeRefreshTimeout);

    this.themeRefreshTimeout = setTimeout(
      () => {
        root.classList.remove('theme-refresh');
      },
      window.matchMedia('prefers-reduced-motion: reduce') ? 0 : 250,
    );
  }

  protected throwInvalidFormSettingType(setting: string) : string{
    throw new TypeError(`Invalid form setting type: ${setting}`);
  }
}
