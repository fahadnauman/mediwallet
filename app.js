document.addEventListener('DOMContentLoaded', () => {
    // Tab Navigation Logic
    const navButtons = document.querySelectorAll('.nav-btn');
    const tabContents = document.querySelectorAll('.tab-content');

    navButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            // Remove active class from all buttons
            navButtons.forEach(b => b.classList.remove('active'));
            // Add active class to clicked button
            btn.classList.add('active');

            // Hide all tab contents
            tabContents.forEach(tab => {
                tab.classList.add('hidden');
                tab.classList.remove('active');
            });

            // Show target tab
            const targetId = btn.getAttribute('data-target');
            const targetTab = document.getElementById(targetId);
            if (targetTab) {
                targetTab.classList.remove('hidden');
                targetTab.classList.add('active');
            }
        });
    });

    // Mock Countdown Timer (Simple)
    const countdownEl = document.getElementById('home-countdown');
    if (countdownEl) {
        setInterval(() => {
            const now = new Date();
            let hours = 23 - now.getHours();
            let minutes = 59 - now.getMinutes();
            let seconds = 59 - now.getSeconds();
            
            hours = hours.toString().padStart(2, '0');
            minutes = minutes.toString().padStart(2, '0');
            seconds = seconds.toString().padStart(2, '0');
            
            countdownEl.textContent = `${hours}:${minutes}:${seconds}`;
        }, 1000);
    }
});