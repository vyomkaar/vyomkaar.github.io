// If the game cannot start (an old browser, a failed download), say so instead of loading forever.
// A plain script, loaded before the game's modules, so it runs even where modules do not.
function bootFail() { var b = document.getElementById('boot'); if (b) b.querySelector('span').textContent = 'The game could not start. Check the connection and reload, or try a recent Chrome, Edge, Firefox or Safari.'; }
addEventListener('error', bootFail, true);   // capture: a script that fails to download reports here too
setTimeout(function () { if (document.getElementById('boot') && !document.getElementById('boot').classList.contains('gone')) bootFail(); }, 25000);
