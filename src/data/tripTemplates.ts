/**
 * Curated starting points for the most common Indian group trips.
 * "Plan this trip" sends the template into the trip creator, where the AI
 * builds the real plan for the user's own dates, budget and group size.
 *
 * Budgets are rough per-person backpacker costs (stay, food, local and
 * intercity transport, entry fees) from the listed start city.
 */
export type TripTemplate = {
  id: string;
  title: string;
  locations: string;
  startFrom: string;
  duration: number;
  budgetPerPerson: number;
  currency: "INR";
  tags: string[];
  description: string;
  /** what the AI is told about this trip's style */
  aiBrief: string;
  detailedPlan: { day: number; title: string; description: string }[];
};

export const tripTemplates: TripTemplate[] = [
  {
    id: "manali-kasol",
    title: "Manali + Kasol Mountain Escape",
    locations: "Manali, Solang, Kasol, Tosh",
    startFrom: "Delhi",
    duration: 6,
    budgetPerPerson: 12000,
    currency: "INR",
    tags: ["Famous", "Mountains", "Budget", "Group"],
    description: "The classic first Himachal trip: overnight Volvo, snow at Solang, cafes and a short trek in Parvati Valley.",
    aiBrief: "Backpacker group trip from Delhi by overnight Volvo. Manali (Old Manali cafes, Solang Valley, Hadimba) then Kasol with a day hike to Tosh. Hostels and homestays, local buses and shared cabs, budget food.",
    detailedPlan: [
      { day: 1, title: "Overnight Volvo from Delhi", description: "Evening bus from Majnu ka Tilla or ISBT Kashmere Gate to Manali." },
      { day: 2, title: "Old Manali", description: "Check in, Hadimba Temple, Vashisht hot springs, Old Manali cafes." },
      { day: 3, title: "Solang Valley", description: "Snow and adventure activities. Rohtang/Atal Tunnel if permits allow." },
      { day: 4, title: "Manali to Kasol", description: "Bus via Bhuntar. Evening by the Parvati river." },
      { day: 5, title: "Tosh day hike", description: "Bus to Barshaini, walk up to Tosh, back to Kasol by evening." },
      { day: 6, title: "Back to Delhi", description: "Overnight Volvo from Kasol/Bhuntar." },
    ],
  },
  {
    id: "goa-north-south",
    title: "Goa, North and South",
    locations: "Anjuna, Vagator, Panjim, Palolem",
    startFrom: "Mumbai",
    duration: 5,
    budgetPerPerson: 14000,
    currency: "INR",
    tags: ["Famous", "Beach", "Nightlife", "Group"],
    description: "Scooty rides, beach shacks and flea markets up north, then quiet beaches and kayaking down south.",
    aiBrief: "Group of friends from Mumbai by overnight train. North Goa nightlife and markets, Panjim Fontainhas, then South Goa (Palolem, Cola, Butterfly beach). Rent scooties, hostels in the north, beach huts in the south.",
    detailedPlan: [
      { day: 1, title: "Arrive, rent scooties", description: "Train to Thivim, hostel in Anjuna or Vagator, sunset at Chapora Fort." },
      { day: 2, title: "North Goa", description: "Anjuna flea market (Wed), Vagator, night market or club night." },
      { day: 3, title: "Panjim and Old Goa", description: "Fontainhas lanes, Basilica of Bom Jesus, river cruise." },
      { day: 4, title: "South Goa", description: "Move to Palolem. Kayaking, Butterfly beach boat trip." },
      { day: 5, title: "Head home", description: "Cola beach in the morning, train from Madgaon." },
    ],
  },
  {
    id: "rishikesh-weekend",
    title: "Rishikesh Long Weekend",
    locations: "Rishikesh, Shivpuri, Haridwar",
    startFrom: "Delhi",
    duration: 4,
    budgetPerPerson: 7000,
    currency: "INR",
    tags: ["Adventure", "Budget", "Spiritual", "Weekend"],
    description: "River rafting, cliff jumping, cafes by the Ganga and the Haridwar aarti, without taking leave.",
    aiBrief: "Budget long weekend from Delhi. White-water rafting from Shivpuri, Laxman Jhula and Tapovan cafes, Beatles Ashram, Neer Garh waterfall, Ganga aarti at Har Ki Pauri in Haridwar. Hostels, buses and shared autos.",
    detailedPlan: [
      { day: 1, title: "Reach Rishikesh", description: "Morning bus or train, Tapovan hostel, evening aarti at Triveni Ghat." },
      { day: 2, title: "Rafting day", description: "16 km rafting from Shivpuri, cliff jump, evening cafes." },
      { day: 3, title: "Waterfalls and ashram", description: "Neer Garh waterfall hike, Beatles Ashram, Ram Jhula." },
      { day: 4, title: "Haridwar and home", description: "Har Ki Pauri, then bus back to Delhi." },
    ],
  },
  {
    id: "rajasthan-jaipur-udaipur",
    title: "Rajasthan: Jaipur to Udaipur",
    locations: "Jaipur, Pushkar, Udaipur",
    startFrom: "Delhi",
    duration: 6,
    budgetPerPerson: 15000,
    currency: "INR",
    tags: ["Famous", "Culture", "Food", "History"],
    description: "Forts and bazaars in Jaipur, the lake town of Pushkar, and sunsets over Lake Pichola.",
    aiBrief: "Culture and food trip from Delhi by train. Jaipur (Amber Fort, Nahargarh sunset, Johari Bazaar), Pushkar (lake, Savitri temple hike), Udaipur (City Palace, Lake Pichola boat, Sajjangarh). Heritage hostels, trains and state buses.",
    detailedPlan: [
      { day: 1, title: "Jaipur", description: "Shatabdi from Delhi. Hawa Mahal, City Palace, Johari Bazaar food walk." },
      { day: 2, title: "Amber and Nahargarh", description: "Amber Fort morning, Panna Meena stepwell, Nahargarh sunset." },
      { day: 3, title: "Pushkar", description: "Bus to Pushkar. Ghats, Brahma temple, rooftop cafes." },
      { day: 4, title: "To Udaipur", description: "Savitri temple sunrise hike, then bus to Udaipur." },
      { day: 5, title: "Udaipur", description: "City Palace, Lake Pichola boat ride, Bagore ki Haveli show." },
      { day: 6, title: "Sajjangarh and home", description: "Monsoon Palace, then overnight train to Delhi." },
    ],
  },
  {
    id: "varanasi-3-days",
    title: "Varanasi in 3 Days",
    locations: "Varanasi, Sarnath",
    startFrom: "Delhi",
    duration: 3,
    budgetPerPerson: 6000,
    currency: "INR",
    tags: ["Spiritual", "Culture", "Food", "Budget"],
    description: "Sunrise boat rides, the Ganga aarti, old-city food lanes and a half day in Sarnath.",
    aiBrief: "Short culture trip by overnight train from Delhi. Ghats at sunrise by boat, Dashashwamedh aarti, Kashi Vishwanath, Assi ghat, Banaras food (kachori sabzi, lassi, malaiyo in winter), half day Sarnath. Guesthouses near Assi.",
    detailedPlan: [
      { day: 1, title: "Ghats", description: "Arrive, walk the ghats from Assi to Dashashwamedh, evening aarti." },
      { day: 2, title: "Sunrise and old city", description: "Sunrise boat ride, Kashi Vishwanath, food lanes, BHU campus." },
      { day: 3, title: "Sarnath", description: "Dhamek Stupa and museum, evening train home." },
    ],
  },
  {
    id: "gokarna-hampi",
    title: "Gokarna + Hampi Backpacker Loop",
    locations: "Gokarna, Hampi",
    startFrom: "Bengaluru",
    duration: 6,
    budgetPerPerson: 11000,
    currency: "INR",
    tags: ["Off-beat", "Beach", "Ruins", "Budget"],
    description: "Beach-hop on foot in Gokarna, then boulders, ruins and coracle rides in Hampi.",
    aiBrief: "Backpacker loop from Bengaluru by sleeper bus. Gokarna beach trek (Kudle, Om, Half Moon, Paradise), then overnight to Hampi: Virupaksha, Vittala temple, Hemakuta sunset, cycle or moped across the river to Hippie Island. Beach huts and guesthouses.",
    detailedPlan: [
      { day: 1, title: "Gokarna", description: "Overnight sleeper from Bengaluru, Kudle beach, Mahabaleshwar temple." },
      { day: 2, title: "Beach trek", description: "Walk Kudle to Om, Half Moon and Paradise beaches, boat back." },
      { day: 3, title: "To Hampi", description: "Overnight bus via Hubli to Hampi." },
      { day: 4, title: "Hampi ruins", description: "Virupaksha temple, Hemakuta hill, Vittala temple and stone chariot." },
      { day: 5, title: "Across the river", description: "Coracle ride, moped to Sanapur lake, Anjanadri hill sunset." },
      { day: 6, title: "Home", description: "Overnight bus or train back to Bengaluru." },
    ],
  },
];

export const findTemplate = (id: string | undefined) =>
  tripTemplates.find((t) => t.id === id);

/** State passed to /trip/new so the creator pre-fills from a template. */
export const templateToCreatorState = (t: TripTemplate) => ({
  title: t.title,
  description: `${t.aiBrief} Starting from ${t.startFrom}.`,
  days: t.duration,
  budgetPerPerson: t.budgetPerPerson,
});
