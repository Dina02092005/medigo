export function confirmAction(message: string): Promise<boolean> {
  return new Promise((resolve) => {
    const dialog = document.createElement('dialog');
    const title = document.createElement('h2');
    const description = document.createElement('p');
    const form = document.createElement('form');
    title.textContent = 'Confirm action';
    title.id = 'medigo-confirm-title';
    description.textContent = message;
    description.id = 'medigo-confirm-description';
    dialog.setAttribute('aria-labelledby', title.id);
    dialog.setAttribute('aria-describedby', description.id);
    Object.assign(dialog.style, {
      width: 'min(440px, calc(100% - 32px))',
      border: '1px solid GrayText',
      borderRadius: '14px',
      padding: '20px',
      background: 'Canvas',
      color: 'CanvasText',
    });
    form.method = 'dialog';
    Object.assign(form.style, { display: 'flex', justifyContent: 'flex-end', gap: '10px' });
    for (const [label, value] of [['Cancel', 'cancel'], ['Confirm', 'confirm']]) {
      const button = document.createElement('button');
      button.type = 'submit';
      button.value = value;
      button.textContent = label;
      button.autofocus = value === 'cancel';
      form.append(button);
    }
    dialog.append(title, description, form);
    const opener = document.activeElement;
    dialog.addEventListener('close', () => {
      dialog.remove();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
      resolve(dialog.returnValue === 'confirm');
    }, { once: true });
    document.body.append(dialog);
    dialog.showModal();
  });
}
