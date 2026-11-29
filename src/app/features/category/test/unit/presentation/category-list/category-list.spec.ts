import { TestBed } from '@angular/core/testing';
import { NotificationService } from '@core/notification/notification.service';
import { Category } from '@features/category/models/category.model';
import { CategoryList } from '@features/category/presentation/category-list/category-list';
import { CategoryApiService } from '@features/category/services/category-api.service';
import { PageResponse } from '@shared/domain/pagination/page-response.model';
import { of } from 'rxjs';

const CATEGORY: Category = {
  id: 1,
  title: 'Cumpleaños',
  description: '<p>Arreglos para celebrar</p>',
  active: true,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};

const PAGE: PageResponse<Category> = { items: [CATEGORY], page: 0, size: 10, totalElements: 11, totalPages: 2 };

async function createComponent() {
  const categoryApiService = { listForAdministration: vi.fn(() => of(PAGE)), delete: vi.fn(() => of(void 0)) };
  const notificationService = { success: vi.fn(), errorApi: vi.fn() };

  await TestBed.configureTestingModule({
    imports: [CategoryList],
    providers: [
      { provide: CategoryApiService, useValue: categoryApiService },
      { provide: NotificationService, useValue: notificationService },
    ],
  }).compileComponents();

  const fixture = TestBed.createComponent(CategoryList);
  fixture.detectChanges();
  return { fixture, categoryApiService, notificationService };
}

describe('CategoryList', () => {
  it('loads and renders the administrative category list', async () => {
    const { fixture, categoryApiService } = await createComponent();

    expect(categoryApiService.listForAdministration).toHaveBeenCalledWith(0, 10);
    expect(fixture.nativeElement.textContent).toContain('Cumpleaños');
    expect(fixture.nativeElement.textContent).toContain('11 categorías registradas');
  });

  it('changes pages only when a page is available', async () => {
    const { fixture, categoryApiService } = await createComponent();
    categoryApiService.listForAdministration.mockClear();
    const component = fixture.componentInstance;

    component['nextPage']();
    component['pageResponse'].set({ ...PAGE, page: 1 });
    component['previousPage']();

    expect(categoryApiService.listForAdministration).toHaveBeenNthCalledWith(1, 1, 10);
    expect(categoryApiService.listForAdministration).toHaveBeenNthCalledWith(2, 0, 10);
  });

  it('deletes a category and returns to the prior page when it was the final item', async () => {
    const { fixture, categoryApiService, notificationService } = await createComponent();
    const component = fixture.componentInstance;
    component['pageResponse'].set({ ...PAGE, page: 1 });
    component['categories'].set([CATEGORY]);
    categoryApiService.listForAdministration.mockClear();

    component['deleteCategory'](CATEGORY);

    expect(categoryApiService.delete).toHaveBeenCalledWith(CATEGORY.id);
    expect(categoryApiService.listForAdministration).toHaveBeenCalledWith(0, 10);
    expect(notificationService.success).toHaveBeenCalledWith('Categoría eliminada correctamente.');
  });
});
