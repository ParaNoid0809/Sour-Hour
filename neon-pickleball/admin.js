document.addEventListener('DOMContentLoaded', () => {

  // One-time migration to clear out old mock registrations from localStorage
  if (!localStorage.getItem('neon_v2_migration_clean')) {
    localStorage.removeItem('neon_bookings');
    localStorage.setItem('neon_v2_migration_clean', 'true');
  }

  // Initialize Firebase App & Firestore Database
  firebase.initializeApp(window.firebaseConfig);
  const db = firebase.firestore();

  /* ==========================================================================
     Configuration & Seed Data
     ========================================================================== */
  const ADMIN_CREDENTIALS = {
    username: 'dmit@12',
    password: 'admin2026'
  };

  const slotDefinitions = [
    { id: 'slot-1', time: '06:00 PM - 06:30 PM' },
    { id: 'slot-2', time: '06:30 PM - 07:00 PM' },
    { id: 'slot-3', time: '07:00 PM - 07:30 PM' },
    { id: 'slot-4', time: '07:30 PM - 08:00 PM' },
    { id: 'slot-5', time: '08:00 PM - 08:30 PM' },
    { id: 'slot-6', time: '08:30 PM - 09:00 PM' },
    { id: 'slot-7', time: '09:00 PM - 09:30 PM' },
    { id: 'slot-8', time: '09:30 PM - 10:00 PM' },
    { id: 'slot-9', time: '10:00 PM - 10:30 PM' }
  ];

  // Seed mock registrations removed for database connection prep

  /* ==========================================================================
     DOM Elements
     ========================================================================== */
  const loginSection = document.getElementById('login-section');
  const dashboardSection = document.getElementById('dashboard-section');
  const loginForm = document.getElementById('admin-login-form');
  const usernameInput = document.getElementById('username');
  const passwordInput = document.getElementById('password');
  const btnLogout = document.getElementById('btn-logout-action');
  const btnClearBookings = document.getElementById('btn-clear-bookings');

  // Stats Counters
  const statRevenue = document.getElementById('stat-revenue');
  const statSpotsBooked = document.getElementById('stat-spots-booked');
  const statSpotsRemaining = document.getElementById('stat-spots-remaining');

  // Slots and filter widgets
  const slotsStatusGrid = document.getElementById('admin-slots-status-grid');
  const filterPillsContainer = document.getElementById('filter-pills-container');
  const bookingsTableBody = document.getElementById('bookings-table-body');
  const adminSearchInput = document.getElementById('admin-search-input');

  // Image Preview Overlay Elements
  const ssOverlayModal = document.getElementById('ss-overlay-modal');
  const ssOverlayImg = document.getElementById('ss-overlay-img');

  // Ticket Preview Modal Elements (Coordinators)
  const adminTicketModal = document.getElementById('admin-ticket-modal');
  const adminBtnCloseTicket = document.getElementById('admin-btn-close-ticket');
  const adminBtnDownloadTicket = document.getElementById('admin-btn-download-ticket');
  const adminTicketPassId = document.getElementById('admin-ticket-pass-id');
  const adminTicketStatusBadge = document.getElementById('admin-ticket-status-badge');
  const adminTicketPlayerNames = document.getElementById('admin-ticket-player-names');
  const adminTicketRegType = document.getElementById('admin-ticket-reg-type');
  const adminTicketUtrCode = document.getElementById('admin-ticket-utr-code');
  const adminTicketSlotTime = document.getElementById('admin-ticket-slot-time');

  let activeFilterSlotId = 'all';
  let searchQuery = '';
  let latestBookings = [];

  /* ==========================================================================
     Authentication Flow Checks
     ========================================================================== */
  function checkAuth() {
    const isLoggedIn = sessionStorage.getItem('neon_admin_logged_in') === 'true';
    if (isLoggedIn) {
      loginSection.style.display = 'none';
      dashboardSection.style.display = 'block';
      initDashboard();
    } else {
      loginSection.style.display = 'flex';
      dashboardSection.style.display = 'none';
    }
  }

  loginForm.addEventListener('submit', (e) => {
    e.preventDefault();
    
    const username = usernameInput.value.trim();
    const password = passwordInput.value.trim();
    
    let isValid = true;

    // Reset validations
    usernameInput.classList.remove('error-input');
    passwordInput.classList.remove('error-input');
    document.getElementById('username-error').style.display = 'none';
    document.getElementById('password-error').style.display = 'none';

    if (username === '') {
      usernameInput.classList.add('error-input');
      document.getElementById('username-error').style.display = 'block';
      isValid = false;
    }

    if (password === '') {
      passwordInput.classList.add('error-input');
      document.getElementById('password-error').style.display = 'block';
      isValid = false;
    }

    if (!isValid) return;

    // Verify credentials
    if (username === ADMIN_CREDENTIALS.username && password === ADMIN_CREDENTIALS.password) {
      sessionStorage.setItem('neon_admin_logged_in', 'true');
      checkAuth();
    } else {
      alert('Invalid username or password. Please try again.');
      passwordInput.value = '';
      passwordInput.classList.add('error-input');
    }
  });

  let bookingsUnsubscribe = null;

  btnLogout.addEventListener('click', () => {
    sessionStorage.removeItem('neon_admin_logged_in');
    if (bookingsUnsubscribe) {
      bookingsUnsubscribe();
      bookingsUnsubscribe = null;
    }
    checkAuth();
  });

  if (btnClearBookings) {
    btnClearBookings.addEventListener('click', () => {
      if (confirm('Are you sure you want to clear all registrations? This cannot be undone.')) {
        db.collection('bookings').get().then(snapshot => {
          const batch = db.batch();
          snapshot.forEach(doc => {
            batch.delete(doc.ref);
          });
          return batch.commit();
        }).then(() => {
          alert('All registrations have been cleared.');
        }).catch(err => {
          console.error("Error clearing bookings: ", err);
          alert("Failed to clear bookings.");
        });
      }
    });
  }

  /* ==========================================================================
     Dashboard Operations & Calculations
     ========================================================================== */
  function initDashboard() {
    if (bookingsUnsubscribe) {
      bookingsUnsubscribe();
    }

    bookingsUnsubscribe = db.collection('bookings').onSnapshot(snapshot => {
      latestBookings = [];
      snapshot.forEach(doc => {
        latestBookings.push(doc.data());
      });

      // 1. Calculate General Stats
      calculateStats(latestBookings);

      // 2. Render Slots status overview cards
      renderSlotsStatus(latestBookings);

      // 3. Render Filter Pills
      renderFilterPills();

      // 4. Render Bookings Table
      renderBookingsTable(latestBookings);
    }, error => {
      console.error("Firestore admin sync error: ", error);
    });
  }

  function calculateStats(bookings) {
    // Approved court bookings revenue calculation
    const approvedBookings = bookings.filter(b => b.status === 'Approved');
    const revenueVal = approvedBookings.reduce((sum, b) => sum + (b.totalFee || 0), 0);
    
    // Total courts booked include Approved & Pending bookings (exclude Rejected)
    let totalCourtsBooked = 0;
    const slotStats = {};
    slotDefinitions.forEach(def => {
      slotStats[def.id] = { quadCount: 0, soloPlayersCount: 0 };
    });

    bookings.forEach(b => {
      if (b.status !== 'Rejected') {
        const stats = slotStats[b.slotId];
        if (stats) {
          if (b.bookingType === 'solo') {
            stats.soloPlayersCount += b.playerCount || 1;
          } else {
            stats.quadCount += 1;
          }
        }
      }
    });

    slotDefinitions.forEach(def => {
      const stats = slotStats[def.id];
      if (stats) {
        totalCourtsBooked += stats.quadCount + Math.ceil(stats.soloPlayersCount / 4);
      }
    });

    const bookedCount = totalCourtsBooked;
    const remainingCount = Math.max(0, 27 - bookedCount); // 9 slots * 3 courts = 27 limit

    statRevenue.textContent = `₹${revenueVal.toLocaleString('en-IN')}`;
    statSpotsBooked.textContent = `${bookedCount}/27`;
    statSpotsRemaining.textContent = remainingCount;
    
    if (remainingCount <= 5) {
      statSpotsRemaining.classList.add('danger');
    } else {
      statSpotsRemaining.classList.remove('danger');
    }
  }

  function renderSlotsStatus(bookings) {
    slotsStatusGrid.innerHTML = '';
    
    slotDefinitions.forEach(def => {
      // Calculate court count currently taken (Approved + Pending)
      const slotBookings = bookings.filter(b => b.slotId === def.id && b.status !== 'Rejected');
      let quadCount = 0;
      let soloPlayersCount = 0;
      slotBookings.forEach(b => {
        if (b.bookingType === 'solo') {
          soloPlayersCount += b.playerCount || 1;
        } else {
          quadCount += 1;
        }
      });
      const bookedCount = quadCount + Math.ceil(soloPlayersCount / 4);
      
      const pill = document.createElement('div');
      const isFull = bookedCount >= 3;
      pill.className = `admin-slot-pill ${isFull ? 'full' : 'open'}`;
      
      pill.innerHTML = `
        <span class="admin-slot-time">${def.time.split(' - ')[0]}</span>
        <span class="admin-slot-val">${bookedCount}/3</span>
      `;
      
      slotsStatusGrid.appendChild(pill);
    });
  }

  function renderFilterPills() {
    // Generate pills list dynamically based on definitions to keep code DRY,
    // but preserve the 'All Slots' pill.
    const container = filterPillsContainer;
    // Clear dynamic pills (keep first element which is 'All Slots')
    const allBtn = container.querySelector('[data-slot="all"]');
    container.innerHTML = '';
    container.appendChild(allBtn);

    slotDefinitions.forEach(def => {
      const btn = document.createElement('button');
      btn.className = `filter-pill ${activeFilterSlotId === def.id ? 'active' : ''}`;
      btn.dataset.slot = def.id;
      // Show short time prefix
      btn.textContent = def.time.split(' - ')[0];
      
      btn.addEventListener('click', () => {
        container.querySelectorAll('.filter-pill').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        activeFilterSlotId = def.id;
        renderBookingsTable(latestBookings);
      });
      
      container.appendChild(btn);
    });

    // Handle click on the 'All Slots' button
    allBtn.addEventListener('click', () => {
      container.querySelectorAll('.filter-pill').forEach(b => b.classList.remove('active'));
      allBtn.classList.add('active');
      activeFilterSlotId = 'all';
      renderBookingsTable(latestBookings);
    });
  }

  function renderBookingsTable(bookings) {
    bookingsTableBody.innerHTML = '';

    // Apply Slot Filtering
    let filteredBookings = bookings;
    if (activeFilterSlotId !== 'all') {
      filteredBookings = bookings.filter(b => b.slotId === activeFilterSlotId);
    }

    // Apply Search Filtering
    if (searchQuery.trim() !== '') {
      const q = searchQuery.toLowerCase().trim();
      filteredBookings = filteredBookings.filter(b => {
        return (b.id && b.id.toLowerCase().includes(q)) ||
               (b.captainName && b.captainName.toLowerCase().includes(q)) ||
               (b.phone && b.phone.toLowerCase().includes(q)) ||
               (b.utrCode && b.utrCode.toLowerCase().includes(q)) ||
               (b.players && b.players.some(p => p.toLowerCase().includes(q)));
      });
    }

    // Sort by timestamp descending
    filteredBookings.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

    if (filteredBookings.length === 0) {
      const row = document.createElement('tr');
      row.innerHTML = `
        <td colspan="11">
          <div class="empty-table-placeholder">
            <svg class="empty-placeholder-icon" xmlns="http://www.w3.org/2000/svg" height="48" viewBox="0 -960 960 960" width="48" fill="currentColor"><path d="M480-120q-150 0-255-105T120-480q0-150 105-255T480-840q150 0 255 105t105 255q0 150-105 255T480-120Zm0-80q117 0 198.5-81.5T760-480q0-117-81.5-198.5T480-760q-117 0-198.5 81.5T200-480q0 117 81.5 198.5T480-200Zm0-130q17 0 28.5-11.5T520-370q0-17-11.5-28.5T480-410q-17 0-28.5 11.5T440-370q0 17 11.5 28.5T480-330Zm-40-160h80v-190h-80v190Z"/></svg>
            <span>No bookings found matching filter criteria</span>
          </div>
        </td>
      `;
      bookingsTableBody.appendChild(row);
      return;
    }

    filteredBookings.forEach(booking => {
      const row = document.createElement('tr');
      row.dataset.id = booking.id;

      // Status Badge
      let badgeClass = 'pending';
      if (booking.status === 'Approved') badgeClass = 'approved';
      if (booking.status === 'Rejected') badgeClass = 'rejected';
      
      const statusBadgeHtml = `
        <span class="action-badge ${badgeClass}">${booking.status}</span>
      `;

      // Actions Column
      let actionsHtml = '';
      if (booking.status === 'Pending Verification') {
        actionsHtml = `
          <div class="btn-action-group">
            <button type="button" class="btn-table-action btn-approve" data-id="${booking.id}">Verify</button>
            <button type="button" class="btn-table-action btn-reject" data-id="${booking.id}">Reject</button>
            <button type="button" class="btn-table-action btn-view-pass" style="background: rgba(0, 255, 255, 0.1); border: 1px solid rgba(0, 255, 255, 0.2); color: var(--color-accent);" data-view-id="${booking.id}">Ticket</button>
          </div>
        `;
      } else {
        actionsHtml = `
          <div class="btn-action-group">
            <button type="button" class="btn-table-action btn-reject" style="background: rgba(255,255,255,0.05); border: 1px solid var(--glass-border); color: var(--text-secondary);" data-reset-id="${booking.id}">
              Reset
            </button>
            <button type="button" class="btn-table-action btn-view-pass" style="background: rgba(0, 255, 255, 0.1); border: 1px solid rgba(0, 255, 255, 0.2); color: var(--color-accent);" data-view-id="${booking.id}">Ticket</button>
          </div>
        `;
      }

      // Check if screenshot is fallback string or actual upload
      const ssSrc = booking.screenshot || 'qr_code.png';

      // Type display
      const bookingTypeDisplay = booking.bookingType === 'solo' ? 'Individual' : 'Team';
      
      // Player count & list display
      const playerCount = booking.playerCount || booking.players.length;
      const playersListDisplay = booking.players.map((p, i) => `${i+1}. ${p}`).join('<br>');
      
      // Fee verification/audit
      const requiredFee = booking.bookingType === 'solo' ? playerCount * 650 : 2000;
      const totalFeeVal = booking.totalFee !== undefined ? booking.totalFee : requiredFee;
      
      const isUnderpaid = totalFeeVal < requiredFee;
      const feeClass = isUnderpaid ? 'underpaid-warning' : '';
      const feeDisplayHtml = isUnderpaid 
        ? `<span class="fee-warning-badge" style="color: var(--color-error); font-weight: 800;">₹${totalFeeVal} <span style="font-size: 0.65rem; display: block; color: var(--color-warning); font-weight: 500;">Min: ₹${requiredFee}</span></span>`
        : `₹${totalFeeVal}`;

      row.innerHTML = `
        <td style="font-weight: 700; color: var(--color-neon);" data-label="Pass ID">${booking.id}</td>
        <td style="font-weight: 700;" data-label="Captain">${booking.captainName}</td>
        <td data-label="Phone">${booking.phone}</td>
        <td data-label="Email">${booking.email}</td>
        <td data-label="Type">${bookingTypeDisplay}</td>
        <td class="players-list" data-label="Players">${playersListDisplay} (${playerCount})</td>
        <td class="slot-cell" data-label="Slot">${booking.slotTime}</td>
        <td data-label="Fee" class="${feeClass}">${feeDisplayHtml}</td>
        <td class="utr-cell" data-label="UTR Code">${booking.utrCode}</td>
        <td data-label="Receipt">
          <img src="${ssSrc}" alt="Payment Receipt" class="payment-thumbnail">
        </td>
        <td data-label="Status">${statusBadgeHtml}</td>
        <td data-label="Actions">${actionsHtml}</td>
      `;

      // Event listener for screenshot zoom modal
      const imgThumb = row.querySelector('.payment-thumbnail');
      imgThumb.addEventListener('click', () => {
        ssOverlayImg.src = ssSrc;
        ssOverlayModal.classList.add('active');
      });

      // Action buttons click listeners
      const btnVerify = row.querySelector('.btn-approve');
      const btnReject = row.querySelector('.btn-reject');
      const btnReset = row.querySelector('[data-reset-id]');
      const btnViewPass = row.querySelector('[data-view-id]');

      if (btnVerify) {
        btnVerify.addEventListener('click', () => updateBookingStatus(booking.id, 'Approved'));
      }
      if (btnReject) {
        btnReject.addEventListener('click', () => updateBookingStatus(booking.id, 'Rejected'));
      }
      if (btnReset) {
        btnReset.addEventListener('click', () => updateBookingStatus(booking.id, 'Pending Verification'));
      }
      if (btnViewPass) {
        btnViewPass.addEventListener('click', () => showTicketPreview(booking));
      }

      bookingsTableBody.appendChild(row);
    });
  }

  function updateBookingStatus(bookingId, status) {
    db.collection('bookings').doc(bookingId).update({
      status: status
    }).then(() => {
      if (status === 'Approved') {
        sendConfirmationEmail(bookingId);
      }
    }).catch(err => {
      console.error("Error updating status: ", err);
      alert("Failed to update status in database.");
    });
  }

  // Close Screenshot Zoom Overlay
  ssOverlayModal.addEventListener('click', () => {
    ssOverlayModal.classList.remove('active');
  });

  // Show Ticket Preview Modal
  function showTicketPreview(booking) {
    adminTicketPassId.textContent = booking.id;
    adminTicketStatusBadge.textContent = booking.status.toUpperCase();
    
    // Set status badge style class
    adminTicketStatusBadge.className = 'ticket-status-badge';
    if (booking.status === 'Approved') {
      adminTicketStatusBadge.style.background = 'var(--color-neon)';
      adminTicketStatusBadge.style.color = 'var(--bg-primary)';
      adminTicketStatusBadge.style.boxShadow = 'var(--shadow-neon)';
    } else if (booking.status === 'Rejected') {
      adminTicketStatusBadge.style.background = 'var(--color-error)';
      adminTicketStatusBadge.style.color = '#ffffff';
      adminTicketStatusBadge.style.boxShadow = 'var(--shadow-error)';
    } else {
      adminTicketStatusBadge.style.background = 'var(--color-warning)';
      adminTicketStatusBadge.style.color = 'var(--bg-primary)';
      adminTicketStatusBadge.style.boxShadow = '0 0 10px rgba(255, 165, 2, 0.4)';
    }

    let playersListHtml = `1. ${booking.captainName}`;
    if (booking.players && booking.players[1]) playersListHtml += `<br>2. ${booking.players[1]}`;
    if (booking.players && booking.players[2]) playersListHtml += `<br>3. ${booking.players[2]}`;
    if (booking.players && booking.players[3]) playersListHtml += `<br>4. ${booking.players[3]}`;
    adminTicketPlayerNames.innerHTML = playersListHtml;

    adminTicketRegType.textContent = booking.bookingType === 'solo' ? 'INDIVIDUAL REGISTRATION' : 'TEAM REGISTRATION';
    adminTicketUtrCode.textContent = booking.utrCode;
    adminTicketSlotTime.textContent = booking.slotTime;

    adminTicketModal.classList.add('active');
  }

  // Close Ticket Preview Modal
  if (adminBtnCloseTicket) {
    adminBtnCloseTicket.addEventListener('click', () => {
      adminTicketModal.classList.remove('active');
    });
  }

  // Download Ticket Pass from Admin Preview
  if (adminBtnDownloadTicket) {
    adminBtnDownloadTicket.addEventListener('click', () => {
      const ticketCard = document.querySelector('#admin-ticket-modal .ticket-card');
      if (!ticketCard) return;

      adminBtnDownloadTicket.textContent = 'DOWNLOADING...';
      adminBtnDownloadTicket.disabled = true;

      html2canvas(ticketCard, {
        backgroundColor: '#0f131c',
        scale: 2,
        logging: false,
        useCORS: true
      }).then(canvas => {
        const link = document.createElement('a');
        const passId = adminTicketPassId.textContent || 'pass';
        link.download = `sour_hour_pass_${passId}.png`;
        link.href = canvas.toDataURL('image/png');
        link.click();

        adminBtnDownloadTicket.innerHTML = `
          <svg xmlns="http://www.w3.org/2000/svg" height="18" viewBox="0 -960 960 960" width="18" fill="currentColor"><path d="M480-320 280-520l56-58 104 104v-326h80v326l104-104 56 58-200 200ZM240-160q-33 0-56.5-23.5T160-240v-120h80v120h480v-120h80v120q0 33-23.5 56.5T720-160H240Z"/></svg>
          DOWNLOAD
        `;
        adminBtnDownloadTicket.disabled = false;
      }).catch(err => {
        console.error('Download error: ', err);
        alert('Failed to download pass: ' + err.message);
        adminBtnDownloadTicket.innerHTML = `
          <svg xmlns="http://www.w3.org/2000/svg" height="18" viewBox="0 -960 960 960" width="18" fill="currentColor"><path d="M480-320 280-520l56-58 104 104v-326h80v326l104-104 56 58-200 200ZM240-160q-33 0-56.5-23.5T160-240v-120h80v120h480v-120h80v120q0 33-23.5 56.5T720-160H240Z"/></svg>
          DOWNLOAD
        `;
        adminBtnDownloadTicket.disabled = false;
      });
    });
  }

  // Search input keyup/input listener
  if (adminSearchInput) {
    adminSearchInput.addEventListener('input', (e) => {
      searchQuery = e.target.value;
      renderBookingsTable(latestBookings);
    });
  }

  // Send automated confirmation email using EmailJS
  function sendConfirmationEmail(bookingId) {
    const booking = latestBookings.find(b => b.id === bookingId);
    if (!booking) return;

    // Check if EmailJS configuration is filled
    if (!window.emailjsConfig || !window.emailjsConfig.publicKey || window.emailjsConfig.publicKey.startsWith('YOUR_')) {
      console.log("EmailJS is not configured. Skipping automated email.");
      return;
    }

    // Initialize EmailJS with Public Key
    emailjs.init({
      publicKey: window.emailjsConfig.publicKey
    });

    const templateParams = {
      to_email: booking.email,
      email: booking.email, // fallback
      to_name: booking.captainName,
      name: booking.captainName, // fallback
      pass_id: booking.id,
      slot_time: booking.slotTime,
      players: booking.players.join(', '),
      location: 'BHUBNESWAR-PICKLEPARK',
      pass_url: `${window.location.origin}/?pass=${booking.id}`
    };

    emailjs.send(
      window.emailjsConfig.serviceId,
      window.emailjsConfig.templateId,
      templateParams
    ).then(response => {
      console.log('Automated Email Sent successfully!', response.status, response.text);
    }).catch(error => {
      console.error('Failed to send automated email: ', error);
    });
  }

  /* ==========================================================================
     Start checks
     ========================================================================== */
  checkAuth();

});
