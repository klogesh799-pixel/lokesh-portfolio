
const SANITY_PROJECT_ID = "z60wu1qz";
const SANITY_DATASET = "production";
const SANITY_API_VERSION = "2025-01-01";

const SANITY_API = `https://${SANITY_PROJECT_ID}.api.sanity.io/v${SANITY_API_VERSION}/data/query/${SANITY_DATASET}`;

async function fetchBlogs(slug = null) {
    let query;

    if (slug) {
        query = `*[_type == "post" && slug.current == $slug && defined(publishedAt) && publishedAt <= now()][0] {
            title,
            "slug": slug.current,
            excerpt,
            category,
            author,
            publishedAt,
            "coverImageUrl": coverImage.asset->url,
            seoTitle,
            seoDescription,
            body[] {
                ...,
                _type == "image" => {
                    "imageUrl": asset->url,
                    alt
                }
            }
        }`;
    } else {
        query = `*[_type == "post" && defined(slug.current) && defined(publishedAt) && publishedAt <= now()] | order(publishedAt desc) {
            title,
            "slug": slug.current,
            excerpt,
            category,
            author,
            publishedAt,
            "coverImageUrl": coverImage.asset->url,
            seoTitle,
            seoDescription
        }`;
    }

    const params = new URLSearchParams();
    params.set("query", query);

    if (slug) {
        params.set("$slug", JSON.stringify(slug));
    }

    const response = await fetch(`${SANITY_API}?${params.toString()}`);

    if (!response.ok) {
        throw new Error(`Sanity API error: ${response.status}`);
    }

    const data = await response.json();
    return data.result;
}

function escapeHTML(value = "") {
    return String(value).replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

function formatDate(date) {
    if (!date) return "";

    return new Date(date).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "long",
        year: "numeric"
    });
}

function renderBlogs(blogs) {
    const container = document.getElementById("blog-container");

    if (!container) return;

    if (!blogs || blogs.length === 0) {
        container.innerHTML = "<p>No published articles available yet.</p>";
        return;
    }

    container.innerHTML = blogs.map(blog => `
        <article class="blog-card">
            <a href="blog-details.html?slug=${encodeURIComponent(blog.slug)}">
                ${blog.coverImageUrl ? `
                    <img
                        src="${escapeHTML(blog.coverImageUrl)}"
                        alt="${escapeHTML(blog.title)}"
                        loading="lazy"
                    >
                ` : ""}
                <div class="blog-card-content">
                    <span class="blog-category">
                        ${escapeHTML(blog.category || "Article")}
                    </span>

                    <h2>${escapeHTML(blog.title)}</h2>

                    <p>${escapeHTML(blog.excerpt || "")}</p>

                    <div class="blog-meta">
                        ${escapeHTML(blog.author || "Lokesh Kumar")}
                        · ${formatDate(blog.publishedAt)}
                    </div>

                    <span class="read-more">Read Article →</span>
                </div>
            </a>
        </article>
    `).join("");
}

function renderPortableText(blocks = []) {
    return blocks.map(block => {
        if (block._type === "image" && block.imageUrl) {
            return `<figure><img src="${escapeHTML(block.imageUrl)}"
                alt="${escapeHTML(block.alt || "")}"></figure>`;
        }

        if (block._type !== "block") return "";

        const text = (block.children || []).map(child => {
            let content = escapeHTML(child.text || "");

            (child.marks || []).forEach(mark => {
                if (mark === "strong") content = `<strong>${content}</strong>`;
                if (mark === "em") content = `<em>${content}</em>`;
                if (mark === "code") content = `<code>${content}</code>`;
            });

            return content;
        }).join("");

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

async function initializeBlog() {
    const listing = document.getElementById("blog-container");
    const article = document.getElementById("blog-article");

    try {
        if (listing) {
            listing.innerHTML = "<p>Loading articles...</p>";
            const blogs = await fetchBlogs();
            renderBlogs(blogs);
        }

        if (article) {
            const slug = new URLSearchParams(window.location.search).get("slug");

            if (!slug) {
                article.innerHTML = "<p>No article selected.</p>";
                return;
            }

            article.innerHTML = "<p>Loading article...</p>";

            const blog = await fetchBlogs(slug);

            if (!blog) {
                article.innerHTML = "<p>Article not found or not published.</p>";
                return;
            }

            document.title = blog.seoTitle || blog.title;

            const description = document.querySelector(
                'meta[name="description"]'
            );

            if (description) {
                description.content = blog.seoDescription || blog.excerpt || "";
            }

            article.innerHTML = `
                <article class="blog-full">
                    <a href="blog.html">← Back to Blogs</a>

                    <span class="blog-category">
                        ${escapeHTML(blog.category || "Article")}
                    </span>

                    <h1>${escapeHTML(blog.title)}</h1>

                    <p class="blog-meta">
                        ${escapeHTML(blog.author || "Lokesh Kumar")}
                        · ${formatDate(blog.publishedAt)}
                    </p>

                    ${blog.coverImageUrl ? `
                        <img class="blog-hero-image"
                            src="${escapeHTML(blog.coverImageUrl)}"
                            alt="${escapeHTML(blog.title)}">
                    ` : ""}

                    <div class="blog-body">
                        ${renderPortableText(blog.body)}
                    </div>
                </article>
            `;
        }
    } catch (error) {
        console.error(error);

        const target = listing || article;

        if (target) {
            target.innerHTML = `
                <p>Unable to load articles. Please try again later.</p>
            `;
        }
    }
}

document.addEventListener("DOMContentLoaded", initializeBlog);
