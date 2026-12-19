import { togglePasswordVisibility } from './modules/utils.js';
import { initTheme } from './modules/theme.js';

function showMessage(output, message, type = 'error') {
    const text = document.createElement('p');
    text.className = type + '-text';
    text.textContent = message;
    output.replaceChildren(text);
}

function toggleAuth() {
    document.getElementById('signin-section').classList.toggle('hidden');
    document.getElementById('signup-section').classList.toggle('hidden');

    // Reset signup step display states
    document.getElementById('signin-output').textContent = '';
    const step1 = document.getElementById('signup-step-1');
    const step2 = document.getElementById('signup-step-2');
    if (step1 && step2) {
        step1.style.display = 'block';
        step2.style.display = 'none';
    }
    const output = document.getElementById('signup-output');
    if (output) output.textContent = '';
}

async function signinRequest() {
    const email = document.querySelector("#signin-email").value.trim();
    const password = document.querySelector("#signin-password").value.trim();
    const output = document.querySelector("#signin-output");
    const btn = document.getElementById("signin-btn");

    output.textContent = "";

    if (!email || !password) {
        showMessage(output, "Email and password are required.");
        return;
    }

    const originalText = btn.innerText;
    btn.disabled = true;
    btn.innerText = 'Signing in…';

    try {
        const post = await fetch("/users/signin", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email: email, password: password }),
        });

        const response = await post.json();

        if (!post.ok) {
            showMessage(output, response.message || "Sign in failed. Please try again.");
        } else {
            // Save token and userId for session management
            localStorage.setItem("token", response.token);
            localStorage.setItem("userId", response.userId);

            showMessage(output, 'Opening your dashboard…', 'success');
            setTimeout(() => {
                window.location.href = `/dashboard.html`;
            }, 1000);
        }
    }
    catch (err) {
        showMessage(output, "Couldn’t sign in. Check your connection and try again.");
    } finally {
        btn.disabled = false;
        btn.innerText = originalText;
    }
}

async function signupRequest() {
    const name = document.querySelector("#signup-name").value.trim();
    const email = document.querySelector("#signup-email").value.trim();
    const password = document.querySelector("#signup-password").value.trim();
    const output = document.querySelector("#signup-output");
    const btn = document.getElementById("signup-btn");

    output.textContent = "";

    if (!name || !email || !password) {
        showMessage(output, "Name, email, and password are required.");
        return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
        showMessage(output, "Please enter a valid email address.");
        return;
    }

    const originalText = btn.innerText;
    btn.disabled = true;
    btn.innerText = 'Sending code…';

    try {
        const post = await fetch("/users/signup/otp", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name: name, email: email, password: password }),
        });

        const response = await post.json();

        if (!post.ok) {
            showMessage(output, response.message);
        } else {
            // Go to Step 2
            document.getElementById('signup-step-1').style.display = 'none';
            document.getElementById('signup-step-2').style.display = 'block';
            const otpInput = document.getElementById('signup-otp-input');
            if (otpInput) otpInput.focus();
        }
    }
    catch (err) {
        showMessage(output, "Couldn’t send the code. Please try again.");
    } finally {
        btn.disabled = false;
        btn.innerText = originalText;
    }
}

async function signupVerifyRequest() {
    const name = document.querySelector("#signup-name").value.trim();
    const email = document.querySelector("#signup-email").value.trim();
    const password = document.querySelector("#signup-password").value.trim();
    const otp = document.getElementById("signup-otp-input").value.trim();
    const output = document.querySelector("#signup-output");
    const btn = document.getElementById("signup-verify-btn");

    output.textContent = "";

    if (!otp) {
        showMessage(output, "Enter the six-digit code from your email.");
        return;
    }

    const originalText = btn.innerText;
    btn.disabled = true;
    btn.innerText = 'Verifying…';

    try {
        const post = await fetch("/users/signup", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name, email, password, otp }),
        });

        const response = await post.json();

        if (!post.ok) {
            showMessage(output, response.message);
        } else {
            // Save token and userId for session management
            localStorage.setItem("token", response.token);
            localStorage.setItem("userId", response.userId);

            showMessage(output, 'Opening your dashboard…', 'success');
            setTimeout(() => {
                window.location.href = `/dashboard.html`;
            }, 1000);
        }
    }
    catch (err) {
        showMessage(output, "An error occurred during verification.");
    } finally {
        btn.disabled = false;
        btn.innerText = originalText;
    }
}

// Check for existing session on load
document.addEventListener("DOMContentLoaded", () => {
    initTheme();
    const token = localStorage.getItem("token");
    const userId = localStorage.getItem("userId");

    if (token && userId) {
        window.location.href = "/dashboard.html";
        return;
    }

    // Bind sign in / sign up toggle links
    document.querySelectorAll('.auth-toggle-link').forEach(link => {
        link.addEventListener('click', toggleAuth);
    });

    // Bind forgot password links
    const forgotLink = document.getElementById('forgot-password-link');
    if (forgotLink) forgotLink.addEventListener('click', showForgotPassword);

    const backToSigninLink = document.getElementById('back-to-signin-link');
    if (backToSigninLink) backToSigninLink.addEventListener('click', hideForgotPassword);

    const actions = {
        'signin-section': signinRequest,
        'signup-step-1': signupRequest,
        'signup-step-2': signupVerifyRequest,
        'forgot-step-1': requestForgotPasswordOTP,
        'forgot-step-2': resetPasswordWithOTP
    };
    for (const form of document.forms) {
        form.addEventListener('submit', event => {
            event.preventDefault();
            if (!form.querySelector('[type="submit"]').disabled) actions[form.id]();
        });
    }

    const controls = document.querySelectorAll('.feature-controls button');
    const slides = document.querySelectorAll('.feature article');
    controls.forEach((button, index) => button.addEventListener('click', () => {
        slides.forEach((slide, i) => {
            slide.hidden = i !== index;
            controls[i].setAttribute('aria-pressed', i === index);
        });
    }));

    const signupBackLink = document.getElementById('signup-back-link');
    if (signupBackLink) {
        signupBackLink.addEventListener('click', () => {
            document.getElementById('signup-step-1').style.display = 'block';
            document.getElementById('signup-step-2').style.display = 'none';
            document.getElementById('signup-output').textContent = '';
        });
    }

    document.querySelectorAll('.eye-icon').forEach(button => {
        button.addEventListener('click', () => {
            togglePasswordVisibility(button.previousElementSibling.id, button);
        });
    });
});

function showForgotPassword() {
    document.getElementById('signin-section').classList.add('hidden');
    document.getElementById('signup-section').classList.add('hidden');
    document.getElementById('forgot-password-section').classList.remove('hidden');

    // Reset view
    document.getElementById('forgot-step-1').style.display = 'block';
    document.getElementById('forgot-step-2').style.display = 'none';
    document.getElementById('forgot-output').textContent = '';
    document.getElementById('forgot-email').value = document.getElementById('signin-email').value;
    document.getElementById('forgot-step-2').reset();
    const password = document.getElementById('forgot-new-password');
    if (password.type === 'text') togglePasswordVisibility(password.id, document.getElementById('forgot-new-password-toggle'));
}

function hideForgotPassword() {
    document.getElementById('forgot-password-section').classList.add('hidden');
    document.getElementById('signin-section').classList.remove('hidden');
}

async function requestForgotPasswordOTP() {
    const email = document.getElementById('forgot-email').value.trim();
    const btn = document.getElementById('forgot-otp-btn');
    const output = document.getElementById('forgot-output');

    output.textContent = '';

    if (!email) {
        showMessage(output, "Email ID is required.");
        return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
        showMessage(output, "Please enter a valid email address.");
        return;
    }

    const originalText = btn.innerText;
    btn.disabled = true;
    btn.innerText = 'Sending code…';

    try {
        const res = await fetch("/users/forgot-password/otp", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email })
        });

        const data = await res.json();

        if (!res.ok) {
            showMessage(output, data.message || 'Failed to send OTP');
        } else {
            document.getElementById('forgot-step-1').style.display = 'none';
            document.getElementById('forgot-step-2').style.display = 'block';
            document.getElementById('forgot-otp-input').focus();
        }
    } catch (err) {
        console.error(err);
        showMessage(output, "Couldn’t send the code. Please try again.");
    } finally {
        btn.disabled = false;
        btn.innerText = originalText;
    }
}

async function resetPasswordWithOTP() {
    const email = document.getElementById('forgot-email').value.trim();
    const otp = document.getElementById('forgot-otp-input').value.trim();
    const newPassword = document.getElementById('forgot-new-password').value.trim();
    const btn = document.getElementById('forgot-reset-btn');
    const output = document.getElementById('forgot-output');

    output.textContent = '';

    if (!otp || !newPassword) {
        showMessage(output, "Enter your verification code and new password.");
        return;
    }

    if (newPassword.length < 6) {
        showMessage(output, "Password must be at least 6 characters.");
        return;
    }

    const originalText = btn.innerText;
    btn.disabled = true;
    btn.innerText = 'Resetting password…';

    try {
        const res = await fetch("/users/forgot-password/reset", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, otp, newPassword })
        });

        const data = await res.json();

        if (!res.ok) {
            showMessage(output, data.message || 'Failed to reset password');
        } else {
            showMessage(output, 'Password reset. Returning to sign in…', 'success');
            setTimeout(() => {
                hideForgotPassword();
            }, 2000);
        }
    } catch (err) {
        console.error(err);
        showMessage(output, "An error occurred while resetting password.");
    } finally {
        btn.disabled = false;
        btn.innerText = originalText;
    }
}

window.resetPasswordWithOTP = resetPasswordWithOTP;
