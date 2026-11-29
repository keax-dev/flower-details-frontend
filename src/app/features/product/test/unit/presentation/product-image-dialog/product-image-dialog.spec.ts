import { TestBed } from '@angular/core/testing';
import { Product } from '@features/product/models/product.model';
import { ProductImageDialog } from '@features/product/presentation/product-image-dialog/product-image-dialog';
import { ProductApiService } from '@features/product/services/product-api.service';
import { NotificationService } from '@core/notification/notification.service';
import { NzUploadFile } from 'ng-zorro-antd/upload';
import { of } from 'rxjs';

const PRODUCT: Product = {
  id: 1,
  category: { id: 2, title: 'Ramos' },
  title: 'Ramo de rosas',
  description: 'Docena de rosas rojas',
  price: 25,
  active: true,
  images: [],
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};

async function createComponent() {
  const productApiService = {
    deleteImage: vi.fn(() => of(PRODUCT)),
    updateImagePositions: vi.fn(() => of(PRODUCT)),
    uploadImages: vi.fn(() => of(PRODUCT)),
  };
  const notificationService = {
    success: vi.fn(),
    error: vi.fn(),
    errorApi: vi.fn(),
    warning: vi.fn(),
  };

  await TestBed.configureTestingModule({
    imports: [ProductImageDialog],
    providers: [
      { provide: ProductApiService, useValue: productApiService },
      { provide: NotificationService, useValue: notificationService },
    ],
  }).compileComponents();

  const fixture = TestBed.createComponent(ProductImageDialog);
  fixture.componentRef.setInput('product', PRODUCT);
  return { fixture, notificationService, productApiService };
}

function selectedImage(): NzUploadFile {
  return Object.assign(new File(['image'], 'roses.png', { type: 'image/png' }), {
    uid: 'image-1',
  }) as unknown as NzUploadFile;
}

describe('ProductImageDialog', () => {
  it('rejects unsupported, empty and oversized files before queuing them', async () => {
    const { fixture, notificationService, productApiService } = await createComponent();
    for (const file of [
      { uid: 'svg', name: 'x.svg', size: 100, type: 'image/svg+xml' },
      { uid: 'empty', name: 'x.png', size: 0, type: 'image/png' },
      { uid: 'big', name: 'x.png', size: 5 * 1024 * 1024 + 1, type: 'image/png' },
    ])
      fixture.componentInstance['queueImage'](file);
    expect(fixture.componentInstance['fileList']).toEqual([]);
    expect(notificationService.warning).toHaveBeenCalledTimes(3);
    expect(productApiService.uploadImages).not.toHaveBeenCalled();
  });

  it('limits the total bytes of an upload', async () => {
    const { fixture, notificationService } = await createComponent();
    for (let index = 0; index < 5; index++) {
      fixture.componentInstance['queueImage']({ uid: String(index), name: 'x.png', size: 5 * 1024 * 1024, type: 'image/png' });
    }
    expect(fixture.componentInstance['fileList']).toHaveLength(4);
    expect(notificationService.warning).toHaveBeenCalledOnce();
  });
  it('queues a selected image without sending it to the API', async () => {
    const { fixture, productApiService } = await createComponent();

    fixture.componentInstance['queueImage'](selectedImage());

    expect(fixture.componentInstance['fileList']).toHaveLength(1);
    expect(productApiService.uploadImages).not.toHaveBeenCalled();
  });

  it('does not upload when there are no queued files or an upload is already in progress', async () => {
    const { fixture, notificationService, productApiService } = await createComponent();

    fixture.componentInstance['saveImages']();
    fixture.componentInstance['isUploading'].set(true);
    fixture.componentInstance['saveImages']();

    expect(notificationService.warning).toHaveBeenCalledWith('Selecciona al menos una imagen para guardar.');
    expect(productApiService.uploadImages).not.toHaveBeenCalled();
  });

  it('does not attempt a download when the queued entry has no browser file', async () => {
    const { fixture } = await createComponent();

    expect(() => fixture.componentInstance['downloadImage']({ uid: 'missing', name: 'missing.png' } as NzUploadFile)).not.toThrow();
  });

  it('sends every queued image when the user saves', async () => {
    const { fixture, notificationService, productApiService } = await createComponent();
    const image = selectedImage();

    fixture.componentInstance['queueImage'](image);
    fixture.componentInstance['saveImages']();

    expect(productApiService.uploadImages).toHaveBeenCalledWith(PRODUCT.id, [image]);
    expect(fixture.componentInstance['fileList']).toEqual([]);
    expect(notificationService.success).toHaveBeenCalledWith('Imagenes guardadas correctamente.');
  });

  it('saves the order generated with the movement controls', async () => {
    const { fixture, productApiService } = await createComponent();
    fixture.componentRef.setInput('product', {
      ...PRODUCT,
      images: [
        {
          id: 4,
          url: '/first.png',
          originalFileName: 'first.png',
          contentType: 'image/png',
          sizeBytes: 1,
          sortOrder: 0,
        },
        {
          id: 5,
          url: '/second.png',
          originalFileName: 'second.png',
          contentType: 'image/png',
          sizeBytes: 1,
          sortOrder: 1,
        },
      ],
    });
    fixture.componentRef.setInput('isOpen', true);
    fixture.detectChanges();

    fixture.componentInstance['startChangingPositions']();
    fixture.componentInstance['moveImage'](5, -1);
    fixture.componentInstance['savePositions']();

    expect(productApiService.updateImagePositions).toHaveBeenCalledWith(PRODUCT.id, [
      { imageId: 5, sortOrder: 0 },
      { imageId: 4, sortOrder: 1 },
    ]);
  });
});
