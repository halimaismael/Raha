// Représentation d'une course envoyée aux apps, selon qui la regarde.

const RIDE_INCLUDE = {
  user: { select: { id: true, firstName: true, lastName: true, phone: true, avatarUrl: true, ratingAvg: true, ratingCount: true } },
  independentDriver: {
    select: { id: true, firstName: true, lastName: true, phone: true, photoUrl: true, ratingAvg: true, ratingCount: true, professionalCode: true, isDemo: true },
  },
  driver: {
    select: {
      id: true, name: true, phone: true, photoUrl: true, rating: true, ratingCount: true, professionalCode: true,
      agency: { select: { id: true, name: true } },
    },
  },
  vehicle: { select: { id: true, type: true, brand: true, model: true, plateNumber: true, photoUrl: true, seatCapacity: true } },
  ratings: { select: { author: true, rating: true, comment: true, tags: true, createdAt: true } },
  promoCode: { select: { code: true } },
};

const ACTIVE_STATUSES = ['SEARCHING', 'DRIVER_ASSIGNED', 'DRIVER_ARRIVED', 'IN_PROGRESS'];
const DRIVER_ACTIVE_STATUSES = ['DRIVER_ASSIGNED', 'DRIVER_ARRIVED', 'IN_PROGRESS'];

// Chauffeur attribué, sous une forme commune (indépendant ou d'agence)
function driverSummary(ride, { withPhone }) {
  if (ride.independentDriver) {
    const d = ride.independentDriver;
    return {
      kind: 'INDEPENDENT', id: d.id, name: `${d.firstName} ${d.lastName}`.trim(), photoUrl: d.photoUrl,
      rating: Math.round((d.ratingAvg ?? 5) * 10) / 10, ratingCount: d.ratingCount ?? 0,
      professionalCode: d.professionalCode, agencyName: null, phone: withPhone && !d.isDemo ? d.phone : null,
    };
  }
  if (ride.driver) {
    const d = ride.driver;
    return {
      kind: 'AGENCY', id: d.id, name: d.name, photoUrl: d.photoUrl,
      rating: Math.round((d.rating ?? 5) * 10) / 10, ratingCount: d.ratingCount ?? 0,
      professionalCode: d.professionalCode, agencyName: d.agency?.name || null, phone: withPhone ? d.phone : null,
    };
  }
  return null;
}

function baseView(ride) {
  return {
    id: ride.id,
    reference: ride.reference,
    countryId: ride.countryId,
    cityName: ride.cityName,
    vehicleType: ride.vehicleType,
    status: ride.status,
    pickup: { name: ride.pickupName, lat: ride.pickupLat, lng: ride.pickupLng, note: ride.pickupNote },
    dropoff: { name: ride.dropoffName, lat: ride.dropoffLat, lng: ride.dropoffLng },
    distanceKm: ride.distanceKm,
    durationMin: ride.durationMin,
    actualDistanceKm: ride.actualDistanceKm,
    currency: ride.currency,
    price: {
      baseFare: ride.baseFare,
      distanceFare: ride.distanceFare,
      timeFare: ride.timeFare,
      bookingFee: ride.bookingFee,
      surgeX100: ride.surgeX100,
      subtotal: ride.subtotal,
      discount: ride.discount,
      total: ride.totalPrice,
      final: ride.finalPrice,
      cancellationFee: ride.cancellationFee,
      promoCode: ride.promoCode?.code || null,
    },
    passengers: ride.passengers,
    needs: ride.needs || null,
    scheduledAt: ride.scheduledAt,
    paymentMethod: ride.paymentMethod,
    paymentStatus: ride.paymentStatus,
    vehicle: ride.vehicle || null,
    cancelledBy: ride.cancelledBy,
    cancelReason: ride.cancelReason,
    requestedAt: ride.requestedAt,
    acceptedAt: ride.acceptedAt,
    arrivedAt: ride.arrivedAt,
    startedAt: ride.startedAt,
    completedAt: ride.completedAt,
    cancelledAt: ride.cancelledAt,
  };
}

function ratingBy(ride, author) {
  const r = (ride.ratings || []).find((x) => x.author === author);
  return r ? { rating: r.rating, comment: r.comment, tags: r.tags } : null;
}

// Vue passager : code de prise en charge, chauffeur (téléphone visible pendant la course)
function passengerView(ride) {
  const contactable = DRIVER_ACTIVE_STATUSES.includes(ride.status);
  return {
    ...baseView(ride),
    pickupPin: ACTIVE_STATUSES.includes(ride.status) ? ride.pickupPin : null,
    shareToken: ride.shareToken,
    driver: driverSummary(ride, { withPhone: contactable }),
    myRating: ratingBy(ride, 'PASSENGER'),
  };
}

// Vue chauffeur : jamais le code de prise en charge (le passager le lui donne)
function driverView(ride, commissionPercent = 0) {
  const contactable = DRIVER_ACTIVE_STATUSES.includes(ride.status);
  const amount = ride.finalPrice ?? ride.totalPrice;
  // Gains estimés du chauffeur : prix payé par le passager + réduction promo
  // (prise en charge par Raha) - commission Raha
  const gross = amount + (ride.discount || 0);
  return {
    ...baseView(ride),
    passenger: ride.user ? {
      id: ride.user.id,
      name: `${ride.user.firstName} ${(ride.user.lastName || '').slice(0, 1)}.`.trim(),
      photoUrl: ride.user.avatarUrl,
      rating: Math.round((ride.user.ratingAvg ?? 5) * 10) / 10,
      phone: contactable ? ride.user.phone : null,
    } : null,
    earnings: { gross, commission: Math.round((gross * commissionPercent) / 100), net: gross - Math.round((gross * commissionPercent) / 100) },
    myRating: ratingBy(ride, 'DRIVER'),
  };
}

// Vue Raha Ops : tout
function adminView(ride) {
  return {
    ...passengerView(ride),
    passenger: ride.user ? { id: ride.user.id, name: `${ride.user.firstName} ${ride.user.lastName}`, phone: ride.user.phone } : null,
    driver: driverSummary(ride, { withPhone: true }),
    offersCount: ride.offersCount,
    ratings: ride.ratings || [],
  };
}

module.exports = { RIDE_INCLUDE, ACTIVE_STATUSES, DRIVER_ACTIVE_STATUSES, passengerView, driverView, adminView, driverSummary };
