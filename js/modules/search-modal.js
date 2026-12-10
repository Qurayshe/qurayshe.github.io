/**
 * Universal Command Palette & Search Modal (Ctrl+K / Cmd+K)
 * Real-time instant indexing and navigation across all 50+ modules, servers, and 3D demos.
 */

import { SYSTEMS_CURRICULUM, GRAPHICS_CURRICULUM, SERVER_STAGES, AI_CURRICULUM, MOTION_LAB_EXAMPLES } from '../data/manifest.js';
import { RESUME_DATA } from '../data/resume-data.js';
import { escapeHtml } from '../utils/helpers.js';
import { TerminalLoader } from './terminal-loader.js';

export class SearchModal {
  constructor(router) {
    this.router = router;
    this.isOpen = false;
    this.items = [];
    this.selectedIndex = 0;

    this.buildSearchIndex();
    this.renderModal();
    this.bindEvents();
    this.updatePlatformShortcut();
  }

  updatePlatformShortcut() {
    const isMac = typeof navigator !== 'undefined' && /Mac|iPod|iPhone|iPad/i.test(
      navigator.userAgentData?.platform || navigator.platform || navigator.userAgent || ''
    );

    const kbdMod = document.querySelector('.search-kbd-mod');
    const navBtn = document.getElementById('btn-nav-search');

    if (kbdMod) {
      kbdMod.textContent = isMac ? '⌘' : 'Ctrl';
    }
    if (navBtn) {
      navBtn.title = isMac ? 'Search all topics (⌘K)' : 'Search all topics (Ctrl+K)';
    }
  }

  buildSearchIndex() {
    this.items = [];

    // 1. Index Systems & C Modules
    SYSTEMS_CURRICULUM.forEach((part) => {
      part.modules.forEach((mod) => {
        this.items.push({
          type: 'systems',
          category: `Systems Lab • Part ${part.part}`,
          icon: '◆',
          badge: 'C / Systems',
          badgeClass: 'badge-three',
          id: mod.id,
          title: `${mod.num}. ${mod.title}`,
          desc: mod.desc,
          keywords: mod.tags.join(' '),
          route: `#systems/${mod.id}`
        });
      });
    });

    // 1b. Index Graphics Lab Modules
    GRAPHICS_CURRICULUM.forEach((part) => {
      part.modules.forEach((mod) => {
        this.items.push({
          type: 'graphics',
          category: `Graphics Lab • Part ${part.part}`,
          icon: '◆',
          badge: 'Graphics',
          badgeClass: 'badge-graphics',
          id: mod.id,
          title: `${mod.num}. ${mod.title}`,
          desc: mod.desc,
          keywords: `graphics rasterizer zbuffer vulkan opengl webgpu math 3d ${mod.tags.join(' ')}`,
          route: `#graphics/${mod.id}`
        });
      });
    });

    // 2. Index 3D Motion Demos
    MOTION_LAB_EXAMPLES.forEach((demo) => {
      this.items.push({
        type: 'motion',
        category: '3D Motion Lab',
        icon: '◆',
        badge: demo.badge,
        badgeClass: demo.badgeClass || 'badge-anime',
        id: demo.id,
        title: `${demo.num}. ${demo.title}`,
        desc: demo.desc,
        keywords: `three.js anime.js webgl 3d animation shader particle ${demo.category}`,
        route: `#motion/${demo.id}`
      });
    });

    // 3. Index Server Stages
    SERVER_STAGES.forEach((stage) => {
      this.items.push({
        type: 'servers',
        category: 'Server Architecture',
        icon: '◆',
        badge: 'Rust & Go',
        badgeClass: 'badge-hybrid',
        id: stage.id,
        title: `Stage ${stage.step}: ${stage.title}`,
        desc: `${stage.summary} — ${stage.rust.keyConcepts.join(', ')}`,
        keywords: `rust go server http axum tokio sqlite sqlx ${stage.rust.keyConcepts.join(' ')}`,
        route: `#servers/${stage.id}`
      });
    });

    // 4. Index AI & ML Modules
    AI_CURRICULUM.forEach((part) => {
      part.modules.forEach((mod) => {
        this.items.push({
          type: 'ai',
          category: `AI Lab • Part ${part.part}`,
          icon: '◆',
          badge: 'AI / ML',
          badgeClass: 'badge-ai',
          id: mod.id,
          title: `${mod.num}. ${mod.title}`,
          desc: mod.desc,
          keywords: `ai ml deep learning math python ${mod.tags.join(' ')}`,
          route: `#ai/${mod.id}`
        });
      });
    });

    // 4. Index Resume & Portfolio Items
    if (typeof RESUME_DATA !== 'undefined') {
      // Main Resume
      this.items.push({
        type: 'resume',
        category: 'Interactive Resume',
        icon: '◆',
        badge: 'Resume',
        badgeClass: 'badge-three',
        id: 'resume-main',
        title: 'Developer // Designer Resume',
        desc: RESUME_DATA.profile.objective,
        keywords: 'resume cv experience education skills awards objective summary developer designer computer engineer',
        route: '#resume'
      });

      // Experience Items
      RESUME_DATA.experience.forEach((exp) => {
        this.items.push({
          type: 'resume',
          category: 'Resume • Experience',
          icon: '◆',
          badge: 'Experience',
          badgeClass: 'badge-hybrid',
          id: exp.id,
          title: `${exp.company} — ${exp.role}`,
          desc: exp.summary,
          keywords: `experience ${exp.company} ${exp.role} ${exp.tags.join(' ')} ${exp.period}`,
          route: '#resume/experience'
        });
      });

      // Tech Skills
      RESUME_DATA.skills.tech.forEach((skill, idx) => {
        this.items.push({
          type: 'resume',
          category: 'Resume • Tech Skills',
          icon: '◆',
          badge: 'Skills',
          badgeClass: 'badge-three',
          id: `tech-skill-${idx}`,
          title: `${skill.category} (${skill.level})`,
          desc: `${skill.tools.join(', ')} — ${skill.desc}`,
          keywords: `skills tech ${skill.category} ${skill.tools.join(' ')}`,
          route: '#resume/skills'
        });
      });

      // Creative Skills
      RESUME_DATA.skills.creativity.forEach((skill, idx) => {
        this.items.push({
          type: 'resume',
          category: 'Resume • Creative Skills',
          icon: '◆',
          badge: 'Creative',
          badgeClass: 'badge-anime',
          id: `creative-skill-${idx}`,
          title: `${skill.category} (${skill.level})`,
          desc: `${skill.tools.join(', ')} — ${skill.desc}`,
          keywords: `creativity music 3d animation audio fl studio ${skill.category} ${skill.tools.join(' ')}`,
          route: '#resume/creativity'
        });
      });

      // Education
      RESUME_DATA.education.forEach((edu) => {
        this.items.push({
          type: 'resume',
          category: 'Resume • Education',
          icon: '◆',
          badge: 'Education',
          badgeClass: 'badge-three',
          id: edu.id,
          title: `${edu.institution} — ${edu.degree}`,
          desc: `${edu.location} (${edu.year}) — ${edu.highlights[0]}`,
          keywords: `education degree ${edu.institution} ${edu.degree} ${edu.year} ${edu.location}`,
          route: '#resume/education'
        });
      });

      // Awards
      RESUME_DATA.awards.forEach((award) => {
        this.items.push({
          type: 'resume',
          category: 'Resume • Awards',
          icon: '◆',
          badge: 'Award',
          badgeClass: 'badge-hybrid',
          id: award.id,
          title: `${award.title} (${award.year})`,
          desc: `${award.organization} — ${award.desc}`,
          keywords: `award honor ${award.title} ${award.organization} ${award.year}`,
          route: '#resume/awards'
        });
      });
    }

    // 4b. Index System Boot Replay
    this.items.push({
      type: 'system',
      category: 'System // BIOS',
      icon: '⚡',
      badge: 'Terminal',
      badgeClass: 'badge-three',
      id: 'system-boot',
      title: 'Replay Terminal Boot Sequence',
      desc: 'Replay the BIOS startup sequence with Kirby, Yuuka, and Miyabi ASCII terminal showcase.',
      keywords: 'terminal boot bios sequence ascii art kirby yuuka miyabi reboot restart loader',
      action: () => TerminalLoader.replay()
    });

    // 5. Index Misc Fun Tools
    this.items.push({
      type: 'misc',
      category: 'Misc Tools',
      icon: '🐾',
      badge: 'GIF Maker',
      badgeClass: 'badge-three',
      id: 'misc-petpet',
      title: 'Petpet Generator',
      desc: 'Interactive pet-pet petting hand animation and animated GIF generator with custom hand & squish controls.',
      keywords: 'petpet pet pat petting hand gif generator squish meme avatar animated misc',
      route: '#misc/petpet'
    });

    this.items.push({
      type: 'misc',
      category: 'Misc Tools',
      icon: '🎨',
      badge: 'Character Maker',
      badgeClass: 'badge-anime',
      id: 'misc-blorbo',
      title: 'Blorbo Stats Maker',
      desc: 'Silly character stat card editor with MS-paint style doodle canvas and interactive spider radar chart.',
      keywords: 'blorbo character stats card maker doodle spider radar chart ms paint silly oc misc',
      route: '#misc/blorbo'
    });

    this.items.push({
      type: 'misc',
      category: 'Misc Tools',
      icon: '⬡',
      badge: 'Token Tool',
      badgeClass: 'badge-c',
      id: 'misc-lancer',
      title: 'Lancer Token Tool',
      desc: 'vtt hex token tool',
      keywords: 'lancer ttrpg token builder tool hex hexagon mech square retrograde minis vtt foundry roll20 3d bevel misc',
      route: '#misc/lancer'
    });

    this.items.push({
      type: 'misc',
      category: 'Misc Tools',
      icon: '📱',
      badge: 'QR Code',
      badgeClass: 'badge-misc',
      id: 'misc-qrcode',
      title: 'QR Code Doodle Studio',
      desc: 'Interactive QR code maker: draw pixels, embed 32x32 pixel art, or carve out heart/circle/star holes for crisp photos.',
      keywords: 'qr code generator studio qrcodedraw pixel art draw photo logo heart star doodle scanner scan misc',
      route: '#misc/qrcode'
    });

    this.items.push({
      type: 'misc',
      category: 'Misc Tools',
      icon: '🔠',
      badge: 'Font',
      badgeClass: 'badge-misc',
      id: 'misc-pixelfont',
      title: 'Pixel Font Maker',
      desc: 'Turn any Google font or uploaded TTF/OTF into a chunky pixel font and download it as a real TTF.',
      keywords: 'pixel font generator pixelplease ttf typeface bitmap retro 8bit misc',
      route: '#misc/pixelfont'
    });

    this.items.push({
      type: 'misc',
      category: 'Misc Tools',
      icon: '💝',
      badge: 'Locket',
      badgeClass: 'badge-misc',
      id: 'misc-heartlocket',
      title: 'Heart Locket Maker',
      desc: '3D heart locket that opens to reveal photos or text, exported as an animated GIF or video.',
      keywords: 'heart locket photo gif video valentine love meme beloved three.js 3d opens clamshell misc',
      route: '#misc/heartlocket'
    });

    this.items.push({
      type: 'misc',
      category: 'Misc Tools',
      icon: '💬',
      badge: 'Caption',
      badgeClass: 'badge-misc',
      id: 'misc-caption',
      title: 'Caption Tool',
      desc: 'Meme caption maker for images, animated GIFs, and videos with classic white header text.',
      keywords: 'caption tool meme plink gif video text white box esmbot ifunny generator editor misc',
      route: '#misc/caption'
    });

    this.items.push({
      type: 'misc',
      category: 'Misc Tools',
      icon: '🔤',
      badge: 'ASCII',
      badgeClass: 'badge-misc',
      id: 'misc-ascii',
      title: 'ASCII Filter',
      desc: 'Turn images into character art with custom ramps, dithering, tone curves, colour modes and PNG / text export.',
      keywords: 'ascii art filter image text character ramp dither bayer posterize mono duotone monospace terminal text art generator misc',
      route: '#misc/ascii'
    });

    this.items.push({
      type: 'misc',
      category: 'Misc Tools',
      icon: '🎞️',
      badge: 'GIF Studio',
      badgeClass: 'badge-misc',
      id: 'misc-gif',
      title: 'GIF Studio',
      desc: 'All-in-one ezgif-style GIF utility: maker, video to GIF, resize, crop, speed, optimize, effects, text overlay, frame splitter & WebP/WebM converter.',
      keywords: 'gif studio ezgif maker video to gif optimizer compress effects transform resize crop rotate reverse boomerang split frames webp webm convert misc',
      route: '#misc/gif'
    });

    this.items.push({
      type: 'misc',
      category: 'Misc Tools',
      icon: '💚',
      badge: 'Stickers',
      badgeClass: 'badge-misc',
      id: 'misc-sticker',
      title: 'WhatsApp Sticker Maker',
      desc: 'Convert images, GIFs, or videos into 512x512 WhatsApp WebP stickers (<=100KB static, <=500KB animated) with optional 16px transparent safe margin.',
      keywords: 'whatsapp sticker maker 512x512 webp animated static 500kb 100kb 16px margin transparent border outline misc',
      route: '#misc/sticker'
    });

  }

  renderModal() {
    const modalHtml = `
      <div class="search-modal-backdrop" id="search-modal-backdrop">
        <div class="search-modal-box" id="search-modal-container">
          <div class="search-modal-input-wrap">
            <svg class="search-icon-svg" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
            </svg>
            <input type="text" id="modal-search-input" class="search-modal-input" placeholder="Search 50+ systems lessons, servers, 3D demos (e.g. malloc, axum, galaxy, atomics)..." autocomplete="off" />
            <kbd class="search-modal-kbd" id="search-modal-close-btn" title="Close (ESC)">ESC</kbd>
          </div>

          <div class="search-modal-results" id="search-modal-results">
            <!-- Results injected dynamically -->
          </div>

          <div class="search-modal-footer">
            <div class="search-footer-hint"><kbd>↑</kbd> <kbd>↓</kbd> <span>Navigate</span></div>
            <div class="search-footer-hint"><kbd>ENTER</kbd> <span>Select</span></div>
            <div class="search-footer-hint"><kbd>ESC</kbd> <span>Close</span></div>
          </div>
        </div>
      </div>
    `;

    document.body.insertAdjacentHTML('beforeend', modalHtml);
  }

  bindEvents() {
    // Global Keyboard Shortcut: Ctrl+K, Cmd+K, or /
    window.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        this.toggle();
      } else if (e.key === '/' && !['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) {
        e.preventDefault();
        this.open();
      } else if (e.key === 'Escape' && this.isOpen) {
        this.close();
      }
    });

    // Search button in nav
    const navSearchBtn = document.getElementById('btn-nav-search');
    if (navSearchBtn) {
      navSearchBtn.addEventListener('click', () => this.open());
    }

    const backdrop = document.getElementById('search-modal-backdrop');
    if (backdrop) {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) this.close();
      });
    }

    const closeBtn = document.getElementById('search-modal-close-btn');
    if (closeBtn) {
      closeBtn.addEventListener('click', () => this.close());
    }

    const input = document.getElementById('modal-search-input');
    if (input) {
      input.addEventListener('input', (e) => {
        this.query = e.target.value;
        this.selectedIndex = 0;
        this.renderResults();
      });

      input.addEventListener('keydown', (e) => {
        const results = this.getFilteredResults();
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          this.selectedIndex = (this.selectedIndex + 1) % Math.max(1, results.length);
          this.highlightSelectedItem();
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          this.selectedIndex = (this.selectedIndex - 1 + results.length) % Math.max(1, results.length);
          this.highlightSelectedItem();
        } else if (e.key === 'Enter') {
          e.preventDefault();
          if (results[this.selectedIndex]) {
            this.selectItem(results[this.selectedIndex]);
          }
        }
      });
    }
  }

  open() {
    this.isOpen = true;
    const backdrop = document.getElementById('search-modal-backdrop');
    const input = document.getElementById('modal-search-input');
    if (backdrop) {
      backdrop.classList.add('open');
      backdrop.style.display = 'flex';
    }
    if (input) {
      input.value = '';
      this.query = '';
      this.selectedIndex = 0;
      this.renderResults();
      setTimeout(() => input.focus(), 50);
    }
  }

  close() {
    this.isOpen = false;
    const backdrop = document.getElementById('search-modal-backdrop');
    if (backdrop) {
      backdrop.classList.remove('open');
      backdrop.style.display = 'none';
    }
  }

  toggle() {
    if (this.isOpen) this.close();
    else this.open();
  }

  getFilteredResults() {
    if (!this.query || !this.query.trim()) {
      return this.items.slice(0, 10);
    }

    const q = this.query.toLowerCase().trim();
    return this.items.filter((item) => {
      return (
        item.title.toLowerCase().includes(q) ||
        item.desc.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.keywords.toLowerCase().includes(q)
      );
    });
  }

  renderResults() {
    const container = document.getElementById('search-modal-results');
    if (!container) return;

    const results = this.getFilteredResults();

    if (results.length === 0) {
      container.innerHTML = `
        <div class="search-empty-state">
          <div>No matching modules found for "<strong>${escapeHtml(this.query)}</strong>"</div>
        </div>
      `;
      return;
    }

    container.innerHTML = results
      .map((item, index) => {
        const isSelected = index === this.selectedIndex;
        return `
          <div class="search-result-item ${isSelected ? 'selected' : ''}" data-index="${index}">
            <div class="result-item-icon result-icon-wrap">${item.icon}</div>
            <div class="result-item-main result-info">
              <div class="result-title-row">
                <span class="result-item-title result-title">${escapeHtml(item.title)}</span>
                <span class="result-category">${escapeHtml(item.category)}</span>
              </div>
              <div class="result-item-desc result-desc">${escapeHtml(item.desc)}</div>
            </div>
            <span class="stage-tag ${item.badgeClass}">${item.badge}</span>
          </div>
        `;
      })
      .join('');

    container.querySelectorAll('.search-result-item').forEach((el) => {
      el.addEventListener('click', () => {
        const idx = parseInt(el.dataset.index, 10);
        if (results[idx]) this.selectItem(results[idx]);
      });
    });
  }

  highlightSelectedItem() {
    const container = document.getElementById('search-modal-results');
    if (!container) return;

    const items = container.querySelectorAll('.search-result-item');
    items.forEach((el, idx) => {
      const isSelected = idx === this.selectedIndex;
      el.classList.toggle('selected', isSelected);
      if (isSelected) {
        el.scrollIntoView({ block: 'nearest' });
      }
    });
  }

  selectItem(item) {
    this.close();
    if (item.action) {
      item.action();
      return;
    }
    if (item.route) {
      window.location.hash = item.route.replace('#', '');
    }
  }
}

