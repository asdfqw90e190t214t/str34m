import { Injectable } from '@angular/core';
import { SettingsService } from './';

@Injectable({
  providedIn: 'root',
})
export class APIService {
  private readonly prefix: string;

  constructor(private readonly settings: SettingsService) {
    this.prefix = `https://api.rule34.xxx/index.php?page=dapi`;
  }

  private buildURL(params: Record<string, string>) {
    const searchParams = new URLSearchParams();

    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        searchParams.set(key, value);
      }
    });

    return `${this.prefix}&${searchParams.toString()}`;
  }

  public getPostURL(page: number, tags: string) {
    return this.buildURL({
      q: 'index',
      s: 'post',
      pid: page.toString(),
      tags,
      json: '1',
      fields: 'tag_info',
      limit: this.settings.entries.postsPerPage.get().toString(),
      api_key: this.settings.entries.r34APIKey.get(),
      user_id: this.settings.entries.r34UID.get().toString(),
    });
  }

  public getAutoCompleteURL(input: string) {
    const searchParams = new URLSearchParams();
    searchParams.set('q', input);
    searchParams.set('api_key', this.settings.entries.r34APIKey.get());
    searchParams.set('user_id', this.settings.entries.r34UID.get().toString());
    return `https://api.rule34.xxx/autocomplete.php?${searchParams.toString()}`;
  }
}
