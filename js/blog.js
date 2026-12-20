
// ==========================================
// SANITY CMS CONFIGURATION
// ==========================================

const SANITY_PROJECT_ID = "z60wu1qz";
const SANITY_DATASET = "production";
const SANITY_API_VERSION = "2025-01-01";

const SANITY_API = `https://${SANITY_PROJECT_ID}.api.sanity.io/v${SANITY_API_VERSION}/data/query/${SANITY_DATASET}`;


// ==========================================
// FETCH BLOG POSTS FROM SANITY
// ==========================================

async function fetchBlogs(slug = null) {
    let query;

    // Fetch a single blog post
    if (slug) {
        query = `*[
            _type == "post" &&
            slug.current == $slug
        ][0] {
            title,
            "slug": slug.current,
            excerpt,
            category,
            author,
            "publishedAt": coalesce(publishedAt, _createdAt),
            "coverImageUrl": coverImage.asset->url,
            "coverImageAlt": coverImage.alt,
            seoTitle,
            seoDescription,
            canonicalUrl,
            noIndex,
            body[] {
                ...,
                _type == "image" => {
                    "imageUrl": asset->url,
                    alt
                }
            }
        }`;
    }

    // Fetch all published blog posts
    else {
        query = `*[
            _type == "post" &&
            defined(slug.current)
        ]
        | order(coalesce(publishedAt, _createdAt) desc) {
            title,
            "slug": slug.current,
            excerpt,
            category,
            author,
            "publishedAt": coalesce(publishedAt, _createdAt),
            "coverImageUrl": coverImage.asset->url,
            "coverImageAlt": coverImage.alt,
            seoTitle,
            seoDescription
        }`;
    }

    const params = new URLSearchParams();

    params.set("query", query);

    if (slug) {
        params.set("$slug", JSON.stringify(slug));
    }

    const response = await fetch(
        `${SANITY_API}?${params.toString()}`
    );

    if (!response.ok) {
        throw new Error(
            `Sanity API error: ${response.status}`
        );
    }

    const data = await response.json();

    return data.result;
}


// ==========================================
// HTML SECURITY
// ==========================================

function escapeHTML(value = "") {
    return String(value).replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}


// ==========================================
// DATE FORMATTING
// ==========================================

function formatDate(date) {
    if (!date) return "";

    return new Date(date).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "long",
        year: "numeric"
    });
}


// ==========================================
// DISPLAY BLOG LIST
// ==========================================

function renderBlogs(blogs) {
    const container = document.getElementById("blog-container");

    if (!container) return;

    if (!blogs || blogs.length === 0) {
        container.innerHTML = `
            <p>No published articles available yet.</p>
        `;
        return;
    }

    container.innerHTML = blogs.map(blog => `
        <article class="blog-card">

            <a href="blog-details.html?slug=${encodeURIComponent(blog.slug)}">

                ${blog.coverImageUrl ? `
                    <img
                        src="${escapeHTML(blog.coverImageUrl)}"
                        alt="${escapeHTML(blog.coverImageAlt || blog.title)}"
                        loading="lazy"
                    >
                ` : ""}

                <div class="blog-card-content">

                    <span class="blog-category">
                        ${escapeHTML(blog.category || "Article")}
                    </span>

                    <h2>
                        ${escapeHTML(blog.title)}
                    </h2>

                    <p>
                        ${escapeHTML(blog.excerpt || "")}
                    </p>

                    <div class="blog-meta">
                        ${escapeHTML(blog.author || "Lokesh Kumar")}
                        · ${formatDate(blog.publishedAt)}
                    </div>

                    <span class="read-more">
                        Read Article →
                    </span>

                </div>

            </a>

        </article>
    `).join("");
}


// ==========================================
// PORTABLE TEXT RENDERING
// ==========================================

function renderPortableText(blocks = []) {

    return blocks.map(block => {

        // Render images
        if (block._type === "image" && block.imageUrl) {
            return `
                <figure>
                    <img
                        src="${escapeHTML(block.imageUrl)}"
                        alt="${escapeHTML(block.alt || "")}"
                        loading="lazy"
                    >
                </figure>
            `;
        }

        if (block._type !== "block") return "";

        // Render text and marks
        const text = (block.children || []).map(child => {

            let content = escapeHTML(child.text || "");

            (child.marks || []).forEach(mark => {

                if (mark === "strong") {
                    content = `<strong>${content}</strong>`;
                }

                if (mark === "em") {
                    content = `<em>${content}</em>`;
                }

                if (mark === "code") {
                    content = `<code>${content}</code>`;
                }

            });

            return content;

        }).join("");

        // Heading and paragraph styles
        const styles = {
            h1: "h1",
            h2: "h2",
            h3: "h3",
            blockquote: "blockquote",
            normal: "p"
        };

        const tag = styles[block.style] || "p";

        return `<${tag}>${text}</${tag}>`;

    }).join("\n");
}


// ==========================================
// BLOG DETAILS PAGE
// ==========================================

async function renderBlogDetails(slug) {

    const article = document.getElementById("blog-article");

    if (!article) return;

    if (!slug) {
        article.innerHTML = "<p>No article selected.</p>";
        return;
    }

    article.innerHTML = "<p>Loading article...</p>";

    const blog = await fetchBlogs(slug);

    if (!blog) {
        article.innerHTML = `
            <p>Article not found or not published.</p>
        `;
        return;
    }

    // SEO title
    document.title = blog.seoTitle || blog.title;

    // SEO description
    const description = document.querySelector(
        'meta[name="description"]'
    );

    if (description) {
        description.content =
            blog.seoDescription || blog.excerpt || "";
    }

    // Canonical URL
    let canonical = document.querySelector(
        'link[rel="canonical"]'
    );

    if (!canonical) {
        canonical = document.createElement("link");
        canonical.rel = "canonical";
        document.head.appendChild(canonical);
    }

    canonical.href = blog.canonicalUrl ||
        window.location.href.split("?")[0] +
        "?slug=" + encodeURIComponent(blog.slug);

    // Noindex handling
    let robots = document.querySelector(
        'meta[name="robots"]'
    );

    if (!robots) {
        robots = document.createElement("meta");
        robots.name = "robots";
        document.head.appendChild(robots);
    }

    robots.content = blog.noIndex
        ? "noindex, nofollow"
        : "index, follow";

    // Render article
    article.innerHTML = `
        <article class="blog-full">

            <a href="blog.html">
                ← Back to Blogs
            </a>

            <span class="blog-category">
                ${escapeHTML(blog.category || "Article")}
            </span>

            <h1>
                ${escapeHTML(blog.title)}
            </h1>

            <p class="blog-meta">
                ${escapeHTML(blog.author || "Lokesh Kumar")}
                · ${formatDate(blog.publishedAt)}
            </p>

            ${blog.coverImageUrl ? `
                <img
                    class="blog-hero-image"
                    src="${escapeHTML(blog.coverImageUrl)}"
                    alt="${escapeHTML(blog.coverImageAlt || blog.title)}"
                >
            ` : ""}

            <div class="blog-body">
                ${renderPortableText(blog.body)}
            </div>

        </article>
    `;

}


// ==========================================
// INITIALIZE BLOG
// ==========================================

async function initializeBlog() {

    const listing = document.getElementById("blog-container");

    const article = document.getElementById("blog-article");

    try {

        // Blog listing page
        if (listing) {

            listing.innerHTML = `
                <p>Loading articles...</p>
            `;

            const blogs = await fetchBlogs();

            renderBlogs(blogs);

        }

        // Individual blog details page
        if (article) {

            const slug = new URLSearchParams(
                window.location.search
            ).get("slug");

            await renderBlogDetails(slug);

        }

    } catch (error) {

        console.error("Blog loading error:", error);

        const target = listing || article;

        if (target) {
            target.innerHTML = `
                <p>
                    Unable to load articles.
                    Please try again later.
                </p>
            `;
        }

    }

}


// ==========================================
// START BLOG APPLICATION
// ==========================================

document.addEventListener(
    "DOMContentLoaded",
    initializeBlog
);
