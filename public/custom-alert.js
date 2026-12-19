(function () {
    const SVG_ICONS = {
        info: `<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.75" stroke="currentColor" class="w-7 h-7 text-blue-500"><path stroke-linecap="round" stroke-linejoin="round" d="M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z" /></svg>`,
        warning: `<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.75" stroke="currentColor" class="w-7 h-7 text-amber-500"><path stroke-linecap="round" stroke-linejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" /></svg>`,
        success: `<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.75" stroke="currentColor" class="w-7 h-7 text-emerald-500"><path stroke-linecap="round" stroke-linejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>`,
        error: `<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.75" stroke="currentColor" class="w-7 h-7 text-rose-500"><path stroke-linecap="round" stroke-linejoin="round" d="M9.75 9.75l4.5 4.5m0-4.5l-4.5 4.5M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>`,
        save: `<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor" class="w-8 h-8 inline-block mr-2"><path stroke-linecap="round" stroke-linejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" /></svg>`
    };

    function resolveIcon(icon) {
        if (!icon) return SVG_ICONS.info;
        if (icon.startsWith('<svg')) return icon;
        if (SVG_ICONS[icon]) return SVG_ICONS[icon];
        if (icon.includes('warning')) return SVG_ICONS.warning;
        if (icon.includes('success')) return SVG_ICONS.success;
        if (icon.includes('error')) return SVG_ICONS.error;
        if (icon.includes('save')) return SVG_ICONS.save;
        return SVG_ICONS.info;
    }

    function showDialog(message, title, icon, cancelLabel, proceedLabel) {
        const dialog = document.createElement('dialog');
        dialog.className = 'custom-modal';
        dialog.setAttribute('aria-label', title);
        dialog.innerHTML = `
            <span class="modal-icon" aria-hidden="true">${resolveIcon(icon)}</span>
            <h3 class="modal-title"></h3>
            <p class="modal-message"></p>
            <form method="dialog" class="modal-buttons">
                ${cancelLabel ? '<button value="cancel" class="modal-btn modal-btn-secondary"></button>' : ''}
                <button value="proceed" class="modal-btn"></button>
            </form>`;
        dialog.querySelector('h3').textContent = title;
        dialog.querySelector('p').textContent = message;
        if (cancelLabel) dialog.querySelector('[value=cancel]').textContent = cancelLabel;
        const proceed = dialog.querySelector('[value=proceed]');
        const destructive = /delete|clear|discard/i.test(title + proceedLabel);
        proceed.classList.add(destructive ? 'modal-btn-danger' : 'modal-btn-primary');
        proceed.textContent = proceedLabel;
        document.body.appendChild(dialog);

        return new Promise(resolve => {
            dialog.onclose = () => {
                dialog.remove();
                resolve(dialog.returnValue ? dialog.returnValue === 'proceed' : null);
            };
            dialog.showModal();
        });
    }

    window.customAlert = (message, title = 'Notification', icon = 'info') =>
        showDialog(message, title, icon, null, 'OK');

    window.customConfirm = (message, title = 'Confirm action', icon = 'warning', cancelLabel = 'Cancel', proceedLabel = 'Proceed') =>
        showDialog(message, title, icon, cancelLabel, proceedLabel);

    // Override window.alert with SVG icon support
    window.alert = function (message) {
        let icon = 'info';
        let title = 'Notification';

        if (message.toLowerCase().includes('error') || message.toLowerCase().includes('failed')) {
            icon = 'error';
            title = 'Error';
        } else if (message.toLowerCase().includes('success')) {
            icon = 'success';
            title = 'Success';
        } else if (message.toLowerCase().includes('warning')) {
            icon = 'warning';
            title = 'Warning';
        }

        window.customAlert(message, title, icon);
    };
})();
