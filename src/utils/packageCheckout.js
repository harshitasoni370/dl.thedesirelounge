export function buildPackageCheckoutMetadata(packageDetails = {}) {
  const packageName = packageDetails.name || packageDetails.packageName || "";
  const description =
    packageDetails.description || packageDetails.packageDescription || "";
  const rawPrice =
    packageDetails.priceValue ??
    packageDetails.price ??
    packageDetails.priceLabel ??
    "";
  const price = String(rawPrice).match(/[\d.]+/)?.[0] || "";
  const budget =
    packageDetails.budget === undefined || packageDetails.budget === null
      ? price
      : packageDetails.budget;
  const packagePrice = price || packageDetails.priceLabel || packageDetails.price || "";
  const eventTypeId =
    packageDetails.uidModuleId ||
    packageDetails.uidHeaderModuleId ||
    packageDetails.moduleId;

  return {
    packageName,
    description,
    price,
    budget,
    packagePrice,
    eventTypeId,
    extraDetails: {
      ...packageDetails,
      id:
        packageDetails.id ||
        packageDetails.packageId ||
        packageDetails.uidPackageItemId ||
        packageDetails.uidPackageId ||
        null,
      eventtypeid: eventTypeId || null,
      name: packageName,
      packageName,
      description,
      packageDescription: description,
      type: packageDetails.type || "package",
      price: packagePrice || null,
      budget: budget || null,
    },
  };
}
