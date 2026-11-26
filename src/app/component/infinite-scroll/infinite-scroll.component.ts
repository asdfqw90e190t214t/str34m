import {
  Component,
  ElementRef,
  inject,
  viewChildren,
  OnDestroy,
  viewChild,
  signal,
} from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { PostService, SettingsService } from '../../service';
import { AsyncPipe } from '@angular/common';
import { ACardComponent } from '../a-card/a-card.component';
import { AChipComponent } from '../a-chip/a-chip.component';
import { combineLatest, fromEvent, map, take } from 'rxjs';
import { Post, SimpleTag } from '../../model';
import { AIconComponent } from '../a-icon/a-icon.component';
import { AButtonComponent } from '../a-button/a-button.component';
import { RefreshPostEvent } from '../../event/refresh-post.event';

interface MediaLoadTask {
  element: HTMLImageElement | HTMLVideoElement;
  src: string;
  start: () => void;
  cancel?: () => void;
}

@Component({
  imports: [AsyncPipe, ACardComponent, AChipComponent, AIconComponent, AButtonComponent],
  selector: 'infinite-scroll',
  styleUrl: './infinite-scroll.component.scss',
  templateUrl: './infinite-scroll.component.html',
  host: {
    '(document:keyup)': 'handleKeyUp($event)',
  },
})
export class InfiniteScrollComponent implements OnDestroy {
  protected readonly postService = inject(PostService);
  protected readonly settings = inject(SettingsService);

  private readonly host: ElementRef<HTMLElement> = inject(ElementRef<HTMLElement>);

  protected readonly zoomedIn = signal(false);
  protected readonly mediaQueue = signal<MediaLoadTask[]>([]);
  protected readonly fullscreenPost = signal<Post | undefined>(undefined);

  private activeMediaLoad?: MediaLoadTask;

  private readonly loadMoreElement = viewChild<ElementRef<HTMLElement>>('loadMore');

  protected readonly postElements =
    viewChildren<ElementRef<HTMLImageElement | HTMLVideoElement>>('postMedia');

  private readonly observers = new Map<HTMLVideoElement, IntersectionObserver>();
  private readonly observedElements = new Set<HTMLImageElement | HTMLVideoElement>();

  private readonly loadMoreObserver = new IntersectionObserver(
    ([entry]) => {
      if (entry.isIntersecting) {
        this.postService.loadMorePosts();
      }
    },
    {
      root: this.host.nativeElement,
      rootMargin: '1000px 0px',
      threshold: 0,
    },
  );

  // Prefetch observer: queues media normally.
  private readonly lazyObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach(({ target, isIntersecting }) => {
        if (!isIntersecting) {
          return;
        }

        this.queueMedia(target as HTMLImageElement | HTMLVideoElement);
        this.lazyObserver.unobserve(target);
      });
    },
    {
      root: this.host.nativeElement,
      rootMargin: `${window.innerHeight * 3}px 0px`,
      threshold: 0,
    },
  );

  // Visible media gets priority over background preloads.
  private readonly priorityObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach(({ target, isIntersecting }) => {
        if (!isIntersecting) {
          return;
        }

        this.queueMedia(target as HTMLImageElement | HTMLVideoElement, true);
        this.priorityObserver.unobserve(target);
      });
    },
    {
      root: this.host.nativeElement,
      rootMargin: '0px',
      threshold: 0,
    },
  );

  constructor() {
    fromEvent<WheelEvent>(document, 'wheel', { passive: false }).subscribe((event) => {
      if (this.zoomedIn()) {
        return;
      }

      const fullscreenPost = this.fullscreenPost();

      if (!fullscreenPost || event.deltaY === 0) {
        return;
      }

      const postElement = this.host.nativeElement.querySelector<HTMLElement>(
        `#post-${fullscreenPost.id}`,
      );

      if (!postElement) {
        return;
      }

      const hostRect = this.host.nativeElement.getBoundingClientRect();
      const postRect = postElement.getBoundingClientRect();

      const atTop = postRect.top >= hostRect.top - 1;
      const atBottom = postRect.bottom <= hostRect.bottom + 1;

      if (event.deltaY < 0 ? !atTop : !atBottom) {
        return;
      }

      event.preventDefault();

      this.handleKeyUp({
        key: event.deltaY > 0 ? 'ArrowDown' : 'ArrowUp',
      });
    });

    fromEvent<RefreshPostEvent>(window, 'refreshpost').subscribe((event) => {
      this.host.nativeElement.scrollTo(event);
    });

    fromEvent<Event>(document, 'fullscreenchange').subscribe(async () => {
      if (document.fullscreenElement) {
        return;
      }

      const fullscreenPost = this.fullscreenPost();

      if (!fullscreenPost) {
        return;
      }

      this.fullscreenPost.set(undefined);
      this.zoomedIn.set(false);

      await Promise.all(this.host.nativeElement.getAnimations().map((anim) => anim.finished));

      const postElement = this.host.nativeElement.querySelector<HTMLElement>(
        `#post-${fullscreenPost.id}`,
      );

      if (!postElement) {
        return;
      }

      await this.scrollToPost({ elementRef: { nativeElement: postElement } });

      await Promise.all(
        Array.from(document.querySelectorAll('video')).map((video) => video.pause()),
      );
    });

    toObservable(this.fullscreenPost).subscribe(async (post) => {
      if (!post && document.fullscreenElement) {
        await document.exitFullscreen();
      }
    });

    combineLatest([
      toObservable(this.loadMoreElement),
      this.settings.form.controls.autoloadMorePosts.valueChanges(),
    ]).subscribe(([element, shouldAutoload]) => {
      if (element && shouldAutoload) {
        this.loadMoreObserver.observe(element.nativeElement);
      } else if (element) {
        this.loadMoreObserver.unobserve(element.nativeElement);
      }
    });

    toObservable(this.postElements).subscribe((posts) => {
      const elements = new Set(posts.map(({ nativeElement }) => nativeElement));

      this.observedElements.forEach((element) => {
        if (!elements.has(element)) {
          this.lazyObserver.unobserve(element);
          this.priorityObserver.unobserve(element);
          this.observedElements.delete(element);

          if (element instanceof HTMLVideoElement) {
            this.observers.get(element)?.disconnect();
            this.observers.delete(element);
          }

          const task = this.findMediaTask(element);

          if (task && this.activeMediaLoad !== task) {
            this.mediaQueue.update((queue) => queue.filter((item) => item !== task));
          }
        }
      });

      posts.forEach(({ nativeElement }) => {
        if (this.observedElements.has(nativeElement)) {
          return;
        }

        this.observedElements.add(nativeElement);

        this.lazyObserver.observe(nativeElement);
        this.priorityObserver.observe(nativeElement);

        if (nativeElement instanceof HTMLVideoElement) {
          const observer = new IntersectionObserver(
            ([entry]) => {
              if (entry.intersectionRatio < 0.6 && !nativeElement.paused) {
                nativeElement.pause();
              }
            },
            {
              threshold: 0.6,
            },
          );

          observer.observe(nativeElement);
          this.observers.set(nativeElement, observer);
        }
      });
    });
  }

  ngOnDestroy() {
    this.lazyObserver.disconnect();
    this.priorityObserver.disconnect();
    this.loadMoreObserver.disconnect();

    this.activeMediaLoad?.cancel?.();

    this.observers.forEach((observer) => observer.disconnect());
    this.observers.clear();
    this.observedElements.clear();
  }

  private queueMedia(element: HTMLImageElement | HTMLVideoElement, priority = false) {
    const existing = this.findMediaTask(element);

    if (existing) {
      if (priority && this.activeMediaLoad !== existing) {
        this.enqueueMediaLoad(existing, true);
      }

      return;
    }

    const src = element.dataset['src'];

    if (!src) {
      return;
    }

    const task: MediaLoadTask = {
      element,
      src,
      start: () => {
        if (!element.isConnected) {
          this.finishMediaLoad(task);
          return;
        }

        element.removeAttribute('data-src');

        const cleanup = () => {
          element.removeEventListener('load', cleanup);
          element.removeEventListener('error', cleanup);
          element.removeEventListener('loadeddata', cleanup);

          this.finishMediaLoad(task);
        };

        task.cancel = () => {
          element.removeEventListener('load', cleanup);
          element.removeEventListener('error', cleanup);
          element.removeEventListener('loadeddata', cleanup);

          if (element instanceof HTMLVideoElement) {
            element.pause();
            element.removeAttribute('src');
            element.load();
          } else {
            element.removeAttribute('src');
          }

          element.dataset['src'] = src;
          task.cancel = undefined;
        };

        if (element instanceof HTMLImageElement) {
          element.loading = 'eager';
          element.fetchPriority = priority ? 'high' : 'auto';

          element.addEventListener('load', cleanup, { once: true });
          element.addEventListener('error', cleanup, { once: true });

          element.src = src;

          if (element.complete) {
            queueMicrotask(cleanup);
          }
        } else {
          element.preload = 'auto';

          element.addEventListener('loadeddata', cleanup, { once: true });
          element.addEventListener('error', cleanup, { once: true });

          element.src = src;
          element.load();
        }
      },
    };

    this.enqueueMediaLoad(task, priority);
  }

  private findMediaTask(element: HTMLImageElement | HTMLVideoElement): MediaLoadTask | undefined {
    if (this.activeMediaLoad?.element === element) {
      return this.activeMediaLoad;
    }

    return this.mediaQueue().find((task) => task.element === element);
  }

  private enqueueMediaLoad(task: MediaLoadTask, priority = false) {
    const queue = this.mediaQueue();

    if (queue.includes(task) || this.activeMediaLoad === task) {
      if (!priority || this.activeMediaLoad === task) {
        return;
      }
    }

    if (priority) {
      if (this.activeMediaLoad) {
        const interrupted = this.activeMediaLoad;

        interrupted.cancel?.();
        this.activeMediaLoad = undefined;

        if (interrupted.element.isConnected) {
          this.mediaQueue.update((items) => [...items, interrupted]);
        }
      }

      this.mediaQueue.update((items) => [task, ...items.filter((item) => item !== task)]);
    } else {
      this.mediaQueue.update((items) => [...items, task]);
    }

    this.startNextMediaLoad();
  }

  private finishMediaLoad(task: MediaLoadTask) {
    if (this.activeMediaLoad !== task) {
      return;
    }

    this.activeMediaLoad = undefined;
    task.cancel = undefined;

    this.startNextMediaLoad();
  }

  private startNextMediaLoad() {
    if (this.activeMediaLoad) {
      return;
    }

    while (this.mediaQueue().length > 0) {
      const task = this.mediaQueue()[0];

      this.mediaQueue.update((queue) => queue.slice(1));

      if (!task.element.isConnected) {
        continue;
      }

      this.activeMediaLoad = task;
      task.start();

      return;
    }
  }

  protected handlePostTagClick(
    $event: PointerEvent,
    tag: string | SimpleTag,
    behavior: 'include' | 'exclude',
  ) {
    $event.preventDefault();
    $event.stopPropagation();

    const parsed = typeof tag === 'string' ? tag : tag.value;
    const split = parsed.split("'");

    this.postService
      .getAutoComplete(split[0])
      .pipe(take(1))
      .subscribe((tags) => {
        const found = tags.find((tag) => {
          if (split.length === 1) {
            return tag.value === split[0];
          } else {
            return split.every((part) => tag.value.includes(part));
          }
        });

        if (!found) {
          return;
        }

        if (behavior === 'include') {
          this.postService.handleIncludeSelect(found);
        } else {
          this.postService.handleExcludeSelect(found);
        }
      });
  }

  protected isIncluded(tag: string) {
    return this.postService.includedTags
      .asObservable()
      .pipe(map((tags) => tags.some((t) => t.value === tag)));
  }

  protected isExcluded(tag: string) {
    return this.postService.excludedTags
      .asObservable()
      .pipe(map((tags) => tags.some((t) => t.value === tag)));
  }

  protected async handleFullscreenClick(post: Post, element: ACardComponent) {
    if (document.fullscreenElement) {
      await Promise.all(
        Array.from(document.querySelectorAll('video')).map((video) => video.pause()),
      );

      await document.exitFullscreen();
      await this.scrollToPost(element);
      this.zoomedIn.set(false);
      this.fullscreenPost.set(undefined);
    } else {
      await this.host.nativeElement.requestFullscreen();
      await this.scrollToPost(element, true);

      const video = element.elementRef.nativeElement.querySelector('video');

      if (video) {
        await video.play();
      }

      this.zoomedIn.set(false);
      this.fullscreenPost.set(post);
    }
  }

  protected handleKeyUp($event: { key: string }) {
    this.postService.posts$
      .pipe(
        take(1),
        map((posts) => ({
          index: posts.findIndex((post) => post.id === this.fullscreenPost()?.id),
          posts,
        })),
      )
      .subscribe(async ({ index, posts }) => {
        if (index === -1) {
          return;
        }

        if ($event.key === 'ArrowUp') {
          index -= 1;
        } else if ($event.key === 'ArrowDown') {
          index += 1;
        } else {
          return;
        }

        this.zoomedIn.set(false);
        this.fullscreenPost.set(posts.at(Math.clamp(index, 0, posts.length)));

        const postElement = this.host.nativeElement.querySelector<HTMLElement>(
          `#post-${this.fullscreenPost()?.id}`,
        );

        if (!postElement) {
          return;
        }

        await this.scrollToPost({ elementRef: { nativeElement: postElement } });
      });
  }

  protected async scrollToPost(
    post: { elementRef: { nativeElement: HTMLElement } },
    immediate = false,
  ) {
    await Promise.all(this.host.nativeElement.getAnimations().map((anim) => anim.finished));
    await new Promise((resolve) => setTimeout(resolve, 150));

    const nextPost = post.elementRef.nativeElement;
    nextPost.scrollIntoView({ behavior: immediate ? 'instant' : 'smooth' });

    const media = nextPost.querySelector<HTMLImageElement | HTMLDivElement>(
      'img, .video-container',
    );

    if (!media) {
      return;
    }

    if (media instanceof HTMLImageElement) {
      media.focus();
    }

    const video = media.querySelector('video');

    if (video) {
      video.focus({ preventScroll: true });
      await video.play();
    }
  }

  protected handlePostClick(post: Post) {
    const fullscreenPost = this.fullscreenPost();

    if (!fullscreenPost || fullscreenPost.id !== post.id) {
      return;
    }

    if (!post.isTall) {
      return;
    }

    const zoomedIn = this.zoomedIn();

    if (zoomedIn) {
      const postElement = this.host.nativeElement.querySelector<HTMLElement>(
        `#post-${fullscreenPost.id}`,
      );

      postElement?.scrollIntoView({ behavior: 'instant' });
    }

    this.zoomedIn.set(!this.zoomedIn());
  }
}
