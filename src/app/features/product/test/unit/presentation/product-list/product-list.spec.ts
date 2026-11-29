import { TestBed } from '@angular/core/testing';
import { NotificationService } from '@core/notification/notification.service';
import { CategoryApiService } from '@features/category/services/category-api.service';
import { Product } from '@features/product/models/product.model';
import { ProductList } from '@features/product/presentation/product-list/product-list';
import { ProductApiService } from '@features/product/services/product-api.service';
import { PageResponse } from '@shared/domain/pagination/page-response.model';
import { of } from 'rxjs';

const PRODUCT: Product = {
  id: 1,
  category: { id: 2, title: 'Cumpleaños' },
  title: 'Ramo de rosas',
  description: '<p>Docena de rosas rojas</p>',
  price: 25,
  active: true,
  images: [],
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};

const PAGE: PageResponse<Product> = { items: [PRODUCT], page: 0, size: 10, totalElements: 11, totalPages: 2 };

async function createComponent() {
  const productApiService = { listForManagement: vi.fn(() => of(PAGE)), delete: vi.fn(() => of(void 0)) };
  const categoryApiService = { listAllForAdministration: vi.fn(() => of([PRODUCT.category])) };
  const notificationService = { success: vi.fn(), errorApi: vi.fn() };

  await TestBed.configureTestingModule({
    imports: [ProductList],
    providers: [
      { provide: ProductApiService, useValue: productApiService },
      { provide: CategoryApiService, useValue: categoryApiService },
      { provide: NotificationService, useValue: notificationService },
    ],
  }).compileComponents();

  const fixture = TestBed.createComponent(ProductList);
  fixture.detectChanges();
  return { fixture, productApiService, notificationService };
}

describe('ProductList', () => {
  it('loads and renders products and their available filters', async () => {
    const { fixture, productApiService } = await createComponent();

    expect(productApiService.listForManagement).toHaveBeenCalledWith(0, 10, {});
    expect(fixture.nativeElement.textContent).toContain('Ramo de rosas');
    expect(fixture.nativeElement.textContent).toContain('11 productos registrados');
    expect(fixture.nativeElement.querySelector('#product-filter-category option[value="2"]')?.textContent).toContain('Cumpleaños');
  });

  it('applies populated filters and navigates between pages', async () => {
    const { fixture, productApiService } = await createComponent();
    productApiService.listForManagement.mockClear();
    const component = fixture.componentInstance;
    component['filterForm'].setValue({
      q: ' rosas ',
      categoryId: '2',
      minPrice: 10,
      maxPrice: 30,
      active: 'true',
      sortBy: 'price',
      direction: 'asc',
    });

    component['applyFilters']();
    component['nextPage']();

    expect(productApiService.listForManagement).toHaveBeenNthCalledWith(1, 0, 10, {
      q: 'rosas',
      categoryId: 2,
      minPrice: 10,
      maxPrice: 30,
      active: true,
      sortBy: 'price',
      direction: 'asc',
    });
    expect(productApiService.listForManagement).toHaveBeenLastCalledWith(1, 10, expect.any(Object));
  });

  it('clears filters and refreshes after deleting the last product on a page', async () => {
    const { fixture, productApiService, notificationService } = await createComponent();
    const component = fixture.componentInstance;
    component['pageResponse'].set({ ...PAGE, page: 1 });
    component['products'].set([PRODUCT]);
    productApiService.listForManagement.mockClear();

    component['clearFilters']();
    component['deleteProduct'](PRODUCT);

    expect(productApiService.listForManagement).toHaveBeenNthCalledWith(1, 0, 10, {});
    expect(productApiService.delete).toHaveBeenCalledWith(PRODUCT.id);
    expect(productApiService.listForManagement).toHaveBeenLastCalledWith(0, 10, {});
    expect(notificationService.success).toHaveBeenCalledWith('Producto eliminado correctamente.');
  });
});
