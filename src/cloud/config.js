// Optional Google sign-in and saving. Set this to null and the page never shows
// either, and nothing is loaded from Google.
//
// These values identify the project and are meant to be public. What protects the
// saved items is firestore.rules, not this file.
export const firebaseConfig = {
  apiKey: 'AIzaSyBOtc9Y0IK79OcI1Xcnk_pzAZX1KNx5lFI',
  authDomain: 'janch-411b4.firebaseapp.com',
  projectId: 'janch-411b4',
  appId: '1:551543376113:web:14e7e9cf526b2032598150',
};

// Turn on only once firestore.rules is published in the Firebase console, and
// show the paragraph about saving in about.html at the same time.
export const savingOn = false;

export const SDK = 'https://www.gstatic.com/firebasejs/13.5.1';
