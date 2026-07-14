// App State
const state = {
  myList: JSON.parse(localStorage.getItem('flixstream_mylist')) || [],
  continueWatching: JSON.parse(localStorage.getItem('flixstream_continue')) || [],
  activeTheme: localStorage.getItem('flixstream_theme') || 'dark',
  currentHeroIndex: 0,
  heroInterval: null
};

// DOM Cache
const dom = {
  viewContainer: document.getElementById('app-view'),
  header: document.getElementById('main-header'),
  searchBar: document.getElementById('search-bar'),
  searchSuggestions: document.getElementById('search-suggestions'),
  wishlistCounter: document.getElementById('wishlist-counter'),
  themeBtn: document.getElementById('theme-btn'),
  menuOpenBtn: document.getElementById('menu-open-btn'),
  menuCloseBtn: document.getElementById('menu-close-btn'),
  mobileNavPanel: document.getElementById('mobile-nav-panel'),
  trailerModal: document.getElementById('trailer-modal'),
  trailerPlayer: document.getElementById('trailer-video-player'),
  modalClose: document.getElementById('modal-close')
};

// Initialize Application
function init() {
  // Theme Setup
  applyTheme(state.activeTheme);

  // Event Listeners
  window.addEventListener('hashchange', router);
  window.addEventListener('load', () => {
    router();
    updateWishlistBadge();
  });
  window.addEventListener('scroll', handleHeaderScroll);
  
  // Theme Switcher Click
  dom.themeBtn.addEventListener('click', toggleTheme);

  // Search Inputs
  dom.searchBar.addEventListener('input', handleSearchInput);
  dom.searchBar.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
      const q = dom.searchBar.value.trim();
      if (q) {
        window.location.hash = `#/search?q=${encodeURIComponent(q)}`;
        dom.searchSuggestions.classList.remove('active');
      }
    }
  });

  // Close search suggestions when clicking outside
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.search-container')) {
      dom.searchSuggestions.classList.remove('active');
    }
  });

  // Mobile menu handlers
  dom.menuOpenBtn.addEventListener('click', () => dom.mobileNavPanel.classList.add('open'));
  dom.menuCloseBtn.addEventListener('click', () => dom.mobileNavPanel.classList.remove('open'));

  // Close Mobile sidebar when clicking a link
  dom.mobileNavPanel.addEventListener('click', (e) => {
    if (e.target.closest('.mobile-link')) {
      dom.mobileNavPanel.classList.remove('open');
    }
  });

  // Trailer Modal Close Action
  dom.modalClose.addEventListener('click', closeTrailerModal);
  dom.trailerModal.addEventListener('click', (e) => {
    if (e.target === dom.trailerModal) {
      closeTrailerModal();
    }
  });

  // Keyboard Shortcuts (e.g. Esc closes modals, 's' focuses search, 't' toggles theme)
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeTrailerModal();
      dom.searchSuggestions.classList.remove('active');
    }
    if (e.key === 't' && document.activeElement !== dom.searchBar && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') {
      toggleTheme();
    }
    if (e.key === '/' && document.activeElement !== dom.searchBar) {
      e.preventDefault();
      dom.searchBar.focus();
    }
  });
}

// Router Logic
function router() {
  // Clear any running hero intervals to prevent memory leaks and overlapping slide changes
  if (state.heroInterval) {
    clearInterval(state.heroInterval);
    state.heroInterval = null;
  }

  const hash = window.location.hash || '#/';
  
  // Highlight active routes in navbar
  highlightNavbar(hash);

  // Route Parsing
  if (hash === '#/' || hash === '') {
    renderHome();
  } else if (hash.startsWith('#/movies')) {
    renderBrowse('movie');
  } else if (hash.startsWith('#/tvshows')) {
    renderBrowse('tv');
  } else if (hash === '#/categories') {
    renderCategories();
  } else if (hash.startsWith('#/search')) {
    renderSearch();
  } else if (hash === '#/mylist') {
    renderMyList();
  } else if (hash.startsWith('#/details')) {
    renderDetails();
  } else if (hash === '#/about') {
    renderAbout();
  } else if (hash === '#/contact') {
    renderContact();
  } else {
    // 404 Fallback
    dom.viewContainer.innerHTML = `
      <div class="container empty-state">
        <div class="empty-icon"><i class="fas fa-exclamation-triangle"></i></div>
        <h2 class="empty-title">Page Not Found</h2>
        <p>The page you are looking for does not exist or has been moved.</p>
        <br>
        <a href="#/" class="btn btn-primary">Go Home</a>
      </div>
    `;
  }

  window.scrollTo({ top: 0, behavior: 'instant' });
}

// Active Nav highlight helper
function highlightNavbar(hash) {
  const links = document.querySelectorAll('.nav-link, .mobile-link');
  let matchedRoute = 'home';
  
  if (hash.startsWith('#/movies')) matchedRoute = 'movies';
  else if (hash.startsWith('#/tvshows')) matchedRoute = 'tvshows';
  else if (hash.startsWith('#/categories')) matchedRoute = 'categories';
  else if (hash.startsWith('#/mylist')) matchedRoute = 'mylist';
  else if (hash.startsWith('#/about')) matchedRoute = 'about';
  else if (hash.startsWith('#/contact')) matchedRoute = 'contact';
  else if (hash.startsWith('#/details') || hash.startsWith('#/search')) matchedRoute = ''; // Clear highlights for detail/search queries

  links.forEach(link => {
    if (link.getAttribute('data-route') === matchedRoute) {
      link.classList.add('active');
    } else {
      link.classList.remove('active');
    }
  });
}

// Scrolled navbar header shading
function handleHeaderScroll() {
  if (window.scrollY > 50) {
    dom.header.classList.add('scrolled');
  } else {
    dom.header.classList.remove('scrolled');
  }
}

// Theme Handlers
function applyTheme(theme) {
  if (theme === 'light') {
    document.body.classList.add('light-theme');
    dom.themeBtn.innerHTML = '<i class="fas fa-sun"></i>';
  } else {
    document.body.classList.remove('light-theme');
    dom.themeBtn.innerHTML = '<i class="fas fa-moon"></i>';
  }
}

function toggleTheme() {
  state.activeTheme = state.activeTheme === 'dark' ? 'light' : 'dark';
  localStorage.setItem('flixstream_theme', state.activeTheme);
  applyTheme(state.activeTheme);
}

// Search Suggestions dropdown logic
function handleSearchInput() {
  const val = dom.searchBar.value.trim().toLowerCase();
  if (!val) {
    dom.searchSuggestions.classList.remove('active');
    dom.searchSuggestions.innerHTML = '';
    return;
  }

  const matches = movieData.filter(item => 
    item.title.toLowerCase().includes(val) || 
    item.genres.some(g => g.toLowerCase().includes(val)) ||
    item.cast.some(c => c.toLowerCase().includes(val))
  ).slice(0, 5);

  if (matches.length === 0) {
    dom.searchSuggestions.innerHTML = `<div style="padding: 1rem; text-align: center; color: var(--text-muted);">No results found</div>`;
  } else {
    dom.searchSuggestions.innerHTML = matches.map(item => `
      <a href="#/details?id=${item.id}" class="dropdown-item">
        <img src="${item.poster}" alt="${item.title}" class="dropdown-poster">
        <div class="dropdown-info">
          <div class="dropdown-title">${item.title}</div>
          <div class="dropdown-meta">${item.releaseYear} &bull; ${item.type === 'movie' ? 'Movie' : 'TV Show'} &bull; <i class="fas fa-star" style="color: #f59e0b;"></i> ${item.rating}</div>
        </div>
      </a>
    `).join('');
  }
  dom.searchSuggestions.classList.add('active');
}

// Wishlist Manager
function toggleWishlist(id, event) {
  if (event) event.stopPropagation();

  const idx = state.myList.indexOf(id);
  if (idx > -1) {
    state.myList.splice(idx, 1);
  } else {
    state.myList.push(id);
  }

  localStorage.setItem('flixstream_mylist', JSON.stringify(state.myList));
  updateWishlistBadge();

  // Re-render only if currently viewing the Wishlist page
  if (window.location.hash === '#/mylist') {
    renderMyList();
  } else {
    // Update target hearts in active view
    const btns = document.querySelectorAll(`.wishlist-btn[data-id="${id}"]`);
    btns.forEach(btn => {
      const isSaved = state.myList.includes(id);
      btn.innerHTML = `<i class="${isSaved ? 'fas' : 'far'} fa-heart"></i>`;
      btn.title = isSaved ? "Remove from List" : "Add to List";
    });
  }
}

function updateWishlistBadge() {
  const count = state.myList.length;
  if (count > 0) {
    dom.wishlistCounter.textContent = count;
    dom.wishlistCounter.classList.add('active');
  } else {
    dom.wishlistCounter.classList.remove('active');
  }
}

// Watch Actions (Continue Watching)
function startWatching(id, event) {
  if (event) event.stopPropagation();

  // Check if already in continue watching
  const matchIdx = state.continueWatching.findIndex(item => item.id === id);
  
  if (matchIdx > -1) {
    // Update progress slightly and move to first position
    const existing = state.continueWatching.splice(matchIdx, 1)[0];
    existing.progress = Math.min(existing.progress + 15, 95);
    state.continueWatching.unshift(existing);
  } else {
    // Insert new continue watching record
    state.continueWatching.unshift({ id, progress: Math.floor(Math.random() * 40) + 15 });
  }

  // Keep list size within limit of 10 items
  if (state.continueWatching.length > 10) {
    state.continueWatching.pop();
  }

  localStorage.setItem('flixstream_continue', JSON.stringify(state.continueWatching));
  
  // Show trailer player simulation
  const item = movieData.find(m => m.id === id);
  if (item) {
    openTrailerModal(item.trailer);
  }
}

function removeFromContinue(id, event) {
  if (event) event.stopPropagation();
  state.continueWatching = state.continueWatching.filter(item => item.id !== id);
  localStorage.setItem('flixstream_continue', JSON.stringify(state.continueWatching));
  
  if (window.location.hash === '#/' || window.location.hash === '') {
    renderHome();
  }
}

// Video Trailer Modal
function openTrailerModal(embedUrl) {
  dom.trailerPlayer.src = embedUrl + "?autoplay=1&mute=1";
  dom.trailerModal.classList.add('open');
}

function closeTrailerModal() {
  dom.trailerModal.classList.remove('open');
  dom.trailerPlayer.src = "";
}

// Card Renderer Helper
function createMovieCard(item, progress = null) {
  const isSaved = state.myList.includes(item.id);
  const typeBadge = item.type === 'movie' ? 'Movie' : 'TV Show';
  
  return `
    <div class="movie-card" onclick="window.location.hash='#/details?id=${item.id}'">
      <img src="${item.poster}" alt="${item.title}" class="card-poster" loading="lazy">
      <div class="card-overlay">
        <h4 class="card-title">${item.title}</h4>
        <div class="card-meta">
          <span class="card-rating"><i class="fas fa-star"></i> ${item.rating}</span>
          <span>${item.releaseYear}</span>
          <span>${item.duration}</span>
        </div>
        <div class="card-actions">
          <button class="card-btn" onclick="startWatching('${item.id}', event)" title="Watch Trailer">
            <i class="fas fa-play"></i>
          </button>
          <button class="card-btn wishlist-btn" data-id="${item.id}" onclick="toggleWishlist('${item.id}', event)" title="${isSaved ? 'Remove from List' : 'Add to List'}">
            <i class="${isSaved ? 'fas' : 'far'} fa-heart"></i>
          </button>
          ${progress !== null ? `
            <button class="card-btn" onclick="removeFromContinue('${item.id}', event)" title="Remove from Continue Watching">
              <i class="fas fa-times"></i>
            </button>
          ` : ''}
        </div>
      </div>
      ${progress !== null ? `
        <div class="continue-progress-bar">
          <div class="continue-progress-fill" style="width: ${progress}%"></div>
        </div>
      ` : ''}
    </div>
  `;
}

// Row slider wrapper setup
function initSliders() {
  const sliders = document.querySelectorAll('.card-slider');
  sliders.forEach(slider => {
    const parent = slider.parentElement;
    const btnLeft = parent.querySelector('.slider-btn-left');
    const btnRight = parent.querySelector('.slider-btn-right');

    if (btnLeft && btnRight) {
      btnLeft.addEventListener('click', () => {
        slider.scrollBy({ left: -300, behavior: 'smooth' });
      });
      btnRight.addEventListener('click', () => {
        slider.scrollBy({ left: 300, behavior: 'smooth' });
      });
    }
  });
}

// ----------------------------------------------------
// Page Views Renderers
// ----------------------------------------------------

// 1. Home View
function renderHome() {
  const trending = movieData.filter(m => m.trending);
  const popular = movieData.filter(m => m.popular);
  const recommended = movieData.filter(m => m.recommended);
  const featured = movieData.slice(0, 3); // Top 3 items for Hero Carousel Slider

  // Hero Slider Construction
  let heroHTML = '';
  featured.forEach((item, index) => {
    const isSaved = state.myList.includes(item.id);
    heroHTML += `
      <div class="hero-slide ${index === 0 ? 'active' : ''}" data-index="${index}">
        <img src="${item.banner}" alt="${item.title}" class="hero-image">
        <div class="hero-overlay"></div>
        <div class="hero-content">
          <span class="hero-tag">Featured Title</span>
          <h2 class="hero-title">${item.title}</h2>
          <div class="hero-meta">
            <span class="hero-rating"><i class="fas fa-star"></i> ${item.rating}</span>
            <span>${item.releaseYear}</span>
            <span>${item.duration}</span>
            <span style="border: 1px solid rgba(255,255,255,0.4); padding: 1px 6px; border-radius: 4px; font-size: 0.75rem;">${item.type.toUpperCase()}</span>
          </div>
          <p class="hero-desc">${item.description}</p>
          <div class="hero-buttons">
            <button class="btn btn-primary" onclick="startWatching('${item.id}', event)">
              <i class="fas fa-play"></i> Play Trailer
            </button>
            <button class="btn btn-secondary wishlist-btn" data-id="${item.id}" onclick="toggleWishlist('${item.id}', event)">
              <i class="${isSaved ? 'fas' : 'far'} fa-heart"></i> My List
            </button>
            <button class="btn btn-secondary" onclick="window.location.hash='#/details?id=${item.id}'">
              <i class="fas fa-info-circle"></i> More Info
            </button>
          </div>
        </div>
      </div>
    `;
  });

  // Generate continue watching row
  let continueRowHTML = '';
  if (state.continueWatching.length > 0) {
    const cards = state.continueWatching.map(cw => {
      const target = movieData.find(m => m.id === cw.id);
      return target ? createMovieCard(target, cw.progress) : '';
    }).filter(html => html !== '').join('');

    if (cards) {
      continueRowHTML = `
        <section class="content-row">
          <h3 class="row-title"><i class="fas fa-history" style="color: var(--primary);"></i> Continue Watching</h3>
          <div class="slider-wrapper">
            <button class="slider-btn slider-btn-left" aria-label="Slide Left"><i class="fas fa-chevron-left"></i></button>
            <div class="card-slider">
              ${cards}
            </div>
            <button class="slider-btn slider-btn-right" aria-label="Slide Right"><i class="fas fa-chevron-right"></i></button>
          </div>
        </section>
      `;
    }
  }

  dom.viewContainer.innerHTML = `
    <!-- Hero Slider -->
    <section class="hero-section">
      <div class="hero-slider">
        ${heroHTML}
      </div>
      <button class="hero-control hero-prev" id="hero-prev" aria-label="Previous Slide"><i class="fas fa-chevron-left"></i></button>
      <button class="hero-control hero-next" id="hero-next" aria-label="Next Slide"><i class="fas fa-chevron-right"></i></button>
    </section>

    <!-- Continue Watching Row -->
    ${continueRowHTML}

    <!-- Trending Row -->
    <section class="content-row">
      <h3 class="row-title"><i class="fas fa-fire" style="color: #ff9f00;"></i> Trending Now</h3>
      <div class="slider-wrapper">
        <button class="slider-btn slider-btn-left" aria-label="Slide Left"><i class="fas fa-chevron-left"></i></button>
        <div class="card-slider">
          ${trending.map(m => createMovieCard(m)).join('')}
        </div>
        <button class="slider-btn slider-btn-right" aria-label="Slide Right"><i class="fas fa-chevron-right"></i></button>
      </div>
    </section>

    <!-- Popular Row -->
    <section class="content-row">
      <h3 class="row-title"><i class="fas fa-star" style="color: #f59e0b;"></i> Popular Choices</h3>
      <div class="slider-wrapper">
        <button class="slider-btn slider-btn-left" aria-label="Slide Left"><i class="fas fa-chevron-left"></i></button>
        <div class="card-slider">
          ${popular.map(m => createMovieCard(m)).join('')}
        </div>
        <button class="slider-btn slider-btn-right" aria-label="Slide Right"><i class="fas fa-chevron-right"></i></button>
      </div>
    </section>

    <!-- Recommended Row -->
    <section class="content-row">
      <h3 class="row-title"><i class="fas fa-thumbs-up" style="color: #3b82f6;"></i> Recommended For You</h3>
      <div class="slider-wrapper">
        <button class="slider-btn slider-btn-left" aria-label="Slide Left"><i class="fas fa-chevron-left"></i></button>
        <div class="card-slider">
          ${recommended.map(m => createMovieCard(m)).join('')}
        </div>
        <button class="slider-btn slider-btn-right" aria-label="Slide Right"><i class="fas fa-chevron-right"></i></button>
      </div>
    </section>
  `;

  // Start Hero Auto Slider
  initHeroSlider();
  // Init card rows slider actions
  initSliders();
}

function initHeroSlider() {
  const slides = document.querySelectorAll('.hero-slide');
  if (slides.length <= 1) return;

  function showSlide(index) {
    slides.forEach(slide => slide.classList.remove('active'));
    state.currentHeroIndex = (index + slides.length) % slides.length;
    slides[state.currentHeroIndex].classList.add('active');
  }

  // Next / Prev triggers
  document.getElementById('hero-next').addEventListener('click', () => {
    showSlide(state.currentHeroIndex + 1);
    resetHeroTimer();
  });
  document.getElementById('hero-prev').addEventListener('click', () => {
    showSlide(state.currentHeroIndex - 1);
    resetHeroTimer();
  });

  // Auto Scroll Timer (every 5 seconds)
  function startHeroTimer() {
    state.heroInterval = setInterval(() => {
      showSlide(state.currentHeroIndex + 1);
    }, 6000);
  }

  function resetHeroTimer() {
    clearInterval(state.heroInterval);
    startHeroTimer();
  }

  startHeroTimer();
}

// 2. Movies / TV Shows Browsing View
function renderBrowse(contentType) {
  const isMovie = contentType === 'movie';
  const rawList = movieData.filter(m => m.type === contentType);
  
  // Extract all unique genres for filtering
  const allGenres = ['All'];
  rawList.forEach(item => {
    item.genres.forEach(g => {
      if (!allGenres.includes(g)) {
        allGenres.push(g);
      }
    });
  });

  // State local parameters for browsing view
  let selectedGenre = 'All';
  let sortOption = 'rating'; // default sort

  function renderGrid() {
    let filteredList = [...rawList];

    // Filter by genre
    if (selectedGenre !== 'All') {
      filteredList = filteredList.filter(item => item.genres.includes(selectedGenre));
    }

    // Sort items
    if (sortOption === 'rating') {
      filteredList.sort((a, b) => b.rating - a.rating);
    } else if (sortOption === 'year-desc') {
      filteredList.sort((a, b) => b.releaseYear - a.releaseYear);
    } else if (sortOption === 'year-asc') {
      filteredList.sort((a, b) => a.releaseYear - b.releaseYear);
    } else if (sortOption === 'title') {
      filteredList.sort((a, b) => a.title.localeCompare(b.title));
    }

    const grid = document.getElementById('browse-movie-grid');
    if (filteredList.length === 0) {
      grid.innerHTML = `
        <div class="empty-state" style="grid-column: 1 / -1;">
          <div class="empty-icon"><i class="fas fa-search"></i></div>
          <h2 class="empty-title">No content found</h2>
          <p>Try switching filters or select a different genre category.</p>
        </div>
      `;
    } else {
      grid.innerHTML = filteredList.map(item => createMovieCard(item)).join('');
    }
  }

  dom.viewContainer.innerHTML = `
    <div class="container">
      <div class="page-header">
        <h2 class="page-title">${isMovie ? 'Movies' : 'TV Shows'}</h2>
        <p class="page-subtitle">Browse through premium cinematic ${isMovie ? 'features and films' : 'television shows and series'}.</p>
      </div>

      <div class="filter-bar">
        <div class="genre-filter-tabs">
          ${allGenres.map(genre => `
            <button class="filter-tab ${genre === 'All' ? 'active' : ''}" data-genre="${genre}">${genre}</button>
          `).join('')}
        </div>

        <div class="sort-select-wrapper">
          <select id="sort-select" aria-label="Sort options">
            <option value="rating">Top Rated</option>
            <option value="year-desc">Newest First</option>
            <option value="year-asc">Oldest First</option>
            <option value="title">Alphabetical (A-Z)</option>
          </select>
        </div>
      </div>

      <div class="movie-grid" id="browse-movie-grid">
        <!-- Rendered dynamically -->
      </div>
    </div>
  `;

  // Filter Tabs Event triggers
  const tabs = dom.viewContainer.querySelectorAll('.filter-tab');
  tabs.forEach(tab => {
    tab.addEventListener('click', (e) => {
      tabs.forEach(t => t.classList.remove('active'));
      e.target.classList.add('active');
      selectedGenre = e.target.getAttribute('data-genre');
      renderGrid();
    });
  });

  // Sort dropdown trigger
  dom.viewContainer.querySelector('#sort-select').addEventListener('change', (e) => {
    sortOption = e.target.value;
    renderGrid();
  });

  // First rendering load
  renderGrid();
}

// 3. Categories List Page
function renderCategories() {
  // Discover list of unique categories
  const categoriesMap = {};
  movieData.forEach(item => {
    item.genres.forEach(g => {
      if (!categoriesMap[g]) {
        categoriesMap[g] = [];
      }
      categoriesMap[g].push(item);
    });
  });

  const categoriesHTML = Object.keys(categoriesMap).map(genre => {
    // Find a banner background from one matching item
    const bgImage = categoriesMap[genre][0].banner;
    
    return `
      <div class="category-card" onclick="window.location.hash='#/search?genre=${encodeURIComponent(genre)}'">
        <img src="${bgImage}" alt="${genre}" class="category-bg" loading="lazy">
        <div class="category-overlay"></div>
        <h3 class="category-title">${genre}</h3>
      </div>
    `;
  }).join('');

  dom.viewContainer.innerHTML = `
    <div class="container">
      <div class="page-header">
        <h2 class="page-title">Categories</h2>
        <p class="page-subtitle">Explore streaming content by curated genre groupings.</p>
      </div>

      <div class="categories-list">
        ${categoriesHTML}
      </div>
    </div>
  `;
}

// 4. Detailed Search Results Page
function renderSearch() {
  const params = new URLSearchParams(window.location.hash.split('?')[1]);
  const searchQuery = params.get('q') || '';
  const filterGenre = params.get('genre') || '';

  let results = [...movieData];

  // Perform text search if query exists
  if (searchQuery) {
    const q = searchQuery.toLowerCase();
    results = results.filter(item => 
      item.title.toLowerCase().includes(q) ||
      item.genres.some(g => g.toLowerCase().includes(q)) ||
      item.cast.some(c => c.toLowerCase().includes(q)) ||
      item.description.toLowerCase().includes(q)
    );
  }

  // Filter by genre link directly
  if (filterGenre) {
    results = results.filter(item => item.genres.includes(filterGenre));
  }

  let cardsHTML = '';
  if (results.length === 0) {
    cardsHTML = `
      <div class="empty-state" style="grid-column: 1 / -1;">
        <div class="empty-icon"><i class="fas fa-search"></i></div>
        <h2 class="empty-title">No matching titles</h2>
        <p>Try searching for different keywords, actors, or select a genre category filter.</p>
      </div>
    `;
  } else {
    cardsHTML = results.map(item => createMovieCard(item)).join('');
  }

  dom.viewContainer.innerHTML = `
    <div class="container">
      <div class="page-header">
        <h2 class="page-title">Search Results</h2>
        <p class="page-subtitle">Showing results for: <strong>${searchQuery || filterGenre || 'All Titles'}</strong> (${results.length} found)</p>
      </div>

      <div class="movie-grid">
        ${cardsHTML}
      </div>
    </div>
  `;
}

// 5. My List (Wishlist) View
function renderMyList() {
  const savedItems = movieData.filter(item => state.myList.includes(item.id));
  
  let cardsHTML = '';
  if (savedItems.length === 0) {
    cardsHTML = `
      <div class="empty-state" style="grid-column: 1 / -1;">
        <div class="empty-icon" style="color: #e50914;"><i class="fas fa-heart-broken"></i></div>
        <h2 class="empty-title">Your list is empty</h2>
        <p>Explore titles on home page or browse directories to add items to your watchlist.</p>
        <br>
        <a href="#/" class="btn btn-primary">Browse Titles</a>
      </div>
    `;
  } else {
    cardsHTML = savedItems.map(item => createMovieCard(item)).join('');
  }

  dom.viewContainer.innerHTML = `
    <div class="container">
      <div class="page-header">
        <h2 class="page-title">My List</h2>
        <p class="page-subtitle">Your personal catalog of saved movies and television shows.</p>
      </div>

      <div class="movie-grid">
        ${cardsHTML}
      </div>
    </div>
  `;
}

// 6. Detailed Item Information View
function renderDetails() {
  const params = new URLSearchParams(window.location.hash.split('?')[1]);
  const id = params.get('id');
  const item = movieData.find(m => m.id === id);

  if (!item) {
    dom.viewContainer.innerHTML = `
      <div class="container empty-state">
        <div class="empty-icon"><i class="fas fa-exclamation-triangle"></i></div>
        <h2 class="empty-title">Content Not Found</h2>
        <p>The details page for this streaming content cannot be resolved.</p>
        <br>
        <a href="#/" class="btn btn-primary">Go Home</a>
      </div>
    `;
    return;
  }

  const isSaved = state.myList.includes(item.id);

  // Recommendations: Find matching genres
  const recommendations = movieData
    .filter(m => m.id !== item.id && m.genres.some(g => item.genres.includes(g)))
    .slice(0, 4);

  dom.viewContainer.innerHTML = `
    <div class="details-hero">
      <img src="${item.banner}" alt="${item.title}" class="details-backdrop">
      <div class="details-overlay"></div>
      
      <div class="container details-container">
        <div class="details-poster-wrap">
          <img src="${item.poster}" alt="${item.title}">
        </div>

        <div class="details-info">
          <div class="details-genre-list">
            ${item.genres.map(g => `<span class="genre-tag">${g}</span>`).join('')}
          </div>
          <h2 class="details-title">${item.title}</h2>
          <div class="details-meta">
            <span class="details-rating"><i class="fas fa-star"></i> ${item.rating}</span>
            <span>${item.releaseYear}</span>
            <span>${item.duration}</span>
            <span style="border: 1px solid rgba(255,255,255,0.4); padding: 2px 8px; border-radius: 4px; font-size: 0.8rem;">${item.type.toUpperCase()}</span>
          </div>
          <p class="details-desc">${item.description}</p>
          
          <div class="details-cast">
            <p><strong>Cast:</strong> <span>${item.cast.join(', ')}</span></p>
          </div>

          <div class="details-actions">
            <button class="btn btn-primary" onclick="startWatching('${item.id}', event)">
              <i class="fas fa-play"></i> Watch Trailer
            </button>
            <button class="btn btn-secondary wishlist-btn" data-id="${item.id}" onclick="toggleWishlist('${item.id}', event)">
              <i class="${isSaved ? 'fas' : 'far'} fa-heart"></i> My List
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Recommendations Section -->
    <div class="container">
      <section class="content-row" style="padding: 0; margin-top: 2rem;">
        <h3 class="row-title">More Like This</h3>
        <div class="movie-grid" style="margin-top: 1.5rem;">
          ${recommendations.length > 0 ? 
            recommendations.map(r => createMovieCard(r)).join('') : 
            `<p style="color: var(--text-muted);">No recommendations found for this title.</p>`
          }
        </div>
      </section>
    </div>
  `;
}

// 7. About Page View
function renderAbout() {
  dom.viewContainer.innerHTML = `
    <div class="container">
      <div class="page-header">
        <h2 class="page-title">About FlixStream</h2>
        <p class="page-subtitle">Discover our story and vision for the ultimate streaming destination.</p>
      </div>

      <div class="info-section">
        <div class="info-card">
          <p style="font-size: 1.25rem; font-weight: 500; margin-bottom: 1.5rem; color: var(--primary);">Unrivaled Entertainment. Seamless Experience.</p>
          <p style="margin-bottom: 1.5rem;">
            FlixStream is a modern OTT (Over-The-Top) Streaming Platform project designed to provide an engaging interface where users can browse, search, and manage a custom list of cinematic content.
          </p>
          <p style="margin-bottom: 1.5rem;">
            Inspired by design elements from leading streaming giants, FlixStream implements smooth sliders, responsive grid views, and custom local storage integration to persistent wishlists ("My List") and progress states ("Continue Watching") client-side.
          </p>
          <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 1.5rem; margin-top: 3rem;">
            <div style="text-align: center; background: var(--bg-surface); padding: 1.5rem; border-radius: var(--radius-md); border: 1px solid var(--border-color);">
              <i class="fas fa-film" style="font-size: 2rem; color: var(--primary); margin-bottom: 0.75rem;"></i>
              <h4 style="font-size: 1.1rem; margin-bottom: 0.25rem;">20+ Mock Titles</h4>
              <p style="font-size: 0.85rem; color: var(--text-muted);">High-fidelity artwork and data profiles</p>
            </div>
            <div style="text-align: center; background: var(--bg-surface); padding: 1.5rem; border-radius: var(--radius-md); border: 1px solid var(--border-color);">
              <i class="fas fa-heart" style="font-size: 2rem; color: var(--primary); margin-bottom: 0.75rem;"></i>
              <h4 style="font-size: 1.1rem; margin-bottom: 0.25rem;">Local Storage</h4>
              <p style="font-size: 0.85rem; color: var(--text-muted);">Persisted bookmarks and watchlist</p>
            </div>
            <div style="text-align: center; background: var(--bg-surface); padding: 1.5rem; border-radius: var(--radius-md); border: 1px solid var(--border-color);">
              <i class="fas fa-desktop" style="font-size: 2rem; color: var(--primary); margin-bottom: 0.75rem;"></i>
              <h4 style="font-size: 1.1rem; margin-bottom: 0.25rem;">Fully Responsive</h4>
              <p style="font-size: 0.85rem; color: var(--text-muted);">Crafted for mobile, tablet, and PC</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
}

// 8. Contact Form View
function renderContact() {
  dom.viewContainer.innerHTML = `
    <div class="container">
      <div class="page-header">
        <h2 class="page-title">Contact Support</h2>
        <p class="page-subtitle">Have questions or feedback? Get in touch with the FlixStream team.</p>
      </div>

      <div class="info-section">
        <div class="info-card">
          <div class="contact-grid">
            <div class="contact-info-list">
              <h3 style="margin-bottom: 1rem;">Get in Touch</h3>
              <div class="contact-info-item">
                <div class="contact-info-icon"><i class="fas fa-envelope"></i></div>
                <div>
                  <div style="font-weight: 600;">Email Support</div>
                  <div style="font-size: 0.85rem; color: var(--text-muted);">support@flixstream.com</div>
                </div>
              </div>
              <div class="contact-info-item">
                <div class="contact-info-icon"><i class="fas fa-phone-alt"></i></div>
                <div>
                  <div style="font-weight: 600;">Call Center</div>
                  <div style="font-size: 0.85rem; color: var(--text-muted);">+1 (800) FLIX-NOW</div>
                </div>
              </div>
              <div class="contact-info-item">
                <div class="contact-info-icon"><i class="fas fa-map-marker-alt"></i></div>
                <div>
                  <div style="font-weight: 600;">Corporate Office</div>
                  <div style="font-size: 0.85rem; color: var(--text-muted);">100 Silicon Blvd, CA, USA</div>
                </div>
              </div>
            </div>

            <div>
              <div class="contact-success" id="contact-success-msg">
                <i class="fas fa-check-circle"></i> Message sent successfully! We will get back to you shortly.
              </div>
              
              <form id="contact-form" onsubmit="handleContactSubmit(event)">
                <div class="form-group">
                  <label class="form-label" for="contact-name">Full Name</label>
                  <input type="text" class="form-control" id="contact-name" placeholder="John Doe" required>
                </div>
                <div class="form-group">
                  <label class="form-label" for="contact-email">Email Address</label>
                  <input type="email" class="form-control" id="contact-email" placeholder="john@example.com" required>
                </div>
                <div class="form-group">
                  <label class="form-label" for="contact-message">Your Message</label>
                  <textarea class="form-control" id="contact-message" placeholder="How can we help you?" required></textarea>
                </div>
                <button type="submit" class="btn btn-primary" style="width: 100%;">Send Message</button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
}

function handleContactSubmit(event) {
  event.preventDefault();
  
  // Simple animations and success response simulation
  const success = document.getElementById('contact-success-msg');
  const form = document.getElementById('contact-form');
  
  if (success && form) {
    success.style.display = 'block';
    form.reset();
    
    setTimeout(() => {
      success.style.display = 'none';
    }, 5000);
  }
}

// Start application
init();
