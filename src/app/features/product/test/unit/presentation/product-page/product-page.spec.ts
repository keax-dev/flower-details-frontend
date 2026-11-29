import { TestBed } from '@angular/core/testing';
import { NotificationService } from '@core/notification/notification.service';
import { CategoryApiService } from '@features/category/services/category-api.service';
import { Product } from '@features/product/models/product.model';
import { ProductPage } from '@features/product/presentation/product-page/product-page';
import { ProductApiService } from '@features/product/services/product-api.service';
import { of } from 'rxjs';

const PRODUCT: Product = {
  id: 1,
  category: { id: 2, title: 'Cumpleaños' },
  title: 'Ramo de rosas',
  description: 'Docena de rosas rojas',
  price: 25,
  active: true,
  images: [],
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};

describe('ProductPage', () => {
  async function createComponent() {
    await TestBed.configureTestingModule({
      imports: [ProductPage],
      providers: [
        {
          provide: ProductApiService,
          useValue: {
            listForManagement: vi.fn(() => of({ items: [], page: 0, size: 10, totalElements: 0, totalPages: 0 })),
            create: vi.fn(),
            update: vi.fn(),
            delete: vi.fn(),
          },
        },
        { provide: CategoryApiService, useValue: { listAll: vi.fn(() => of([])), listAllForAdministration: vi.fn(() => of([])) } },
        { provide: NotificationService, useValue: { success: vi.fn(), error: vi.fn(), errorApi: vi.fn(), warning: vi.fn() } },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(ProductPage);
    fixture.detectChanges();
    return fixture.componentInstance;
  }

  it('opens the form for a new product', async () => {
    const component = await createComponent();

    component['openCreateForm']();

    expect(component['editingProduct']()).toBeNull();
    expect(component['isFormVisible']()).toBe(true);
  });

  it('refreshes the list and opens image management after creating a product', async () => {
    const component = await createComponent();

    component['openCreateForm']();
    component['handleProductSaved'](PRODUCT);

    expect(component['editingProduct']()).toBeNull();
    expect(component['isFormVisible']()).toBe(false);
    expect(component['listRefreshVersion']()).toBe(1);
    expect(component['imageProduct']()).toBe(PRODUCT);
    expect(component['isImageManagerVisible']()).toBe(true);
  });
});
