import {
  ApplicationRef,
  ComponentRef,
  createComponent,
  inject,
  Injectable,
  Injector,
  inputBinding,
  Type,
} from '@angular/core';
import { ACardComponent } from '../component/a-card/a-card.component';
import { AIconComponent } from '../component/a-icon/a-icon.component';

export type AlertType = 'info' | 'debug' | 'warning' | 'error';

export type CreateArgs = {
  lifetime?: number;
};

@Injectable({
  providedIn: 'root',
})
export class AlertService {
  private readonly appRef = inject(ApplicationRef);
  private readonly injector = inject(Injector);

  private readonly container: HTMLDivElement;

  constructor() {
    this.container = document.createElement('div');
    this.container.className = 'alert-container';

    this.container.onclick = (event)=>{
      if(event.target !== this.container){
        return;
      }

      this.container.querySelectorAll('.alert-popup-card').forEach((popup)=>{
        this.remove(popup as HTMLElement, 0);
      })
    }

    document.body.prepend(this.container);
  }

  public create<T>(
    type: AlertType,
    title: string,
    component: Type<T>,
    inputs?: Partial<Record<keyof T, unknown>> & CreateArgs,
  ): ComponentRef<T> & { close: () => void } {
    const popupCard = createComponent(ACardComponent, {
      environmentInjector: this.appRef.injector,
      bindings: [inputBinding('shadowed', () => true)],
    });

    const popupElement = popupCard.instance.elementRef.nativeElement;
    popupElement.classList.add('alert-popup', 'alert-popup-card');

    const transitionDuration =
      Number(getComputedStyle(document.body).transitionDuration.split(', ')[0].replace('s', '')) *
      1000;

    this.triggerRemove(popupElement, transitionDuration, inputs?.lifetime || 0);

    this.appRef.attachView(popupCard.hostView);
    this.container.prepend(popupElement);

    const headerRow = document.createElement('div');
    headerRow.classList.add('alert-header-row');

    const header = document.createElement('div');
    header.className = `alert-header alert-header-${type}`;
    header.textContent = title;

    const closeIcon = createComponent(AIconComponent, {
      environmentInjector: this.appRef.injector,
      bindings: [inputBinding('name', () => 'close')],
    });

    const closer = document.createElement('a-button');
    closer.classList.add('alert-closer');

    closer.onclick = () => {
      this.remove(popupElement, transitionDuration);
    };

    const iconRef = closeIcon.location.nativeElement;
    this.appRef.attachView(closeIcon.hostView);

    if (iconRef instanceof Element) {
      closer.append(iconRef);
    }

    headerRow.append(header);
    headerRow.append(closer);
    popupElement.append(headerRow);

    const host = createComponent(component, {
      environmentInjector: this.appRef.injector,
      elementInjector: this.injector,
    });

    this.appRef.attachView(host.hostView);

    popupElement.append(host.location.nativeElement);

    for (const [name, value] of Object.entries(inputs ?? {})) {
      host.setInput(name, value);
    }

    setTimeout(() => {
      popupElement.classList.add('alert-popup-present');
    }, 10);

    (host as any).close = () => this.remove(popupElement, transitionDuration);
    return host as ComponentRef<T> & { close: () => void };
  }

  private remove(popupElement: HTMLElement, transitionDuration: number) {
    popupElement.classList.remove('alert-popup-present');

    setTimeout(() => {
      popupElement.remove();
    }, transitionDuration);
  }

  private triggerRemove(popupElement: HTMLElement, transitionDuration: number, lifetime: number) {
    if (lifetime > 0) {
      setTimeout(() => {
        this.remove(popupElement, transitionDuration);
      }, lifetime);
    }
  }
}
