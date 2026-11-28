import { Component, computed, input } from '@angular/core';

@Component({
  selector: 'app-whatsapp-share',
  template: `
    <a
      [href]="shareUrl()"
      aria-label="Compartir en WhatsApp (se abre en otra pestaña)"
      title="Compartir en WhatsApp"
      class="whatsapp-share"
      target="_blank"
      rel="noopener noreferrer"
    >
      <svg aria-hidden="true" focusable="false" width="24" height="24" viewBox="0 0 24 24">
        <path
          d="M21 11.5a9.5 9.5 0 0 1-14.1 8.3L2 21l1.3-4.7A9.5 9.5 0 1 1 21 11.5Z"
          fill="none"
          stroke="currentColor"
          stroke-width="1.7"
          stroke-linejoin="round"
        />
        <path
          d="M7.4 6.5c-.4 0-1.4.8-1.4 2.1 0 2.7 4.4 7.2 7.7 7.8 1.3.2 2.9-.7 2.9-1.6 0-.3-.1-.5-.4-.6l-2-1c-.3-.1-.5 0-.7.3l-.8 1c-.2.2-.4.2-.7.1-1.5-.6-2.8-1.8-3.5-3.2-.2-.3-.1-.5.1-.7l.6-.8c.2-.2.2-.5.1-.7l-.9-2.2c-.1-.3-.3-.5-.6-.5Z"
          fill="currentColor"
        />
      </svg>
    </a>
  `,
  styleUrl: './whatsapp-share.css',
})
export class WhatsappShare {
  readonly url = input.required<string>();
  readonly title = input('');

  protected readonly shareUrl = computed(() => {
    const shareUrl = new URL('https://wa.me/');
    const title = this.title().trim();
    shareUrl.searchParams.set('text', title ? `${title}\n${this.url()}` : this.url());
    return shareUrl.href;
  });
}
