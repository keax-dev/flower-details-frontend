import { TestBed } from '@angular/core/testing';
import { NotificationService } from '@core/notification/notification.service';
import { NzMessageService } from 'ng-zorro-antd/message';

describe('NotificationService', () => {
  async function createService() {
    const messageService = { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() };
    await TestBed.configureTestingModule({
      providers: [NotificationService, { provide: NzMessageService, useValue: messageService }],
    }).compileComponents();
    return { service: TestBed.inject(NotificationService), messageService };
  }

  it('escapes text before displaying every notification level', async () => {
    const { service, messageService } = await createService();
    const message = `<script>alert('xss')</script> & "`;

    service.success(message);
    service.error(message);
    service.warning(message);
    service.info(message);

    const escaped = '&lt;script&gt;alert(&#39;xss&#39;)&lt;/script&gt; &amp; &quot;';
    expect(messageService.success).toHaveBeenCalledWith(escaped);
    expect(messageService.error).toHaveBeenCalledWith(escaped);
    expect(messageService.warning).toHaveBeenCalledWith(escaped);
    expect(messageService.info).toHaveBeenCalledWith(escaped);
  });

  it('displays API errors whether they are single messages or a list', async () => {
    const { service, messageService } = await createService();

    service.errorApi('Un error');
    service.errorApi(['Primer error', 'Segundo error']);

    expect(messageService.error).toHaveBeenNthCalledWith(1, 'Un error');
    expect(messageService.error).toHaveBeenNthCalledWith(2, 'Primer error');
    expect(messageService.error).toHaveBeenNthCalledWith(3, 'Segundo error');
  });
});
