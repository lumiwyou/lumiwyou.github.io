const postsContainer = document.querySelector("#blog-posts");
const dateControls = document.querySelector(".blog-date-controls");
const dateLinks = dateControls.querySelector(".section-minimap__links");
const nextDateButton = dateControls.querySelector(".next-section-button");
const nextDateButtonLabel = nextDateButton.querySelector(
    ".next-section-button__label"
);
const header = document.querySelector(".page-header");
const main = document.querySelector("main");
const reader = document.querySelector("#blog-reader");
const readerTitle = document.querySelector("#blog-reader-title");
const readerDate = reader.querySelector(".blog-reader__date");
const readerStatus = reader.querySelector(".blog-reader__status");
const readerContent = reader.querySelector(".blog-reader__content");
const readerSource = reader.querySelector(".blog-reader__source");
const readerCloseButton = reader.querySelector(".blog-reader__close");
const articlesPerPage = 100;
const dateFormatter = new Intl.DateTimeFormat("en-US", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC"
});
let dateGroups = [];
let selectedDateGroupIndex = 0;
let scrollUpdateScheduled = false;
let readerRequestController;
const monthFormatter = new Intl.DateTimeFormat("en-US", {
    month: "long",
    timeZone: "UTC"
});
const allowedArticleTags = new Set([
    "a", "blockquote", "br", "code", "del", "details", "div", "em",
    "figcaption", "figure", "h1", "h2", "h3", "h4", "h5", "h6", "hr",
    "img", "li", "mark", "ol", "p", "pre", "s", "small", "strong",
    "sub", "summary", "sup", "table", "tbody", "td", "th", "thead",
    "tr", "u", "ul"
]);
const blockedArticleTags = new Set([
    "base", "embed", "form", "iframe", "link", "math", "meta", "object",
    "script", "style", "svg", "template"
]);

async function fetchArticles() {
    const articles = [];

    for (let page = 1; ; page += 1) {
        const url = new URL("https://dev.to/api/articles");
        url.searchParams.set("username", "lumiwyou");
        url.searchParams.set("per_page", String(articlesPerPage));
        url.searchParams.set("page", String(page));

        const response = await fetch(url);
        if (!response.ok) {
            throw new Error(`dev.to returned HTTP ${response.status}`);
        }

        const pageArticles = await response.json();
        if (!Array.isArray(pageArticles)) {
            throw new Error("dev.to returned an unexpected response.");
        }

        articles.push(...pageArticles);
        if (pageArticles.length < articlesPerPage) {
            return articles;
        }
    }
}

function appendSafeArticleNodes(source, destination) {
    for (const child of source.childNodes) {
        if (child.nodeType === Node.TEXT_NODE) {
            destination.append(document.createTextNode(child.nodeValue));
            continue;
        }

        if (child.nodeType !== Node.ELEMENT_NODE) {
            continue;
        }

        const tagName = child.tagName.toLowerCase();
        if (blockedArticleTags.has(tagName)) {
            continue;
        }

        if (!allowedArticleTags.has(tagName)) {
            appendSafeArticleNodes(child, destination);
            continue;
        }

        const element = document.createElement(tagName);
        if (tagName === "a") {
            const href = child.getAttribute("href");
            if (href) {
                try {
                    const url = new URL(href, "https://dev.to");
                    if (url.protocol === "https:" || url.protocol === "mailto:") {
                        element.href = url.href;
                        if (url.protocol === "https:") {
                            element.target = "_blank";
                            element.rel = "noopener noreferrer";
                        }
                    }
                } catch {
                    // Invalid links remain visible as text only.
                }
            }
        } else if (tagName === "img") {
            try {
                const url = new URL(child.getAttribute("src"), "https://dev.to");
                if (url.protocol !== "https:") {
                    continue;
                }
                element.src = url.href;
            } catch {
                continue;
            }

            element.alt = child.getAttribute("alt") || "";
            element.loading = "lazy";
            element.referrerPolicy = "no-referrer";
        } else if (tagName === "td" || tagName === "th") {
            for (const attribute of ["colspan", "rowspan"]) {
                const value = Number.parseInt(child.getAttribute(attribute), 10);
                if (Number.isInteger(value) && value > 0 && value <= 100) {
                    element.setAttribute(attribute, String(value));
                }
            }
        } else if (tagName === "ol") {
            const start = Number.parseInt(child.getAttribute("start"), 10);
            if (Number.isInteger(start)) {
                element.start = start;
            }
        }

        appendSafeArticleNodes(child, element);
        destination.append(element);
    }
}

function createSafeArticleContent(html) {
    const parsedArticle = new DOMParser().parseFromString(html, "text/html");
    const content = document.createDocumentFragment();
    appendSafeArticleNodes(parsedArticle.body, content);
    return content;
}

async function openArticleReader(article) {
    readerRequestController?.abort();
    const controller = new AbortController();
    readerRequestController = controller;

    readerTitle.textContent = article.title;
    readerDate.dateTime = article.published_at;
    readerDate.textContent = dateFormatter.format(new Date(article.published_at));
    readerSource.href = article.url;
    readerContent.replaceChildren();
    readerStatus.textContent = "Loading article…";
    if (!reader.open) {
        reader.showModal();
    }
    readerCloseButton.focus();

    try {
        if (!Number.isSafeInteger(article.id) || article.id < 1) {
            throw new Error("dev.to returned an invalid article ID.");
        }

        const response = await fetch(
            `https://dev.to/api/articles/${article.id}`,
            { signal: controller.signal }
        );
        if (!response.ok) {
            throw new Error(`dev.to returned HTTP ${response.status}`);
        }

        const detail = await response.json();
        if (typeof detail.body_html !== "string") {
            throw new Error("dev.to returned no article content.");
        }

        readerTitle.textContent = detail.title || article.title;
        readerContent.replaceChildren(createSafeArticleContent(detail.body_html));
        readerStatus.textContent = "";
    } catch (error) {
        if (controller.signal.aborted) {
            return;
        }

        console.error("Unable to load dev.to article:", error);
        readerStatus.textContent =
            "Unable to load this article right now. You can open the original on dev.to.";
    }
}

function createPostElement(article) {
    const post = document.createElement("article");
    post.className = "post";

    const coverImage = article.cover_image || article.social_image;
    if (typeof coverImage === "string") {
        const imageUrl = new URL(coverImage);
        if (imageUrl.protocol === "https:") {
            const image = document.createElement("img");
            image.className = "post__image";
            image.src = imageUrl.href;
            image.alt = "";
            image.loading = "lazy";
            image.addEventListener("error", () => image.remove(), { once: true });
            post.append(image);
        }
    }

    const metadata = document.createElement("div");
    metadata.className = "post__metadata";

    const title = document.createElement("h4");
    title.className = "post__title";
    title.textContent = article.title;

    const date = document.createElement("time");
    date.className = "post__date";
    date.dateTime = article.published_at;
    date.textContent = dateFormatter.format(new Date(article.published_at));

    const description = document.createElement("p");
    description.className = "post__description";
    description.textContent = article.description || "";

    const articleUrl = new URL(article.url);
    if (articleUrl.protocol !== "https:" || articleUrl.hostname !== "dev.to") {
        throw new Error("dev.to returned an invalid article URL.");
    }

    const link = document.createElement("button");
    link.className = "post__link";
    link.type = "button";
    link.textContent = "Read article";
    link.addEventListener("click", () => openArticleReader(article));

    metadata.append(title, date, description, link);
    post.append(metadata);
    return post;
}

function renderArticles(articles) {
    const validArticles = articles
        .filter((article) =>
            article &&
            typeof article.published_at === "string" &&
            !Number.isNaN(Date.parse(article.published_at))
        )
        .sort(
            (first, second) =>
                Date.parse(second.published_at) - Date.parse(first.published_at)
        );

    postsContainer.replaceChildren();
    dateLinks.replaceChildren();
    dateGroups = [];
    if (validArticles.length === 0) {
        dateControls.hidden = true;
        const emptyMessage = document.createElement("p");
        emptyMessage.className = "blog-status";
        emptyMessage.textContent =
            "No posts yet. New dev.to articles will appear here.";
        postsContainer.append(emptyMessage);
        return;
    }

    let currentYear;
    let currentMonth;
    let yearSection;
    let monthSection;
    let postList;

    for (const article of validArticles) {
        const publishedDate = new Date(article.published_at);
        const year = publishedDate.getUTCFullYear();
        const month = publishedDate.getUTCMonth();

        if (year !== currentYear) {
            currentYear = year;
            currentMonth = undefined;
            yearSection = document.createElement("section");
            yearSection.className = "year__posts";

            const yearHeading = document.createElement("h2");
            yearHeading.textContent = String(year);
            yearSection.append(yearHeading, document.createElement("hr"));
            postsContainer.append(yearSection);
        }

        if (month !== currentMonth) {
            currentMonth = month;
            monthSection = document.createElement("section");
            monthSection.className = "month__posts";
            monthSection.id = `month-${year}-${String(month + 1).padStart(2, "0")}`;

            const monthHeading = document.createElement("h3");
            monthHeading.textContent = monthFormatter.format(publishedDate);
            dateGroups.push(monthSection);

            const dateLink = document.createElement("a");
            dateLink.href = `#${monthSection.id}`;
            dateLink.textContent = `${monthHeading.textContent} ${year}`;
            const targetMonthSection = monthSection;
            dateLink.addEventListener("click", (event) => {
                event.preventDefault();
                window.history.pushState(null, "", dateLink.href);
                selectedDateGroupIndex = dateGroups.indexOf(targetMonthSection);
                updateDateControls(selectedDateGroupIndex);
                scrollToDateGroup(targetMonthSection);
            });
            const dateListItem = document.createElement("li");
            dateListItem.append(dateLink);
            dateLinks.append(dateListItem);

            postList = document.createElement("div");
            postList.className = "blog-post-list";
            monthSection.append(
                monthHeading,
                document.createElement("hr"),
                postList
            );
            yearSection.append(monthSection);
        }

        postList.append(createPostElement(article));
    }

    dateControls.hidden = dateGroups.length === 0;
    updateDateControls();
}

function getCurrentDateGroupIndex() {
    const scrollTop = window.matchMedia("(max-width: 768px)").matches
        ? main.getBoundingClientRect().top
        : header.getBoundingClientRect().bottom;
    let currentIndex = 0;

    dateGroups.forEach((group, index) => {
        if (group.getBoundingClientRect().top <= scrollTop + 1) {
            currentIndex = index;
        }
    });

    return currentIndex;
}

function updateDateControls(index = getCurrentDateGroupIndex()) {
    if (dateGroups.length === 0) {
        scrollUpdateScheduled = false;
        return;
    }

    selectedDateGroupIndex = Math.max(
        0,
        Math.min(index, dateGroups.length - 1)
    );
    const currentIndex = selectedDateGroupIndex;
    const isLastDateGroup = currentIndex >= dateGroups.length - 1;
    nextDateButtonLabel.textContent = isLastDateGroup
        ? "Back to top"
        : "Next month";
    nextDateButton.setAttribute(
        "aria-label",
        isLastDateGroup ? "Back to top" : "Go to the next month"
    );
    nextDateButton.classList.toggle(
        "next-section-button--top",
        isLastDateGroup
    );

    dateLinks.querySelectorAll("a").forEach((link, index) => {
        if (index === currentIndex) {
            link.setAttribute("aria-current", "location");
        } else {
            link.removeAttribute("aria-current");
        }
    });
    scrollUpdateScheduled = false;
}

function scheduleDateControlUpdate() {
    if (!scrollUpdateScheduled) {
        scrollUpdateScheduled = true;
        window.requestAnimationFrame(updateDateControls);
    }
}

function scrollToDateGroup(target) {
    const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth";

    if (window.matchMedia("(max-width: 768px)").matches) {
        const mainTop = main.getBoundingClientRect().top;
        const targetTop = target.getBoundingClientRect().top;
        main.scrollTo({
            top: main.scrollTop + targetTop - mainTop,
            behavior
        });
        return;
    }

    window.scrollTo({
        top:
            window.scrollY +
            target.getBoundingClientRect().top -
            header.getBoundingClientRect().height,
        behavior
    });
}

async function loadArticles() {
    const status = document.createElement("p");
    status.className = "blog-status";
    status.setAttribute("role", "status");
    status.textContent = "Loading posts…";
    postsContainer.replaceChildren(status);

    try {
        renderArticles(await fetchArticles());
    } catch (error) {
        console.error("Unable to load dev.to posts:", error);
        const errorMessage = document.createElement("p");
        errorMessage.className = "blog-status";
        errorMessage.setAttribute("role", "status");
        errorMessage.textContent =
            "Unable to load posts right now. Please try again later.";
        postsContainer.replaceChildren(errorMessage);
    }
}

window.addEventListener("scroll", scheduleDateControlUpdate, { passive: true });
main.addEventListener("scroll", scheduleDateControlUpdate, { passive: true });
window.addEventListener("resize", () => updateDateControls());

readerCloseButton.addEventListener("click", () => reader.close());
reader.addEventListener("close", () => {
    readerRequestController?.abort();
    readerRequestController = undefined;
});
reader.addEventListener("click", (event) => {
    if (event.target === reader) {
        reader.close();
    }
});

nextDateButton.addEventListener("click", () => {
    const currentIndex = selectedDateGroupIndex;
    const isLastDateGroup = currentIndex >= dateGroups.length - 1;
    const target = isLastDateGroup
        ? document.querySelector("#blog")
        : dateGroups[currentIndex + 1];
    selectedDateGroupIndex = isLastDateGroup ? 0 : currentIndex + 1;
    updateDateControls(selectedDateGroupIndex);
    window.history.pushState(
        null,
        "",
        isLastDateGroup ? window.location.pathname : `#${target.id}`
    );
    scrollToDateGroup(target);
});

loadArticles();
