'use strict';

/**
 * Flattens a Ktemia results page into fields a Zap can map directly
 * ("Top Price", "Top Seller") plus a `results` list of the same shape.
 * Nothing is invented: every value is read from the API response.
 */

const minBy = (items, fn) =>
  items.reduce((best, item) => (best === undefined || fn(item) < fn(best) ? item : best), undefined);

function providerName(page, code) {
  const providers = page.providers || {};
  const entry = providers[code];
  return (entry && entry.name) || code || null;
}

function airlineName(page, code) {
  const airlines = ((page.availableFilters || {}).airlines || []).find((a) => a.value === code);
  return (airlines && airlines.label) || code || null;
}

function flight(page, f) {
  const legs = f.legs || [];
  const out = legs[0] || {};
  const back = legs[1];
  const options = f.bookingOptions || [];
  const cheapest = minBy(options, (o) => Number(o.totalPrice));
  const segments = out.segments || [];
  return {
    id: f.id,
    price: cheapest ? cheapest.totalPrice : null,
    currency: cheapest ? cheapest.currency : null,
    priceFormatted: cheapest ? cheapest.formattedTotalPrice : null,
    cheapestSeller: cheapest ? providerName(page, cheapest.providerCode) : null,
    sellerCount: f.totalProviders != null ? f.totalProviders : options.length,
    airline: segments[0] ? airlineName(page, segments[0].airline) : null,
    flightNumbers: segments.map((s) => `${s.airline} ${s.flightNumber}`).join(', '),
    origin: segments[0] ? segments[0].origin : null,
    destination: segments.length ? segments[segments.length - 1].destination : null,
    departure: out.departure || null,
    arrival: out.arrival || null,
    stops: out.stops != null ? out.stops : null,
    durationMinutes: out.duration != null ? out.duration : null,
    returnDeparture: back ? back.departure : null,
    returnArrival: back ? back.arrival : null,
    returnStops: back ? back.stops : null,
    isBest: Boolean(f.isBest),
    isCheapest: Boolean(f.isCheapest),
  };
}

function money(m) {
  return m && typeof m === 'object' ? m.amount : null;
}

function hotel(page, h) {
  const best = h.bestOption || {};
  const loc = h.location || {};
  return {
    id: h.id,
    name: h.name,
    stars: h.stars != null ? h.stars : null,
    rating: h.rating ? h.rating.score : null,
    ratingLabel: h.rating ? h.rating.label : null,
    reviewCount: h.rating ? h.rating.reviewCount : null,
    neighborhood: loc.neighborhood || null,
    city: loc.city || null,
    // Total with taxes; when a seller only gives a before-tax rate, that rate.
    price: money(best.totalPrice) != null ? money(best.totalPrice) : money(best.price),
    priceIncludesTax: money(best.totalPrice) != null,
    priceBeforeTax: money(best.price),
    currency: (best.totalPrice && best.totalPrice.currency) || (best.price && best.price.currency) || null,
    priceFormatted: (best.totalPrice && best.totalPrice.formatted) || (best.price && best.price.formatted) || null,
    cheapestSeller: best.provider || null,
    sellerCount: h.optionCount != null ? h.optionCount : null,
    usualPrice: money(h.usualPrice),
  };
}

function car(page, c) {
  const best = c.bestOption || {};
  const info = c.car || {};
  return {
    id: c.id,
    car: info.name || null,
    carClass: info.class || null,
    passengers: info.passengers != null ? info.passengers : null,
    transmission: info.transmission || null,
    agency: c.agency ? c.agency.name : null,
    price: money(best.price) != null ? money(best.price) : money(c.price),
    pricePerDay: money(best.perDay),
    currency: (best.price && best.price.currency) || (c.price && c.price.currency) || null,
    priceFormatted: (best.price && best.price.formatted) || (c.price && c.price.formatted) || null,
    cheapestSeller: providerName(page, best.provider),
    sellerCount: c.optionCount != null ? c.optionCount : null,
    freeCancellation: best.freeCancellation != null ? best.freeCancellation : null,
    pickupAddress: c.pickup ? c.pickup.address : null,
  };
}

const SHAPES = { flights: flight, hotels: hotel, cars: car };

/** One Zapier output object for a results page of `vertical` ("flights" | "hotels" | "cars"). */
function page(vertical, body, searchToken) {
  const rows = (body[vertical] || []).map((item) => SHAPES[vertical](body, item));
  const top = rows[0] || {};
  const cheapest = minBy(rows.filter((r) => r.price != null), (r) => Number(r.price)) || {};
  const out = {
    status: rows.length ? 'results' : 'no_results',
    searchToken,
    nextToken: body.nextToken || null,
    page: body.page != null ? body.page : null,
    totalResults: body.totalResults != null ? body.totalResults : rows.length,
    resultCount: rows.length,
    hasMore: Boolean(body.hasMore),
    lowestPrice: cheapest.price != null ? cheapest.price : null,
    lowestPriceFormatted: cheapest.priceFormatted || null,
    lowestPriceSeller: cheapest.cheapestSeller || null,
  };
  for (const [key, value] of Object.entries(top)) out[`top_${key}`] = value;
  out.results = rows;
  return out;
}

module.exports = { page };

/** Booking options from a /details response, cheapest first, each with its booking link. */
function details(vertical, body) {
  const amount = (v) => (v && typeof v === 'object' ? v.amount : v);
  const options = (body.bookingOptions || []).map((o) => {
    let seller;
    if (vertical === 'flights') seller = providerName(body, o.providerCode);
    else if (o.provider && typeof o.provider === 'object') seller = o.provider.name || o.provider.code;
    else seller = o.provider || null;
    const total = amount(o.totalPrice) != null ? amount(o.totalPrice) : amount(o.price);
    return {
      seller,
      price: total != null ? total : null,
      currency: o.currency || (o.totalPrice && o.totalPrice.currency) || (o.price && o.price.currency) || null,
      priceFormatted: o.formattedTotalPrice || (o.totalPrice && o.totalPrice.formatted) || (o.price && o.price.formatted) || null,
      bookingUrl: o.providerUrl || null,
      freeCancellation:
        o.cancellation && typeof o.cancellation === 'object' ? Boolean(o.cancellation.free) : undefined,
    };
  });
  options.sort((a, b) => (a.price == null) - (b.price == null) || Number(a.price) - Number(b.price));
  const cheapest = options[0] || {};
  let name = null;
  if (vertical === 'hotels' && body.property) name = body.property.name || null;
  if (vertical === 'cars' && body.car) name = body.car.name || null;
  return {
    resultId: body.resultId,
    name,
    optionCount: options.length,
    cheapestPrice: cheapest.price != null ? cheapest.price : null,
    cheapestPriceFormatted: cheapest.priceFormatted || null,
    cheapestSeller: cheapest.seller || null,
    cheapestBookingUrl: cheapest.bookingUrl || null,
    bookingOptions: options,
  };
}

module.exports.details = details;
