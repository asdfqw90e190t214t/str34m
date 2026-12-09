import { Injectable } from '@angular/core';
import { FormGroup } from '../form/form-group';
import { BehaviorSubject } from 'rxjs';

type SettingType<T> = T extends readonly unknown[]
  ? 'array'
  : T extends string
    ? 'string'
    : T extends number
      ? 'number'
      : T extends boolean
        ? 'boolean'
        : T extends bigint
          ? 'bigint'
          : T extends symbol
            ? 'symbol'
            : T extends undefined
              ? 'undefined'
              : 'object';

type SettingPattern<T> = T extends string ? RegExp : T extends readonly string[] ? RegExp : never;

type SettingsEntries = {
  githubAPIKey: Setting<string>;
  r34APIKey: Setting<string>;
  r34UID: Setting<number>;
  loopEnabled: Setting<boolean>;
  autoloadMorePosts: Setting<boolean>;
  postsPerPage: Setting<number>;
  tagBlacklist: Setting<Array<string>>;
  tagPresets: Setting<Array<string>>;
};

type SettingValues<T> = {
  [K in keyof T]: T[K] extends Setting<infer V> ? V : never;
};

type SettingsForm = FormGroup<SettingValues<SettingsEntries>>;

type SettingsListEntry = {
  [K in keyof SettingsEntries]: {
    key: K;
    type: SettingsEntries[K]['type'];
    setting: SettingsEntries[K];
    control: SettingsForm['controls'][K];
  };
}[keyof SettingsEntries];

function setLSValue(key: string, value: any) {
  localStorage.setItem(key, typeof value === 'object' ? JSON.stringify(value) : String(value));
}

export class Setting<T> {
  private _value: BehaviorSubject<T>;

  public readonly tooltip: string;
  public readonly type: SettingType<T>;
  public readonly entryType?: 'string' | 'number';
  public readonly pattern?: SettingPattern<T>;
  public readonly render: boolean;

  constructor(
    localStorageKey: string,
    fallback: T extends readonly unknown[] ? T : never,
    label: string,
    entryType: 'string' | 'number',
    tooltip?: string,
    pattern?: SettingPattern<T>,
    render?: boolean,
  );

  constructor(
    localStorageKey: string,
    fallback: T extends readonly unknown[] ? never : T,
    label: string,
    tooltip?: string,
    pattern?: SettingPattern<T>,
  );

  constructor(
    private readonly localStorageKey: string,
    fallback: T,
    private label: string,
    entryTypeOrTooltip?: 'string' | 'number' | string,
    tooltipOrPattern?: string | SettingPattern<T>,
    pattern?: SettingPattern<T>,
    render?: boolean,
  ) {
    this.render = render ?? true;
    this.entryType = Array.isArray(fallback)
      ? (entryTypeOrTooltip as 'string' | 'number' | undefined)
      : undefined;

    this.type = (Array.isArray(fallback) ? 'array' : typeof fallback) as SettingType<T>;

    this.tooltip = Array.isArray(fallback)
      ? typeof tooltipOrPattern === 'string'
        ? tooltipOrPattern
        : ''
      : (entryTypeOrTooltip ?? '');

    this.pattern = (
      Array.isArray(fallback)
        ? pattern
        : tooltipOrPattern instanceof RegExp
          ? tooltipOrPattern
          : undefined
    ) as SettingPattern<T> | undefined;

    const raw = localStorage.getItem(localStorageKey);

    if (raw === null) {
      this._value = new BehaviorSubject<T>(fallback);
      setLSValue(localStorageKey, fallback);
      return;
    }

    let value: T;

    switch (this.type) {
      case 'array':
      case 'object': {
        try {
          value = JSON.parse(raw) as T;
        } catch {
          value = fallback;
        }
        break;
      }

      case 'string': {
        value = raw as T;
        break;
      }

      case 'number': {
        const parsed = Number(raw);
        value = (isNaN(parsed) ? fallback : parsed) as T;
        break;
      }

      case 'boolean': {
        value = (raw === 'true' ? true : raw === 'false' ? false : fallback) as T;
        break;
      }

      default:
        throw new Error('Invalid setting value');
    }

    this._value = new BehaviorSubject<T>(this.validate(value) ? value : fallback);

    if (!this.validate(value)) {
      setLSValue(localStorageKey, fallback);
    }
  }

  public asObservable() {
    return this._value.asObservable();
  }

  public getLabel(): string {
    return this.label;
  }

  public get() {
    return this._value.getValue();
  }

  public validate(value: T): boolean {
    if (!this.pattern) {
      return true;
    }

    const values = Array.isArray(value) ? value : [value];

    return values.every((entry) => {
      if (typeof entry !== 'string') {
        return false;
      }

      this.pattern!.lastIndex = 0;
      return this.pattern!.test(entry);
    });
  }

  public set(value: T): void {
    this._value.next(value);
    setLSValue(this.localStorageKey, value);
  }
}

@Injectable({
  providedIn: 'root',
})
export class SettingsService {
  private readonly LS_PREF = 'R34V3_';
  private readonly GH_API_KEY = `${this.LS_PREF}GITHUB_API_KEY`;
  private readonly R34_API_KEY = `${this.LS_PREF}R34_API_KEY`;
  private readonly R34_UID_KEY = `${this.LS_PREF}R34_UID_KEY`;
  private readonly LOOP_ENABLED = `${this.LS_PREF}LOOP_ENABLED`;
  private readonly AUTOLOAD_POSTS = `${this.LS_PREF}AUTOLOAD_POSTS`;
  private readonly POSTS_PER_PAGE = `${this.LS_PREF}POSTS_PER_PAGE`;
  private readonly TAG_BLACKLIST = `${this.LS_PREF}TAG_BLACKLIST`;
  private readonly TAG_PRESETS = `${this.LS_PREF}TAG_PRESETS`;

  public readonly entries: SettingsEntries = {
    githubAPIKey: new Setting<string>(this.GH_API_KEY, '', 'GitHub API Key'),
    r34APIKey: new Setting<string>(this.R34_API_KEY, '', 'R34 API Key'),
    r34UID: new Setting<number>(this.R34_UID_KEY, 0, 'R34 User ID'),
    loopEnabled: new Setting<boolean>(this.LOOP_ENABLED, false, 'Loop Enabled'),
    autoloadMorePosts: new Setting<boolean>(this.AUTOLOAD_POSTS, false, 'Autoload Posts'),
    postsPerPage: new Setting<number>(this.POSTS_PER_PAGE, 50, 'Posts Per Page'),
    tagBlacklist: new Setting<Array<string>>(
      this.TAG_BLACKLIST,
      [],
      'Tag Blacklist',
      'string',
      undefined,
      /^[a-zA-Z0-9_]+$/,
    ),
    tagPresets: new Setting<Array<string>>(
      this.TAG_PRESETS,
      [],
      'Tag Presets',
      'string',
      'Format (excluding quotes): "NAME:tag1,tag2|tag3,tag4',
      /^[^:\s]+:[^,|]+(?:,[^,|]+)*(?:\|[^,|]+(?:,[^,|]+)*)?$/,
      false
    ),
  };

  public readonly form: FormGroup<SettingValues<SettingsEntries>> = new FormGroup(
    Object.fromEntries(
      Object.entries(this.entries).map(([key, setting]) => [key, setting.get()]),
    ) as SettingValues<SettingsEntries>,
  );

  private readonly subscription$ = this.form.valueChanges().subscribe((value) => {
    for (const [key, setting] of Object.entries(this.entries) as [
      keyof SettingsEntries,
      Setting<any>,
    ][]) {
      const control = this.form.controls[key];
      const valid = setting.validate(value[key]);

      control.setInvalid(!valid);

      if (valid && value[key] !== setting.get()) {
        setting.set(value[key]);
      }
    }
  });

  [Symbol.dispose]() {
    this.subscription$.unsubscribe();
  }

  public asList(excludeNoRender: boolean): SettingsListEntry[] {
    return (
      (Object.keys(this.entries) as (keyof SettingsEntries)[]).map((key) => ({
        key,
        type: this.entries[key].type,
        setting: this.entries[key],
        control: this.form.controls[key],
      })) as SettingsListEntry[]
    ).filter((entry) => {
      if (excludeNoRender) {
        return entry.setting.render;
      }

      return true;
    });
  }
}
