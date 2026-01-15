const API_BASE = 'https://api.modrinth.com/v2';
const AUTH_KEY = 'modrinth_token';

// DOM Elements
const loginSection = document.getElementById('login-section');
const projectsSection = document.getElementById('projects-section');
const apiTokenInput = document.getElementById('api-token');
const loginBtn = document.getElementById('login-btn');
const logoutBtn = document.getElementById('logout-btn');
const viewTokenBtn = document.getElementById('view-token-btn');
const projectsGrid = document.getElementById('projects-grid');
const loadingProjects = document.getElementById('loading-projects');
const userAvatar = document.getElementById('user-avatar');
const userName = document.getElementById('user-name');
const projectCount = document.getElementById('project-count');
const btnText = loginBtn.querySelector('span');
const btnLoader = loginBtn.querySelector('.loader-spinner');

// Event Listeners
document.addEventListener('DOMContentLoaded', checkAuth);

loginBtn.addEventListener('click', async () => {
    const token = apiTokenInput.value.trim();
    if (!token) {
        showToast('Please enter a valid token', 'error');
        return;
    }

    setLoading(true);
    const success = await authenticateUser(token);
    setLoading(false);

    if (success) {
        localStorage.setItem(AUTH_KEY, token);
        showProjectsView();
    }
});

logoutBtn.addEventListener('click', () => {
    localStorage.removeItem(AUTH_KEY);
    apiTokenInput.value = '';
    projectsGrid.innerHTML = '';
    userAvatar.src = '';
    showLoginView();
});

viewTokenBtn.addEventListener('click', () => {
    const type = apiTokenInput.getAttribute('type');
    apiTokenInput.setAttribute('type', type === 'password' ? 'text' : 'password');
});

// Functions
async function checkAuth() {
    const token = localStorage.getItem(AUTH_KEY);
    if (token) {
        showProjectsView();
        await authenticateUser(token);
    } else {
        showLoginView();
    }
}

function showLoginView() {
    loginSection.classList.remove('hidden');
    projectsSection.classList.add('hidden');
}

function showProjectsView() {
    loginSection.classList.add('hidden');
    projectsSection.classList.remove('hidden');
    // If we have projects already rendered, fine. Pass true if we want to force refresh?
    // authenticateUser will trigger fetchProjects.
}

async function authenticateUser(token) {
    try {
        // 1. Get User Data
        const userRes = await fetch(`${API_BASE}/user`, {
            headers: {
                'Authorization': token,
                'User-Agent': 'ModrinthReviewChecker/1.0 (internal-tool)'
            }
        });

        if (!userRes.ok) {
            if (userRes.status === 401) throw new Error('Invalid token');
            throw new Error('Failed to fetch user data');
        }

        const user = await userRes.json();

        // Update UI with user info
        userName.textContent = `${user.username}'s Projects`;
        userAvatar.src = user.avatar_url;
        userAvatar.classList.remove('hidden');

        // 2. Fetch Projects
        await fetchProjects(user.id, token);

        return true;

    } catch (error) {
        console.error(error);
        showToast(error.message, 'error');
        if (error.message === 'Invalid token') {
            localStorage.removeItem(AUTH_KEY);
            showLoginView();
        }
        return false;
    }
}

async function fetchProjects(userId, token) {
    loadingProjects.classList.remove('hidden');
    projectsGrid.innerHTML = ''; // Clear existing

    try {
        const res = await fetch(`${API_BASE}/user/${userId}/projects`, {
            headers: {
                'Authorization': token,
                'User-Agent': 'ModrinthReviewChecker/1.0 (internal-tool)'
            }
        });

        if (!res.ok) throw new Error('Failed to fetch projects');

        const projects = await res.json();

        projectCount.textContent = `${projects.length} Projects found`;

        renderProjects(projects);

    } catch (error) {
        console.error(error);
        showToast('Error loading projects', 'error');
        projectCount.textContent = 'Error loading projects';
    } finally {
        loadingProjects.classList.add('hidden');
    }
}

function renderProjects(projects) {
    if (projects.length === 0) {
        projectsGrid.innerHTML = '<p class="text-muted">No projects found.</p>';
        return;
    }

    // Sort: Reviewing/Draft first, then Approved
    // Priority: requested, draft, rejected, approved, others
    const statusPriority = {
        'under_review': 10, // Not sure if this is exact, need to check doc
        'draft': 5,
        'rejected': 4,
        'approved': 1,
        'archived': 0,
        'unknown': 0
    };

    projects.sort((a, b) => {
        const pA = statusPriority[a.status] || 0;
        const pB = statusPriority[b.status] || 0;
        return pB - pA;
    });

    projectsGrid.innerHTML = projects.map(p => {
        const statusClass = `status-${p.status}`;
        const iconUrl = p.icon_url || 'https://cdn.modrinth.com/assets/unknown_icon.png'; // Fallback? Modrinth usually returns something or null.

        const modMsg = p.moderator_message
            ? `<div class="moderator-message">
                 <svg xmlns="http://www.w3.org/2000/svg" height="16" viewBox="0 -960 960 960" width="16" fill="currentColor" style="min-width: 16px; margin-top: 2px"><path d="M480-280q17 0 28.5-11.5T520-320q0-17-11.5-28.5T480-360q-17 0-28.5 11.5T440-320q0 17 11.5 28.5T480-280Zm-40-160h80v-240h-80v240Zm40 360q-83 0-156-31.5T197-197q-54-54-85.5-127T80-480q0-83 31.5-156T197-763q54-54 127-85.5T480-880q83 0 156 31.5T763-763q54 54 85.5 127T880-480q0 83-31.5 156T763-197q-54 54-127 85.5T480-80Zm0-80q134 0 227-93t93-227q0-134-93-227t-227-93q-134 0-227 93t-93 227q0 134 93 227t227 93Zm0-320Z"/></svg>
                 <span><strong>Moderator Note:</strong> ${p.moderator_message}</span>
               </div>`
            : '';

        return `
            <div class="project-card">
                <div class="project-header">
                    <img src="${iconUrl}" alt="${p.title}" class="project-icon" onerror="this.src='data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0iIzMzMyI+PHJlY3Qgd2lkdGg9IjEwMCUiIGhlaWdodD0iMTAwJSIvPjwvc3ZnPg=='">
                    <span class="project-status ${statusClass}">${p.status.replace(/_/g, ' ')}</span>
                </div>
                <div>
                    <h3 class="project-title" title="${p.title}">${p.title}</h3>
                    <p class="project-summary">${p.description || 'No description provided.'}</p>
                    ${modMsg}
                </div>
                <div class="project-links">
                    <a href="https://modrinth.com/project/${p.slug}" target="_blank" class="view-link">
                        View on Modrinth
                        <svg xmlns="http://www.w3.org/2000/svg" height="16" viewBox="0 -960 960 960" width="16" fill="currentColor"><path d="M200-120q-33 0-56.5-23.5T120-200v-560q0-33 23.5-56.5T200-840h280v80H200v560h560v-280h80v280q0 33-23.5 56.5T760-120H200Zm188-212-56-56 372-372H560v-80h280v280h-80v-144L388-332Z"/></svg>
                    </a>
                </div>
            </div>
        `;
    }).join('');
}

function setLoading(isLoading) {
    if (isLoading) {
        btnText.classList.add('hidden');
        btnLoader.classList.remove('hidden');
        loginBtn.disabled = true;
    } else {
        btnText.classList.remove('hidden');
        btnLoader.classList.add('hidden');
        loginBtn.disabled = false;
    }
}

function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.textContent = message;

    // Quick styles for toast since we didn't add them in css yet (oops)
    // Actually, I'll assume I should have added them. I'll add inline styles for now to be safe or update CSS.
    // Let's rely on adding a style block dynamically if needed, or just simple alert for v1?
    // No, premium design. I'll inject the styles via JS just in case, or update CSS in next step if I forgot.
    // I forgot toast CSS. I'll add it now via JS injection to document head to avoid editing CSS file again if possible, 
    // but cleaner to just let it be basic or update CSS.
    // I will add a small style block for toast here.

    toast.style.cssText = `
        background: ${type === 'error' ? '#ff4d4d' : '#333'};
        color: white;
        padding: 1rem 2rem;
        border-radius: 8px;
        margin-top: 1rem;
        box-shadow: 0 4px 12px rgba(0,0,0,0.3);
        animation: fadeIn 0.3s ease;
        position: fixed;
        bottom: 20px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 1000;
    `;

    container.appendChild(toast);

    setTimeout(() => {
        toast.style.opacity = '0';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

// Add keyframes for toast
const styleSheet = document.createElement("style");
styleSheet.innerText = `
@keyframes fadeIn { from { opacity: 0; transform: translate(-50%, 20px); } to { opacity: 1; transform: translate(-50%, 0); } }
`;
document.head.appendChild(styleSheet);
