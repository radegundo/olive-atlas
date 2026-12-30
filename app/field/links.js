// Keep links from the original harvest explorer, including its site and year filters.
function openHarvestLink() {
  if (!/^#(?:explore|satellite|compare|study)(?:\?|$)/i.test(location.hash)) return false;
  location.replace('harvest.html' + location.search + location.hash);
  return true;
}
openHarvestLink();
