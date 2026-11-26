import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Post, SimpleTag } from '../model';
import {
  BehaviorSubject,
  catchError,
  EMPTY,
  exhaustMap,
  forkJoin,
  map,
  Observable,
  of,
  scan,
  shareReplay,
  startWith,
  Subject,
  switchMap,
  take,
  tap,
} from 'rxjs';
import { SettingsService, APIService } from './';
import { RefreshPostEvent } from '../event/refresh-post.event';

@Injectable({
  providedIn: 'root',
})
export class PostService {
  private readonly textDecoder = document.createElement('textarea');

  protected readonly api = inject(APIService);
  protected readonly http = inject(HttpClient);
  protected readonly settings = inject(SettingsService);

  private readonly loadMore$ = new Subject<void>();
  private readonly searchStarter$ = new Subject<void>();

  public readonly includedTags = new BehaviorSubject<SimpleTag[]>([]);
  public readonly excludedTags = new BehaviorSubject<SimpleTag[]>([]);

  public readonly posts$ = this.searchStarter$.pipe(
    switchMap(() =>
      this.getTagsString().pipe(
        switchMap((tags) => {
          let offset = 0;
          let hasMore = true;

          return this.loadMore$.pipe(
            startWith(void 0),
            exhaustMap(() => {
              if (!hasMore) {
                return EMPTY;
              }

              return this.http
                .get(this.api.getPostURL(offset, tags), {
                  responseType: 'text',
                })
                .pipe(
                  switchMap((response) => {
                    try {
                      const posts = JSON.parse(response) as Post[];
                      return of(posts.map((post) => Post.from(post)));
                    } catch {
                      throw new SyntaxError(response);
                    }
                  }),
                  tap((posts) => {
                    offset += 1;
                    hasMore = posts.length > 0;
                  }),
                );
            }),
            scan((allPosts, posts) => {
              const uniquePosts = new Map(allPosts.map((post) => [post.id, post]));

              posts.forEach((post) => {
                if (!uniquePosts.has(post.id)) {
                  uniquePosts.set(post.id, post);
                }
              });

              return [...Array.from(uniquePosts.values()).sort((a, b) => b.id - a.id)];
            }, [] as Post[]),
          );
        }),
      ),
    ),
    shareReplay({ bufferSize: 1, refCount: true }),
  );

  public readonly postCount$ = this.searchStarter$.pipe(
    switchMap(() =>
      this.getTagsString().pipe(
        switchMap((tags) =>
          this.http
            .get(
              this.api
                .getPostURL(0, tags)
                .replace('json=1', 'json=0')
                .replace(`limit=${this.settings.entries.postsPerPage.get()}`, `limit=0`),
              {
                responseType: 'text',
              },
            )
            .pipe(
              map((xml) => new DOMParser().parseFromString(xml, 'application/xml')),
              shareReplay({ bufferSize: 1, refCount: false }),
            ),
        ),
        map((xml) => Number(xml.querySelector('posts')?.getAttribute('count') ?? 0)),
      ),
    ),
  );

  public readonly handleIncludeSelect = (value: SimpleTag) => {
    this.tagsHandler(this.includedTags, value);

    if (this.excludedTags.getValue().some((tag) => tag === value)) {
      this.tagsHandler(this.excludedTags, value);
    }
  };

  public readonly handleExcludeSelect = (value: SimpleTag) => {
    this.tagsHandler(this.excludedTags, value);

    if (this.includedTags.getValue().some((tag) => tag.value === value.value)) {
      this.tagsHandler(this.includedTags, value);
    }
  };

  public async refreshPosts() {
    this.searchStarter$.next();
    await new Promise<void>((res) => setTimeout(res, 150));
    window.dispatchEvent(new RefreshPostEvent(0, 'smooth'));
  }

  public loadMorePosts(): void {
    this.loadMore$.next();
  }

  public getAutoComplete(input: string) {
    return this.http.get<Array<SimpleTag>>(this.api.getAutoCompleteURL(input)).pipe(
      map((simpleTags) =>
        simpleTags
          .map((tag) => {
            const fixedTag = tag;

            this.textDecoder.innerHTML = tag.label;
            fixedTag.label = this.textDecoder.value;

            this.textDecoder.innerHTML = tag.value;
            fixedTag.value = this.textDecoder.value;

            return fixedTag;
          })
          .reduce((acc, value) => {
            const fixedTag = value;
            fixedTag.value = fixedTag.value.replaceAll('\\', '').trim();

            if (!acc.some((item) => item.value === value.value)) {
              acc.push(fixedTag);
            }

            return acc;
          }, [] as SimpleTag[]),
      ),
    );
  }

  private getTagsString(): Observable<string> {
    return forkJoin({
      includedTags: this.includedTags.pipe(take(1)),
      excludedTags: this.excludedTags.pipe(take(1)),
    }).pipe(
      map(({ includedTags, excludedTags }) => {
        const includeTags = includedTags.map((tag) => tag.value.trim()).filter(Boolean);

        const excludeTags = [
          ...excludedTags.map((tag) => tag.value.trim()),
          ...this.settings.entries.tagBlacklist.get().map((tag) => String(tag).trim()),
        ]
          .filter(Boolean)
          .map((tag) => tag.replace(/^-+/, ''))
          .filter((tag, index, list) => list.indexOf(tag) === index);

        return [...includeTags, ...excludeTags.map((tag) => `-${tag}`)].join(' ');
      }),
    );
  }

  private tagsHandler(tagsSubject: BehaviorSubject<SimpleTag[]>, tag: SimpleTag) {
    if (!tagsSubject.getValue().some((other) => tag.value === other.value)) {
      tagsSubject.next([...tagsSubject.getValue(), tag]);
    } else {
      tagsSubject.next(tagsSubject.getValue().filter((other) => other.value !== tag.value));
    }
  }
}
