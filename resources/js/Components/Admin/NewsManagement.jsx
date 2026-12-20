import NewsFormModal from '@/Components/Admin/NewsFormModal';
import DeleteConfirmationModal from '@/Components/Admin/DeleteConfirmationModal';
import SuccessModal from '@/Components/Admin/SuccessModal';
import NewsViewModal from '@/Components/Admin/NewsViewModal';
import { MODAL_ACTION_ICON_CLASS } from '@/Components/Admin/adminModalFormStyles';
import {
    formatNewsDisplayDate,
} from '@/data/adminNewsData';
import { Eye, ImageOff, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { router } from '@inertiajs/react';
import { useCallback, useEffect, useMemo, useState } from 'react';

const ADD_BUTTON_CLASS =
    'inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-md bg-yellow-500 px-4 py-2.5 text-base font-bold text-black transition-all hover:bg-yellow-400 active:scale-[0.98] sm:w-auto md:text-sm';

const SEARCH_CLASS =
    'w-full min-h-[44px] rounded-md border border-neutral-800 bg-[#1a1a1a] py-2.5 pl-10 pr-4 text-base text-white placeholder:text-gray-500 focus:ring-2 focus:ring-yellow-500 focus:outline-none md:text-sm';

function NewsThumbnail({ images = [], title = '' }) {
    const [failed, setFailed] = useState(false);
    const primary = Array.isArray(images) && images.length > 0 ? images[0] : null;
    const extraCount = Array.isArray(images) && images.length > 1 ? images.length - 1 : 0;

    useEffect(() => {
        setFailed(false);
    }, [primary]);

    if (!primary || failed) {
        return (
            <div className="flex h-12 w-20 shrink-0 flex-col items-center justify-center rounded-lg border border-dashed border-neutral-700 bg-neutral-900/80 text-[10px] text-neutral-500">
                <ImageOff className="h-3.5 w-3.5 mb-0.5" />
                <span>No image</span>
            </div>
        );
    }

    return (
        <div className="relative h-12 w-20 shrink-0 overflow-hidden rounded-lg border border-neutral-800 bg-neutral-900">
            <img
                src={primary}
                alt={title}
                onError={() => setFailed(true)}
                className="h-full w-full object-cover"
            />
            {extraCount > 0 ? (
                <span className="absolute bottom-1 right-1 rounded bg-black/75 px-1 py-0.5 text-[10px] font-bold text-yellow-400">
                    +{extraCount}
                </span>
            ) : null}
        </div>
    );
}

function mapFormToNewsItem(values, existingItem = null) {
    return {
        id: existingItem?.id ?? Date.now(),
        category: values.category,
        title: values.title,
        description: values.shortDescription,
        shortDescription: values.shortDescription,
        writer: values.authorName,
        authorName: values.authorName,
        publishedDate: values.publishedDate,
        articleContent: values.articleContent,
        featuredImages: values.featuredImages,
    };
}

export default function NewsManagement({ initialNews = [] }) {
    const [newsItems, setNewsItems] = useState(initialNews);
    const [localSearch, setLocalSearch] = useState('');
    const [formOpen, setFormOpen] = useState(false);
    const [viewOpen, setViewOpen] = useState(false);
    const [successOpen, setSuccessOpen] = useState(false);
    const [editingItem, setEditingItem] = useState(null);
    const [viewingItem, setViewingItem] = useState(null);
    const [wasEditSubmit, setWasEditSubmit] = useState(false);
    const [wasDeleteSubmit, setWasDeleteSubmit] = useState(false);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [pendingDeleteId, setPendingDeleteId] = useState(null);

    useEffect(() => {
        setNewsItems(initialNews);
    }, [initialNews]);

    const filteredNews = useMemo(() => {
        const q = localSearch.trim().toLowerCase();
        if (!q) return newsItems;
        return newsItems.filter(
            (item) =>
                item.title.toLowerCase().includes(q) ||
                (item.writer ?? '').toLowerCase().includes(q) ||
                (item.description ?? '').toLowerCase().includes(q),
        );
    }, [localSearch, newsItems]);

    const openAddModal = useCallback(() => {
        setEditingItem(null);
        setFormOpen(true);
    }, []);

    const openEditModal = useCallback((item) => {
        setEditingItem(item);
        setFormOpen(true);
    }, []);

    const openViewModal = useCallback((item) => {
        setViewingItem(item);
        setViewOpen(true);
    }, []);

    const closeFormModal = useCallback(() => {
        setFormOpen(false);
        setEditingItem(null);
    }, []);

    const closeViewModal = useCallback(() => {
        setViewOpen(false);
        setViewingItem(null);
    }, []);

    const closeSuccess = useCallback(() => {
        setSuccessOpen(false);
        setWasEditSubmit(false);
        setWasDeleteSubmit(false);
    }, []);

    const handleFormSubmit = useCallback(
        (values) => {
            const row = mapFormToNewsItem(values, editingItem);
            const payload = {
                category: row.category,
                title: row.title,
                authorName: row.authorName,
                publishedDate: row.publishedDate || null,
                shortDescription: row.shortDescription,
                articleContent: row.articleContent,
                existingImages: row.featuredImages.filter((image) => typeof image === 'string'),
                featuredImages: row.featuredImages.filter((image) => image instanceof File),
            };

            const options = {
                preserveScroll: true,
                forceFormData: true,
                onSuccess: () => {
                    setWasEditSubmit(editingItem != null);
                    setWasDeleteSubmit(false);
                    setFormOpen(false);
                    setEditingItem(null);
                    setSuccessOpen(true);
                },
            };

            if (editingItem) {
                router.post(route('admin.news-modern.update', editingItem.id), { ...payload, _method: 'PUT' }, options);
            } else {
                router.post(route('admin.news-modern.store'), payload, options);
            }
        },
        [editingItem],
    );

    const handleDelete = useCallback((id) => {
        router.delete(route('admin.news-modern.delete', id), {
            preserveScroll: true,
            onSuccess: () => {
                setWasEditSubmit(false);
                setWasDeleteSubmit(true);
                setSuccessOpen(true);
            },
        });
    }, []);

    const requestDelete = useCallback((id) => {
        setPendingDeleteId(id);
        setDeleteOpen(true);
    }, []);

    const cancelDelete = useCallback(() => {
        setDeleteOpen(false);
        setPendingDeleteId(null);
    }, []);

    const confirmDelete = useCallback(() => {
        if (pendingDeleteId == null) return;
        handleDelete(pendingDeleteId);
        setDeleteOpen(false);
        setPendingDeleteId(null);
    }, [handleDelete, pendingDeleteId]);

    const renderActions = (item) => (
        <div className="flex items-center gap-1">
            <button
                type="button"
                onClick={() => openViewModal(item)}
                className={`${MODAL_ACTION_ICON_CLASS} text-gray-400 hover:bg-white/5 hover:text-white`}
                aria-label="View news article"
            >
                <Eye className="h-4 w-4" />
            </button>
            <button
                type="button"
                onClick={() => openEditModal(item)}
                className={`${MODAL_ACTION_ICON_CLASS} text-blue-500 hover:bg-blue-500/10 hover:text-blue-400`}
                aria-label="Edit news article"
            >
                <Pencil className="h-4 w-4" />
            </button>
            <button
                type="button"
                onClick={() => requestDelete(item.id)}
                className={`${MODAL_ACTION_ICON_CLASS} text-red-500 hover:bg-red-500/10 hover:text-red-400`}
                aria-label="Delete news article"
            >
                <Trash2 className="h-4 w-4" />
            </button>
        </div>
    );

    return (
        <>
            <div className="mb-6 flex flex-col gap-4 sm:mb-8 xl:flex-row xl:items-end xl:justify-between">
                <div className="min-w-0">
                    <h1 className="mb-2 text-2xl font-bold text-white sm:text-3xl">
                        News Articles
                    </h1>
                    <p className="text-sm leading-6 text-gray-400">
                        Create and manage articles and announcements shown on the public news page.
                    </p>
                </div>
                <div className="flex w-full min-w-0 flex-col gap-2 sm:flex-row xl:w-auto">
                    <label className="relative block min-w-0 flex-1 sm:w-64 sm:flex-none">
                        <span className="sr-only">Search news articles</span>
                        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />
                        <input
                            type="search"
                            value={localSearch}
                            onChange={(event) => setLocalSearch(event.target.value)}
                            placeholder="Search articles"
                            aria-label="Search news articles"
                            className={`${SEARCH_CLASS} pl-10`}
                        />
                    </label>
                    <button
                        type="button"
                        onClick={openAddModal}
                        className={ADD_BUTTON_CLASS}
                    >
                        <Plus className="h-4 w-4 shrink-0" />
                        Create Article
                    </button>
                </div>
            </div>

            <div className="rounded-xl border border-neutral-800 bg-[#111111] p-4 sm:p-6 md:p-8">
                <div className="mb-6">
                    <h2 className="text-lg font-bold text-yellow-500 sm:text-xl">
                        News Articles
                    </h2>
                </div>

                {filteredNews.length === 0 ? (
                    <p className="py-12 text-center text-sm text-gray-500">
                        No news articles found.
                    </p>
                ) : (
                    <>
                        <div className="hidden overflow-x-auto xl:block">
                            <table className="w-full table-auto border-collapse">
                                <thead>
                                    <tr>
                                        <th className="pb-4 pr-4 text-left text-sm font-semibold text-white whitespace-nowrap w-24">
                                            Image
                                        </th>
                                        <th className="pb-4 pr-4 text-left text-sm font-semibold text-white">
                                            Title
                                        </th>
                                        <th className="pb-4 pr-4 text-left text-sm font-semibold text-white">
                                            Writer
                                        </th>
                                        <th className="pb-4 pr-4 text-left text-sm font-semibold text-white whitespace-nowrap">
                                            Published Date
                                        </th>
                                        <th className="pb-4 pr-4 text-right text-sm font-semibold text-white whitespace-nowrap">
                                            Actions
                                        </th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filteredNews.map((item) => (
                                        <tr key={item.id}>
                                            <td className="border-b border-neutral-800/50 py-3 pr-4 align-middle">
                                                <NewsThumbnail
                                                    images={item.featuredImages}
                                                    title={item.title}
                                                />
                                            </td>
                                            <td className="border-b border-neutral-800/50 py-4 pr-4 align-middle">
                                                <p className="max-w-xl break-words text-base font-bold text-white">
                                                    {item.title}
                                                </p>
                                            </td>
                                            <td className="border-b border-neutral-800/50 py-4 pr-4 align-middle text-sm text-gray-300">
                                                {item.writer}
                                            </td>
                                            <td className="border-b border-neutral-800/50 py-4 pr-4 align-middle text-sm text-gray-300 whitespace-nowrap">
                                                {formatNewsDisplayDate(item.publishedDate)}
                                            </td>
                                            <td className="border-b border-neutral-800/50 py-4 pr-4 text-right align-middle whitespace-nowrap">
                                                <div className="inline-flex justify-end">
                                                    {renderActions(item)}
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        <div className="space-y-3 xl:hidden">
                            {filteredNews.map((item) => (
                                <article
                                    key={item.id}
                                    className="rounded-lg border border-neutral-800 bg-[#111111] p-4"
                                >
                                    <div className="mb-3 flex items-start gap-3 border-b border-neutral-800/60 pb-3">
                                        <NewsThumbnail
                                            images={item.featuredImages}
                                            title={item.title}
                                        />
                                        <div className="min-w-0 flex-1">
                                            <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
                                                Title
                                            </p>
                                            <p className="mt-1 break-words text-base font-bold text-white">
                                                {item.title}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="mb-3 border-b border-neutral-800/60 pb-3">
                                        <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
                                            Writer
                                        </p>
                                        <p className="mt-1 break-words text-sm text-gray-300">{item.writer}</p>
                                    </div>
                                    <div className="mb-4">
                                        <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
                                            Published Date
                                        </p>
                                        <p className="mt-1 text-sm text-gray-300">
                                            {formatNewsDisplayDate(item.publishedDate)}
                                        </p>
                                    </div>
                                    <div className="flex items-center justify-between gap-2 border-t border-neutral-800 pt-3">
                                        <span className="text-xs font-medium uppercase tracking-wide text-gray-500">
                                            Actions
                                        </span>
                                        {renderActions(item)}
                                    </div>
                                </article>
                            ))}
                        </div>
                    </>
                )}

                <div className="mt-6 flex justify-center sm:justify-end">
                    <nav
                        className="flex flex-wrap items-center justify-center gap-1.5 text-sm text-gray-400 sm:justify-end sm:gap-2"
                        aria-label="News pagination"
                    >
                        <button type="button" className="min-h-[44px] px-2 transition-colors hover:text-white">
                            &lt; Previous
                        </button>
                        <button type="button" className="min-h-[44px] px-2 font-medium text-white">
                            1
                        </button>
                        <button type="button" className="min-h-[44px] px-2 transition-colors hover:text-white">
                            2
                        </button>
                        <button type="button" className="min-h-[44px] px-2 transition-colors hover:text-white">
                            3
                        </button>
                        <span>...</span>
                        <button type="button" className="min-h-[44px] px-2 transition-colors hover:text-white">
                            10
                        </button>
                        <button type="button" className="min-h-[44px] px-2 transition-colors hover:text-white">
                            Next &gt;
                        </button>
                    </nav>
                </div>
            </div>

            <NewsFormModal
                isOpen={formOpen}
                onClose={closeFormModal}
                initialData={editingItem}
                onSubmit={handleFormSubmit}
            />

            <NewsViewModal isOpen={viewOpen} onClose={closeViewModal} data={viewingItem} />

            <DeleteConfirmationModal
                isOpen={deleteOpen}
                onCancel={cancelDelete}
                onConfirm={confirmDelete}
            />

            <SuccessModal
                isOpen={successOpen}
                onClose={closeSuccess}
                message={
                    wasDeleteSubmit
                        ? 'Data has been deleted!'
                        : wasEditSubmit
                          ? 'Updated Successfully!'
                          : 'Successfully Added!'
                }
            />
        </>
    );
}
