// Fonction pour appeler l'API avec le token
export async function api(url, options = {}) {
  const token = localStorage.getItem('token');

  const reponse = await fetch('/api' + url, {
    method: options.method || 'GET',
    headers: {
      'Content-Type': 'application/json',
      Authorization: token ? 'Bearer ' + token : ''
    },
    body: options.body ? JSON.stringify(options.body) : undefined
  });

  const data = await reponse.json();

  // Token expiré : retour à la page de connexion
  if (reponse.status === 401 && url !== '/auth/login') {
    localStorage.clear();
    window.location.href = '/login';
  }

  if (!reponse.ok) {
    throw new Error(data.message || 'Erreur');
  }
  return data;
}

// Récupère l'utilisateur connecté (gardé dans le navigateur)
export function getUser() {
  const u = localStorage.getItem('user');
  return u ? JSON.parse(u) : null;
}
// Télécharge un fichier protégé (ex : bulletin PDF) avec le token
export async function telecharger(url, nomFichier) {
  const token = localStorage.getItem('token');
  const reponse = await fetch('/api' + url, {
    headers: { Authorization: 'Bearer ' + token }
  });

  if (!reponse.ok) {
    alert('Téléchargement impossible');
    return;
  }

  // On transforme la réponse en fichier, puis on simule un clic sur un lien
  const fichier = await reponse.blob();
  const lien = document.createElement('a');
  lien.href = URL.createObjectURL(fichier);
  lien.download = nomFichier;
  lien.click();
  URL.revokeObjectURL(lien.href);
}