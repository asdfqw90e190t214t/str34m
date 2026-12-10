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
import { Post, SimpleTag, TagInfo } from '../../model';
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
  protected readonly activatedVideos = signal(new Set<number>());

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

        if (target instanceof HTMLVideoElement) {
          this.lazyObserver.unobserve(target);
          return;
        }

        this.queueMedia(target as HTMLImageElement);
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

        if (target instanceof HTMLVideoElement) {
          this.priorityObserver.unobserve(target);
          return;
        }

        this.queueMedia(target as HTMLImageElement, true);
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
      this.activatedVideos.set(new Set());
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
      this.syncFullscreenVideos();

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

      this.activatedVideos.update((activated) => {
        const currentIds = new Set(
          posts
            .map(({ nativeElement }) => nativeElement.closest<HTMLElement>('.post-container')?.id)
            .filter((id): id is string => !!id)
            .map((id) => Number(id.replace('post-', '')))
            .filter((id) => Number.isFinite(id)),
        );

        const next = new Set(
          Array.from(activated).filter((id) => {
            const video = posts
              .map(({ nativeElement }) => nativeElement)
              .find((element) => element.closest<HTMLElement>('.post-container')?.id === `post-${id}`);

            return currentIds.has(id) && video instanceof HTMLVideoElement && video.hasAttribute('src');
          }),
        );

        return next;
      });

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
    tag: TagInfo,
    behavior: 'include' | 'exclude',
  ) {
    $event.preventDefault();
    $event.stopPropagation();

    const simpleTag = {
      label: `${SimpleTag.encode(tag.tag)} (${tag.count})`,
      value: tag.tag,
    };

    if (behavior === 'include') {
      this.postService.handleIncludeSelect(simpleTag);
    } else {
      this.postService.handleExcludeSelect(simpleTag);
    }
  }

  protected handleVideoTrigger(post: Post, event: Event) {
    event.stopPropagation();

    const button = event.currentTarget as HTMLButtonElement;
    const video = button.parentElement?.querySelector<HTMLVideoElement>('video');

    if (!video) {
      return;
    }

    this.loadVideo(video);

    this.activatedVideos.update((activated) => {
      const next = new Set(activated);
      next.add(post.id);
      return next;
    });

    void this.playVideo(video);
  }

  private async playVideo(video: HTMLVideoElement) {
    try {
      await video.play();
    } catch (error) {
      if (
        error instanceof DOMException &&
        (error.name === 'AbortError' || error.name === 'NotAllowedError')
      ) {
        return;
      }

      throw error;
    }
  }

  private loadVideo(video: HTMLVideoElement) {
    const src = video.dataset['src'];

    if (!src || video.hasAttribute('src')) {
      return;
    }

    video.preload = 'auto';
    video.src = src;
    video.load();
  }

  private unloadVideo(video: HTMLVideoElement) {
    if (!video.hasAttribute('src')) {
      video.preload = 'none';
      return;
    }

    video.pause();
    video.removeAttribute('src');
    video.preload = 'none';
    video.load();
  }

  private syncFullscreenVideos() {
    const activePost = document.fullscreenElement ? this.fullscreenPost() : undefined;

    this.host.nativeElement.querySelectorAll<HTMLVideoElement>('video').forEach((video) => {
      const postElement = video.closest<HTMLElement>('.post-container');
      const isActive = !!activePost && postElement?.id === `post-${activePost.id}`;

      if (isActive) {
        this.loadVideo(video);
      } else {
        this.unloadVideo(video);

        const postId = Number(postElement?.id.replace('post-', ''));

        if (Number.isFinite(postId)) {
          this.activatedVideos.update((activated) => {
            const next = new Set(activated);
            next.delete(postId);
            return next;
          });
        }
      }
    });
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
      this.syncFullscreenVideos();
    } else {
      await this.host.nativeElement.requestFullscreen();
      this.fullscreenPost.set(post);
      this.syncFullscreenVideos();
      await this.scrollToPost(element, true);

      this.zoomedIn.set(false);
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
        this.syncFullscreenVideos();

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
      await this.playVideo(video);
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

  protected readonly SimpleTag = SimpleTag;
}
