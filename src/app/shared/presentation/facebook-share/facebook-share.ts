import { Component, computed, input } from '@angular/core';

@Component({
  selector: 'app-facebook-share',
  template: `
    <a
      [href]="shareUrl()"
      aria-label="Compartir en Facebook (se abre en otra pestaña)"
      title="Compartir en Facebook"
      class="facebook-share"
      target="_blank"
      rel="noopener noreferrer"
    >
      <svg aria-hidden="true" focusable="false" width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
        <path d="M13.5 21v-8h2.7l.4-3h-3.1V8.1c0-.9.3-1.5 1.6-1.5H17V3.9c-.3 0-1.5-.1-2.8-.1-2.8 0-4.7 1.7-4.7 4.8V10H7v3h2.5v8z" />
      </svg>
    </a>
  `,
  styleUrl: './facebook-share.css',
})
export class FacebookShare {
  readonly url = input.required<string>();

  protected readonly shareUrl = computed(() => {
    const shareUrl = new URL('https://www.facebook.com/sharer/sharer.php');
    shareUrl.searchParams.set('u', this.url());
    return shareUrl.href;
  });
}
