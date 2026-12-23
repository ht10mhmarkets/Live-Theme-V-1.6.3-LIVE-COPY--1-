(function () {
  'use strict';

  // Key map
  const ENTER = 13;
  const ESCAPE = 27;

  // -----------------------------
  // Locale helpers (for zh-cn parity)
  // -----------------------------
  function normalizeLocale(raw) {
    return String(raw || "")
      .trim()
      .replace("_", "-")
      .toLowerCase();
  }

  function getCurrentLocale() {
    // Prefer URL (/hc/{locale}/...) then fall back to <html lang="">
    const m = window.location.pathname.match(/^\/hc\/([^/]+)/i);
    const pathLocale = m ? m[1] : "";
    const htmlLocale =
      document.documentElement && document.documentElement.lang
        ? document.documentElement.lang
        : "";
    return normalizeLocale(pathLocale || htmlLocale || "en-us");
  }

  // Content locale rules:
  // - English variants should use en-us content (only EN content is published)
  // - Simplified Chinese uses zh-cn content
  // - Other locales keep their own locale (even if they don't use the EN layout)
  function getContentLocale() {
    const l = getCurrentLocale();
    if (l === "zh-cn") return "zh-cn";
    if (l === "en" || l.startsWith("en-")) return "en-us";
    return l;
  }

  function getHcPrefix() {
    return `/hc/${getContentLocale()}`;
  }

  function withLocaleParam(url, localeOverride) {
    const locale = normalizeLocale(localeOverride || getContentLocale());
    const sep = url.includes("?") ? "&" : "?";
    return `${url}${sep}locale=${encodeURIComponent(locale)}`;
  }

  function toggleNavigation(toggle, menu) {
    const isExpanded = menu.getAttribute("aria-expanded") === "true";
    menu.setAttribute("aria-expanded", !isExpanded);
    toggle.setAttribute("aria-expanded", !isExpanded);
  }

  function closeNavigation(toggle, menu) {
    menu.setAttribute("aria-expanded", false);
    toggle.setAttribute("aria-expanded", false);
    toggle.focus();
  }

  // Navigation

  window.addEventListener("DOMContentLoaded", () => {
    const menuButton = document.querySelector(".header .menu-button-mobile");
    const menuList = document.querySelector("#user-nav-mobile");

    if (!menuButton || !menuList) return;

    menuButton.addEventListener("click", (event) => {
      event.stopPropagation();
      toggleNavigation(menuButton, menuList);
    });

    menuList.addEventListener("keyup", (event) => {
      if (event.keyCode === ESCAPE) {
        event.stopPropagation();
        closeNavigation(menuButton, menuList);
      }
    });

    // Toggles expanded aria to collapsible elements
    const collapsible = document.querySelectorAll(
      ".collapsible-nav, .collapsible-sidebar"
    );

    collapsible.forEach((element) => {
      const toggle = element.querySelector(
        ".collapsible-nav-toggle, .collapsible-sidebar-toggle"
      );

      element.addEventListener("click", () => {
        toggleNavigation(toggle, element);
      });

      element.addEventListener("keyup", (event) => {
        console.log("escape");
        if (event.keyCode === ESCAPE) {
          closeNavigation(toggle, element);
        }
      });
    });

    // If multibrand search has more than 5 help centers or categories collapse the list
    const multibrandFilterLists = document.querySelectorAll(
      ".multibrand-filter-list"
    );
    multibrandFilterLists.forEach((filter) => {
      if (filter.children.length > 6) {
        // Display the show more button
        const trigger = filter.querySelector(".see-all-filters");
        trigger.setAttribute("aria-hidden", false);

        // Add event handler for click
        trigger.addEventListener("click", (event) => {
          event.stopPropagation();
          trigger.parentNode.removeChild(trigger);
          filter.classList.remove("multibrand-filter-list--collapsed");
        });
      }
    });
  });

  const isPrintableChar = (str) => {
    return str.length === 1 && str.match(/^\S$/);
  };

  function Dropdown(toggle, menu) {
    this.toggle = toggle;
    this.menu = menu;

    this.menuPlacement = {
      top: menu.classList.contains("dropdown-menu-top"),
      end: menu.classList.contains("dropdown-menu-end"),
    };

    this.toggle.addEventListener("click", this.clickHandler.bind(this));
    this.toggle.addEventListener("keydown", this.toggleKeyHandler.bind(this));
    this.menu.addEventListener("keydown", this.menuKeyHandler.bind(this));
    document.body.addEventListener("click", this.outsideClickHandler.bind(this));

    const toggleId = this.toggle.getAttribute("id") || crypto.randomUUID();
    const menuId = this.menu.getAttribute("id") || crypto.randomUUID();

    this.toggle.setAttribute("id", toggleId);
    this.menu.setAttribute("id", menuId);

    this.toggle.setAttribute("aria-controls", menuId);
    this.menu.setAttribute("aria-labelledby", toggleId);

    this.menu.setAttribute("tabindex", -1);
    this.menuItems.forEach((menuItem) => {
      menuItem.tabIndex = -1;
    });

    this.focusedIndex = -1;
  }

  Dropdown.prototype = {
    get isExpanded() {
      return this.toggle.getAttribute("aria-expanded") === "true";
    },

    get menuItems() {
      return Array.prototype.slice.call(
        this.menu.querySelectorAll("[role='menuitem'], [role='menuitemradio']")
      );
    },

    dismiss: function () {
      if (!this.isExpanded) return;

      this.toggle.removeAttribute("aria-expanded");
      this.menu.classList.remove("dropdown-menu-end", "dropdown-menu-top");
      this.focusedIndex = -1;
    },

    open: function () {
      if (this.isExpanded) return;

      this.toggle.setAttribute("aria-expanded", true);
      this.handleOverflow();
    },

    handleOverflow: function () {
      var rect = this.menu.getBoundingClientRect();

      var overflow = {
        right: rect.left < 0 || rect.left + rect.width > window.innerWidth,
        bottom: rect.top < 0 || rect.top + rect.height > window.innerHeight,
      };

      if (overflow.right || this.menuPlacement.end) {
        this.menu.classList.add("dropdown-menu-end");
      }

      if (overflow.bottom || this.menuPlacement.top) {
        this.menu.classList.add("dropdown-menu-top");
      }

      if (this.menu.getBoundingClientRect().top < 0) {
        this.menu.classList.remove("dropdown-menu-top");
      }
    },

    focusByIndex: function (index) {
      if (!this.menuItems.length) return;

      this.menuItems.forEach((item, itemIndex) => {
        if (itemIndex === index) {
          item.tabIndex = 0;
          item.focus();
        } else {
          item.tabIndex = -1;
        }
      });

      this.focusedIndex = index;
    },

    focusFirstMenuItem: function () {
      this.focusByIndex(0);
    },

    focusLastMenuItem: function () {
      this.focusByIndex(this.menuItems.length - 1);
    },

    focusNextMenuItem: function (currentItem) {
      if (!this.menuItems.length) return;

      const currentIndex = this.menuItems.indexOf(currentItem);
      const nextIndex = (currentIndex + 1) % this.menuItems.length;

      this.focusByIndex(nextIndex);
    },

    focusPreviousMenuItem: function (currentItem) {
      if (!this.menuItems.length) return;

      const currentIndex = this.menuItems.indexOf(currentItem);
      const previousIndex =
        currentIndex <= 0 ? this.menuItems.length - 1 : currentIndex - 1;

      this.focusByIndex(previousIndex);
    },

    focusByChar: function (currentItem, char) {
      char = char.toLowerCase();

      const itemChars = this.menuItems.map((menuItem) =>
        menuItem.textContent.trim()[0].toLowerCase()
      );

      const startIndex =
        (this.menuItems.indexOf(currentItem) + 1) % this.menuItems.length;

      // look up starting from current index
      let index = itemChars.indexOf(char, startIndex);

      // if not found, start from start
      if (index === -1) {
        index = itemChars.indexOf(char, 0);
      }

      if (index > -1) {
        this.focusByIndex(index);
      }
    },

    outsideClickHandler: function (e) {
      if (
        this.isExpanded &&
        !this.toggle.contains(e.target) &&
        !e.composedPath().includes(this.menu)
      ) {
        this.dismiss();
        this.toggle.focus();
      }
    },

    clickHandler: function (event) {
      event.stopPropagation();
      event.preventDefault();

      if (this.isExpanded) {
        this.dismiss();
        this.toggle.focus();
      } else {
        this.open();
        this.focusFirstMenuItem();
      }
    },

    toggleKeyHandler: function (e) {
      const key = e.key;

      switch (key) {
        case "Enter":
        case " ":
        case "ArrowDown":
        case "Down": {
          e.stopPropagation();
          e.preventDefault();

          this.open();
          this.focusFirstMenuItem();
          break;
        }
        case "ArrowUp":
        case "Up": {
          e.stopPropagation();
          e.preventDefault();

          this.open();
          this.focusLastMenuItem();
          break;
        }
        case "Esc":
        case "Escape": {
          e.stopPropagation();
          e.preventDefault();

          this.dismiss();
          this.toggle.focus();
          break;
        }
      }
    },

    menuKeyHandler: function (e) {
      const key = e.key;
      const currentElement = this.menuItems[this.focusedIndex];

      if (e.ctrlKey || e.altKey || e.metaKey) {
        return;
      }

      switch (key) {
        case "Esc":
        case "Escape": {
          e.stopPropagation();
          e.preventDefault();

          this.dismiss();
          this.toggle.focus();
          break;
        }
        case "ArrowDown":
        case "Down": {
          e.stopPropagation();
          e.preventDefault();

          this.focusNextMenuItem(currentElement);
          break;
        }
        case "ArrowUp":
        case "Up": {
          e.stopPropagation();
          e.preventDefault();
          this.focusPreviousMenuItem(currentElement);
          break;
        }
        case "Home":
        case "PageUp": {
          e.stopPropagation();
          e.preventDefault();
          this.focusFirstMenuItem();
          break;
        }
        case "End":
        case "PageDown": {
          e.stopPropagation();
          e.preventDefault();
          this.focusLastMenuItem();
          break;
        }
        case "Tab": {
          if (e.shiftKey) {
            e.stopPropagation();
            e.preventDefault();
            this.dismiss();
            this.toggle.focus();
          } else {
            this.dismiss();
          }
          break;
        }
        default: {
          if (isPrintableChar(key)) {
            e.stopPropagation();
            e.preventDefault();
            this.focusByChar(currentElement, key);
          }
        }
      }
    },
  };

  // Drodowns

  window.addEventListener("DOMContentLoaded", () => {
    const dropdowns = [];
    const dropdownToggles = document.querySelectorAll(".dropdown-toggle");

    dropdownToggles.forEach((toggle) => {
      const menu = toggle.nextElementSibling;
      if (menu && menu.classList.contains("dropdown-menu")) {
        dropdowns.push(new Dropdown(toggle, menu));
      }
    });
  });

  // Share

  window.addEventListener("DOMContentLoaded", () => {
    const links = document.querySelectorAll(".share a");
    links.forEach((anchor) => {
      anchor.addEventListener("click", (event) => {
        event.preventDefault();
        window.open(anchor.href, "", "height = 500, width = 500");
      });
    });
  });
  
  // articles count
  window.addEventListener('DOMContentLoaded', () => {
  // Select all categories on the page
  const categories = document.querySelectorAll('.blocks-item');
  const homeCategoryBlock = document.getElementById("category-block-home");
  const articlesLabel =
    (homeCategoryBlock &&
      homeCategoryBlock.dataset &&
      homeCategoryBlock.dataset.articlesLabel &&
      homeCategoryBlock.dataset.articlesLabel.trim()) ||
    "articles";

  categories.forEach(category => {
    const categoryId = category.dataset.categoryId;
    // Hidden alternate homepage cards have .blocks-item but no data-category-id.
    if (!categoryId) return;

    let totalArticles = 0;

    // Fetch all sections for this category
    fetch(withLocaleParam(`/api/v2/help_center/categories/${categoryId}/sections.json`))
      .then(res => {
        if (!res.ok) throw new Error("Category sections fetch failed: HTTP " + res.status);
        return res.json();
      })
      .then(data => {
        const sections = data && Array.isArray(data.sections) ? data.sections : [];
        if (!sections.length) return;

        // For each section, fetch the articles
        const sectionPromises = sections.map(section =>
          fetch(withLocaleParam(`/api/v2/help_center/sections/${section.id}/articles.json`))
            .then(res => {
              if (!res.ok) throw new Error("Section articles fetch failed: HTTP " + res.status);
              return res.json();
            })
            .then(articleData => {
              const articles = articleData && Array.isArray(articleData.articles) ? articleData.articles : [];
              totalArticles += articles.length;
            })
        );

        // When all sections are fetched, update the category
        Promise.all(sectionPromises).then(() => {
          const totalSpan = category.querySelector('.category-article-total');
          if (totalSpan) totalSpan.textContent = `${totalArticles} ${articlesLabel}`;
        });
      })
      .catch(err => {
        console.error('Error fetching articles:', err);
      });
  });
});
  
	// custom search autocomplete
 document.addEventListener("DOMContentLoaded", function () {
  const input = document.getElementById("custom-search");
  const suggestionsBox = document.getElementById("search-suggestions");
  const clearBtn = document.getElementById("clear-search");
  const searchBtn = document.querySelector(".search-btn");
  const popularContainer = document.getElementById("popular-searches");
  let debounceTimer;

  // Optional widget: home has .search-btn; article/category/search use .search-btn-search-results.
  // Missing nodes must not throw or skip other theme initializers.
  if (!input || !suggestionsBox || !clearBtn) return;
   
   // -----------------------------
  // 1️⃣ Get query from URL
  // -----------------------------
  const urlParams = new URLSearchParams(window.location.search);
  const queryFromUrl = urlParams.get("query") || "";

  if (queryFromUrl) {
    input.value = queryFromUrl;
    clearBtn.style.display = "block"; // show clear button
  }

  // Cache for sections and categories to reduce API calls
  const sectionCache = {};
  const categoryCache = {};

  /* --------------------
     Clear button show/hide
  ---------------------*/
  input.addEventListener("input", () => {
    if (input.value.trim().length > 0) {
      clearBtn.style.display = "block";
    } else {
      clearBtn.style.display = "none";
      suggestionsBox.innerHTML = "";
      suggestionsBox.classList.remove("visible");
    }
  });

  clearBtn.addEventListener("click", () => {
    input.value = "";
    clearBtn.style.display = "none";
    suggestionsBox.innerHTML = "";
    suggestionsBox.classList.remove("visible");
    input.focus();
  });

  /* --------------------
     Fetch section & category dynamically
  ---------------------*/
  function getSectionAndCategory(sectionId) {
    return new Promise((resolve) => {
      if (!sectionId) {
        resolve({ section: null, category: null });
        return;
      }

      // Check section cache
      if (sectionCache[sectionId]) {
        const section = sectionCache[sectionId];
        if (categoryCache[section.category_id]) {
          resolve({ section, category: categoryCache[section.category_id] });
        } else {
          // Fetch category
          fetch(withLocaleParam(`/api/v2/help_center/categories/${section.category_id}.json`))
            .then(res => res.json())
            .then(catData => {
              categoryCache[section.category_id] = catData.category;
              resolve({ section, category: catData.category });
            })
            .catch(() => resolve({ section, category: null }));
        }
        return;
      }

      // Fetch section
      fetch(withLocaleParam(`/api/v2/help_center/sections/${sectionId}.json`))
        .then(res => res.json())
        .then(sectionData => {
          sectionCache[sectionId] = sectionData.section;

          // Fetch category
          fetch(withLocaleParam(`/api/v2/help_center/categories/${sectionData.section.category_id}.json`))
            .then(res => res.json())
            .then(catData => {
              categoryCache[sectionData.section.category_id] = catData.category;
              resolve({ section: sectionData.section, category: catData.category });
            })
            .catch(() => resolve({ section: sectionData.section, category: null }));
        })
        .catch(() => resolve({ section: null, category: null }));
    });
  }
   
   // Highlight function
    function highlightText(text, query) {
    	 if (!text) return "";
    	 const regex = new RegExp(`(${query})`, "gi");
    	 return text.replace(regex, `<mark class="highlight">$1</mark>`);
    }

  /* --------------------
     Autocomplete function
  ---------------------*/
  function runAutocomplete(query) {
    if (query.length < 3) {
      suggestionsBox.innerHTML = "";
      suggestionsBox.classList.remove("visible");
      return;
    }

    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      fetch(withLocaleParam(`/api/v2/help_center/articles/search.json?query=${encodeURIComponent(query)}`))
        .then(res => {
          if (!res.ok) throw new Error("Search autocomplete failed: HTTP " + res.status);
          return res.json();
        })
        .then(data => {
          suggestionsBox.innerHTML = "";

          if (!data || !Array.isArray(data.results) || data.results.length === 0) {
            const noResultsText =
              (suggestionsBox &&
                suggestionsBox.dataset &&
                suggestionsBox.dataset.noResults &&
                suggestionsBox.dataset.noResults.trim()) ||
              "No results found";

            suggestionsBox.innerHTML = `<li>${noResultsText}</li>`;
            suggestionsBox.classList.add("visible");
            return;
          }
        
          // Add SEARCH RESULTS title
          const titleLi = document.createElement("li");
          const resultsTitle =
            (suggestionsBox &&
              suggestionsBox.dataset &&
              suggestionsBox.dataset.resultsTitle &&
              suggestionsBox.dataset.resultsTitle.trim()) ||
            "Search Results";
          titleLi.textContent = resultsTitle;
          titleLi.className = "autocomplete-title-header";
          suggestionsBox.appendChild(titleLi);

          data.results.forEach(article => {
            const li = document.createElement("li");
            // li.innerHTML = `
            //   <strong class="autocomplete-title">${article.title}</strong>
            //   <div class="autocomplete-snippet">${article.snippet || ""}</div>
            //   <div class="autocomplete-breadcrumb">Loading...</div>
            // `;

            const highlightedTitle = highlightText(article.title, query);
            const highlightedSnippet = highlightText(article.snippet || "", query);

            const loadingContentLabel =
              (suggestionsBox &&
                suggestionsBox.dataset &&
                suggestionsBox.dataset.loadingContent &&
                suggestionsBox.dataset.loadingContent.trim()) ||
              "Loading...";

            li.innerHTML = `
              <strong class="autocomplete-title">${highlightedTitle}</strong>
              <div class="autocomplete-snippet">${highlightedSnippet}</div>
              <div class="autocomplete-breadcrumb">${loadingContentLabel}</div>
            `;
            suggestionsBox.appendChild(li);
            suggestionsBox.classList.add("visible");

            // Fetch section & category and update breadcrumb
            getSectionAndCategory(article.section_id).then(({ section, category }) => {
              const breadcrumbDiv = li.querySelector(".autocomplete-breadcrumb");
              if (!breadcrumbDiv) return;

              if (category && section) {
                breadcrumbDiv.innerHTML = `
                  <span class="breadcrumb-category">${category.name}</span>
                  <span class="breadcrumb-separator">›</span>
                  <span class="breadcrumb-section">${section.name}</span>
                `;
              } else {
                breadcrumbDiv.textContent = "";
              }
            });

            li.addEventListener("click", () => {
              window.location.href = article.html_url;
            });
          });
        })
        .catch((err) => {
          console.error("Search autocomplete failed:", err);
        });
    }, 300); // debounce
  }

  input.addEventListener("keyup", () => {
    runAutocomplete(input.value.trim());
  });

  /* --------------------
     Popular badges
  ---------------------*/
   if (popularContainer) {
    const popularTitle =
      (popularContainer.dataset.popularTitle || "").trim() || "Popular:";
    const rawItems = (popularContainer.dataset.popularItems || "").trim();
    const popularItems = rawItems
      ? rawItems
          .split("|")
          .map((s) => String(s || "").trim())
          .filter(Boolean)
      : [];

    if (popularItems.length) {
      popularContainer.innerHTML = `
        <div class="popular-searches">
          <span class="popular-title">${popularTitle}</span>
          ${popularItems
            .map(
              (item) =>
                `<button class="popular-badge" data-value="${item}">${item}</button>`
            )
            .join("")}
        </div>
      `;

      popularContainer.querySelectorAll(".popular-badge").forEach((badge) => {
        badge.addEventListener("click", () => {
          input.value = badge.dataset.value;
          input.focus();
          runAutocomplete(input.value.trim());

          // Show the clear button
          clearBtn.style.display = input.value.trim().length > 0 ? "block" : "none";
        });
      });
    } else {
      popularContainer.innerHTML = "";
    }
  }
  /* --------------------
     Search button click
  ---------------------*/
	//    home page
  if (searchBtn) {
    searchBtn.addEventListener("click", () => {
      const query = input.value.trim();
 
      // ❌ Block if user enters HTML or angle brackets
      if (!query || query.includes("<") || query.includes(">")) return;
 
      window.location.href = `${getHcPrefix()}/search?query=${encodeURIComponent(query)}`;
    });
   
    /* Optional: Press Enter in input triggers search */
    input.addEventListener("keypress", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        searchBtn.click();
      }
    });
  }
});
  
  // search button in search results page
  document.addEventListener("DOMContentLoaded", function () {
    const searchBtn = document.querySelector(".search-btn-search-results");
    const input = document.getElementById("custom-search");
 
    if (!searchBtn || !input) return;
 
    const isSearchPage = window.location.pathname.includes("/search");
 
    function containsHTML(value) {
      const htmlPattern = /<\/?[a-z][\s\S]*>/i;
      return htmlPattern.test(value);
    }
 
    function doSearch() {
      const query = input.value.trim();
 
      // ❌ Block empty or HTML input
      if (!query || containsHTML(query)) return;
 
      const targetUrl = `${getHcPrefix()}/search?query=${encodeURIComponent(query)}`;
 
      if (isSearchPage) {
        window.location.assign(targetUrl);
      } else {
        window.location.href = targetUrl;
      }
    }
 
    searchBtn.addEventListener("click", doSearch);
 
    input.addEventListener("keydown", function (e) {
      if (e.key === "Enter") {
        e.preventDefault();
        doSearch();
      }
    });
  });
  
  // equal height of the card blocks
  window.addEventListener('DOMContentLoaded', () => {
    // Skip on mobile (< 768px)
    if (window.innerWidth < 767) {
      document.querySelectorAll('.blocks-list .sections-list')
        .forEach(list => list.style.height = 'auto');
      return;
    }
    const items = document.querySelectorAll('.blocks-list .blocks-item');
    const itemsPerRow = 3; // adjust based on your grid

    for (let i = 0; i < items.length; i += itemsPerRow) {
      const rowItems = Array.from(items).slice(i, i + itemsPerRow);
      let maxHeight = 0;

      // Get max height of sections-list in the row
      rowItems.forEach(item => {
        const list = item.querySelector('.sections-list');
        if (list) {
          list.style.height = 'auto'; // reset
          maxHeight = Math.max(maxHeight, list.offsetHeight);
        }
      });

      // Set all lists in row to the max height
      rowItems.forEach(item => {
        const list = item.querySelector('.sections-list');
        if (list) list.style.height = maxHeight + 'px';
      });
    }
  });
  

  // category page
const categorySidebar = document.getElementById("category-sidebar");
const categoryMain = document.getElementById("category-main");

let categories = []; // cache for categories

function getCategoryLoadingLabel() {
  const v =
    (categorySidebar &&
      categorySidebar.dataset &&
      categorySidebar.dataset.loadingContent) ||
    (categoryMain && categoryMain.dataset && categoryMain.dataset.loadingContent) ||
    "";
  const t = String(v || "").trim();
  return t || "Loading...";
}
  
function getMinReadLabel() {
  const v =
    (categoryMain &&
      categoryMain.dataset &&
      categoryMain.dataset.minReadLabel) ||
    "";
  const t = String(v || "").trim();
  if (!t) return "min read";
  // Normalize english "min. read" -> "min read" (avoid unwanted dot in UI)
  return t.replace(/\bmin\.\s*/gi, "min ").replace(/\s+/g, " ").trim();
}

function estimateReadMinutesFromBody(htmlBody, locale) {
  const plain = String(htmlBody || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const loc = String(locale || "").toLowerCase();
  const segmentLocale = loc === "th" || loc.startsWith("th-") ? "th" : "";

  if (segmentLocale && typeof Intl !== "undefined" && typeof Intl.Segmenter === "function") {
    const segmenter = new Intl.Segmenter(segmentLocale, { granularity: "word" });
    let wordCount = 0;
    for (const segment of segmenter.segment(plain)) {
      if (segment.isWordLike) wordCount += 1;
    }
    if (wordCount > 0) return Math.max(1, Math.ceil(wordCount / 120));
  }

  if (segmentLocale) {
    const thaiChars = plain.match(/[\u0E00-\u0E7F]/g);
    const charCount = thaiChars ? thaiChars.length : 0;
    if (charCount > 0) return Math.max(1, Math.ceil(charCount / 500));
  }

  // zh-cn, zh-tw, zh-*: count CJK characters (Chinese has no spaces)
  if (loc === "zh-cn" || loc === "zh-tw" || loc.indexOf("zh-") === 0) {
    const cjkMatches = plain.match(/[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af]/g);
    const cjkChars = cjkMatches ? cjkMatches.length : 0;
    const charsPerMinute = 300; // heuristic
    if (cjkChars > 0) return Math.max(1, Math.ceil(cjkChars / charsPerMinute));
    return 1;
  }

  // Default: word-based
  const words = plain ? plain.split(/\s+/).length : 0;
  return Math.max(1, Math.ceil(words / 120));
}

// --- SVGs for sidebar chevron ---
const SIDEBAR_CHEVRON_UP = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" fill="none">
<path d="M4 10L8 6L12 10" stroke="black" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;
const SIDEBAR_CHEVRON_DOWN = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" fill="none">
<path d="M4 6L8 10L12 6" stroke="#71717A" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

// --- Fetch helpers ---
async function fetchCategories() {
  const res = await fetch(withLocaleParam("/api/v2/help_center/categories.json"));
  const data = await res.json();
  return data.categories || [];
}

async function fetchSections(catId) {
  const res = await fetch(withLocaleParam(`/api/v2/help_center/categories/${catId}/sections.json`));
  const data = await res.json();
  return data.sections || [];
}

async function fetchArticles(secId) {
  const res = await fetch(withLocaleParam(`/api/v2/help_center/sections/${secId}/articles.json`));
  const data = await res.json();
  return data.articles || [];
}
  
function setCategoryUrl(categoryId, slug = "") {
  const base = `${getHcPrefix()}/categories/${categoryId}${slug ? "-" + slug : ""}`;
  history.replaceState({}, "", base);
}

function setSectionUrl(categoryId, slug, sectionId) {
  const base = `${getHcPrefix()}/categories/${categoryId}-${slug}?section=${sectionId}`;
  history.replaceState({}, "", base);
}

function clearSectionFromUrl() {
  const url = new URL(window.location.href);
  url.searchParams.delete("section");
  history.replaceState({}, "", url.pathname);
}

// --- Calculate reading time ---
// Use source-locale body so all translations show the same read time (e.g. Thai & Chinese match)
function calculateReadingTime(articles) {
  const CHEVRON_UP = categoryMain.dataset.chevronUp;
  const TIME_ICON = categoryMain.dataset.time;
  const minReadLabel = getMinReadLabel();

  articles.forEach(async (a) => {
    const timeEl = document.getElementById(`readtime-${a.id}`);
    if (!timeEl) return;

    try {
      const res = await fetch(withLocaleParam(`/api/v2/help_center/articles/${a.id}.json`));
      const data = await res.json();
      const article = data && data.article ? data.article : null;
      if (!article) {
        timeEl.textContent = "—";
        return;
      }
      let body = article.body || "";
      let locale = article.locale || getContentLocale();
      const srcLocale = String(article.source_locale || "").toLowerCase();
      const currLocale = String(article.locale || "").toLowerCase();
      if (srcLocale && srcLocale !== currLocale) {
        try {
          const srcRes = await fetch(withLocaleParam(`/api/v2/help_center/articles/${a.id}.json`, article.source_locale));
          const srcData = await srcRes.json();
          if (srcData && srcData.article && srcData.article.body) {
            body = srcData.article.body;
            locale = article.source_locale;
          }
        } catch (_) { /* keep current locale body */ }
      }
      const minutes = estimateReadMinutesFromBody(body, locale);
      timeEl.textContent = `${minutes} ${minReadLabel}`;
    } catch {
      timeEl.textContent = "—";
    }
  });
}

// --- Render sidebar ---
async function renderSidebar(categories, currentCategoryId, currentSectionId) {

  const loadingContentLabel = getCategoryLoadingLabel();

  if (!categories || categories.length === 0) {
    categorySidebar.innerHTML = `<p>${loadingContentLabel}</p>`;
    return;
  }

  const sidebarTitle =
    (categorySidebar &&
      categorySidebar.dataset &&
      categorySidebar.dataset.sidebarTitle &&
      categorySidebar.dataset.sidebarTitle.trim()) ||
    "Categories";

  const html = `
    <h2 class="sidebar-title">${sidebarTitle}</h2>
    ${categories.map(cat => {
      const isActive = cat.id === currentCategoryId;
      const activeCat = isActive ? "active" : "";
				// Determine which section should be active by default
        let defaultSectionId = currentSectionId;
        if (isActive && (!currentSectionId || !cat.sections?.some(s => s.id === currentSectionId)) && cat.sections?.length > 0) {
        	defaultSectionId = cat.sections[0].id;
    		}
      // Show article count for all sections
      let sectionsHtml = '';
      if (cat.sections) {
        sectionsHtml = cat.sections.map(sec => {
          const activeSec = sec.id === currentSectionId ? "active" : "";
          const articleCount = sec.articles ? sec.articles.length : 0;
          return `
            <li class="category-section-item ${activeSec}" data-cat-id="${cat.id}" data-sec-id="${sec.id}">
              ${sec.name} <span class="section-article-count">${articleCount}</span>
            </li>
          `;
        }).join('');
      } else {
        sectionsHtml = `<li>${loadingContentLabel}</li>`;
      }

      const collapsed = isActive ? "" : "collapsed";
      const chevron = isActive ? SIDEBAR_CHEVRON_UP : SIDEBAR_CHEVRON_DOWN;

      return `
        <div class="category-item ${activeCat}" data-cat-id="${cat.id}">
          <button class="category-toggle">
            <span class="category-name">${cat.name}</span>
            <span class="category-chevron">${chevron}</span>
          </button>
          <ul class="section-list ${collapsed}">
            ${sectionsHtml}
          </ul>
        </div>
      `;
    }).join('')}
  `;

  categorySidebar.innerHTML = html;

  // --- Attach toggle and section click ---
  attachSidebarEvents();
}

// --- Sidebar events ---
function attachSidebarEvents() {
  const loadingContentLabel = getCategoryLoadingLabel();
  document.querySelectorAll(".category-toggle").forEach(btn => {
  btn.addEventListener("click", async () => {
  const parent = btn.parentElement;
  const catId = parseInt(parent.dataset.catId, 10);
  let category = categories.find(c => c.id === catId);

  // Collapse other categories
  document.querySelectorAll(".category-item").forEach(c => {
    if (c !== parent) {
      c.classList.remove("active");
      const list = c.querySelector(".section-list");
      const ch = c.querySelector(".category-chevron");
      if (list) list.classList.add("collapsed");
      if (ch) ch.innerHTML = SIDEBAR_CHEVRON_DOWN;
    }
  });

  const sectionList = parent.querySelector(".section-list");
  const chevronSpan = btn.querySelector(".category-chevron");
  const isCollapsed = sectionList.classList.toggle("collapsed");
  parent.classList.toggle("active", !isCollapsed);
  chevronSpan.innerHTML = isCollapsed ? SIDEBAR_CHEVRON_DOWN : SIDEBAR_CHEVRON_UP;

  // Fetch sections if not loaded
  if (!category.sections) {
    sectionList.innerHTML = `<li>${loadingContentLabel}</li>`;
    category.sections = await fetchSections(catId);
  }

  // ✅ Fetch articles for all sections if missing
  await Promise.all(category.sections.map(async sec => {
    if (!sec.articles) {
      sec.articles = await fetchArticles(sec.id);
    }
  }));

  // --- determine first section for this category ---
  const firstSection = category.sections[0];
  const sectionIdToHighlight = firstSection ? firstSection.id : null;

  // ✅ Clear stale section from URL
  clearSectionFromUrl();

  // Re-render sidebar with correct counts and highlight
  renderSidebar(categories, catId, sectionIdToHighlight);

  // Load main panel correctly
  if (!isCollapsed && firstSection) {
    await loadMainPanel(category, sectionIdToHighlight);
  } else {
    // Collapse all sections in main panel
    category.sections.forEach(sec => {
      const panel = document.querySelector(`.section-panel[data-sec-id="${sec.id}"]`);
      if (panel) panel.classList.remove("open");
      const articlesDiv = panel?.querySelector(".section-articles");
      if (articlesDiv) articlesDiv.style.display = "none";
    });
  }
});
});

  document.querySelectorAll(".category-section-item").forEach(item => {
    item.addEventListener("click", async () => {
  const catId = parseInt(item.dataset.catId, 10);
  const secId = parseInt(item.dataset.secId, 10);
  const category = categories.find(c => c.id === catId);
  const section = category.sections.find(s => s.id === secId);

  if (!section.articles) {
    section.articles = await fetchArticles(secId);
  }

  setSectionUrl(category.id, category.name.replace(/\s+/g, "-"), secId);

  renderSidebar(categories, catId, secId);
  await loadMainPanel(category, secId);
});
  });
}

// --- Render main panel ---
async function loadMainPanel(category, activeSectionId) {
  const loadingContentLabel = getCategoryLoadingLabel();
  const CHEVRON_UP = categoryMain.dataset.chevronUp;
  const CHEVRON_DOWN = categoryMain.dataset.chevronDown;
  const ARTICLE_ICON = categoryMain.dataset.article;
  const TIME_ICON = categoryMain.dataset.time;
  const CHEVRON_RIGHT = categoryMain.dataset.chevronRight;

  let html = `<h1 class="main-category-name">${category.name}</h1>`;

  for (let sec of category.sections) {
    const isOpen = sec.id === activeSectionId;
    const chevron = isOpen ? CHEVRON_UP : CHEVRON_DOWN;
    let articlesHtml = '';

    if (!sec.articles) {
      if (isOpen) articlesHtml = `<p>${loadingContentLabel}</p>`;
    } else if (sec.articles.length === 0) {
      articlesHtml = `<p>No articles found</p>`;
    } else {
      articlesHtml = sec.articles.map(a => `
        <div class="article-item" data-url="${a.html_url}" data-article-id="${a.id}">
          <div class="left">
            <img src="${ARTICLE_ICON}" class="article-icon" alt="article icon">
            <span class="article-link">${a.title}</span>
          </div>
          <div class="right">
            <img src="${TIME_ICON}" class="time-icon" alt="time icon">
            <span class="article-meta" id="readtime-${a.id}">...</span>
            <img src="${CHEVRON_RIGHT}" class="chevron-right-icon" data-url="${a.html_url}" alt="right icon">
          </div>
        </div>
      `).join('');
    }

    html += `
      <section class="section-panel ${isOpen ? "open" : ""}">
        <div class="section-header" data-sec-id="${sec.id}">
          <span class="section-name">${sec.name}</span>
          <img class="section-chevron" src="${chevron}" alt="Toggle">
        </div>
        <div class="section-articles" style="display:${isOpen ? "block" : "none"};">
          ${articlesHtml}
        </div>
      </section>
    `;
  }

  categoryMain.innerHTML = html;

  attachMainPanelEvents(category);
}

// --- Main panel events ---
function attachMainPanelEvents(category) {
  const loadingContentLabel = getCategoryLoadingLabel();
  const CHEVRON_UP = categoryMain.dataset.chevronUp;
  const CHEVRON_DOWN = categoryMain.dataset.chevronDown;

  document.querySelectorAll(".section-header").forEach(btn => {
    btn.addEventListener("click", async () => {
      const secId = parseInt(btn.dataset.secId, 10);
      const section = category.sections.find(s => s.id === secId);
      const panel = btn.parentElement;
      const articlesDiv = panel.querySelector(".section-articles");
      const chevronImg = btn.querySelector(".section-chevron");

      if (!section.articles) {
        articlesDiv.innerHTML = `<p>${loadingContentLabel}</p>`;
        articlesDiv.style.display = "block";
        section.articles = await fetchArticles(secId);
      }

      if (section.articles.length === 0) {
        articlesDiv.innerHTML = `<p>No articles found</p>`;
      } else {
        articlesDiv.innerHTML = section.articles.map(a => `
          <div class="article-item" data-url="${a.html_url}" data-article-id="${a.id}">
            <div class="left">
              <img src="${categoryMain.dataset.article}" class="article-icon" alt="article icon">
              <span class="article-link">${a.title}</span>
            </div>
            <div class="right">
              <img src="${categoryMain.dataset.time}" class="time-icon" alt="time icon">
              <span class="article-meta" id="readtime-${a.id}">...</span>
              <img src="${categoryMain.dataset.chevronRight}" class="chevron-right-icon" data-url="${a.html_url}" alt="right icon">
            </div>
          </div>
        `).join('');
      }

      const isOpen = panel.classList.toggle("open");
      articlesDiv.style.display = isOpen ? "block" : "none";
      chevronImg.src = isOpen ? CHEVRON_UP : CHEVRON_DOWN;

      // Collapse other sections
      category.sections.forEach(s => {
        if (s.id !== secId) {
          const otherPanel = document.querySelector(`.section-header[data-sec-id="${s.id}"]`)?.parentElement;
          if (otherPanel) {
            otherPanel.classList.remove("open");
            otherPanel.querySelector(".section-articles").style.display = "none";
            otherPanel.querySelector(".section-chevron").src = CHEVRON_DOWN;
          }
        }
      });

      // Update sidebar active state
      document.querySelectorAll(".category-section-item").forEach(li => li.classList.remove("active"));
      if (isOpen && section.articles.length > 0) {
        const sidebarItem = document.querySelector(`.category-section-item[data-sec-id="${secId}"]`);
        if (sidebarItem) sidebarItem.classList.add("active");
      }

      // Calculate reading time
      if (section.articles.length > 0) calculateReadingTime(section.articles);
    });
  });

  // Article click
  categoryMain.addEventListener("click", (e) => {
  const articleItem = e.target.closest(".article-item");
  if (!articleItem) return;

  const url = articleItem.dataset.url;
  if (url) {
    window.location.href = url;
  }
});

  // Calculate reading time for initially open section
  const openSection = category.sections.find(s => {
    const panel = document.querySelector(`.section-header[data-sec-id="${s.id}"]`)?.parentElement;
    return panel && panel.classList.contains("open");
  });
  if (openSection && openSection.articles && openSection.articles.length > 0) {
    calculateReadingTime(openSection.articles);
  }
}
  
function getSectionIdFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const sec = params.get("section");
  return sec ? parseInt(sec, 10) : null;
}

async function findCategoryBySectionId(sectionId) {
  for (const cat of categories) {
    if (!cat.sections) {
      cat.sections = await fetchSections(cat.id);
    }
    const match = cat.sections.find(s => s.id === sectionId);
    if (match) return { category: cat, sectionId };
  }
  return null;
}

// --- Initialize ---
async function init() {
  if (!categorySidebar || !categoryMain) return;

  const loadingContentLabel = getCategoryLoadingLabel();

  try {
    categorySidebar.innerHTML = `<p>${loadingContentLabel}</p>`;
    categoryMain.innerHTML = `<p>${loadingContentLabel}</p>`;

    categories = await fetchCategories();

    const sectionFromUrl = getSectionIdFromUrl();

    // If section exists in URL → derive correct category
    if (sectionFromUrl) {
      const result = await findCategoryBySectionId(sectionFromUrl);
      if (result) {
        await loadCategoryData(result.category, result.sectionId);
        return;
      }
    }

    // Fallback: category from URL or first
    const urlParts = window.location.pathname.split("/");
    const lastPart = urlParts[urlParts.length - 1];
    const currentCatId = parseInt(lastPart.split("-")[0], 10);
    const currentCategory =
      categories.find(c => c.id === currentCatId) || categories[0];

    if (!currentCategory) {
      console.error("Category page init failed: no categories returned");
      return;
    }

    await loadCategoryData(currentCategory);
  } catch (err) {
    console.error("Category page init failed:", err);
  }
}

// --- Lazy load category data ---
async function loadCategoryData(category, activeSectionId = null) {
  if (!category.sections) category.sections = await fetchSections(category.id);

  // Fetch articles for all sections to calculate sidebar counts
  await Promise.all(category.sections.map(async sec => {
    if (!sec.articles) sec.articles = await fetchArticles(sec.id);
  }));

  const firstSection = category.sections[0];
  if (!activeSectionId) activeSectionId = firstSection?.id || null;

  renderSidebar(categories, category.id, activeSectionId);
  await loadMainPanel(category, activeSectionId);
}

if (categorySidebar && categoryMain) {
  init();
}

// browser categories script for mobile/tablet
document.addEventListener("DOMContentLoaded", function () {
  const toggleBtn = document.getElementById("toggle-category-sidebar");
  const backBtn = document.getElementById("back-button");
  const sidebar = document.getElementById("category-sidebar");

  if (!toggleBtn || !sidebar || !backBtn) return;

  const labelEl = toggleBtn.querySelector(".btn-label");

  // Inject chevron span
  let chevronSpan = document.createElement("span");
  chevronSpan.className = "btn-chevron";
  toggleBtn.appendChild(chevronSpan);

  const CHEVRON_UP = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" fill="none">
    <path d="M4 10L8 6L12 10" stroke="black" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`;
  const CHEVRON_DOWN = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" fill="none">
    <path d="M4 6L8 10L12 6" stroke="black" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`;

  function isMobileOrTablet() {
    return window.innerWidth <= 1200;
  }

  function resetMobileState() {
    sidebar.classList.remove("is-open");
    toggleBtn.setAttribute("aria-expanded", "false");
    labelEl.textContent = "Browse categories";
    chevronSpan.innerHTML = CHEVRON_DOWN;
  }

  function resetDesktopState() {
    sidebar.classList.remove("is-open");
    sidebar.style.display = "block";
  }

  // Toggle categories
  toggleBtn.addEventListener("click", function () {
    const isOpen = sidebar.classList.toggle("is-open");

    toggleBtn.setAttribute("aria-expanded", String(isOpen));
    labelEl.textContent = isOpen ? "Hide categories" : "Browse categories";
    chevronSpan.innerHTML = isOpen ? CHEVRON_UP : CHEVRON_DOWN;
  });

  // Back button functionality
  backBtn.addEventListener("click", function () {
    if (window.history.length > 1) {
      window.history.back();
    } else {
      window.location.href = getHcPrefix();
    }
  });

  // Initial state
  if (isMobileOrTablet()) {
    resetMobileState();
  } else {
    resetDesktopState();
  }

  // Handle resize
  window.addEventListener("resize", function () {
    if (isMobileOrTablet()) {
      resetMobileState();
    } else {
      resetDesktopState();
    }
  });
});

// accordion article script
const plusSVG = `
<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 12 12" fill="none">
  <!-- vertical line -->
  <path d="M6 1V11" stroke="black" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"/>
  <!-- horizontal line -->
  <path d="M1 6H11" stroke="black" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

const minusSVG = `
<svg xmlns="http://www.w3.org/2000/svg" width="12" height="2" viewBox="0 0 12 2" fill="none">
  <path d="M0.625 0.625H10.625" stroke="black" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

document.querySelectorAll(".faq-item").forEach(item => {
  const question = item.querySelector(".faq-question");
  const answer = item.querySelector(".faq-answer");

  // Inject icon dynamically
  const icon = document.createElement("span");
  icon.classList.add("faq-icon");
  icon.innerHTML = plusSVG; // start with plus
  question.appendChild(icon);

  // Initially hide answer
  answer.style.maxHeight = "0px";
  answer.style.opacity = "0";
  answer.style.display = "none";

  question.addEventListener("click", () => {
    const isActive = item.classList.contains("active");

    // Close any currently active item
    document.querySelectorAll(".faq-item.active").forEach(activeItem => {
      if (activeItem !== item) {
        activeItem.classList.remove("active");
        const activeAnswer = activeItem.querySelector(".faq-answer");
        const activeIcon = activeItem.querySelector(".faq-icon");
        activeAnswer.style.maxHeight = "0px";
        activeAnswer.style.opacity = "0";
        activeAnswer.style.display = "none";
        activeIcon.innerHTML = plusSVG;
      }
    });

    // Toggle current item
    if (!isActive) {
      item.classList.add("active");
      icon.innerHTML = minusSVG;
      answer.style.maxHeight = 'none';
      answer.style.opacity = "1";
      answer.style.display = "block";
      answer.style.height = 'fit-content';
    } else {
      item.classList.remove("active");
      icon.innerHTML = plusSVG;
      answer.style.maxHeight = "0px";
      answer.style.opacity = "0";
      answer.style.display = "none";
    }
  });
});


  


  // helpers for cards
//   Handlebars.registerHelper("card", function (type, options) {
//   const title = options.hash.title || "";
//   const content = options.fn(this);

//   // Select icon based on type
//   let icon = "";
//   if (type === "alert") icon = "{{asset 'alert-icon.svg'}}";
//   else if (type === "info") icon = "{{asset 'info-icon.svg'}}";
//   else if (type === "success") icon = "{{asset 'success-icon.svg'}}";

//   return new Handlebars.SafeString(`
//     <div class="article-card ${type}">
//       <img class="article-card-icon" src="${icon}" alt="${type}">
//       <div>
//         ${title ? `<div class="article-card-title">${title}</div>` : ""}
//         ${content}
//       </div>
//     </div>
//   `);
// });

  // Vanilla JS debounce function, by Josh W. Comeau:
  // https://www.joshwcomeau.com/snippets/javascript/debounce/
  function debounce(callback, wait) {
    let timeoutId = null;
    return (...args) => {
      window.clearTimeout(timeoutId);
      timeoutId = window.setTimeout(() => {
        callback.apply(null, args);
      }, wait);
    };
  }

  // Define variables for search field
  let searchFormFilledClassName = "search-has-value";
  let searchFormSelector = "form[role='search']";

  // Clear the search input, and then return focus to it
  function clearSearchInput(event) {
    event.target
      .closest(searchFormSelector)
      .classList.remove(searchFormFilledClassName);

    let input;
    if (event.target.tagName === "INPUT") {
      input = event.target;
    } else if (event.target.tagName === "BUTTON") {
      input = event.target.previousElementSibling;
    } else {
      input = event.target.closest("button").previousElementSibling;
    }
    input.value = "";
    input.focus();
  }

  // Have the search input and clear button respond
  // when someone presses the escape key, per:
  // https://twitter.com/adambsilver/status/1152452833234554880
  function clearSearchInputOnKeypress(event) {
    const searchInputDeleteKeys = ["Delete", "Escape"];
    if (searchInputDeleteKeys.includes(event.key)) {
      clearSearchInput(event);
    }
  }

  // Create an HTML button that all users -- especially keyboard users --
  // can interact with, to clear the search input.
  // To learn more about this, see:
  // https://adrianroselli.com/2019/07/ignore-typesearch.html#Delete
  // https://www.scottohara.me/blog/2022/02/19/custom-clear-buttons.html
  function buildClearSearchButton(inputId) {
    const button = document.createElement("button");
    button.setAttribute("type", "button");
    button.setAttribute("aria-controls", inputId);
    button.classList.add("clear-button");
    const buttonLabel = window.searchClearButtonLabelLocalized;
    const icon = `<svg xmlns='http://www.w3.org/2000/svg' width='12' height='12' focusable='false' role='img' viewBox='0 0 12 12' aria-label='${buttonLabel}'><path stroke='currentColor' stroke-linecap='round' stroke-width='2' d='M3 9l6-6m0 6L3 3'/></svg>`;
    button.innerHTML = icon;
    button.addEventListener("click", clearSearchInput);
    button.addEventListener("keyup", clearSearchInputOnKeypress);
    return button;
  }

  // Append the clear button to the search form
  function appendClearSearchButton(input, form) {
    const searchClearButton = buildClearSearchButton(input.id);
    form.append(searchClearButton);
    if (input.value.length > 0) {
      form.classList.add(searchFormFilledClassName);
    }
  }

  // Add a class to the search form when the input has a value;
  // Remove that class from the search form when the input doesn't have a value.
  // Do this on a delay, rather than on every keystroke.
  const toggleClearSearchButtonAvailability = debounce((event) => {
    const form = event.target.closest(searchFormSelector);
    form.classList.toggle(
      searchFormFilledClassName,
      event.target.value.length > 0
    );
  }, 200);

  // Search

  window.addEventListener("DOMContentLoaded", () => {
    // Set up clear functionality for the search field
    const searchForms = [...document.querySelectorAll(searchFormSelector)];
    const searchInputs = searchForms.map((form) =>
      form.querySelector("input[type='search']")
    );
    searchInputs.forEach((input) => {
      appendClearSearchButton(input, input.closest(searchFormSelector));
      input.addEventListener("keyup", clearSearchInputOnKeypress);
      input.addEventListener("keyup", toggleClearSearchButtonAvailability);
    });
  });

  const key = "returnFocusTo";

  function saveFocus() {
    const activeElementId = document.activeElement.getAttribute("id");
    sessionStorage.setItem(key, "#" + activeElementId);
  }

  function returnFocus() {
    const returnFocusTo = sessionStorage.getItem(key);
    if (returnFocusTo) {
      sessionStorage.removeItem("returnFocusTo");
      const returnFocusToEl = document.querySelector(returnFocusTo);
      returnFocusToEl && returnFocusToEl.focus && returnFocusToEl.focus();
    }
  }

  // Forms

  window.addEventListener("DOMContentLoaded", () => {
    // In some cases we should preserve focus after page reload
    returnFocus();

    // show form controls when the textarea receives focus or back button is used and value exists
    const commentContainerTextarea = document.querySelector(
      ".comment-container textarea"
    );
    const commentContainerFormControls = document.querySelector(
      ".comment-form-controls, .comment-ccs"
    );

    if (commentContainerTextarea) {
      commentContainerTextarea.addEventListener(
        "focus",
        function focusCommentContainerTextarea() {
          commentContainerFormControls.style.display = "block";
          commentContainerTextarea.removeEventListener(
            "focus",
            focusCommentContainerTextarea
          );
        }
      );

      if (commentContainerTextarea.value !== "") {
        commentContainerFormControls.style.display = "block";
      }
    }

    // Expand Request comment form when Add to conversation is clicked
    const showRequestCommentContainerTrigger = document.querySelector(
      ".request-container .comment-container .comment-show-container"
    );
    const requestCommentFields = document.querySelectorAll(
      ".request-container .comment-container .comment-fields"
    );
    const requestCommentSubmit = document.querySelector(
      ".request-container .comment-container .request-submit-comment"
    );

    if (showRequestCommentContainerTrigger) {
      showRequestCommentContainerTrigger.addEventListener("click", () => {
        showRequestCommentContainerTrigger.style.display = "none";
        Array.prototype.forEach.call(requestCommentFields, (element) => {
          element.style.display = "block";
        });
        requestCommentSubmit.style.display = "inline-block";

        if (commentContainerTextarea) {
          commentContainerTextarea.focus();
        }
      });
    }

    // Mark as solved button
    const requestMarkAsSolvedButton = document.querySelector(
      ".request-container .mark-as-solved:not([data-disabled])"
    );
    const requestMarkAsSolvedCheckbox = document.querySelector(
      ".request-container .comment-container input[type=checkbox]"
    );
    const requestCommentSubmitButton = document.querySelector(
      ".request-container .comment-container input[type=submit]"
    );

    if (requestMarkAsSolvedButton) {
      requestMarkAsSolvedButton.addEventListener("click", () => {
        requestMarkAsSolvedCheckbox.setAttribute("checked", true);
        requestCommentSubmitButton.disabled = true;
        requestMarkAsSolvedButton.setAttribute("data-disabled", true);
        requestMarkAsSolvedButton.form.submit();
      });
    }

    // Change Mark as solved text according to whether comment is filled
    const requestCommentTextarea = document.querySelector(
      ".request-container .comment-container textarea"
    );

    const usesWysiwyg =
      requestCommentTextarea &&
      requestCommentTextarea.dataset.helper === "wysiwyg";

    function isEmptyPlaintext(s) {
      return s.trim() === "";
    }

    function isEmptyHtml(xml) {
      const doc = new DOMParser().parseFromString(`<_>${xml}</_>`, "text/xml");
      const img = doc.querySelector("img");
      return img === null && isEmptyPlaintext(doc.children[0].textContent);
    }

    const isEmpty = usesWysiwyg ? isEmptyHtml : isEmptyPlaintext;

    if (requestCommentTextarea) {
      requestCommentTextarea.addEventListener("input", () => {
        if (isEmpty(requestCommentTextarea.value)) {
          if (requestMarkAsSolvedButton) {
            requestMarkAsSolvedButton.innerText =
              requestMarkAsSolvedButton.getAttribute("data-solve-translation");
          }
        } else {
          if (requestMarkAsSolvedButton) {
            requestMarkAsSolvedButton.innerText =
              requestMarkAsSolvedButton.getAttribute(
                "data-solve-and-submit-translation"
              );
          }
        }
      });
    }

    const selects = document.querySelectorAll(
      "#request-status-select, #request-organization-select"
    );

    selects.forEach((element) => {
      element.addEventListener("change", (event) => {
        event.stopPropagation();
        saveFocus();
        element.form.submit();
      });
    });

    // Submit requests filter form on search in the request list page
    const quickSearch = document.querySelector("#quick-search");
    if (quickSearch) {
      quickSearch.addEventListener("keyup", (event) => {
        if (event.keyCode === ENTER) {
          event.stopPropagation();
          saveFocus();
          quickSearch.form.submit();
        }
      });
    }

    // Submit organization form in the request page
    const requestOrganisationSelect = document.querySelector(
      "#request-organization select"
    );

    if (requestOrganisationSelect) {
      requestOrganisationSelect.addEventListener("change", () => {
        requestOrganisationSelect.form.submit();
      });

      requestOrganisationSelect.addEventListener("click", (e) => {
        // Prevents Ticket details collapsible-sidebar to close on mobile
        e.stopPropagation();
      });
    }

    // If there are any error notifications below an input field, focus that field
    const notificationElm = document.querySelector(".notification-error");
    if (
      notificationElm &&
      notificationElm.previousElementSibling &&
      typeof notificationElm.previousElementSibling.focus === "function"
    ) {
      notificationElm.previousElementSibling.focus();
    }
  });
  
  //remove MH helpdesk  form
  var tagsToRemove = ['8896338871695','8875140783759','8592005171983'];  //special form ID
	$('.request_ticket_form_id').hide(); // Hides the element
  function removeTagsWeDontWant() {
  $('.nesty-panel').on('DOMNodeInserted', function(e) {
    for (var i in tagsToRemove) {
      $('li#' + tagsToRemove[i]).remove();
    }
  });
}
removeTagsWeDontWant();


})();


window.addEventListener("load", function() {
    var heroElement = document.querySelector(".hero");
    
    if (heroElement) {
        var lang = (document.documentElement && document.documentElement.lang) ? document.documentElement.lang : "";
        lang = String(lang).trim().replace("_", "-").toLowerCase();
        var newBackgroundImage;

        if (lang === 'en-gb') {
            newBackgroundImage = "url(https://theme.zdassets.com/theme_assets/17363157/765c4513ed892da4a248bf3ebc758fad3842762a.svg)";
        } else if (lang === 'zh-cn') {
            newBackgroundImage = "url('https://theme.zdassets.com/theme_assets/17363157/f76bc6268e0b4e201561603359df1b07b6e4649c.svg')";
        } else if (lang === 'zh-tw') {
            // Default background image URL for other languages or unrecognized lang attributes
            newBackgroundImage = "url('https://theme.zdassets.com/theme_assets/17363157/f76bc6268e0b4e201561603359df1b07b6e4649c.svg')";
        }
       else {
          newBackgroundImage = "url('https://theme.zdassets.com/theme_assets/17363157/765c4513ed892da4a248bf3ebc758fad3842762a.svg')";
       }

        heroElement.style.backgroundImage = newBackgroundImage;
    }
  // Get the current page's URL
  const url = window.location.href;

  // Create a URL object
  const urlObj = new URL(url);

  // Get the value of the 'ticket_form_id' parameter
  const ticketFormId = urlObj.searchParams.get('ticket_form_id');

  if(ticketFormId == '12131190087695') {
     var submitButton = document.querySelector(".request-submit-comment, input[type='submit']");

    if (submitButton) {
        // Create the Privacy Notice div
        var privacyNotice = document.createElement("div");
        privacyNotice.className = "form-field privacy-notice";
       
       privacyNotice.innerHTML = `
      <p>We take your privacy seriously and will only use your personal information to administer your account and provide the products and services you have requested from us. However, from time to time, we would like to contact you with details of other products, offers, and services we provide. If you consent to us contacting you for this purpose, please tick to say you would like us to contact you.</p>

      <div class="terms-container">
          <input type="checkbox" id="marketingConsent">
          <label for="marketingConsent"><strong>I agree to be contacted for promotions, offers, and services.</strong></label>
      </div>

      <div class="terms-container">
          <input type="checkbox" id="termsCheckbox" required>
          <label for="termsCheckbox">
              <strong>I have read and agree to the </strong>
              <a href="#" target="_blank">Terms & Conditions</a>|<a href="#" target="_blank">Privacy & Cookies Policy</a>.
          </label>
      </div>
  `;

			// Insert the Privacy Notice **BEFORE** the submit button, so it appears at the bottom of the form
        submitButton.insertAdjacentElement("beforebegin", privacyNotice);
      
    }
    $('.form-field.string.required.request_subject').hide(); // Hide subject

    $('.form-field.request_description').hide(); // Hide description

    $('#request_subject').val('Test subject'); // Autofill subject

    $('#request_description').val('See details in the fields to the left'); // autofill description
    
      // Create a <style> element to inject the CSS
    const style = document.createElement('style');
    style.type = 'text/css';

    // Define the CSS styles
    const css = `
      /***** Forms - Enhanced Styling *****/
      .form {
        max-width: 650px;
        background: #f8f9fa; /* Light grey background */
        padding: 30px;
        border-radius: 8px;
        box-shadow: 0px 4px 8px rgba(0, 0, 0, 0.1);
      }

      /* Form Fields */
      .form-field {
        margin-bottom: 20px;
      }

      .form-field label {
        display: block;
        font-size: 14px;
        font-weight: 600;
        color: #333;
        margin-bottom: 6px;
      }

      /* Input Fields */
      .form-field input,
      .form-field textarea,
      .form-field .nesty-input {
        width: 100%;
        border: 1px solid #ced4da;
        border-radius: 6px;
        padding: 12px;
        font-size: 14px;
        transition: all 0.3s ease-in-out;
      }

      .form-field input:focus,
      .form-field textarea:focus,
      .form-field .nesty-input:focus {
        border-color: #007bff;
        box-shadow: 0 0 5px rgba(0, 123, 255, 0.2);
        outline: none;
      }

      /* Checkbox & Radio Buttons */
      .form-field input[type="checkbox"] {
        width: auto;
        accent-color: #007bff;
      }

      /* Multi-Select Dropdown */
      .form-field .hc-multiselect-toggle {
        border: 1px solid #ced4da;
        border-radius: 6px;
        padding: 10px;
        font-size: 14px;
      }

      .form-field .hc-multiselect-toggle:focus {
        border-color: #007bff;
      }

      /* Placeholder Text */
      .form-field input::placeholder,
      .form-field textarea::placeholder {
        color: #adb5bd;
        font-style: italic;
      }

      /* Submit Button */
      .form footer {
        text-align: center;
      }

      .form footer button {
        background: #007bff;
        color: #ffffff;
        font-size: 16px;
        padding: 12px 24px;
        border-radius: 6px;
        border: none;
        cursor: pointer;
        transition: all 0.3s ease-in-out;
      }

      .form footer button:hover {
        background: #0056b3;
        transform: scale(1.05);
      }

      /* Links */
      .form footer a {
        color: #007bff;
        text-decoration: none;
        font-size: 14px;
      }

      .form footer a:hover {
        text-decoration: underline;
      }

      /* Suggestions */
      .form .suggestion-list {
        font-size: 14px;
        margin-top: 20px;
      }

      .form .suggestion-list label {
        font-weight: bold;
        border-bottom: 2px solid #ddd;
        padding-bottom: 5px;
      }

      .form .suggestion-list li {
        padding: 10px 0;
      }

      .form .suggestion-list li a {
        color: #007bff;
        text-decoration: none;
      }

      .form .suggestion-list li a:hover {
        text-decoration: underline;
      }

      /* Responsive Design */
      @media (max-width: 768px) {
        .form {
          max-width: 100%;
          padding: 20px;
        }
      }
    `;

    // Add the CSS to the <style> element
    if (style.styleSheet) {
      // For IE8 and below
      style.styleSheet.cssText = css;
    } else {
      // For modern browsers
      style.appendChild(document.createTextNode(css));
    }

    // Append the <style> element to the <head>
    document.head.appendChild(style);
  }  
});
document.addEventListener("DOMContentLoaded", () => {
  const root = document.querySelector(".article-body");
  if (!root) return;
  // Single-row tables from Zendesk WYSIWYG get inline border – strip so figure provides outline only
  root.querySelectorAll("figure.wysiwyg-table table[style*='border']").forEach((table) => {
    const s = table.getAttribute("style");
    if (!s) return;
    const cleaned = s
      .split(";")
      .map((part) => part.trim())
      .filter((part) => {
        const prop = part.split(":")[0].trim().toLowerCase();
        return prop !== "border" && prop !== "border-width" && prop !== "border-style" && prop !== "border-color";
      })
      .join("; ");
    if (cleaned) table.setAttribute("style", cleaned);
    else table.removeAttribute("style");
  });
  const items = Array.from(root.querySelectorAll(".faq .faq-item"));
  if (!items.length) return;

  // --- helpers ---
  const setClosed = (answer) => {
  // if it's already display:none, nothing to do
  if (answer.style.display === "none") return;

  // animate to closed state
  answer.style.height = "0px";
  answer.style.opacity = "0";

  // after height animation ends, remove from layout
  const onEnd = (e) => {
    if (e.propertyName !== "height") return;
    answer.style.display = "none";
    answer.removeEventListener("transitionend", onEnd);
  };

  answer.addEventListener("transitionend", onEnd);
};

  const setOpen = (answer) => {
  answer.style.display = "block";
  answer.style.opacity = "1";

  const h = answer.scrollHeight;
  answer.style.height = h + "px";

  const onEnd = (e) => {
    if (e.propertyName !== "height") return;
    answer.style.height = "auto";
    answer.removeEventListener("transitionend", onEnd);
  };

  answer.addEventListener("transitionend", onEnd);
};

  // --- init: ignore Zendesk inline styles ---
  items.forEach((item) => {
    const answer = item.querySelector(".faq-answer");
    if (!answer) return;

    // kill inline control from Zendesk
    answer.style.maxHeight = "";
    answer.style.display = "block";

    // Zendesk uses "active" on first item in your snippet
    const shouldOpen = item.classList.contains("active") || item.classList.contains("is-open");
    item.classList.toggle("is-open", shouldOpen);

    if (shouldOpen) {
      // open instantly on load but with correct state
      answer.style.height = "auto";
      answer.style.opacity = "1";
    } else {
      answer.style.height = "0px";
			answer.style.opacity = "0";
			answer.style.display = "none";
    }
  });

  // --- click handler (event delegation) ---
  root.addEventListener("click", (e) => {
    const q = e.target.closest(".faq-question");
    if (!q) return;

    const item = q.closest(".faq-item");
    const answer = item?.querySelector(".faq-answer");
    if (!item || !answer) return;

    const isOpen = item.classList.contains("is-open");

    if (isOpen) {
      // close smoothly: from current height to 0
      const h = answer.scrollHeight;
      answer.style.height = h + "px";
      answer.offsetHeight; // force reflow
      item.classList.remove("is-open");
			requestAnimationFrame(() => {
  		setClosed(answer);
			});
    } else {
      // (optional) close others for "one open at a time"
      items.forEach((other) => {
        if (other === item) return;
        const otherAns = other.querySelector(".faq-answer");
        if (!otherAns) return;
        if (!other.classList.contains("is-open")) return;

        const oh = otherAns.scrollHeight;
        otherAns.style.height = oh + "px";
        otherAns.offsetHeight;
        other.classList.remove("is-open");
        setClosed(otherAns);
      });

      // open smoothly: from 0 to scrollHeight
        item.classList.add("is-open");
        answer.style.height = "0px";
        answer.offsetHeight; // force reflow
        requestAnimationFrame(() => {
        	setOpen(answer);
				});
    }
  });

  // If images load later, keep open accordion height correct
  root.querySelectorAll(".faq-answer img").forEach((img) => {
    img.addEventListener("load", () => {
      const item = img.closest(".faq-item");
      const ans = img.closest(".faq-answer");
      if (!item || !ans) return;
      if (!item.classList.contains("is-open")) return;
      if (ans.style.height !== "auto") return;
      ans.style.height = "auto"; // reflow-safe
    });
  });
});
(function () {
  function ready(fn) {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", fn);
    } else {
      fn();
    }
  }

  ready(function () {
  var btn = document.getElementById("custom-zd-launcher");
  if (!btn) return;

  btn.classList.add("is-loading");
  btn.setAttribute("aria-disabled", "true");

  function waitForZE(cb) {
    var tries = 0;
    var maxTries = 120; // 60s at 500ms
    var t = setInterval(function () {
      tries++;

      if (window.zE) {
        clearInterval(t);
        cb();
        return;
      }

      if (tries >= maxTries) {
        clearInterval(t);
        btn.classList.add("is-loading");
        btn.setAttribute("title", "Chat unavailable");
        console.warn("Zendesk (zE) not found. Blocked by adblock/CSP/network?");
      }
    }, 100);
  }

  function getWidgetMode() {
    // Prefer Messaging API if available
    try {
      window.zE("messenger:on", "open", function () {});
      return "messenger";
    } catch (e) {}

    // Fallback: Classic Web Widget
    try {
      window.zE("webWidget:on", "open", function () {});
      return "webWidget";
    } catch (e) {}

    return null;
  }

  function hideDefaultLauncher(mode) {
    try {
      if (mode === "messenger") {
        // hides widget UI (including default launcher)
        window.zE("messenger", "hide");
      } else if (mode === "webWidget") {
        window.zE("webWidget", "hide");
      }
    } catch (e) {
      console.warn("Could not hide default launcher:", e);
    }
  }

  function openWidget(mode) {
    try {
      if (mode === "messenger") {
        // show first -> avoids “open sometimes does nothing”
        window.zE("messenger", "show");
        window.zE("messenger", "open");
      } else if (mode === "webWidget") {
        window.zE("webWidget", "show");
        window.zE("webWidget", "open");
      }
    } catch (e) {
      console.warn("Open widget failed:", e);
    }
  }

  waitForZE(function () {
    var mode = getWidgetMode();

    if (!mode) {
      btn.classList.add("is-loading");
      btn.setAttribute("title", "Chat unavailable");
      console.warn("Zendesk loaded but no supported widget API found.");
      return;
    }

    // Reduce the “randomly visible” behavior:
    // hide default launcher ASAP once zE is available
    hideDefaultLauncher(mode);

    // Enable your button
    btn.classList.remove("is-loading");
    btn.removeAttribute("aria-disabled");
    btn.setAttribute("title", "Chat with us");

    btn.addEventListener("click", function () {
      if (btn.classList.contains("is-loading")) return;
      openWidget(mode);
    });

    // Optional: if Zendesk shows itself later, force-hide launcher again
    // (covers cases where it re-renders after some seconds)
    if (mode === "messenger") {
      window.zE("messenger", "show");
  		window.zE("messenger", "hide");
    } else if (mode === "webWidget") {
  	 	window.zE("webWidget", "show");
  		window.zE("webWidget", "hide");
    }
  });
  });
})();
(function () {
  function ready(fn) {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", fn);
    } else {
      fn();
    }
  }

  ready(function () {
    const sidebar = document.getElementById("category-sidebar");
    const toggleBtn = document.getElementById("toggle-category-sidebar");
    if (!sidebar || !toggleBtn) return;

    const OPEN_CLASS = "is-open";
    const isMobile = () => window.matchMedia("(max-width: 767px)").matches;
    const isOpen = () => sidebar.classList.contains(OPEN_CLASS);

    const labelEl = toggleBtn.querySelector(".btn-label");
    const chevronEl = toggleBtn.querySelector(".btn-chevron");

    // This flag means: "if sidebar is open, don't allow outside touch/scroll to close it"
    let lockOpen = true;

    // When user clicks the toggle button to close, we allow closing for a short window
    // so we don't immediately reopen it due to other handlers.
    let allowCloseUntil = 0;

    function syncToggleUI() {
      const open = isOpen();

      toggleBtn.setAttribute("aria-expanded", open ? "true" : "false");

      if (labelEl) labelEl.textContent = open ? "Hide categories" : "Browse categories";

      // optional: rotate chevron if your CSS doesn’t handle it
      if (chevronEl) {
        chevronEl.style.transform = open ? "rotate(180deg)" : "rotate(0deg)";
        chevronEl.style.transition = "transform 250ms ease";
      }
    }

    // Initial sync on load
    syncToggleUI();

    // ✅ IMPORTANT: Do NOT toggle sidebar here (theme already does it).
    // We only set allowCloseUntil when user is closing via button.
    toggleBtn.addEventListener(
      "click",
      function () {
        // Let theme run its click handler, then sync UI right after.
        const wasOpen = isOpen();
        if (wasOpen) {
          // user is trying to close
          allowCloseUntil = Date.now() + 1200;
        }

        // sync after theme updates DOM
        setTimeout(syncToggleUI, 0);
        setTimeout(syncToggleUI, 50);
        setTimeout(syncToggleUI, 200);
      },
      true
    );

    // Observe sidebar class changes to keep button label always correct
    const classObserver = new MutationObserver(() => {
      syncToggleUI();

      // If sidebar got closed by outside touch/scroll while we want it locked open, reopen it
      if (!isMobile()) return;
      if (Date.now() < allowCloseUntil) return;
      if (!lockOpen) return;

      if (!isOpen()) {
        sidebar.classList.add(OPEN_CLASS);
        syncToggleUI();
      }
    });

    classObserver.observe(sidebar, { attributes: true, attributeFilter: ["class"] });

    // Block outside close triggers on mobile while open (but still allow page scroll)
    function blockOutside(e) {
      if (!isMobile()) return;
      if (Date.now() < allowCloseUntil) return;
      if (!lockOpen) return;
      if (!isOpen()) return;

      // If event is outside sidebar AND outside the toggle button => block
      const clickedToggle = toggleBtn.contains(e.target);
      const clickedSidebar = sidebar.contains(e.target);

      if (!clickedToggle && !clickedSidebar) {
        e.stopImmediatePropagation();
        // don't preventDefault => scrolling still works
      }
    }

    document.addEventListener("pointerdown", blockOutside, true);
    document.addEventListener("touchstart", blockOutside, true);
    document.addEventListener("mousedown", blockOutside, true);
    document.addEventListener("click", blockOutside, true);

    document.addEventListener(
      "wheel",
      function (e) {
        if (!isMobile()) return;
        if (Date.now() < allowCloseUntil) return;
        if (!lockOpen) return;
        if (!isOpen()) return;

        const overSidebar = sidebar.contains(e.target);
        const overToggle = toggleBtn.contains(e.target);

        if (!overSidebar && !overToggle) e.stopImmediatePropagation();
      },
      { capture: true, passive: true }
    );

    document.addEventListener(
      "touchmove",
      function (e) {
        if (!isMobile()) return;
        if (Date.now() < allowCloseUntil) return;
        if (!lockOpen) return;
        if (!isOpen()) return;

        const overSidebar = sidebar.contains(e.target);
        const overToggle = toggleBtn.contains(e.target);

        if (!overSidebar && !overToggle) e.stopImmediatePropagation();
      },
      { capture: true, passive: true }
    );

    // Keep UI synced if anything changes on scroll/resize
    window.addEventListener("resize", () => setTimeout(syncToggleUI, 0), { passive: true });
  });
})();


// Table overflow behavior is handled via CSS only.
// (function () {
//     function applyContainerClass() {
//       const hero = document.querySelector("#main-content.hero.home-hero");
//       const footer = document.querySelector(".footer");

//       if (window.innerWidth >= 1900) {
//         hero && hero.classList.add("container");
//         footer && footer.classList.add("container");
//       } else {
//         hero && hero.classList.remove("container");
//         footer && footer.classList.remove("container");
//       }
//     }

//     applyContainerClass();
//     window.addEventListener("resize", applyContainerClass);
// })();
