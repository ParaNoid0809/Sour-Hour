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
     State Management
     ========================================================================== */
  let uploadedFile = null;
  let selectedSlotId = null;
  let currentRegType = 'group'; // 'solo' or 'group'
  let latestBookings = []; // cache from Firestore

  // Seed data for initial time slots (3 courts available per slot)
  let timeSlots = [
    { id: 'slot-1', time: '06:00 PM - 06:30 PM', spotsTaken: 0, spotsLimit: 3, players: [] },
    { id: 'slot-2', time: '06:30 PM - 07:00 PM', spotsTaken: 0, spotsLimit: 3, players: [] },
    { id: 'slot-3', time: '07:00 PM - 07:30 PM', spotsTaken: 0, spotsLimit: 3, players: [] },
    { id: 'slot-4', time: '07:30 PM - 08:00 PM', spotsTaken: 0, spotsLimit: 3, players: [] },
    { id: 'slot-5', time: '08:00 PM - 08:30 PM', spotsTaken: 0, spotsLimit: 3, players: [] },
    { id: 'slot-6', time: '08:30 PM - 09:00 PM', spotsTaken: 0, spotsLimit: 3, players: [] },
    { id: 'slot-7', time: '09:00 PM - 09:30 PM', spotsTaken: 0, spotsLimit: 3, players: [] },
    { id: 'slot-8', time: '09:30 PM - 10:00 PM', spotsTaken: 0, spotsLimit: 3, players: [] },
    { id: 'slot-9', time: '10:00 PM - 10:30 PM', spotsTaken: 0, spotsLimit: 3, players: [] }
  ];

  /* ==========================================================================
     DOM Element Selections
     ========================================================================== */
  const form = document.getElementById('registration-form');
  const groupFields = document.getElementById('group-fields');
  const paymentFeeText = document.getElementById('payment-fee-text');
  const paymentInstructionAmount = document.getElementById('payment-instruction-amount');
  const paymentUtrInput = document.getElementById('paymentUtr');
  
  // UPI Copy Elements
  const copyUpiBtn = document.getElementById('copy-upi-btn');
  const upiIdText = document.getElementById('upi-id-text');
  const copyTooltip = document.getElementById('copy-tooltip');

  // File Upload Elements
  const dropzone = document.getElementById('dropzone');
  const screenshotInput = document.getElementById('screenshot-input');
  const dropzonePrompt = document.getElementById('dropzone-prompt');
  const dropzonePreview = document.getElementById('dropzone-preview');
  const previewImg = document.getElementById('preview-img');
  const previewFilename = document.getElementById('preview-filename');
  const btnRemoveFile = document.getElementById('btn-remove-file');

  // Time Slots Grid
  const slotsGrid = document.getElementById('slots-grid');
  const selectedSlotInput = document.getElementById('selectedSlot');

  // Ticket Modal Elements
  const successModal = document.getElementById('success-modal');
  const btnCloseModal = document.getElementById('btn-close-modal');
  const btnDownloadPass = document.getElementById('btn-download-pass');
  const ticketPassId = document.getElementById('ticket-pass-id');
  const ticketPlayerNames = document.getElementById('ticket-player-names');
  const ticketRegType = document.getElementById('ticket-reg-type');
  const ticketUtrCode = document.getElementById('ticket-utr-code');
  const ticketSlotTime = document.getElementById('ticket-slot-time');
  const ticketBarcode = document.getElementById('ticket-barcode');

  // New Toggle and Player Count DOM selections
  const btnRegSolo = document.getElementById('btn-reg-solo');
  const btnRegGroup = document.getElementById('btn-reg-group');
  const soloCountContainer = document.getElementById('solo-count-container');
  const soloPlayerCountSelect = document.getElementById('soloPlayerCount');
  
  const player2Section = document.getElementById('player-2-section');
  const player3Section = document.getElementById('player-3-section');
  const player4Section = document.getElementById('player-4-section');
  
  const captainHeaderText = document.getElementById('captain-header-text');

  /* ==========================================================================
     Solo vs Quad Forms Controller
     ========================================================================== */
  function updateFormRegistrationMode() {
    if (currentRegType === 'group') {
      // Group (Quad) mode
      btnRegGroup.classList.add('active');
      btnRegSolo.classList.remove('active');
      soloCountContainer.style.display = 'none';
      
      // Show all player fields
      player2Section.style.display = 'block';
      player3Section.style.display = 'block';
      player4Section.style.display = 'block';
      
      // Update headers
      captainHeaderText.textContent = "Player 1 Details";
      document.getElementById('player-2-header').textContent = "Player 2 Details";
      document.getElementById('player-3-header').textContent = "Player 3 Details";
      document.getElementById('player-4-header').textContent = "Player 4 Details";
      
      // Set flat price
      paymentFeeText.innerHTML = '<span class="fee-amount">₹2000</span> <span class="fee-note">court fee (23% Squad Discount applied)</span>';
      paymentInstructionAmount.textContent = '2000';
    } else {
      // Solo mode
      btnRegSolo.classList.add('active');
      btnRegGroup.classList.remove('active');
      soloCountContainer.style.display = 'block';
      
      const count = parseInt(soloPlayerCountSelect.value, 10);
      
      // Show/hide fields based on count
      player2Section.style.display = count >= 2 ? 'block' : 'none';
      player3Section.style.display = count >= 3 ? 'block' : 'none';
      player4Section.style.display = 'none'; // Never show player 4 for solo
      
      // Update headers
      captainHeaderText.textContent = "Player 1 Details";
      if (player2Section.style.display === 'block') {
        document.getElementById('player-2-header').textContent = "Player 2 Details";
      }
      if (player3Section.style.display === 'block') {
        document.getElementById('player-3-header').textContent = "Player 3 Details";
      }
      
      // Calculate solo price
      const price = count * 650;
      paymentFeeText.innerHTML = `<span class="fee-amount">₹${price}</span> <span class="fee-note">solo fee</span>`;
      paymentInstructionAmount.textContent = `${price}`;
    }

    // Reset selected slot when toggling modes to be safe
    selectedSlotId = null;
    selectedSlotInput.value = '';
    
    // Refresh slots view
    renderSlots();
  }

  btnRegSolo.addEventListener('click', () => {
    currentRegType = 'solo';
    updateFormRegistrationMode();
  });

  btnRegGroup.addEventListener('click', () => {
    currentRegType = 'group';
    updateFormRegistrationMode();
  });

  soloPlayerCountSelect.addEventListener('change', () => {
    updateFormRegistrationMode();
  });

  // Custom Select Dropdown Synchronization
  const customSelectWrapper = document.querySelector('.custom-select-wrapper');
  const customSelectTrigger = document.querySelector('.custom-select-trigger');
  const customSelectOptions = document.querySelector('.custom-select-options');
  const customOptions = document.querySelectorAll('.custom-option');

  if (customSelectTrigger && customSelectOptions) {
    customSelectTrigger.addEventListener('click', (e) => {
      e.stopPropagation();
      customSelectWrapper.classList.toggle('open');
    });

    customOptions.forEach(opt => {
      opt.addEventListener('click', (e) => {
        e.stopPropagation();
        const value = opt.dataset.value;
        const text = opt.textContent;

        customSelectTrigger.querySelector('span').textContent = text;
        customOptions.forEach(o => o.classList.remove('selected'));
        opt.classList.add('selected');
        customSelectWrapper.classList.remove('open');

        soloPlayerCountSelect.value = value;
        soloPlayerCountSelect.dispatchEvent(new Event('change'));
      });
    });

    document.addEventListener('click', () => {
      customSelectWrapper.classList.remove('open');
    });
  }

  /* ==========================================================================
     Smart Allocation Algorithms
     ========================================================================== */
  function getActiveSoloSlots(bookings) {
    // Group bookings by slotId to see how they are distributed
    const slotBookingMap = {};
    timeSlots.forEach(s => {
      slotBookingMap[s.id] = {
        quadCount: 0,
        soloPlayersCount: 0
      };
    });

    bookings.forEach(b => {
      if (b.status !== 'Rejected') {
        const mapEntry = slotBookingMap[b.slotId];
        if (mapEntry) {
          if (b.bookingType === 'solo') {
            mapEntry.soloPlayersCount += b.playerCount || 1;
          } else {
            mapEntry.quadCount += 1;
          }
        }
      }
    });

    const activeSlots = [];

    // 1. First, find slots that have a partially filled solo court
    timeSlots.forEach(s => {
      const stats = slotBookingMap[s.id];
      if (stats) {
        const remainder = stats.soloPlayersCount % 4;
        if (remainder > 0) {
          const courtsUsed = stats.quadCount + Math.ceil(stats.soloPlayersCount / 4);
          if (courtsUsed <= 3) {
            activeSlots.push(s.id);
          }
        }
      }
    });

    // 2. If we have fewer than 2 active slots, fill up with empty/available slots chronologically
    if (activeSlots.length < 2) {
      for (let i = 0; i < timeSlots.length; i++) {
        const s = timeSlots[i];
        if (!activeSlots.includes(s.id)) {
          const stats = slotBookingMap[s.id];
          const courtsUsed = stats.quadCount + Math.ceil(stats.soloPlayersCount / 4);
          if (courtsUsed < 3) {
            activeSlots.push(s.id);
            if (activeSlots.length === 2) break;
          }
        }
      }
    }

    return activeSlots.slice(0, 2);
  }

  /* ==========================================================================
     Time Slots Rendering & Interactive Selection
     ========================================================================== */
  function renderSlots() {
    slotsGrid.innerHTML = '';

    // Calculate slots status mapping
    const slotBookingMap = {};
    timeSlots.forEach(s => {
      slotBookingMap[s.id] = {
        quadCount: 0,
        soloPlayersCount: 0,
        bookings: []
      };
    });

    latestBookings.forEach(b => {
      const entry = slotBookingMap[b.slotId];
      if (entry) {
        entry.bookings.push(b);
        if (b.bookingType === 'solo') {
          entry.soloPlayersCount += b.playerCount || 1;
        } else {
          entry.quadCount += 1;
        }
      }
    });

    // Determine visible slot IDs
    let visibleSlotIds = [];
    if (currentRegType === 'solo') {
      visibleSlotIds = getActiveSoloSlots(latestBookings);
    } else {
      timeSlots.forEach(s => {
        const stats = slotBookingMap[s.id];
        const emptyCourts = 3 - stats.quadCount - Math.ceil(stats.soloPlayersCount / 4);
        if (emptyCourts >= 1) {
          visibleSlotIds.push(s.id);
        }
      });
    }
    
    timeSlots.forEach(slot => {
      // If the slot is not in the visibleSlotIds, skip rendering it
      if (!visibleSlotIds.includes(slot.id)) {
        return;
      }

      // Determine slot status (3 courts available per slot)
      let status = 'OPEN';
      let badgeClass = 'open';
      let isCardDisabled = false;

      if (slot.spotsTaken >= slot.spotsLimit) {
        status = 'FULL';
        badgeClass = 'full';
        isCardDisabled = true;
      } else if (slot.spotsTaken === 2) {
        status = 'LIMITED';
        badgeClass = 'limited';
      }

      const card = document.createElement('div');
      card.className = `slot-card ${isCardDisabled ? 'disabled' : ''} ${selectedSlotId === slot.id ? 'active' : ''}`;
      card.dataset.id = slot.id;

      card.innerHTML = `
        <div class="slot-header">
          <span class="slot-time">${slot.time}</span>
          <span class="slot-badge ${badgeClass}">${status}</span>
        </div>
        <div class="slot-meta">
          ${slot.spotsTaken}/${slot.spotsLimit} courts booked
        </div>
      `;

      if (!isCardDisabled) {
        card.addEventListener('click', () => {
          // Deselect previous slot card
          const activeCard = slotsGrid.querySelector('.slot-card.active');
          if (activeCard) activeCard.classList.remove('active');

          // Select this slot card
          card.classList.add('active');
          selectedSlotId = slot.id;
          selectedSlotInput.value = slot.id;
          
          // Clear validation errors if present
          const errorLabel = document.getElementById('slot-error');
          errorLabel.style.display = 'none';
          document.querySelectorAll('.slot-card').forEach(c => c.classList.remove('error-border'));
        });
      }

      slotsGrid.appendChild(card);
    });
  }

  // Setup real-time listener to Firestore bookings collection to dynamically build slots availability
  function syncBookingsRealtime() {
    db.collection('bookings').onSnapshot(snapshot => {
      // Reset slots to empty state
      timeSlots.forEach(s => {
        s.spotsTaken = 0;
        s.players = [];
      });

      // Keep latestBookings up to date
      latestBookings = [];
      snapshot.forEach(doc => {
        latestBookings.push(doc.data());
      });

      // Group bookings by slotId to compute spotsTaken and players list correctly
      const slotStats = {};
      timeSlots.forEach(s => {
        slotStats[s.id] = {
          quadCount: 0,
          soloPlayersCount: 0,
          captains: []
        };
      });

      latestBookings.forEach(booking => {
        if (booking.status !== 'Rejected') {
          const stats = slotStats[booking.slotId];
          if (stats) {
            if (booking.bookingType === 'solo') {
              stats.soloPlayersCount += booking.playerCount || 1;
            } else {
              stats.quadCount += 1;
            }
            if (booking.captainName && !stats.captains.includes(booking.captainName)) {
              stats.captains.push(booking.captainName);
            }
          }
        }
      });

      // Update timeSlots with calculated values
      timeSlots.forEach(s => {
        const stats = slotStats[s.id];
        if (stats) {
          s.spotsTaken = stats.quadCount + Math.ceil(stats.soloPlayersCount / 4);
          s.players = stats.captains;
        }
      });

      // Redraw slots picker with updated database data
      renderSlots();
    }, error => {
      console.error("Firestore sync error: ", error);
    });
  }

  // Start real-time sync
  syncBookingsRealtime();

  /* ==========================================================================
     Real-time Slot Booking Simulation Disabled
     ========================================================================== */

  /* ==========================================================================
     Fee and Fields Setup (Defaults to Pure Court Booking)
     ========================================================================== */
  // Fixed court fee of ₹2000
  paymentFeeText.innerHTML = '<span class="fee-amount">₹2000</span> <span class="fee-note">court fee</span>';
  paymentInstructionAmount.textContent = '₹2000';

  /* ==========================================================================
     UPI Copy to Clipboard Action
     ========================================================================== */
  copyUpiBtn.addEventListener('click', () => {
    const textToCopy = upiIdText.textContent;
    navigator.clipboard.writeText(textToCopy).then(() => {
      // Show tooltip
      copyTooltip.classList.add('show');
      
      // Hide tooltip after delay
      setTimeout(() => {
        copyTooltip.classList.remove('show');
      }, 1500);
    }).catch(err => {
      console.error('Failed to copy UPI: ', err);
    });
  });

  /* ==========================================================================
     Drag and Drop Screenshot Uploader
     ========================================================================== */
  // Open file dialog when clicking dropzone container
  dropzone.addEventListener('click', () => {
    screenshotInput.click();
  });

  // Handle file input change
  screenshotInput.addEventListener('change', (e) => {
    handleFiles(e.target.files);
  });

  // Drag-and-drop triggers
  ['dragenter', 'dragover'].forEach(eventName => {
    dropzone.addEventListener(eventName, (e) => {
      e.preventDefault();
      e.stopPropagation();
      dropzone.classList.add('drag-over');
    }, false);
  });

  ['dragleave', 'drop'].forEach(eventName => {
    dropzone.addEventListener(eventName, (e) => {
      e.preventDefault();
      e.stopPropagation();
      dropzone.classList.remove('drag-over');
    }, false);
  });

  dropzone.addEventListener('drop', (e) => {
    const dt = e.dataTransfer;
    const files = dt.files;
    handleFiles(files);
  }, false);

  function compressImage(file, callback) {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target.result;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_WIDTH = 400;
        const MAX_HEIGHT = 400;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_WIDTH) {
            height *= MAX_WIDTH / width;
            width = MAX_WIDTH;
          }
        } else {
          if (height > MAX_HEIGHT) {
            width *= MAX_HEIGHT / height;
            height = MAX_HEIGHT;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        
        // Compress as JPEG with 0.6 quality (creates a small, fast data URL)
        const dataUrl = canvas.toDataURL('image/jpeg', 0.6);
        callback(dataUrl);
      };
    };
  }

  function handleFiles(files) {
    if (files.length === 0) return;
    
    const file = files[0];
    
    // Type validation
    if (!file.type.match('image/jpeg') && !file.type.match('image/png') && !file.type.match('image/jpg')) {
      alert('Only JPG, JPEG, and PNG images are supported.');
      return;
    }

    uploadedFile = file;

    // Show loading text on uploader dropzone
    dropzonePrompt.querySelector('.upload-text').textContent = 'COMPRESSING IMAGE...';

    // Compress image to ensure it fits in Firestore's 1MB document limit
    compressImage(file, (compressedDataUrl) => {
      previewImg.src = compressedDataUrl;
      previewFilename.textContent = file.name;

      // Transition displays
      dropzonePrompt.style.display = 'none';
      dropzonePreview.style.display = 'flex';
      dropzone.classList.remove('error-border');

      // Restore default dropzone prompt text
      dropzonePrompt.querySelector('.upload-text').textContent = 'Upload payment screenshot';

      // Clear screenshot error
      document.getElementById('screenshot-error').style.display = 'none';
    });
  }

  // Handle file removal
  btnRemoveFile.addEventListener('click', (e) => {
    e.stopPropagation(); // Avoid triggering dropzone click
    
    uploadedFile = null;
    screenshotInput.value = '';
    previewImg.src = '';
    previewFilename.textContent = '';

    // Transition back
    dropzonePreview.style.display = 'none';
    dropzonePrompt.style.display = 'flex';
  });

  /* ==========================================================================
     Accordion Logic for FAQ Panel
     ========================================================================== */
  const faqTriggers = document.querySelectorAll('.faq-trigger');
  
  faqTriggers.forEach(trigger => {
    trigger.addEventListener('click', () => {
      const parent = trigger.parentElement;
      const content = parent.querySelector('.faq-content');
      const isActive = parent.classList.contains('active');

      // Close all accordion panels
      document.querySelectorAll('.faq-item').forEach(item => {
        item.classList.remove('active');
        item.querySelector('.faq-content').style.maxHeight = '0px';
      });

      // Toggle this panel
      if (!isActive) {
        parent.classList.add('active');
        content.style.maxHeight = content.scrollHeight + 'px';
      }
    });
  });

  /* ==========================================================================
     Inline Validation & Form Submission
     ========================================================================== */
  // Watch fields in real-time to remove errors as typing occurs
  const inputsToWatch = [
    { id: 'fullName', errId: 'fullName-error' },
    { id: 'emailAddress', errId: 'emailAddress-error' },
    { id: 'phoneNumber', errId: 'phoneNumber-error' },
    { id: 'paymentUtr', errId: 'paymentUtr-error' }
  ];

  inputsToWatch.forEach(field => {
    const el = document.getElementById(field.id);
    const errEl = document.getElementById(field.errId);

    if (el) {
      el.addEventListener('input', () => {
        if (el.value.trim() !== '') {
          el.classList.remove('error-input');
          if (errEl) errEl.style.display = 'none';
        }
      });
    }
  });

  function proceedWithRegistration() {
    setSubmittingState(true);
    const requestedCount = (currentRegType === 'solo') ? parseInt(soloPlayerCountSelect.value, 10) : 4;
    
    // Check slot capacity in Firestore dynamically before booking
    db.collection('bookings')
      .where('slotId', '==', selectedSlotId)
      .get()
      .then(snapshot => {
        const bookingsInSlot = [];
        snapshot.forEach(doc => {
          if (doc.data().status !== 'Rejected') {
            bookingsInSlot.push(doc.data());
          }
        });

        // Calculate current capacities in this slot
        let quadCount = 0;
        let soloPlayersCount = 0;
        bookingsInSlot.forEach(b => {
          if (b.bookingType === 'solo') {
            soloPlayersCount += b.playerCount || 1;
          } else {
            quadCount += 1;
          }
        });

        if (currentRegType === 'solo') {
          // Total capacity for solo players in remaining courts
          const remainingCourtsForSolo = 3 - quadCount;
          const maxSoloCapacity = remainingCourtsForSolo * 4;
          if (soloPlayersCount + requestedCount > maxSoloCapacity) {
            alert('Sorry, there is not enough space for ' + requestedCount + ' solo player(s) in this slot. Please select another slot.');
            setSubmittingState(false);
            return;
          }
        } else {
          // Quad booking requires a completely empty court
          const emptyCourts = 3 - quadCount - Math.ceil(soloPlayersCount / 4);
          if (emptyCourts < 1) {
            alert('Sorry, this slot no longer has a full court available. Please select another slot.');
            setSubmittingState(false);
            return;
          }
        }

        // Proceed to save registration
        saveRegistrationToFirestore(requestedCount);
      })
      .catch(err => {
        console.error('Error checking slot availability: ', err);
        alert('Error checking slot availability: ' + err.message);
        setSubmittingState(false);
      });
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    
    let isValid = true;

    // Validate Captain Full Name
    const fullName = document.getElementById('fullName');
    const fullNameErr = document.getElementById('fullName-error');
    if (fullName.value.trim().length < 2) {
      fullName.classList.add('error-input');
      fullNameErr.style.display = 'block';
      isValid = false;
    }

    // Validate Email Address
    const email = document.getElementById('emailAddress');
    const emailErr = document.getElementById('emailAddress-error');
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.value.trim())) {
      email.classList.add('error-input');
      emailErr.style.display = 'block';
      isValid = false;
    }

    // Validate Phone Number
    const phone = document.getElementById('phoneNumber');
    const phoneErr = document.getElementById('phoneNumber-error');
    const phoneRegex = /^\+?[0-9\s\-()]{7,15}$/;
    if (!phoneRegex.test(phone.value.trim())) {
      phone.classList.add('error-input');
      phoneErr.style.display = 'block';
      isValid = false;
    }

    // Validate 12-digit UPI UTR Code
    const paymentUtr = document.getElementById('paymentUtr');
    const paymentUtrErr = document.getElementById('paymentUtr-error');
    const utrRegex = /^[0-9]{12}$/;
    if (!utrRegex.test(paymentUtr.value.trim())) {
      paymentUtr.classList.add('error-input');
      paymentUtrErr.style.display = 'block';
      isValid = false;
    }

    // Validate Screenshot Uploader
    const screenshotErr = document.getElementById('screenshot-error');
    if (!uploadedFile) {
      dropzone.classList.add('error-border');
      screenshotErr.style.display = 'block';
      isValid = false;
    }

    // Validate Selected Time Slot
    const slotErr = document.getElementById('slot-error');
    if (!selectedSlotId) {
      slotErr.style.display = 'block';
      // Mark slot cards temporarily to indicate issue
      document.querySelectorAll('.slot-card:not(.disabled)').forEach(card => {
        card.classList.add('error-border');
      });
      isValid = false;
    }

    if (!isValid) {
      // Find the first visible element with an error and scroll to it
      const firstError = document.querySelector('.error-input, .error-border');
      if (firstError) {
        firstError.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return;
    }

    // If form is valid, check if we need to show solo disclaimer
    if (currentRegType === 'solo') {
      const disclaimerModal = document.getElementById('disclaimer-modal');
      if (disclaimerModal) {
        disclaimerModal.classList.add('active');
      }
    } else {
      proceedWithRegistration();
    }
  });

  // Disclaimer Modal confirmation handlers
  const disclaimerModal = document.getElementById('disclaimer-modal');
  const btnDisclaimerAccept = document.getElementById('btn-disclaimer-accept');
  const btnDisclaimerCancel = document.getElementById('btn-disclaimer-cancel');

  if (disclaimerModal && btnDisclaimerAccept && btnDisclaimerCancel) {
    btnDisclaimerAccept.addEventListener('click', () => {
      disclaimerModal.classList.remove('active');
      proceedWithRegistration();
    });

    btnDisclaimerCancel.addEventListener('click', () => {
      disclaimerModal.classList.remove('active');
    });
  }

  // Attire & Game Rules Modal Triggers
  const attireRulesModal = document.getElementById('attire-rules-modal');
  const btnShowAttireRules = document.getElementById('btn-show-attire-rules');
  const btnCloseAttireRules = document.getElementById('btn-close-attire-rules');

  if (attireRulesModal && btnShowAttireRules && btnCloseAttireRules) {
    btnShowAttireRules.addEventListener('click', () => {
      attireRulesModal.classList.add('active');
    });

    btnCloseAttireRules.addEventListener('click', () => {
      attireRulesModal.classList.remove('active');
    });

    // Auto popup once per session
    if (!sessionStorage.getItem('neon_rules_shown')) {
      setTimeout(() => {
        attireRulesModal.classList.add('active');
        sessionStorage.setItem('neon_rules_shown', 'true');
      }, 800);
    }
  }

  // Helper to show/hide loader on submit button
  function setSubmittingState(isSubmitting) {
    const btnSubmit = document.getElementById('btn-submit');
    if (btnSubmit) {
      if (isSubmitting) {
        btnSubmit.disabled = true;
        btnSubmit.querySelector('span').textContent = 'PROCESSING...';
      } else {
        btnSubmit.disabled = false;
        btnSubmit.querySelector('span').textContent = 'REGISTER NOW';
      }
    }
  }

  /* ==========================================================================
     Success Modal Popup (Firestore)
     ========================================================================== */
  function saveRegistrationToFirestore(playerCount) {
    const primaryNameVal = document.getElementById('fullName').value.trim();
    const transactionUtrVal = document.getElementById('paymentUtr').value.trim();
    const selectedSlotObj = timeSlots.find(s => s.id === selectedSlotId);
    
    const randomIdNum = Math.floor(100000 + Math.random() * 900000);
    const passCode = `NPB-${randomIdNum}`;
    
    const p2 = document.getElementById('player2Name').value.trim();
    const p3 = document.getElementById('player3Name').value.trim();
    const p4 = document.getElementById('player4Name').value.trim();
    
    const requiredFee = currentRegType === 'solo' ? playerCount * 650 : 2000;

    const newBooking = {
      id: passCode,
      captainName: primaryNameVal,
      email: document.getElementById('emailAddress').value.trim(),
      phone: document.getElementById('phoneNumber').value.trim(),
      bookingType: currentRegType,
      playerCount: playerCount,
      totalFee: requiredFee,
      players: [
        primaryNameVal,
        currentRegType === 'group' || playerCount >= 2 ? p2 : '',
        currentRegType === 'group' || playerCount >= 3 ? p3 : '',
        currentRegType === 'group' ? p4 : ''
      ].filter(p => p && p !== ''),
      slotId: selectedSlotId,
      slotTime: selectedSlotObj.time,
      utrCode: transactionUtrVal,
      screenshot: previewImg.src, // Data URL of screenshot preview
      status: 'Pending Verification',
      timestamp: new Date().toISOString()
    };

    // Save to Firestore using passCode as document ID
    db.collection('bookings').doc(passCode).set(newBooking)
      .then(() => {
        // Populate pass details
        ticketPassId.textContent = passCode;
        
        let playersListHtml = `1. ${primaryNameVal}`;
        if (newBooking.players[1]) playersListHtml += `<br>2. ${newBooking.players[1]}`;
        if (newBooking.players[2]) playersListHtml += `<br>3. ${newBooking.players[2]}`;
        if (newBooking.players[3]) playersListHtml += `<br>4. ${newBooking.players[3]}`;

        ticketPlayerNames.innerHTML = playersListHtml;
        ticketRegType.textContent = currentRegType === 'solo' ? 'INDIVIDUAL REGISTRATION' : 'TEAM REGISTRATION';
        ticketUtrCode.textContent = transactionUtrVal;
        ticketSlotTime.textContent = selectedSlotObj.time;
        ticketBarcode.style.opacity = '1';

        // Clear submitting state & open modal
        setSubmittingState(false);
        successModal.classList.add('active');
      })
      .catch(err => {
        console.error('Error saving registration: ', err);
        alert('Failed to register: ' + err.message);
        setSubmittingState(false);
      });
  }

  // Download Ticket Pass as Image
  if (btnDownloadPass) {
    btnDownloadPass.addEventListener('click', () => {
      const ticketCard = document.querySelector('#success-modal .ticket-card');
      if (!ticketCard) return;

      btnDownloadPass.textContent = 'DOWNLOADING...';
      btnDownloadPass.disabled = true;

      html2canvas(ticketCard, {
        backgroundColor: '#0d111a',
        scale: 2,
        logging: false,
        useCORS: true
      }).then(canvas => {
        const link = document.createElement('a');
        const passId = ticketPassId.textContent || 'pass';
        link.download = `sour_hour_pass_${passId}.png`;
        link.href = canvas.toDataURL('image/png');
        link.click();

        btnDownloadPass.innerHTML = `
          <svg xmlns="http://www.w3.org/2000/svg" height="18" viewBox="0 -960 960 960" width="18" fill="currentColor"><path d="M480-320 280-520l56-58 104 104v-326h80v326l104-104 56 58-200 200ZM240-160q-33 0-56.5-23.5T160-240v-120h80v120h480v-120h80v120q0 33-23.5 56.5T720-160H240Z"/></svg>
          DOWNLOAD PASS
        `;
        btnDownloadPass.disabled = false;
      }).catch(err => {
        console.error('Download error: ', err);
        alert('Failed to download pass: ' + err.message);
        btnDownloadPass.innerHTML = `
          <svg xmlns="http://www.w3.org/2000/svg" height="18" viewBox="0 -960 960 960" width="18" fill="currentColor"><path d="M480-320 280-520l56-58 104 104v-326h80v326l104-104 56 58-200 200ZM240-160q-33 0-56.5-23.5T160-240v-120h80v120h480v-120h80v120q0 33-23.5 56.5T720-160H240Z"/></svg>
          DOWNLOAD PASS
        `;
        btnDownloadPass.disabled = false;
      });
    });
  }

  // Close Success Modal and Reset Page
  btnCloseModal.addEventListener('click', () => {
    successModal.classList.remove('active');
    
    // Reset form states
    form.reset();
    
    // Reset custom select dropdown to first option
    if (customSelectWrapper) {
      customSelectWrapper.classList.remove('open');
      const firstOpt = customSelectWrapper.querySelector('.custom-option[data-value="1"]');
      if (firstOpt) {
        customOptions.forEach(o => o.classList.remove('selected'));
        firstOpt.classList.add('selected');
        customSelectTrigger.querySelector('span').textContent = firstOpt.textContent;
      }
    }

    // Reset file upload
    uploadedFile = null;
    screenshotInput.value = '';
    previewImg.src = '';
    previewFilename.textContent = '';
    dropzonePreview.style.display = 'none';
    dropzonePrompt.style.display = 'flex';
    dropzone.classList.remove('error-border');

    // Reset slot selection states
    selectedSlotId = null;
    selectedSlotInput.value = '';
    document.querySelectorAll('.slot-card').forEach(c => {
      c.classList.remove('active');
      c.classList.remove('error-border');
      c.classList.remove('error-input');
    });
    
    // Clear other input errors
    document.querySelectorAll('input').forEach(el => el.classList.remove('error-input'));
    document.querySelectorAll('.error-msg').forEach(el => el.style.display = 'none');

    // Re-render slots to reset capacities
    renderSlots();
    
    // Scroll smoothly to top of the page
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  // Check if there is a ticket code in the URL query parameters to auto-load the pass
  const urlParams = new URLSearchParams(window.location.search);
  const passIdParam = urlParams.get('pass');
  if (passIdParam) {
    db.collection('bookings').doc(passIdParam).get().then(doc => {
      if (doc.exists) {
        const booking = doc.data();
        
        ticketPassId.textContent = doc.id;
        
        let playersListHtml = `1. ${booking.captainName}`;
        if (booking.players && booking.players[1]) playersListHtml += `<br>2. ${booking.players[1]}`;
        if (booking.players && booking.players[2]) playersListHtml += `<br>3. ${booking.players[2]}`;
        if (booking.players && booking.players[3]) playersListHtml += `<br>4. ${booking.players[3]}`;
        ticketPlayerNames.innerHTML = playersListHtml;

        ticketRegType.textContent = booking.bookingType === 'solo' ? 'INDIVIDUAL REGISTRATION' : 'TEAM REGISTRATION';
        ticketUtrCode.textContent = booking.utrCode;
        ticketSlotTime.textContent = booking.slotTime;
        ticketBarcode.style.opacity = '1';

        // Open success modal
        successModal.classList.add('active');
      } else {
        console.error("No such booking pass found!");
      }
    }).catch(err => {
      console.error("Error loading pass from URL: ", err);
    });
  }

});
