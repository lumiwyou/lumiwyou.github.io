const GITHUB_USERNAME = "lumiwyou";

const PROJECT_CATEGORIES = [
    { label: "Flagship Projects", tags: ["flagship-project"] },
    { label: "Chas Academy", tags: ["chas-academy"] },
    { label: "Analysis", tags: ["analysis"] },
    { label: "Security", tags: ["security", "assymetric-security"] }
];

const projectsDialog = document.querySelector("#projects-dialog");
const projectsOpenButton = document.querySelector(".projects-open-button");
const projectsCloseButton = document.querySelector(".projects-dialog__close");
const projectsStatus = document.querySelector("#projects-dialog-status");
const projectsGroups = document.querySelector("#projects-groups");
const featuredProjects = document.querySelector("#featured-projects");
const featuredProjectsStatus = document.querySelector("#featured-projects-status");
let repositoriesPromise;
let projectsLoaded = false;

async function fetchRepositories() {
    const response = await fetch(
        `https://api.github.com/users/${GITHUB_USERNAME}/repos?per_page=100&sort=updated`
    );

    if (!response.ok) {
        throw new Error(`GitHub returned ${response.status}`);
    }

    const repositories = await response.json();

    if (!Array.isArray(repositories)) {
        throw new Error("GitHub returned an unexpected repository list");
    }

    return repositories.filter(
        (repository) => repository.name.toLowerCase() !== GITHUB_USERNAME
    );
}

function getRepositories() {
    repositoriesPromise ??= fetchRepositories().catch((error) => {
        repositoriesPromise = undefined;
        throw error;
    });
    return repositoriesPromise;
}

function createProjectCard(repository) {
    const topics = Array.isArray(repository.topics) ? repository.topics : [];
    const isFlagshipProject = topics.includes("flagship-project");
    const card = document.createElement("article");
    card.className = "repository-card";

    const preview = document.createElement("div");
    preview.className = "repository-card__preview";
    const previewImage = document.createElement("img");
    previewImage.src = `https://opengraph.githubassets.com/1/${repository.full_name}`;
    previewImage.alt = `Preview of ${repository.name} on GitHub`;
    previewImage.loading = "lazy";
    previewImage.decoding = "async";
    const previewFallback = document.createElement("span");
    previewFallback.className = "repository-card__preview-fallback";
    previewFallback.textContent = repository.language || "Repository";
    previewFallback.hidden = true;
    previewImage.addEventListener("error", () => {
        previewImage.hidden = true;
        previewFallback.hidden = false;
    });
    preview.append(previewImage, previewFallback);

    const content = document.createElement("div");
    content.className = "repository-card__content";

    const badges = document.createElement("div");
    badges.className = "repository-card__badges";
    if (isFlagshipProject) {
        const flagshipBadge = document.createElement("span");
        flagshipBadge.className = "repository-card__flagship";
        flagshipBadge.textContent = "Flagship project";
        badges.append(flagshipBadge);
    }
    topics.forEach((topic) => {
        const tag = document.createElement("span");
        tag.className = "repository-card__tag";
        tag.textContent = topic;
        badges.append(tag);
    });

    const name = document.createElement("h4");
    name.className = "repository-card__name";
    name.textContent = repository.name;

    const codebase = document.createElement("span");
    codebase.className = "repository-card__codebase";
    codebase.textContent = `Codebase: ${repository.language || "Not specified"}`;
    badges.append(codebase);

    const description = document.createElement("p");
    description.className = "repository-card__description";
    description.textContent = repository.description || "No description provided.";

    const link = document.createElement("a");
    link.className = "repository-card__link";
    link.href = repository.html_url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = "View repository";

    content.append(badges, name, description, link);
    card.append(preview, content);
    return card;
}

function renderProjectGroups(repositories) {
    const groups = PROJECT_CATEGORIES.map((category) => ({
        label: category.label,
        repositories: repositories.filter((repository) =>
            category.tags.some((tag) => repository.topics?.includes(tag))
        )
    })).filter((group) => group.repositories.length > 0);

    const uncategorizedRepositories = repositories.filter(
        (repository) =>
            !PROJECT_CATEGORIES.some((category) =>
                category.tags.some((tag) => repository.topics?.includes(tag))
            )
    );

    if (uncategorizedRepositories.length > 0) {
        groups.push({
            label: "Other",
            repositories: uncategorizedRepositories
        });
    }

    projectsGroups.replaceChildren();
    groups.forEach((group) => {
        const section = document.createElement("section");
        section.className = "projects-group";
        const heading = document.createElement("h3");
        heading.className = "projects-group__title";
        heading.textContent = group.label;
        const cards = document.createElement("div");
        cards.className = "projects-group__cards";

        group.repositories
            .slice()
            .sort((first, second) =>
                Number(second.topics?.includes("flagship-project")) -
                    Number(first.topics?.includes("flagship-project")) ||
                first.name.localeCompare(second.name)
            )
            .forEach((repository) => cards.append(createProjectCard(repository)));

        section.append(heading, cards);
        projectsGroups.append(section);
    });
}

async function loadFeaturedProjects() {
    featuredProjects.setAttribute("aria-busy", "true");
    featuredProjectsStatus.hidden = false;
    featuredProjectsStatus.replaceChildren();
    featuredProjectsStatus.textContent = "Loading flagship projects…";

    try {
        const repositories = await getRepositories();
        const flagshipProjects = repositories
            .filter((repository) =>
                repository.topics?.includes("flagship-project")
            )
            .sort((first, second) => first.name.localeCompare(second.name));

        featuredProjects.replaceChildren(
            ...flagshipProjects.map(createProjectCard)
        );
        featuredProjects.setAttribute("aria-busy", "false");

        if (flagshipProjects.length === 0) {
            featuredProjectsStatus.textContent =
                "No repositories are tagged as flagship projects yet.";
        } else {
            featuredProjectsStatus.hidden = true;
        }
    } catch (error) {
        featuredProjects.setAttribute("aria-busy", "false");
        const message = error instanceof Error ? error.message : "Unknown error";
        featuredProjectsStatus.textContent =
            `Could not load flagship projects from GitHub: ${message}. `;
        const retryButton = document.createElement("button");
        retryButton.className = "featured-projects__retry";
        retryButton.type = "button";
        retryButton.textContent = "Try again";
        retryButton.addEventListener("click", loadFeaturedProjects, { once: true });
        featuredProjectsStatus.append(retryButton);
        console.error("Unable to load flagship GitHub repositories:", error);
    }
}

async function loadProjects() {
    if (projectsLoaded) {
        return;
    }

    projectsStatus.replaceChildren();
    projectsStatus.textContent = "Loading projects…";
    projectsGroups.replaceChildren();

    let repositories;
    try {
        repositories = await getRepositories();
    } catch (error) {
        const message = error instanceof Error ? error.message : "Unknown error";
        projectsStatus.textContent = `Could not load projects from GitHub: ${message}. `;
        const retryButton = document.createElement("button");
        retryButton.className = "projects-dialog__retry";
        retryButton.type = "button";
        retryButton.textContent = "Try again";
        retryButton.addEventListener("click", loadProjects, { once: true });
        projectsStatus.append(retryButton);
        console.error("Unable to load GitHub repositories:", error);
        return;
    }

    renderProjectGroups(repositories);
    projectsLoaded = true;
    projectsStatus.textContent = `${repositories.length} repositories`;
}

projectsOpenButton.addEventListener("click", () => {
    projectsDialog.showModal();
    loadProjects();
});

projectsCloseButton.addEventListener("click", () => {
    projectsDialog.close();
});

projectsDialog.addEventListener("click", (event) => {
    if (event.target === projectsDialog) {
        projectsDialog.close();
    }
});

loadFeaturedProjects();
