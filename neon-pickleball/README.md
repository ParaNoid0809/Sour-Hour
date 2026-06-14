# Neon Pickleball Tournament Registration Frontend

## Overview
This is a fully‑featured, responsive front‑end for a **Neon Pickleball Tournament** registration system. It includes:
- A user registration page (`index.html`) where teams can book an entire court (up to 4 players) for 30‑minute slots between **6 PM and 10:30 PM**.
- Automatic fee calculation (₹2000 per court).
- UTR code entry for payment verification.
- An admin portal (`admin.html`) with a simple login (`dmit@12` / `admin2026`) that displays bookings, allows approval/rejection, and shows key statistics.
- All data is persisted in the browser using **localStorage**, so no backend is required.

## Technologies Used
- **HTML5**, **CSS3** (vanilla, no frameworks) – styled with a modern neon/glassmorphism look.
- **JavaScript** (ES6) – handling slot logic, form validation, and data storage.
- **LocalStorage** – client‑side persistence.

## Prerequisites
- A modern web browser (Chrome, Firefox, Edge, Safari, etc.).
- **Node.js** is *not* required because this is a static site.

## Local Development / Hosting
Because the app uses `localStorage` and fetches assets (CSS, JS, images), it must be served over HTTP rather than opened directly via `file://`.
You have a few lightweight options:

### 1. Python Simple HTTP Server (built‑in)
```bash
# Open a terminal, navigate to the project folder:
cd "C:/Users/anshu/.gemini/antigravity/scratch/neon-pickleball"
# Start the server (Python 3 must be installed)
python -m http.server 8080
```
Visit <http://localhost:8080> in your browser.

### 2. Node.js `http-server` (if you prefer Node)
```bash
# Install globally (one‑time only)
npm install -g http-server
# Serve the directory
cd "C:/Users/anshu/.gemini/antigravity/scratch/neon-pickleball"
http-server -p 8080
```
Open <http://127.0.0.1:8080>.

### 3. VS Code Live Server Extension
1. Open the folder in VS Code.
2. Install the *Live Server* extension.
3. Right‑click `index.html` → **Open with Live Server**.

## Project Structure
```
neon-pickleball/
├─ index.html          # Registration UI
├─ admin.html          # Admin login & dashboard
├─ style.css           # Global styles (neon/glassmorphism)
├─ app.js              # Registration page logic
├─ admin.js            # Admin panel logic
├─ qr_code.png         # QR code used on the page (optional)
└─ README.md           # You are reading it!
```

## Running the App
1. Start one of the servers above.
2. Open `http://localhost:8080` (or the address shown by the server).
3. Use the **Register** form to book a court. The booking appears instantly in the **Admin** portal.
4. Navigate to `http://localhost:8080/admin.html` and log in with:
   - **Username:** `dmit@12`
   - **Password:** `admin2026`
   to view and manage bookings.

## Customisation
- **Styling:** Edit `style.css` – the design uses CSS variables for easy colour tweaks.
- **Business Rules:** Adjust fee, slot times, or court count in `app.js` – constants are clearly marked at the top of the file.
- **Admin Credentials:** Change the hard‑coded credentials in `admin.js` if needed (only for demo purposes).

---

## FAQs

### Can I bring alcohol to the event?
**Answer:** No. Alcohol is not permitted at the event under any circumstances.

### Are recreational or illegal drugs allowed?
**Answer:** No. The use, possession, distribution, or sale of illegal drugs or other intoxicating substances is strictly prohibited.

### What happens if someone violates the alcohol or substance policy?
**Answer:** Event organizers reserve the right to remove any individual who violates the policy. Depending on the situation, further action may be taken, including involvement of venue security or local authorities.

### Are prescription medications allowed?
**Answer:** Yes. Prescription medications are permitted when used by the individual for whom they are prescribed and in accordance with medical guidance.

### What should I do if I see someone violating the rules?
**Answer:** Please notify an event staff member, volunteer, or security representative immediately.

### Can I leave and re-enter the event?
**Answer:** Re‑entry policies vary by event. Please check with event staff or your event registration materials for specific details.

### What if I have special accommodation needs?
**Answer:** Please contact the event organizers in advance whenever possible so reasonable accommodations can be arranged.

### Who can I contact with additional questions?
**Answer:** Please reach out to the event organizers using the contact information provided in your registration confirmation or on the event website.

---
*This README was generated automatically by Antigravity, your AI coding assistant.*
