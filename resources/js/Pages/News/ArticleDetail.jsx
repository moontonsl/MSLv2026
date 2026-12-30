import ArticleCard from "@/Components/ArticleCard";
import MainLayout from "@/Layouts/MainLayout";
import { Head, Link } from "@inertiajs/react";
import { Calendar, ChevronLeft, Clock, Share2, User } from "lucide-react";
import { Fragment } from "react";

const FALLBACK_NEWS_IMAGE = "/storage/news/News%20-%20Holder.jpg";

const articleBodyTypography =
    "text-base leading-8 text-gray-300 sm:text-[17px] sm:leading-[1.85] " +
    "[&_p]:mb-6 [&_p:last-child]:mb-0 [&_p]:leading-8 [&_p]:text-gray-300 " +
    "[&_h2]:mb-4 [&_h2]:mt-10 [&_h2]:font-heading [&_h2]:text-2xl [&_h2]:font-bold [&_h2]:text-white " +
    "[&_h3]:mb-3 [&_h3]:mt-8 [&_h3]:font-heading [&_h3]:text-xl [&_h3]:font-bold [&_h3]:text-white " +
    "[&_ul]:mb-6 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-6 [&_ul]:text-gray-300 " +
    "[&_ol]:mb-6 [&_ol]:list-decimal [&_ol]:space-y-2 [&_ol]:pl-6 [&_ol]:text-gray-300 " +
    "[&_li]:leading-relaxed " +
    "[&_blockquote]:my-6 [&_blockquote]:border-l-4 [&_blockquote]:border-[#FBBF24] [&_blockquote]:bg-white/[0.03] [&_blockquote]:px-5 [&_blockquote]:py-3 [&_blockquote]:italic [&_blockquote]:text-gray-200 " +
    "[&_strong]:font-bold [&_strong]:text-white [&_b]:font-bold [&_b]:text-white " +
    "[&_a]:font-semibold [&_a]:text-[#FBBF24] [&_a]:underline [&_a]:underline-offset-4 hover:[&_a]:text-[#FCD34D] " +
    "[&_img]:my-6 [&_img]:rounded-xl";

const BLOCK_HTML_PATTERN =
    /<(p|div|ul|ol|li|h[1-6]|blockquote|section|article|table|figure|hr)\b/i;

function renderMultilineText(text) {
    const lines = text.split("\n");
    return lines.map((line, index) => (
        <Fragment key={index}>
            {line}
            {index < lines.length - 1 ? <br /> : null}
        </Fragment>
    ));
}

function ArticleContent({ content }) {
    const normalized = String(content ?? "")
        .replace(/\r\n/g, "\n")
        .replace(/\r/g, "\n")
        .trim();

    if (!normalized) {
        return null;
    }

    if (BLOCK_HTML_PATTERN.test(normalized)) {
        return (
            <div
                className={articleBodyTypography}
                dangerouslySetInnerHTML={{ __html: normalized }}
            />
        );
    }

    const blocks = normalized
        .split(/\n{2,}/)
        .map((block) => block.trim())
        .filter(Boolean);

    return (
        <div className={articleBodyTypography}>
            {blocks.map((block, index) => {
                const lines = block
                    .split("\n")
                    .map((line) => line.trim())
                    .filter(Boolean);

                const isBulletList =
                    lines.length > 0 &&
                    lines.every((line) => /^[-•*]\s+/.test(line));

                if (isBulletList) {
                    return (
                        <ul key={index}>
                            {lines.map((line, liIdx) => (
                                <li key={liIdx}>
                                    {line.replace(/^[-•*]\s+/, "")}
                                </li>
                            ))}
                        </ul>
                    );
                }

                return <p key={index}>{renderMultilineText(block)}</p>;
            })}
        </div>
    );
}

export default function ArticleDetail({ article, readNext = [] }) {
    if (!article) {
        return (
            <MainLayout>
                <Head title="Article not found" />
                <div className="min-h-[50vh] bg-[#0A0A0A] px-4 py-24 text-center text-white">
                    <p className="mb-6 text-gray-400">
                        This article could not be found.
                    </p>
                    <Link
                        href="/News"
                        className="font-bold text-[#FBBF24] hover:underline"
                    >
                        Back to News
                    </Link>
                </div>
            </MainLayout>
        );
    }

    const handleShare = async () => {
        const url = typeof window !== "undefined" ? window.location.href : "";
        try {
            if (navigator.share) {
                await navigator.share({
                    title: article.title,
                    url,
                });
            } else if (navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(url);
            }
        } catch {
            /* dismissed or unsupported */
        }
    };

    return (
        <MainLayout>
            <Head title={article.title} />

            <div className="w-full min-h-screen bg-[#0A0A0A] pb-24 font-sans text-white">
                <div className="mx-auto w-full max-w-5xl px-4 py-6 md:py-8">
                    <button
                        type="button"
                        onClick={() => window.history.back()}
                        className="flex items-center gap-2 text-sm font-bold text-white transition-transform hover:-translate-x-1"
                    >
                        <ChevronLeft className="h-4 w-4" />
                        Back to News
                    </button>
                </div>

                <div className="relative mx-auto w-full max-w-6xl">
                    <div className="relative h-[240px] w-full overflow-hidden bg-neutral-900 sm:h-[320px] md:h-[600px]">
                        <img
                            src={article.heroImage || FALLBACK_NEWS_IMAGE}
                            alt=""
                            onError={(e) => {
                                if (!e.currentTarget.dataset.fallbackApplied) {
                                    e.currentTarget.dataset.fallbackApplied = "1";
                                    e.currentTarget.src = FALLBACK_NEWS_IMAGE;
                                }
                            }}
                            className="h-full w-full object-cover"
                        />
                        <div className="pointer-events-none absolute inset-0 hidden bg-gradient-to-t from-[#0A0A0A] via-[#0A0A0A]/60 to-transparent md:block" />
                    </div>

                    <div className="relative w-full px-4 pb-6 pt-4 md:absolute md:bottom-0 md:left-0 md:max-w-4xl md:p-12">
                        <div className="mb-4 flex flex-wrap items-center gap-4">
                            <span className="rounded-md bg-[#FBBF24] px-3 py-1 text-xs font-bold text-black md:text-sm">
                                {article.category}
                            </span>
                            <span className="flex items-center gap-1 text-xs text-gray-300 md:text-sm">
                                <Calendar className="h-4 w-4 shrink-0" />
                                {article.date}
                            </span>
                            <span className="flex items-center gap-1 text-xs text-gray-300 md:text-sm">
                                <Clock className="h-4 w-4 shrink-0" />
                                {article.readTime}
                            </span>
                        </div>

                        <h1 className="mb-4 font-heading text-2xl font-black leading-tight text-white sm:text-3xl md:mb-6 md:text-5xl">
                            {article.title}
                        </h1>

                        <div className="flex items-center justify-between gap-4">
                            <div className="flex items-center gap-2 text-xs text-gray-400 md:hidden">
                                <User className="h-4 w-4 shrink-0 text-[#FBBF24]" />
                                <span>
                                    Written by{" "}
                                    <strong className="text-white">
                                        {article.author.role}
                                    </strong>
                                </span>
                            </div>

                            <div className="hidden min-w-0 items-center gap-3 md:flex">
                                {article.author.avatar ? (
                                    <img
                                        src={article.author.avatar}
                                        alt=""
                                        className="h-10 w-10 shrink-0 rounded-full object-cover"
                                    />
                                ) : (
                                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-neutral-600">
                                        <User className="h-5 w-5 text-neutral-300" />
                                    </div>
                                )}
                                <div className="min-w-0">
                                    <p className="truncate text-sm font-bold text-white md:text-base">
                                        {article.author.name}
                                    </p>
                                    <p className="text-sm text-gray-400">
                                        {article.author.role}
                                    </p>
                                </div>
                            </div>

                            <button
                                type="button"
                                onClick={handleShare}
                                className="ml-auto shrink-0 text-[#FBBF24] transition-transform hover:scale-110 md:ml-0"
                                aria-label="Share article"
                            >
                                <Share2 className="h-5 w-5" />
                            </button>
                        </div>
                    </div>
                </div>

                <main className="mx-auto w-full max-w-4xl px-4 py-8 md:py-12">
                    {article.subtitle ? (
                        <p className="mb-8 border-l-4 border-[#FBBF24] pl-4 text-lg font-medium leading-relaxed text-gray-200 sm:text-xl">
                            {article.subtitle}
                        </p>
                    ) : null}

                    <hr className="my-8 border-neutral-800" />

                    <ArticleContent content={article.content} />

                    {Array.isArray(article.galleryImages) &&
                    article.galleryImages.length > 0 ? (
                        <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2">
                            {article.galleryImages.map((imgSrc, idx) => (
                                <div
                                    key={idx}
                                    className="overflow-hidden rounded-xl border border-neutral-800 bg-neutral-900"
                                >
                                    <img
                                        src={imgSrc}
                                        alt={`${article.title} image ${idx + 2}`}
                                        className="h-64 w-full object-cover"
                                    />
                                </div>
                            ))}
                        </div>
                    ) : null}

                    <hr className="my-8 border-neutral-800" />
                </main>

                <section className="mx-auto w-full max-w-6xl px-4 py-12 md:py-16">
                    <h2 className="mb-8 font-heading text-2xl font-black text-white md:text-3xl">
                        Read Next
                    </h2>
                    <div className="grid grid-cols-2 gap-3 md:gap-6 lg:grid-cols-3 lg:gap-8">
                        {readNext.map((a) => (
                            <ArticleCard key={a.slug} article={a} />
                        ))}
                    </div>
                </section>
            </div>
        </MainLayout>
    );
}
