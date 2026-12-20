import { ChangeDetectorRef, Component, ElementRef, inject, signal } from '@angular/core';
import { AIconComponent } from '../a-icon/a-icon.component';
import { ATextInputComponent } from '../a-text-input/a-text-input.component';
import { FormGroup } from '../../form/form-group';
import { AAutocompleteComponent } from '../a-autocomplete/a-autocomplete.component';
import { PostService, SettingsService } from '../../service';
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
import { TooltipDirective } from '../../directive/tooltip.directive';
import { ValidatedDirective } from '../../directive/validated.directive';
import { AlertService } from '../../service/alert.service';
import { ConfirmationDialogComponent } from '../confirmation-dialog/confirmation-dialog.component';
import { CreatePresetDialog } from '../create-preset-dialog/create-preset-dialog.component';

export type TagPreset = { name: string; include: SimpleTag[]; exclude: SimpleTag[] };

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
    TooltipDirective,
    ValidatedDirective,
  ],
  selector: 'sidebar',
  styleUrl: './sidebar.component.scss',
  templateUrl: './sidebar.component.html',
})
export class SidebarComponent {
  private readonly elementRef = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly alert = inject(AlertService);
  protected readonly postService = inject(PostService);
  protected readonly settings = inject(SettingsService);
  protected readonly changeDetectorRef = inject(ChangeDetectorRef);

  protected readonly theme = signal<'light' | 'dark'>('dark');

  protected readonly form = new FormGroup<{
    includeQuery: string;
    excludeQuery: string;
  }>({
    includeQuery: '',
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
    return t.value.toLowerCase().includes(SidebarComponent.underString(value ?? '').toLowerCase());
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

  protected throwInvalidFormSettingType(setting: string): string {
    throw new TypeError(`Invalid form setting type: ${setting}`);
  }

  protected parsePreset(rawPreset: string): TagPreset {
    return JSON.parse(rawPreset) as TagPreset;
  }

  protected applyPreset(preset: TagPreset) {
    this.postService.includedTags.next(preset.include);
    this.postService.excludedTags.next(preset.exclude);

    this.form.controls.includeQuery.set('');
    this.form.controls.excludeQuery.set('');
  }

  protected saveCurrentPreset() {
    const dialog = this.alert.create('info', 'Create Preset', CreatePresetDialog);

    dialog.instance
      .onConfirm((name) => {
        if (!name) {
          throw new Error('Name is required for preset creation!');
        }

        this.settings.entries.tagPresets.set([
          ...this.settings.entries.tagPresets.get(),
          JSON.stringify({
            name: name,
            include: this.postService.includedTags.getValue(),
            exclude: this.postService.excludedTags.getValue(),
          }),
        ]);

        dialog.close();
      })
      .onReject(() => {
        dialog.close();
      });
  }

  protected buildPresetTooltip(preset: TagPreset) {
    let result =
      (preset.include.length > 0 ? 'Include: ' : '') +
      preset.include.map((t) => t.value).join(', ');

    if (preset.include.length > 0 && preset.exclude.length > 0) {
      result += '\n';
    }

    return (
      result +
      (preset.exclude.length > 0 ? 'Exclude: ' : '') +
      preset.exclude.map((t) => t.value).join(', ')
    );
  }

  protected removePreset(name: string) {
    const dialog = this.alert.create(
      'warning',
      'Remove Preset Confirmation',
      ConfirmationDialogComponent,
      {
        text: 'Are you sure you want to remove this preset?',
      },
    );

    dialog.instance
      .onConfirm(() => {
        this.settings.entries.tagPresets.set(
          this.settings.entries.tagPresets
            .get()
            .filter((preset) => JSON.parse(preset).name !== name),
        );

        dialog.close();
      })
      .onReject(() => {
        dialog.close();
      });
  }

  protected resetState() {
    this.postService.includedTags.next([]);
    this.postService.excludedTags.next([]);

    this.postService.clearPosts();

    this.form.controls.includeQuery.set('');
    this.form.controls.excludeQuery.set('');
  }
}
