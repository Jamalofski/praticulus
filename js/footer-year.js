/* Footer year: the HTML carries the year of the last update, this script moves it
   forward when the year changes. */
document.addEventListener('DOMContentLoaded', function () {
  var year = new Date().getFullYear();
  var nodes = document.querySelectorAll('[data-year]');
  for (var i = 0; i < nodes.length; i++) {
    if (year > Number(nodes[i].textContent)) nodes[i].textContent = String(year);
  }
});
