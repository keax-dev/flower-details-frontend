import { NgOptimizedImage } from '@angular/common';
import { Component, computed, input, linkedSignal } from '@angular/core';

export interface CarouselImage {
  readonly url: string;
  readonly alt?: string;
}

@Component({
  selector: 'app-image-carousel',
  imports: [NgOptimizedImage],
  templateUrl: './image-carousel.html',
  styleUrl: './image-carousel.css',
})
export class ImageCarousel {
  readonly images = input.required<readonly CarouselImage[]>();
  readonly label = input('Galería de imágenes');
  readonly compact = input(false);
  readonly priority = input(false);

  protected readonly selectedIndex = linkedSignal({ source: this.images, computation: () => 0 });
  protected readonly activeImages = computed(() => this.images().slice(this.selectedIndex(), this.selectedIndex() + 1));
  protected readonly imageLoaded = linkedSignal({ source: this.activeImages, computation: () => false });

  protected select(index: number): void {
    if (index >= 0 && index < this.images().length) this.selectedIndex.set(index);
  }

  protected move(direction: number): void {
    const count = this.images().length;
    if (count > 1) this.select((this.selectedIndex() + direction + count) % count);
  }
}
