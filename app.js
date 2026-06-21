// ============================================================
// STUDYBUDDY — Main Application
// ============================================================

(function() {
  'use strict';

  // ─── State ────────────────────────────────────────────────
  const STATE = {
    theme: localStorage.getItem('la_theme') || 'blue',
    username: 'นักเรียน',
    currentPage: 'gpa',
    isLoggedIn: JSON.parse(localStorage.getItem('la_isLoggedIn') || 'false'),
    userEmail: localStorage.getItem('la_userEmail') || '',
    
    // The following are partitioned and loaded by loadUserData()
    grades: [],
    tasks: [],
    testScores: [],
    timerStats: {"sessions":[],"pomodoroCount":0},
    isPremium: false,
    advisorUsage: {"date":"","count":0},
  };

  // ─── Helper Functions ─────────────────────────────────────
  function save(key, val) {
    const globalKeys = ['theme', 'isLoggedIn', 'userEmail'];
    const prefix = (!globalKeys.includes(key) && STATE.isLoggedIn && STATE.userEmail) ? STATE.userEmail + '_la_' : 'la_';
    localStorage.setItem(prefix + key, JSON.stringify(val));
  }

  function loadUserData() {
    const email = STATE.isLoggedIn ? STATE.userEmail : '';
    const prefix = email ? email + '_la_' : 'la_';

    if (!STATE.isLoggedIn) {
      STATE.grades = [];
      STATE.tasks = [];
      STATE.testScores = [];
      STATE.timerStats = {"sessions":[],"pomodoroCount":0};
      STATE.isPremium = false;
      STATE.advisorUsage = {"date":"","count":0};
      STATE.username = 'นักเรียน';
      return;
    }

    // Set username as email prefix
    const prefixName = email.split('@')[0];
    STATE.username = prefixName.charAt(0).toUpperCase() + prefixName.slice(1);

    STATE.grades = JSON.parse(localStorage.getItem(prefix + 'grades') || '[]');
    STATE.tasks = JSON.parse(localStorage.getItem(prefix + 'tasks') || '[]');
    STATE.testScores = JSON.parse(localStorage.getItem(prefix + 'testScores') || '[]');
    STATE.timerStats = JSON.parse(localStorage.getItem(prefix + 'timerStats') || '{"sessions":[],"pomodoroCount":0}');
    STATE.isPremium = JSON.parse(localStorage.getItem(prefix + 'isPremium') || 'false');
    STATE.advisorUsage = JSON.parse(localStorage.getItem(prefix + 'advisorUsage') || '{"date":"","count":0}');
  }

  function $(sel) { return document.querySelector(sel); }
  function $$(sel) { return document.querySelectorAll(sel); }

  function showToast(msg) {
    let t = document.createElement('div');
    t.className = 'toast';
    t.textContent = msg;
    document.body.appendChild(t);
    requestAnimationFrame(() => t.classList.add('show'));
    setTimeout(() => {
      t.classList.remove('show');
      setTimeout(() => t.remove(), 300);
    }, 2200);
  }

  function gradeLabel(val) {
    const map = { '4': 'A', '3.5': 'B+', '3': 'B', '2.5': 'C+', '2': 'C', '1.5': 'D+', '1': 'D', '0': 'F' };
    return map[String(val)] || val;
  }

  // ─── Theme System ─────────────────────────────────────────
  function applyTheme(theme) {
    STATE.theme = theme;
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('la_theme', theme);
    $$('.theme-dot').forEach(d => d.classList.toggle('active', d.dataset.theme === theme));
    $$('.theme-option').forEach(o => o.classList.toggle('active', o.dataset.theme === theme));
  }

  function applyUsername(name) {
    STATE.username = name || 'นักเรียน';
    localStorage.setItem('la_username', STATE.username);
    $('#userNameDisplay').textContent = STATE.username;
    const initials = STATE.username.charAt(0);
    $('#userAvatarSidebar').textContent = initials;
  }

  // ─── Navigation ───────────────────────────────────────────
  const PAGE_TITLES = {
    gpa: '🎓 คำนวณผลการเรียน',
    login: '🔑 เข้าสู่ระบบบัญชี',
    advisor: '🤖 ที่ปรึกษาการเรียน',
    planner: '📅 ตารางเรียนวันหยุด',
    test: '📝 คลังข้อสอบ StudyBuddy',
    timer: '⏱️ จับเวลาเรียน',
  };

  function navigateTo(page) {
    STATE.currentPage = page;
    $$('.page').forEach(p => p.classList.remove('active'));
    const pageEl = $(`#page-${page}`);
    if (pageEl) pageEl.classList.add('active');

    $$('.nav-item').forEach(n => n.classList.toggle('active', n.dataset.page === page));
    $$('.mobile-nav-item').forEach(n => n.classList.toggle('active', n.dataset.page === page));

    $('#pageTitle').textContent = PAGE_TITLES[page] || '';

    // Close mobile sidebar
    $('#sidebar').classList.remove('open');
    const overlay = $('.sidebar-overlay');
    if (overlay) overlay.classList.remove('show');

    // Initialize advisor when entering
    if (page === 'advisor') {
      updateAdvisorView();
      if (STATE.isLoggedIn && $('#chatMessages').children.length === 0) {
        initAdvisor();
      }
    }

    if (page === 'login') {
      updateLoginView();
    }

    // Reset test selection when going back to test page
    if (page === 'test') {
      $('#testSelection').style.display = '';
      $('#levelSelection').style.display = '';
      $('#subcatSelection').style.display = 'none';
      $('#testArea').style.display = 'none';
      $('#testResults').style.display = 'none';
      stopExamTimer();
    }
  }

  // ─── Sidebar / Mobile ─────────────────────────────────────
  function setupNavigation() {
    // Desktop sidebar nav
    $$('.nav-item').forEach(item => {
      item.addEventListener('click', () => navigateTo(item.dataset.page));
    });

    // Mobile bottom nav
    $$('.mobile-nav-item').forEach(item => {
      item.addEventListener('click', () => navigateTo(item.dataset.page));
    });

    // Hamburger
    $('#hamburgerBtn').addEventListener('click', () => {
      $('#sidebar').classList.toggle('open');
      let overlay = $('.sidebar-overlay');
      if (!overlay) {
        overlay = document.createElement('div');
        overlay.className = 'sidebar-overlay';
        document.body.appendChild(overlay);
        overlay.addEventListener('click', () => {
          $('#sidebar').classList.remove('open');
          overlay.classList.remove('show');
        });
      }
      overlay.classList.toggle('show');
    });

    // Theme dots in header
    $$('.theme-dot').forEach(dot => {
      dot.addEventListener('click', () => applyTheme(dot.dataset.theme));
    });

    // Settings modal
    $('#settingsBtn').addEventListener('click', () => {
      $('#usernameInput').value = STATE.username;
      $$('.theme-option').forEach(o => o.classList.toggle('active', o.dataset.theme === STATE.theme));
      $('#settingsModal').classList.add('show');
    });

    $('#closeSettings').addEventListener('click', () => $('#settingsModal').classList.remove('show'));

    $$('.theme-option').forEach(opt => {
      opt.addEventListener('click', () => {
        $$('.theme-option').forEach(o => o.classList.remove('active'));
        opt.classList.add('active');
      });
    });

    $('#saveSettings').addEventListener('click', () => {
      const newName = $('#usernameInput').value.trim();
      if (newName) applyUsername(newName);
      const selectedTheme = $('.theme-option.active');
      if (selectedTheme) applyTheme(selectedTheme.dataset.theme);
      $('#settingsModal').classList.remove('show');
      showToast('✅ บันทึกตั้งค่าแล้ว');
    });

    // Close modal on overlay click
    $('#settingsModal').addEventListener('click', (e) => {
      if (e.target === $('#settingsModal')) $('#settingsModal').classList.remove('show');
    });
  }

  // ============================================================
  // FEATURE 1: GPA Calculator
  // ============================================================
  function setupGPA() {
    $('#addSubjectBtn').addEventListener('click', () => {
      const name = $('#gpaSubjectName').value.trim();
      const credits = parseInt($('#gpaCredits').value);
      const grade = parseFloat($('#gpaGrade').value);
      const semester = $('#gpaSemester').value.trim();

      if (!name) { showToast('⚠️ กรุณากรอกชื่อวิชา'); return; }
      if (!credits || credits < 1) { showToast('⚠️ กรุณากรอกหน่วยกิต'); return; }
      if (!semester) { showToast('⚠️ กรุณากรอกเทอม/ปีการศึกษา'); return; }

      STATE.grades.push({
        id: Date.now(),
        name,
        credits,
        grade,
        semester
      });
      save('grades', STATE.grades);
      renderGPA();

      // Clear form
      $('#gpaSubjectName').value = '';
      $('#gpaCredits').value = '';
      $('#gpaSemester').value = '';
      showToast('✅ เพิ่มวิชาแล้ว');
    });

    renderGPA();
  }

  function renderGPA() {
    // Group by semester
    const semesters = {};
    STATE.grades.forEach(g => {
      if (!semesters[g.semester]) semesters[g.semester] = [];
      semesters[g.semester].push(g);
    });

    let totalWeighted = 0;
    let totalCredits = 0;

    let html = '';
    const semesterKeys = Object.keys(semesters).sort();

    semesterKeys.forEach(sem => {
      const subjects = semesters[sem];
      let semWeighted = 0;
      let semCredits = 0;

      html += `<table class="semester-table">`;
      html += `<caption>📌 เทอม ${sem}</caption>`;
      html += `<thead><tr><th>วิชา</th><th>หน่วยกิต</th><th>เกรด</th><th>คะแนน</th><th></th></tr></thead>`;
      html += `<tbody>`;

      subjects.forEach(s => {
        const points = s.grade * s.credits;
        semWeighted += points;
        semCredits += s.credits;
        html += `<tr>
          <td>${s.name}</td>
          <td>${s.credits}</td>
          <td>${gradeLabel(s.grade)}</td>
          <td>${points.toFixed(2)}</td>
          <td><button class="delete-subject-btn" data-id="${s.id}" title="ลบ">🗑️</button></td>
        </tr>`;
      });

      const semGPA = semCredits > 0 ? (semWeighted / semCredits) : 0;
      html += `<tr class="gpa-row">
        <td colspan="3">GPA เทอมนี้</td>
        <td colspan="2">${semGPA.toFixed(2)}</td>
      </tr>`;
      html += `</tbody></table>`;

      totalWeighted += semWeighted;
      totalCredits += semCredits;
    });

    if (STATE.grades.length === 0) {
      html = `<div class="empty-state">
        <div class="empty-state-icon">📭</div>
        <p class="empty-state-text">ยังไม่มีรายวิชา กรุณาเพิ่มวิชาด้านบน</p>
      </div>`;
    }

    $('#gpaSemesterTables').innerHTML = html;

    const gpax = totalCredits > 0 ? (totalWeighted / totalCredits) : 0;
    $('#gpaxValue').textContent = gpax.toFixed(2);

    // Delete buttons
    $$('.delete-subject-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = parseInt(btn.dataset.id);
        STATE.grades = STATE.grades.filter(g => g.id !== id);
        save('grades', STATE.grades);
        renderGPA();
        showToast('🗑️ ลบวิชาแล้ว');
      });
    });
  }

  // ============================================================
  // FEATURE 2: Study Advisor Chatbot
  // ============================================================
  const RESOURCE_LINKS = {
    'คณิตศาสตร์': [
      { name: 'Khan Academy - คณิตศาสตร์', url: 'https://th.khanacademy.org/math' },
      { name: 'YouTube - สรุปคณิตศาสตร์ ม.ปลาย', url: 'https://www.youtube.com/results?search_query=สรุปคณิตศาสตร์+ม.ปลาย' },
      { name: 'YouTube - เทคนิคคิดเลขเร็ว', url: 'https://www.youtube.com/results?search_query=เทคนิคคิดเลขเร็ว' },
    ],
    'วิทยาศาสตร์': [
      { name: 'Khan Academy - วิทยาศาสตร์', url: 'https://th.khanacademy.org/science' },
      { name: 'YouTube - สรุปวิทยาศาสตร์', url: 'https://www.youtube.com/results?search_query=สรุปวิทยาศาสตร์' },
      { name: 'IPST - สถาบันส่งเสริมการสอนวิทยาศาสตร์', url: 'https://www.ipst.ac.th/' },
    ],
    'ภาษาอังกฤษ': [
      { name: 'BBC Learning English', url: 'https://www.bbc.co.uk/learningenglish' },
      { name: 'YouTube - เรียนภาษาอังกฤษ', url: 'https://www.youtube.com/results?search_query=เรียนภาษาอังกฤษ+พื้นฐาน' },
      { name: 'Cambridge Dictionary', url: 'https://dictionary.cambridge.org/' },
    ],
    'ภาษาไทย': [
      { name: 'YouTube - สรุปภาษาไทย', url: 'https://www.youtube.com/results?search_query=สรุปภาษาไทย+ม.ปลาย' },
      { name: 'ราชบัณฑิตยสถาน', url: 'https://www.orst.go.th/' },
    ],
    'สังคมศึกษา': [
      { name: 'YouTube - สรุปสังคมศึกษา', url: 'https://www.youtube.com/results?search_query=สรุปสังคมศึกษา' },
      { name: 'YouTube - ประวัติศาสตร์ไทย', url: 'https://www.youtube.com/results?search_query=ประวัติศาสตร์ไทย+สรุป' },
    ],
  };

  const SUBJECT_KEYWORDS = {
    'คณิตศาสตร์': ['คณิต', 'เลข', 'math', 'สมการ', 'เรขาคณิต', 'พีชคณิต', 'ตัวเลข', 'คำนวณ', 'แคลคูลัส', 'สถิติ', 'ความน่าจะเป็น'],
    'วิทยาศาสตร์': ['วิทย์', 'วิทยาศาสตร์', 'science', 'ฟิสิกส์', 'เคมี', 'ชีวะ', 'ชีววิทยา', 'physics', 'chemistry', 'biology'],
    'ภาษาอังกฤษ': ['อังกฤษ', 'english', 'eng', 'grammar', 'vocab', 'แกรมม่า', 'ไวยากรณ์', 'คำศัพท์'],
    'ภาษาไทย': ['ไทย', 'thai', 'ภาษาไทย', 'วรรณคดี', 'ไวยากรณ์ไทย', 'สระ', 'พยัญชนะ', 'ราชาศัพท์'],
    'สังคมศึกษา': ['สังคม', 'social', 'ประวัติศาสตร์', 'ภูมิศาสตร์', 'เศรษฐศาสตร์', 'ศาสนา', 'หน้าที่พลเมือง'],
  };

  const TOPIC_ADVICE = {
    'คณิตศาสตร์': {
      'สมการ': 'ลองเริ่มจากสมการเชิงเส้นอย่างง่าย แล้วค่อยไปสมการกำลังสอง ฝึกแก้โจทย์วันละ 5-10 ข้อ',
      'เรขาคณิต': 'ทบทวนสูตรพื้นที่และปริมาตรของรูปทรงต่างๆ วาดรูปประกอบจะช่วยเข้าใจง่ายขึ้น',
      'พีชคณิต': 'เริ่มจากการแยกตัวประกอบพหุนาม และฝึกการใช้สูตรจัดกลุ่ม',
      'สถิติ': 'ทำความเข้าใจค่าเฉลี่ย มัธยฐาน ฐานนิยม แล้วลองทำโจทย์จริง',
      'default': 'ลองเริ่มจากทำโจทย์พื้นฐานก่อน แล้วค่อยเพิ่มระดับความยาก ฝึกทำโจทย์ทุกวันอย่างสม่ำเสมอ'
    },
    'วิทยาศาสตร์': {
      'ฟิสิกส์': 'เริ่มจากทำความเข้าใจกฎของนิวตัน 3 ข้อ แล้วลองแก้โจทย์แรง งาน และพลังงาน',
      'เคมี': 'ท่องตารางธาตุ 20 ตัวแรก และทำความเข้าใจพันธะเคมีพื้นฐาน',
      'ชีวะ': 'วาด Mind Map เรื่องเซลล์ การสังเคราะห์ด้วยแสง และระบบร่างกาย',
      'default': 'อ่านเนื้อหาจากหนังสือเรียนให้เข้าใจหลักการก่อน แล้วทำแบบฝึกหัดท้ายบท'
    },
    'ภาษาอังกฤษ': {
      'grammar': 'เริ่มจาก Tenses พื้นฐาน (Present, Past, Future) ฝึกเขียนประโยควันละ 10 ประโยค',
      'ไวยากรณ์': 'เริ่มจาก Tenses พื้นฐาน (Present, Past, Future) ฝึกเขียนประโยควันละ 10 ประโยค',
      'vocab': 'อ่านบทความภาษาอังกฤษสั้นๆ ทุกวัน จดคำศัพท์ใหม่ และลองใช้ในประโยค',
      'คำศัพท์': 'อ่านบทความภาษาอังกฤษสั้นๆ ทุกวัน จดคำศัพท์ใหม่ และลองใช้ในประโยค',
      'default': 'ฝึกฟังภาษาอังกฤษจาก YouTube/Podcast ทุกวัน และลองพูดตาม'
    },
    'ภาษาไทย': {
      'วรรณคดี': 'อ่านเนื้อเรื่องย่อก่อน จดบันทึกตัวละคร ศึกษาข้อคิดและคุณค่าวรรณกรรม',
      'ราชาศัพท์': 'ทำตารางเปรียบเทียบคำราชาศัพท์กับคำสามัญ และฝึกใช้ในประโยค',
      'สระ': 'ทบทวนสระเสียงสั้น-เสียงยาว ฝึกผันเสียงกับพยัญชนะแต่ละหมู่',
      'default': 'อ่านหนังสือไทยให้มากขึ้น และฝึกเขียนเรียงความ/สรุปใจความ'
    },
    'สังคมศึกษา': {
      'ประวัติศาสตร์': 'ทำ Timeline เหตุการณ์สำคัญ จดจำปี พ.ศ. และผลกระทบ',
      'ภูมิศาสตร์': 'ดูแผนที่ประกอบ ฝึกจำภูมิประเทศ ภูมิอากาศ และทรัพยากรของแต่ละภูมิภาค',
      'ศาสนา': 'สรุปหลักธรรมสำคัญของแต่ละศาสนา เน้นพุทธศาสนาที่เกี่ยวกับข้อสอบ',
      'default': 'อ่านสรุปเนื้อหาแต่ละบท ทำ Mind Map สรุป และทำข้อสอบเก่าเยอะๆ'
    }
  };

  function findSubjectFromText(text) {
    const lower = text.toLowerCase();
    for (const [subject, keywords] of Object.entries(SUBJECT_KEYWORDS)) {
      if (keywords.some(k => lower.includes(k.toLowerCase()))) {
        return subject;
      }
    }
    return null;
  }

  function findTopicAdvice(subject, text) {
    const lower = text.toLowerCase();
    const topics = TOPIC_ADVICE[subject];
    if (!topics) return null;
    for (const [topic, advice] of Object.entries(topics)) {
      if (topic !== 'default' && lower.includes(topic.toLowerCase())) {
        return { topic, advice };
      }
    }
    return { topic: null, advice: topics['default'] };
  }

  function makeLinksHTML(subject) {
    const links = RESOURCE_LINKS[subject];
    if (!links) return '';
    return '<br>📎 <strong>แหล่งเรียนรู้แนะนำ:</strong><br>' +
      links.map(l => `• <a href="${l.url}" target="_blank" rel="noopener">${l.name}</a>`).join('<br>');
  }

  function addChatMessage(text, isBot) {
    const div = document.createElement('div');
    div.className = `chat-bubble ${isBot ? 'bot' : 'user'}`;
    div.innerHTML = text;
    $('#chatMessages').appendChild(div);
    $('#chatMessages').scrollTop = $('#chatMessages').scrollHeight;
  }

  function analyzeWeakSubjects() {
    // Analyze from grades
    const gradeBySubject = {};
    STATE.grades.forEach(g => {
      if (!gradeBySubject[g.name]) gradeBySubject[g.name] = [];
      gradeBySubject[g.name].push(g.grade);
    });

    // Analyze from test scores
    const testBySubject = {};
    STATE.testScores.forEach(t => {
      if (!testBySubject[t.subjectName]) testBySubject[t.subjectName] = [];
      testBySubject[t.subjectName].push(t.percent);
    });

    let weakest = null;
    let lowestGrade = Infinity;
    for (const [name, grades] of Object.entries(gradeBySubject)) {
      const avg = grades.reduce((a, b) => a + b, 0) / grades.length;
      if (avg < lowestGrade) {
        lowestGrade = avg;
        weakest = { name, avg, type: 'grade' };
      }
    }

    let weakestTest = null;
    let lowestScore = Infinity;
    for (const [name, scores] of Object.entries(testBySubject)) {
      const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
      if (avg < lowestScore) {
        lowestScore = avg;
        weakestTest = { name, avg: Math.round(avg), type: 'test' };
      }
    }

    return { weakest, weakestTest };
  }

  function initAdvisor() {
    const { weakest, weakestTest } = analyzeWeakSubjects();

    addChatMessage(`สวัสดีค่ะ ${STATE.username}! 👋 ฉันคือที่ปรึกษาการเรียนจาก StudyBuddy<br><br>ฉันจะช่วยวิเคราะห์จุดอ่อนและแนะนำแหล่งเรียนรู้ให้คุณนะคะ 💡`, true);

    if (weakest) {
      let msg = `📊 <strong>จากผลเกรดของคุณ:</strong><br>วิชาที่ได้คะแนนน้อยที่สุดคือ <strong>"${weakest.name}"</strong> (เกรดเฉลี่ย ${weakest.avg.toFixed(2)})<br>แนะนำให้เน้นทบทวนวิชานี้เพิ่มเติมค่ะ`;
      msg += makeLinksHTML(weakest.name);
      addChatMessage(msg, true);
    }

    if (weakestTest) {
      let msg = `📝 <strong>จากผลสอบย่อย:</strong><br>วิชาที่ได้คะแนนน้อยที่สุดคือ <strong>"${weakestTest.name}"</strong> (คะแนนเฉลี่ย ${weakestTest.avg}%)<br>ลองทำข้อสอบเพิ่มเติมและทบทวนเนื้อหาที่ผิดนะคะ`;
      msg += makeLinksHTML(weakestTest.name);
      addChatMessage(msg, true);
    }

    if (!weakest && !weakestTest) {
      addChatMessage('📌 ยังไม่มีข้อมูลเกรดหรือคะแนนสอบ ลองไปกรอกเกรดที่หน้า "คำนวณเกรด" หรือทำข้อสอบที่หน้า "คลังข้อสอบ" ก่อนนะคะ แล้วกลับมาที่นี่ ฉันจะช่วยวิเคราะห์ให้!', true);
    }

    addChatMessage('💬 พิมพ์บอกฉันได้เลยว่าคุณอ่อนวิชาอะไร หรืออยากได้คำแนะนำเรื่องไหน เช่น <em>"ฉันอ่อนวิชาคณิต เรื่องสมการ"</em>', true);
  }

  function checkDailyQuota() {
    const today = new Date().toDateString();
    if (STATE.advisorUsage.date !== today) {
      STATE.advisorUsage = { date: today, count: 0 };
      save('advisorUsage', STATE.advisorUsage);
    }
  }

  function updateAdvisorView() {
    // Update quota display
    checkDailyQuota();
    const quotaCountEl = $('#quotaCount');
    if (quotaCountEl) {
      if (STATE.isPremium) {
        quotaCountEl.textContent = 'ไม่จำกัด (Premium)';
        quotaCountEl.style.color = 'var(--success)';
      } else {
        quotaCountEl.textContent = `${3 - STATE.advisorUsage.count} / 3`;
        quotaCountEl.style.color = (3 - STATE.advisorUsage.count === 0) ? 'var(--danger)' : 'var(--text-secondary)';
      }
    }

    // Update premium badge visibility
    const premiumBadge = $('#premiumBadge');
    if (premiumBadge) {
      premiumBadge.style.display = STATE.isPremium ? 'block' : 'none';
    }

    // Toggle chat lock overlay
    if (STATE.isLoggedIn) {
      $('#advisorLockedOverlay').style.display = 'none';
      $('#advisorInputArea').style.display = 'flex';
      $('#logoutBtn').style.display = 'block';
    } else {
      $('#advisorLockedOverlay').style.display = 'flex';
      $('#advisorInputArea').style.display = 'none';
      $('#logoutBtn').style.display = 'none';
    }
  }

  function updateLoginView() {
    if (STATE.isLoggedIn) {
      $('#loginAuthForm').style.display = 'none';
      $('#loginUserInfoForm').style.display = 'block';
      $('#loginUserEmail').textContent = STATE.userEmail;
      
      const premiumText = $('#loginPremiumStatusText');
      const premiumBtn = $('#loginSubPremiumBtn');
      if (STATE.isPremium) {
        premiumText.textContent = 'สถานะสมาชิก: Premium (ไม่จำกัด)';
        premiumText.style.color = 'var(--success)';
        if (premiumBtn) premiumBtn.style.display = 'none';
      } else {
        premiumText.textContent = 'สถานะสมาชิก: ทั่วไป (ฟรี)';
        premiumText.style.color = 'var(--text-primary)';
        if (premiumBtn) premiumBtn.style.display = 'block';
      }
    } else {
      $('#loginAuthForm').style.display = 'block';
      $('#loginUserInfoForm').style.display = 'none';
      
      // Clear inputs
      $('#authEmail').value = '';
      $('#authPassword').value = '';
    }
  }

  function handleLogin() {
    const email = $('#authEmail').value.trim();
    const password = $('#authPassword').value.trim();

    if (!email) { showToast('⚠️ กรุณากรอกอีเมล'); return; }
    if (!password || password.length < 6) { showToast('⚠️ รหัสผ่านต้องมีความยาวอย่างน้อย 6 ตัวอักษร'); return; }
    
    // Simple email validation pattern
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailPattern.test(email)) { showToast('⚠️ รูปแบบอีเมลไม่ถูกต้อง'); return; }

    STATE.isLoggedIn = true;
    STATE.userEmail = email;
    
    save('isLoggedIn', true);
    save('userEmail', email);

    // Load partitioned states
    loadUserData();
    
    // Re-render pages with new user's partitioned data
    renderGPA();
    renderPlanner();
    renderTimerStats();
    
    updateAdvisorView();
    updateLoginView();
    showToast('🔑 เข้าสู่ระบบสำเร็จ!');

    if ($('#chatMessages').children.length === 0) {
      initAdvisor();
    }
    
    // Auto redirect to advisor page
    navigateTo('advisor');
  }

  function handleLogout() {
    STATE.isLoggedIn = false;
    STATE.userEmail = '';
    
    save('isLoggedIn', false);
    save('userEmail', '');
    
    // Clear partitioned data
    loadUserData();
    
    // Re-render views as blank/default
    renderGPA();
    renderPlanner();
    renderTimerStats();
    
    // Clear advisor messages
    $('#chatMessages').innerHTML = '';
    
    updateAdvisorView();
    updateLoginView();
    showToast('🚪 ออกจากระบบแล้ว');
  }

  function handleChatInput(text) {
    if (!text.trim()) return;

    // Check quota
    if (!STATE.isPremium) {
      checkDailyQuota();
      if (STATE.advisorUsage.count >= 3) {
        addChatMessage(text, false);
        addChatMessage(`⚠️ ขออภัยค่ะ โควต้าถามคำถามฟรี 3 ข้อต่อวันของคุณหมดแล้ว 💡<br><br>หากต้องการถามคำถามกับ AI ได้อย่างไม่จำกัด แนะนำสมัครสมาชิก <strong>Premium</strong> เพียง 99 บาท/เดือน เท่านั้นค่ะ!<br><br><button class="btn btn-primary" id="chatSubBtn">⭐ สมัครสมาชิก Premium 99 บ./เดือน</button>`, true);
        
        // Bind subscribe button in chat
        setTimeout(() => {
          const btn = $('#chatSubBtn');
          if (btn) {
            btn.addEventListener('click', () => {
              $('#paymentModal').classList.add('show');
            });
          }
        }, 50);
        return;
      }
    }

    addChatMessage(text, false);

    // Increment count if not premium
    if (!STATE.isPremium) {
      STATE.advisorUsage.count++;
      save('advisorUsage', STATE.advisorUsage);
      updateAdvisorView();
    }

    const subject = findSubjectFromText(text);

    if (subject) {
      const topicResult = findTopicAdvice(subject, text);
      let reply = `📚 <strong>วิชา${subject}</strong><br>`;
      if (topicResult && topicResult.topic) {
        reply += `เรื่อง "${topicResult.topic}": ${topicResult.advice}`;
      } else if (topicResult) {
        reply += topicResult.advice;
      }
      reply += makeLinksHTML(subject);
      addChatMessage(reply, true);
    } else if (text.includes('สวัสดี') || text.includes('หวัดดี') || text.includes('hi') || text.includes('hello')) {
      addChatMessage(`สวัสดีค่ะ ${STATE.username}! 😊 มีอะไรให้ช่วยไหมคะ? พิมพ์บอกว่าอ่อนวิชาไหนหรืออยากได้คำแนะนำเรื่องอะไรได้เลยค่ะ`, true);
    } else if (text.includes('ขอบคุณ') || text.includes('ขอบใจ') || text.includes('thank')) {
      addChatMessage(`ยินดีค่ะ ${STATE.username}! 😄 สู้ๆ นะคะ ถ้ามีอะไรถามเพิ่มได้ตลอดเลย`, true);
    } else if (text.includes('วิชา') || text.includes('เรียน') || text.includes('อ่อน') || text.includes('ไม่เข้าใจ') || text.includes('ยาก')) {
      addChatMessage(`ฉันเข้าใจค่ะ 😊 ลองบอกชื่อวิชาที่เจาะจงได้ไหมคะ? เช่น:<br>• คณิตศาสตร์<br>• วิทยาศาสตร์<br>• ภาษาอังกฤษ<br>• ภาษาไทย<br>• สังคมศึกษา<br><br>แล้วฉันจะแนะนำแหล่งเรียนรู้ที่เหมาะกับคุณค่ะ!`, true);
    } else if (text.includes('เกรด') || text.includes('gpa') || text.includes('ผลการเรียน')) {
      const { weakest } = analyzeWeakSubjects();
      if (weakest) {
        let msg = `📊 จากเกรดของคุณ วิชาที่ต้องปรับปรุงมากที่สุดคือ <strong>"${weakest.name}"</strong> (เกรดเฉลี่ย ${weakest.avg.toFixed(2)})`;
        msg += makeLinksHTML(weakest.name);
        addChatMessage(msg, true);
      } else {
        addChatMessage('📌 ยังไม่มีข้อมูลเกรด ลองไปกรอกที่หน้า "คำนวณเกรด" ก่อนนะคะ', true);
      }
    } else if (text.includes('ข้อสอบ') || text.includes('คะแนน') || text.includes('สอบ')) {
      const { weakestTest } = analyzeWeakSubjects();
      if (weakestTest) {
        let msg = `📝 จากผลสอบย่อย วิชาที่ได้คะแนนน้อยที่สุดคือ <strong>"${weakestTest.name}"</strong> (คะแนนเฉลี่ย ${weakestTest.avg}%)`;
        msg += makeLinksHTML(weakestTest.name);
        addChatMessage(msg, true);
      } else {
        addChatMessage('📌 ยังไม่มีผลสอบ ลองไปทำข้อสอบที่หน้า "คลังข้อสอบ" ก่อนนะคะ', true);
      }
    } else if (text.includes('แผน') || text.includes('ตาราง') || text.includes('วันหยุด')) {
      addChatMessage('📅 ลองไปวางแผนที่หน้า "ตารางเรียนวันหยุด" ได้เลยค่ะ แนะนำให้ใช้เทคนิค Pomodoro (เรียน 25 นาที พัก 5 นาที) เพื่อประสิทธิภาพสูงสุด!', true);
    } else if (text.includes('จับเวลา') || text.includes('timer') || text.includes('pomodoro')) {
      addChatMessage('⏱️ ลองใช้ Pomodoro Timer ที่หน้า "จับเวลา" ได้เลยค่ะ! เรียน 25 นาที พัก 5 นาที จะช่วยให้สมาธดีขึ้นมากเลยค่ะ 🍅', true);
    } else {
      addChatMessage(`🤔 ขอโทษนะคะ ฉันไม่ค่อยเข้าใจ ลองถามใหม่ได้ไหมคะ?<br><br>เช่น:<br>• "ฉันอ่อนวิชาคณิตศาสตร์ เรื่องสมการ"<br>• "ขอคำแนะนำวิชาอังกฤษ"<br>• "ดูผลเกรดของฉัน"<br>• "ดูผลสอบ"`, true);
    }
  }

  function setupAdvisor() {
    // Bind login and logout buttons
    $('#authLoginBtn').addEventListener('click', handleLogin);
    $('#authLogoutBtn').addEventListener('click', handleLogout);
    $('#logoutBtn').addEventListener('click', handleLogout);

    // Bind advisor page locked triggers
    $('#goToLoginBtn').addEventListener('click', () => navigateTo('login'));
    $('#advisorSubPremiumBtn').addEventListener('click', () => {
      $('#paymentModal').classList.add('show');
    });
    
    // Bind login page premium trigger
    const loginSubPremiumBtn = $('#loginSubPremiumBtn');
    if (loginSubPremiumBtn) {
      loginSubPremiumBtn.addEventListener('click', () => {
        $('#paymentModal').classList.add('show');
      });
    }

    // Bind chat enter key to login
    $('#authEmail').addEventListener('keypress', (e) => {
      if (e.key === 'Enter') $('#authPassword').focus();
    });
    $('#authPassword').addEventListener('keypress', (e) => {
      if (e.key === 'Enter') handleLogin();
    });

    $('#chatSendBtn').addEventListener('click', () => {
      const text = $('#chatInput').value.trim();
      if (text) {
        handleChatInput(text);
        $('#chatInput').value = '';
      }
    });

    $('#chatInput').addEventListener('keypress', (e) => {
      if (e.key === 'Enter') {
        const text = $('#chatInput').value.trim();
        if (text) {
          handleChatInput(text);
          $('#chatInput').value = '';
        }
      }
    });

    setupPayment();
  }

  function setupPayment() {
    // Payment method selector
    $('#methodQRBtn').addEventListener('click', () => {
      $('#methodQRBtn').classList.add('active');
      $('#methodQRBtn').style.borderColor = 'var(--primary)';
      $('#methodQRBtn').style.background = '#fff';
      
      $('#methodTrueMoneyBtn').classList.remove('active');
      $('#methodTrueMoneyBtn').style.borderColor = 'var(--border-color)';
      $('#methodTrueMoneyBtn').style.background = 'rgba(255,255,255,0.5)';
      
      $('#paymentQRSection').style.display = 'block';
      $('#paymentTrueMoneySection').style.display = 'none';
    });

    $('#methodTrueMoneyBtn').addEventListener('click', () => {
      $('#methodTrueMoneyBtn').classList.add('active');
      $('#methodTrueMoneyBtn').style.borderColor = 'var(--primary)';
      $('#methodTrueMoneyBtn').style.background = '#fff';
      
      $('#methodQRBtn').classList.remove('active');
      $('#methodQRBtn').style.borderColor = 'var(--border-color)';
      $('#methodQRBtn').style.background = 'rgba(255,255,255,0.5)';
      
      $('#paymentQRSection').style.display = 'none';
      $('#paymentTrueMoneySection').style.display = 'block';
    });

    // Close buttons
    $('#closePaymentModal').addEventListener('click', () => {
      $('#paymentModal').classList.remove('show');
    });

    $('#paymentModal').addEventListener('click', (e) => {
      if (e.target === $('#paymentModal')) {
        $('#paymentModal').classList.remove('show');
      }
    });

    // Confirm Payment
    $('#confirmPaymentBtn').addEventListener('click', () => {
      // If TrueMoney selected, validate phone
      if ($('#methodTrueMoneyBtn').classList.contains('active')) {
        const phone = $('#truemoneyPhone').value.trim();
        if (!phone || phone.length < 10 || !/^\d+$/.test(phone)) {
          showToast('⚠️ กรุณากรอกเบอร์โทรศัพท์ TrueMoney 10 หลักให้ถูกต้อง');
          return;
        }
      }

      // Upgrade to premium
      STATE.isPremium = true;
      save('isPremium', true);
      
      $('#paymentModal').classList.remove('show');
      updateAdvisorView();
      showToast('🎉 สมัครสมาชิก Premium สำเร็จ! ขอบคุณสำหรับการสนับสนุน');
      
      // Send a system message in advisor chat congratulating them
      addChatMessage('⭐ <strong>ยินดีด้วยค่ะ! บัญชีของคุณได้รับการอัปเกรดเป็น Premium แล้ว</strong><br>ขณะนี้คุณสามารถพูดคุยกับที่ปรึกษา AI ได้ไม่จำกัด และเพลิดเพลินกับสิทธิพิเศษอื่นๆ ได้ทันทีค่ะ!', true);
    });
  }

  // ============================================================
  // FEATURE 3: Weekend Study Planner
  // ============================================================
  function setupPlanner() {
    $('#addTaskBtn').addEventListener('click', () => {
      // Reset form
      $('#taskDay').value = 'saturday';
      $('#taskName').value = '';
      $('#taskTimeStart').value = '';
      $('#taskTimeEnd').value = '';
      $('#taskNote').value = '';
      $('#taskModal').classList.add('show');
    });

    $('#closeTaskModal').addEventListener('click', () => $('#taskModal').classList.remove('show'));
    $('#taskModal').addEventListener('click', (e) => {
      if (e.target === $('#taskModal')) $('#taskModal').classList.remove('show');
    });

    $('#saveTaskBtn').addEventListener('click', () => {
      const day = $('#taskDay').value;
      const name = $('#taskName').value.trim();
      const timeStart = $('#taskTimeStart').value;
      const timeEnd = $('#taskTimeEnd').value;
      const note = $('#taskNote').value.trim();

      if (!name) { showToast('⚠️ กรุณากรอกชื่อภารกิจ'); return; }

      STATE.tasks.push({
        id: Date.now(),
        day,
        name,
        timeStart,
        timeEnd,
        note,
        done: false,
      });
      save('tasks', STATE.tasks);
      renderPlanner();
      $('#taskModal').classList.remove('show');
      showToast('✅ เพิ่มภารกิจแล้ว');
    });

    renderPlanner();
  }

  function renderPlanner() {
    const satTasks = STATE.tasks.filter(t => t.day === 'saturday');
    const sunTasks = STATE.tasks.filter(t => t.day === 'sunday');

    renderTaskList('#saturdayTasks', satTasks);
    renderTaskList('#sundayTasks', sunTasks);

    // Progress
    const total = STATE.tasks.length;
    const done = STATE.tasks.filter(t => t.done).length;
    const pct = total > 0 ? (done / total * 100) : 0;
    $('#plannerProgressFill').style.width = pct + '%';
    $('#plannerProgressText').textContent = `${done} / ${total} เสร็จสิ้น`;
  }

  function renderTaskList(container, tasks) {
    const el = $(container);
    if (tasks.length === 0) {
      el.innerHTML = `<div class="empty-state"><div class="empty-state-icon">📭</div><p class="empty-state-text">ยังไม่มีภารกิจ</p></div>`;
      return;
    }

    el.innerHTML = tasks.map(t => {
      const timeStr = t.timeStart && t.timeEnd ? `🕐 ${t.timeStart} - ${t.timeEnd}` : '';
      return `<div class="task-item ${t.done ? 'done' : ''}">
        <div class="task-checkbox ${t.done ? 'checked' : ''}" data-task-id="${t.id}">${t.done ? '✓' : ''}</div>
        <div class="task-info">
          <div class="task-info-name">${t.name}</div>
          ${timeStr ? `<div class="task-info-time">${timeStr}</div>` : ''}
          ${t.note ? `<div class="task-info-note">${t.note}</div>` : ''}
        </div>
        <button class="task-delete" data-task-id="${t.id}" title="ลบ">🗑️</button>
      </div>`;
    }).join('');

    // Bind events
    el.querySelectorAll('.task-checkbox').forEach(cb => {
      cb.addEventListener('click', () => {
        const id = parseInt(cb.dataset.taskId);
        const task = STATE.tasks.find(t => t.id === id);
        if (task) {
          task.done = !task.done;
          save('tasks', STATE.tasks);
          renderPlanner();
        }
      });
    });

    el.querySelectorAll('.task-delete').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = parseInt(btn.dataset.taskId);
        STATE.tasks = STATE.tasks.filter(t => t.id !== id);
        save('tasks', STATE.tasks);
        renderPlanner();
        showToast('🗑️ ลบภารกิจแล้ว');
      });
    });
  }

  // ============================================================
  // FEATURE 4: Practice Test Repository
  // ============================================================
  let currentLevel = null;
  let currentSubject = null;
  let currentSubcategory = null;
  let currentTest = null;
  let currentQuestionIndex = 0;
  let userAnswers = {};
  let examTimerInterval = null;
  let examTimeLeft = 0;
  let examTotalTime = 0;

  function renderSubcategories() {
    const levelData = QUIZ_DATA[currentLevel];
    if (!levelData) return;

    $('#selectedLevelTitle').textContent = `วิชาและสาขาย่อย: ${levelData.name}`;
    const container = $('#subjectSubcatContainer');
    let html = '';

    for (const [subjKey, subjData] of Object.entries(levelData.subjects)) {
      html += `
        <div class="subject-group-card glass-card">
          <div class="subject-group-header">
            <span class="subject-group-icon">${subjData.icon}</span>
            <span class="subject-group-name">${subjData.name}</span>
          </div>
          <div class="subcat-list">
      `;

      for (const [subcatKey, subcatData] of Object.entries(subjData.subcategories)) {
        html += `
          <button class="subcat-btn" data-subj="${subjKey}" data-subcat="${subcatKey}">
            <span class="subcat-name">${subcatData.name}</span>
            <span class="subcat-badge">⏱️ ${subcatData.timeMinutes} นาที | ${subcatData.questions.length} ข้อ</span>
          </button>
        `;
      }

      html += `
          </div>
        </div>
      `;
    }

    container.innerHTML = html;

    // Bind subcategory button clicks
    container.querySelectorAll('.subcat-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const subject = btn.dataset.subj;
        const subcat = btn.dataset.subcat;
        startTest(subject, subcat);
      });
    });
  }

  function setupTest() {
    // Level selection clicks
    $$('.level-card').forEach(card => {
      card.addEventListener('click', () => {
        currentLevel = card.dataset.level;
        renderSubcategories();
        $('#levelSelection').style.display = 'none';
        $('#subcatSelection').style.display = '';
      });
    });

    $('#backToLevelsBtn').addEventListener('click', () => {
      $('#levelSelection').style.display = '';
      $('#subcatSelection').style.display = 'none';
    });

    $('#prevQuestionBtn').addEventListener('click', () => {
      if (currentQuestionIndex > 0) {
        currentQuestionIndex--;
        renderQuestion();
      }
    });

    $('#nextQuestionBtn').addEventListener('click', () => {
      if (currentTest && currentQuestionIndex < currentTest.questions.length - 1) {
        currentQuestionIndex++;
        renderQuestion();
      }
    });

    $('#submitTestBtn').addEventListener('click', submitTest);
    $('#backToTestsBtn').addEventListener('click', () => {
      $('#testSelection').style.display = '';
      $('#levelSelection').style.display = '';
      $('#subcatSelection').style.display = 'none';
      $('#testResults').style.display = 'none';
      stopExamTimer();
    });
  }

  function startTest(subject, subcat) {
    currentSubject = subject;
    currentSubcategory = subcat;

    const levelData = QUIZ_DATA[currentLevel];
    if (!levelData) return;
    const subjData = levelData.subjects[subject];
    if (!subjData) return;
    currentTest = subjData.subcategories[subcat];
    if (!currentTest) return;

    currentQuestionIndex = 0;
    userAnswers = {};
    examTotalTime = currentTest.timeMinutes * 60;
    examTimeLeft = examTotalTime;

    $('#testSelection').style.display = 'none';
    $('#testResults').style.display = 'none';
    $('#testArea').style.display = '';

    $('#testSubjectLabel').textContent = subjData.icon + ' ' + subjData.name + ' - ' + currentTest.name;
    renderQuestion();
    startExamTimer();
  }

  function renderQuestion() {
    if (!currentTest) return;
    const q = currentTest.questions[currentQuestionIndex];
    const total = currentTest.questions.length;

    $('#testQuestionCounter').textContent = `ข้อ ${currentQuestionIndex + 1} / ${total}`;
    $('#testProgressFill').style.width = ((currentQuestionIndex + 1) / total * 100) + '%';
    $('#questionText').textContent = `${currentQuestionIndex + 1}. ${q.question}`;

    const labels = ['ก', 'ข', 'ค', 'ง'];
    $('#optionsList').innerHTML = q.options.map((opt, i) => {
      const selected = userAnswers[q.id] === i ? 'selected' : '';
      return `<button class="option-btn ${selected}" data-idx="${i}">
        <span class="option-label">${labels[i]}</span>
        <span>${opt}</span>
      </button>`;
    }).join('');

    // Bind option clicks
    $$('.option-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        userAnswers[q.id] = parseInt(btn.dataset.idx);
        renderQuestion();
      });
    });

    // Show/hide nav buttons
    $('#prevQuestionBtn').style.display = currentQuestionIndex === 0 ? 'none' : '';
    const isLast = currentQuestionIndex === total - 1;
    $('#nextQuestionBtn').style.display = isLast ? 'none' : '';
    $('#submitTestBtn').style.display = isLast ? '' : 'none';
  }

  function startExamTimer() {
    stopExamTimer();
    updateExamTimerDisplay();
    examTimerInterval = setInterval(() => {
      examTimeLeft--;
      updateExamTimerDisplay();
      if (examTimeLeft <= 0) {
        stopExamTimer();
        showToast('⏰ หมดเวลา! ระบบส่งคำตอบอัตโนมัติ');
        submitTest();
      }
    }, 1000);
  }

  function stopExamTimer() {
    if (examTimerInterval) {
      clearInterval(examTimerInterval);
      examTimerInterval = null;
    }
  }

  function updateExamTimerDisplay() {
    const min = Math.floor(examTimeLeft / 60);
    const sec = examTimeLeft % 60;
    const text = `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
    $('#examTimerText').textContent = text;

    const pct = (examTimeLeft / examTotalTime) * 100;
    $('#examTimerFill').style.width = pct + '%';

    if (examTimeLeft <= 60) {
      $('#examTimerText').classList.add('warning');
      $('#examTimerFill').classList.add('low');
    } else {
      $('#examTimerText').classList.remove('warning');
      $('#examTimerFill').classList.remove('low');
    }
  }

  function submitTest() {
    stopExamTimer();
    if (!currentTest) return;

    let correct = 0;
    const results = currentTest.questions.map(q => {
      const userAns = userAnswers[q.id];
      const isCorrect = userAns === q.correct;
      if (isCorrect) correct++;
      return { ...q, userAns, isCorrect };
    });

    const total = currentTest.questions.length;
    const percent = Math.round((correct / total) * 100);

    // Save score
    const levelObj = QUIZ_DATA[currentLevel];
    const subjectObj = levelObj ? levelObj.subjects[currentSubject] : null;
    const subjectName = subjectObj ? subjectObj.name : "ทั่วไป";

    STATE.testScores.push({
      level: currentLevel,
      levelName: levelObj ? levelObj.name : "",
      subject: currentSubject,
      subjectName: subjectName,
      subcategory: currentSubcategory,
      subcategoryName: currentTest.name,
      score: correct,
      total,
      percent,
      date: new Date().toISOString()
    });
    save('testScores', STATE.testScores);

    // Show results
    $('#testArea').style.display = 'none';
    $('#testResults').style.display = '';

    $('#scoreValue').textContent = correct;
    $('#scoreTotal').textContent = `/ ${total}`;
    $('#scorePercent').textContent = `${percent}%`;

    const labels = ['ก', 'ข', 'ค', 'ง'];
    $('#resultsList').innerHTML = results.map((r, i) => {
      const cls = r.isCorrect ? 'correct' : 'wrong';
      const icon = r.isCorrect ? '✅' : '❌';
      const userAnsText = r.userAns !== undefined ? `${labels[r.userAns]}. ${r.options[r.userAns]}` : '(ไม่ได้ตอบ)';
      const correctText = `${labels[r.correct]}. ${r.options[r.correct]}`;
      return `<div class="result-item ${cls}">
        <div class="result-question">${icon} ข้อ ${i + 1}: ${r.question}</div>
        <div class="result-answer">คำตอบของคุณ: ${userAnsText}</div>
        ${!r.isCorrect ? `<div class="result-answer" style="color:var(--success)">เฉลย: ${correctText}</div>` : ''}
        <div class="result-explanation">💡 ${r.explanation}</div>
      </div>`;
    }).join('');
  }

  // ============================================================
  // FEATURE 5: Study Timer (Pomodoro + Stopwatch)
  // ============================================================
  let timerMode = 'pomodoro'; // 'pomodoro' | 'stopwatch'
  let timerState = 'idle'; // 'idle' | 'running' | 'paused'
  let timerSeconds = 25 * 60;
  let timerInterval = null;
  let timerIsBreak = false;
  let stopwatchSeconds = 0;
  const POMODORO_WORK = 25 * 60;
  const POMODORO_BREAK = 5 * 60;
  const CIRCUMFERENCE = 2 * Math.PI * 90; // 565.48

  function setupTimer() {
    $('#pomodoroModeBtn').addEventListener('click', () => {
      timerMode = 'pomodoro';
      resetTimer();
      $('#pomodoroModeBtn').classList.add('active');
      $('#stopwatchModeBtn').classList.remove('active');
    });

    $('#stopwatchModeBtn').addEventListener('click', () => {
      timerMode = 'stopwatch';
      resetTimer();
      $('#stopwatchModeBtn').classList.add('active');
      $('#pomodoroModeBtn').classList.remove('active');
    });

    $('#timerStartBtn').addEventListener('click', startTimer);
    $('#timerPauseBtn').addEventListener('click', pauseTimer);
    $('#timerResetBtn').addEventListener('click', resetTimer);

    updateTimerDisplay();
    renderTimerStats();
  }

  function startTimer() {
    if (timerState === 'running') return;
    timerState = 'running';
    $('#timerStartBtn').style.display = 'none';
    $('#timerPauseBtn').style.display = '';

    timerInterval = setInterval(() => {
      if (timerMode === 'pomodoro') {
        timerSeconds--;
        if (timerSeconds <= 0) {
          if (!timerIsBreak) {
            // Work done, start break
            recordSession(POMODORO_WORK);
            STATE.timerStats.pomodoroCount++;
            save('timerStats', STATE.timerStats);
            timerIsBreak = true;
            timerSeconds = POMODORO_BREAK;
            showToast('🎉 Pomodoro เสร็จ! พักผ่อน 5 นาที');
            $('#timerLabel').textContent = 'พัก';
          } else {
            // Break done, back to work
            timerIsBreak = false;
            timerSeconds = POMODORO_WORK;
            showToast('💪 หมดเวลาพัก! เริ่มเรียนต่อ');
            $('#timerLabel').textContent = 'เรียน';
          }
          renderTimerStats();
        }
      } else {
        // Stopwatch
        stopwatchSeconds++;
        timerSeconds = stopwatchSeconds;
      }
      updateTimerDisplay();
    }, 1000);
  }

  function pauseTimer() {
    if (timerState !== 'running') return;
    timerState = 'paused';
    clearInterval(timerInterval);
    $('#timerStartBtn').style.display = '';
    $('#timerStartBtn').textContent = '▶ ต่อ';
    $('#timerPauseBtn').style.display = 'none';

    // If stopwatch mode, record session
    if (timerMode === 'stopwatch' && stopwatchSeconds > 0) {
      recordSession(stopwatchSeconds);
      renderTimerStats();
    }
  }

  function resetTimer() {
    timerState = 'idle';
    clearInterval(timerInterval);
    timerIsBreak = false;
    stopwatchSeconds = 0;

    if (timerMode === 'pomodoro') {
      timerSeconds = POMODORO_WORK;
      $('#timerLabel').textContent = 'เรียน';
    } else {
      timerSeconds = 0;
      $('#timerLabel').textContent = 'จับเวลา';
    }

    $('#timerStartBtn').style.display = '';
    $('#timerStartBtn').textContent = '▶ เริ่ม';
    $('#timerPauseBtn').style.display = 'none';
    updateTimerDisplay();
  }

  function updateTimerDisplay() {
    let displaySeconds;
    if (timerMode === 'pomodoro') {
      displaySeconds = timerSeconds;
    } else {
      displaySeconds = stopwatchSeconds;
    }

    const min = Math.floor(displaySeconds / 60);
    const sec = displaySeconds % 60;
    $('#timerTime').textContent = `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;

    // Update circular progress
    let progress;
    if (timerMode === 'pomodoro') {
      const total = timerIsBreak ? POMODORO_BREAK : POMODORO_WORK;
      progress = timerSeconds / total;
    } else {
      // For stopwatch, just animate
      progress = (stopwatchSeconds % 60) / 60;
    }
    const offset = CIRCUMFERENCE * (1 - progress);
    $('#timerProgressCircle').style.strokeDashoffset = offset;
  }

  function recordSession(seconds) {
    if (seconds < 5) return; // ignore very short sessions
    STATE.timerStats.sessions.push({
      date: new Date().toISOString(),
      seconds
    });
    save('timerStats', STATE.timerStats);
  }

  function renderTimerStats() {
    const now = new Date();
    const todayStr = now.toISOString().split('T')[0];
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    let todayMinutes = 0;
    let weekMinutes = 0;

    STATE.timerStats.sessions.forEach(s => {
      const d = new Date(s.date);
      const dateStr = d.toISOString().split('T')[0];
      if (dateStr === todayStr) todayMinutes += s.seconds / 60;
      if (d >= weekAgo) weekMinutes += s.seconds / 60;
    });

    $('#statToday').textContent = `${Math.round(todayMinutes)} นาที`;
    $('#statWeek').textContent = `${Math.round(weekMinutes)} นาที`;
    $('#statSessions').textContent = `${STATE.timerStats.pomodoroCount} รอบ`;
  }

  // ============================================================
  // INITIALIZATION
  // ============================================================
  function init() {
    loadUserData();
    applyTheme(STATE.theme);
    applyUsername(STATE.username);
    setupNavigation();
    setupGPA();
    setupAdvisor();
    setupPlanner();
    setupTest();
    setupTimer();
    updateAdvisorView();
    navigateTo('gpa');
  }

  // Wait for DOM
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
