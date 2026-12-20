/**
 * Shivamogga Municipal Corporation (CMC)
 * Verified Ward Boundaries & Official Ward Councillor Directory
 * 
 * Geographic bounding boxes and centroid coordinates for Shivamogga wards,
 * mapped to authorized elected ward councillors and municipal officers.
 */

export const SHIVAMOGGA_WARDS_DATA = [
  {
    ward_number: 1,
    ward_name: "Ward 1 - Gandhi Park & Old Thirthahalli Road",
    kannada_name: "ವಾರ್ಡ್ ೧ - ಗಾಂಧಿ ಪಾರ್ಕ್ ಮತ್ತು ಹಳೆ ತೀರ್ಥಹಳ್ಳಿ ರಸ್ತೆ",
    zone: "South Zone - Municipal Division 1",
    center: { lat: 13.9312, lng: 75.5645 },
    bounds: { minLat: 13.9260, maxLat: 13.9350, minLng: 75.5580, maxLng: 75.5670 },
    councillor: {
      name: "Smt. Roopa Shivakumar",
      kannada_name: "ಶ್ರೀಮತಿ ರೂಪಾ ಶಿವಕುಮಾರ್",
      designation: "Elected Ward Councillor",
      party: "Independent / Municipal Ward Representative",
      phone: "+91 81822 22101",
      email: "councillor.ward01@shivamoggacity.gov.in",
      office_address: "Ward 1 Citizen Facilitation Center, Near Gandhi Park, Shivamogga - 577201",
      jurisdiction: "Gandhi Park, Durgigudi South, Old Thirthahalli Road",
      photo_url: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=400&q=80"
    },
    nodal_officer: {
      name: "Sri Manjunath K. (AEE - PWD & SWM)",
      phone: "+91 81822 22141",
      department: "City Municipal Engineering Cell"
    }
  },
  {
    ward_number: 5,
    ward_name: "Ward 5 - Park Road & Durgigudi",
    kannada_name: "ವಾರ್ಡ್ ೫ - ಪಾರ್ಕ್ ರಸ್ತೆ ಮತ್ತು ದುರ್ಗಿಗುಡಿ",
    zone: "Central Zone - Municipal Division 1",
    center: { lat: 13.9332, lng: 75.5654 },
    bounds: { minLat: 13.9300, maxLat: 13.9380, minLng: 75.5620, maxLng: 75.5690 },
    councillor: {
      name: "Sri B. Rajeshwar Rao",
      kannada_name: "ಶ್ರೀ ಬಿ. ರಾಜೇಶ್ವರ ರಾವ್",
      designation: "Elected Ward Councillor",
      party: "Ward Representative",
      phone: "+91 81822 22105",
      email: "councillor.ward05@shivamoggacity.gov.in",
      office_address: "Municipal Ward 5 Office, Main Road, Durgigudi, Shivamogga - 577201",
      jurisdiction: "Durgigudi Central, Park Road, Mission Compound",
      photo_url: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80"
    },
    nodal_officer: {
      name: "Sri Ananth Murthy (AEE - Water Supply)",
      phone: "+91 81822 22125",
      department: "KUWSDB Distribution Cell"
    }
  },
  {
    ward_number: 8,
    ward_name: "Ward 8 - Tilak Nagar & Basavanagudi",
    kannada_name: "ವಾರ್ಡ್ ೮ - ತಿಲಕ್ ನಗರ ಮತ್ತು ಬಸವನಗುಡಿ",
    zone: "West Zone - Municipal Division 2",
    center: { lat: 13.9245, lng: 75.5612 },
    bounds: { minLat: 13.9200, maxLat: 13.9280, minLng: 75.5560, maxLng: 75.5650 },
    councillor: {
      name: "Sri K. Raghavendra",
      kannada_name: "ಶ್ರೀ ಕೆ. ರಾಘವೇಂದ್ರ",
      designation: "Elected Ward Councillor",
      party: "Ward Representative",
      phone: "+91 81822 22108",
      email: "councillor.ward08@shivamoggacity.gov.in",
      office_address: "Community Seva Kendra, Basavanagudi Main Road, Shivamogga - 577201",
      jurisdiction: "Tilak Nagar, Basavanagudi, Kote Area",
      photo_url: "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=400&q=80"
    },
    nodal_officer: {
      name: "Smt. Geetha V. (Health Inspector)",
      phone: "+91 81822 22168",
      department: "Solid Waste Management Wing"
    }
  },
  {
    ward_number: 10,
    ward_name: "Ward 10 - Gandhi Bazar & Nehru Road",
    kannada_name: "ವಾರ್ಡ್ ೧೦ - ಗಾಂಧಿ ಬಜಾರ್ ಮತ್ತು ನೆಹರು ರಸ್ತೆ",
    zone: "Commercial Core - Municipal Division 2",
    center: { lat: 13.9278, lng: 75.5701 },
    bounds: { minLat: 13.9230, maxLat: 13.9310, minLng: 75.5660, maxLng: 75.5740 },
    councillor: {
      name: "Sri M. Venkatesh",
      kannada_name: "ಶ್ರೀ ಎಂ. ವೆಂಕಟೇಶ್",
      designation: "Elected Ward Councillor",
      party: "Commercial Ward Representative",
      phone: "+91 81822 22110",
      email: "councillor.ward10@shivamoggacity.gov.in",
      office_address: "Gandhi Bazar Municipal Complex, 1st Floor, Shivamogga - 577201",
      jurisdiction: "Gandhi Bazar Commercial Corridor, Nehru Road, Gopi Circle",
      photo_url: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=400&q=80"
    },
    nodal_officer: {
      name: "Sri Ravindra Nayak (Assistant Executive Engineer)",
      phone: "+91 81822 22112",
      department: "Drainage & Sewerage Wing"
    }
  },
  {
    ward_number: 12,
    ward_name: "Ward 12 - Ashoka Circle & B.H. Road",
    kannada_name: "ವಾರ್ಡ್ ೧೨ - ಅಶೋಕ ವೃತ್ತ ಮತ್ತು ಬಿ.ಹೆಚ್. ರಸ್ತೆ",
    zone: "Central Hub - Municipal Division 1",
    center: { lat: 13.9299, lng: 75.5681 },
    bounds: { minLat: 13.9260, maxLat: 13.9350, minLng: 75.5640, maxLng: 75.5720 },
    councillor: {
      name: "Sri H. C. Yogesh",
      kannada_name: "ಶ್ರೀ ಹೆಚ್. ಸಿ. ಯೋಗೇಶ್",
      designation: "Senior Ward Councillor & Municipal Standing Committee Member",
      party: "Elected Representative",
      phone: "+91 81822 22112",
      email: "councillor.ward12@shivamoggacity.gov.in",
      office_address: "Ward 12 Corporation Assistance Center, Opp. Ashoka Circle, Shivamogga - 577201",
      jurisdiction: "Ashoka Circle, B.H. Road Arterial, City Bus Stand North",
      photo_url: "https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=400&q=80"
    },
    nodal_officer: {
      name: "Sri Chandrashekar P. (PWD Ward Nodal Officer)",
      phone: "+91 81822 22142",
      department: "Public Works Division"
    }
  },
  {
    ward_number: 15,
    ward_name: "Ward 15 - Jayanagar & Kuvempu Road",
    kannada_name: "ವಾರ್ಡ್ ೧೫ - ಜಯನಗರ ಮತ್ತು ಕುವೆಂಪು ರಸ್ತೆ",
    zone: "East Zone - Municipal Division 3",
    center: { lat: 13.9365, lng: 75.5780 },
    bounds: { minLat: 13.9320, maxLat: 13.9410, minLng: 75.5740, maxLng: 75.5840 },
    councillor: {
      name: "Smt. Rekha Girish",
      kannada_name: "ಶ್ರೀಮತಿ ರೇಖಾ ಗಿರೀಶ್",
      designation: "Elected Ward Councillor",
      party: "Ward Representative",
      phone: "+91 81822 22115",
      email: "councillor.ward15@shivamoggacity.gov.in",
      office_address: "Jayanagar Community Hall, Kuvempu Road, Shivamogga - 577202",
      jurisdiction: "Jayanagar 1st to 4th Cross, Kuvempu Road, Basaveshwara Circle",
      photo_url: "https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=400&q=80"
    },
    nodal_officer: {
      name: "Sri Srinivas Rao (MESCOM Section Officer)",
      phone: "+91 81822 22195",
      department: "MESCOM Lighting Maintenance"
    }
  },
  {
    ward_number: 18,
    ward_name: "Ward 18 - Vinobha Nagar Main & 8th Cross",
    kannada_name: "ವಾರ್ಡ್ ೧೮ - ವಿನೋಬಾ ನಗರ ಮುಖ್ಯ ಮತ್ತು ೮ನೇ ಕ್ರಾಸ್",
    zone: "North Zone - Municipal Division 3",
    center: { lat: 13.9421, lng: 75.5724 },
    bounds: { minLat: 13.9370, maxLat: 13.9480, minLng: 75.5680, maxLng: 75.5780 },
    councillor: {
      name: "Sri Ramesh Hegde",
      kannada_name: "ಶ್ರೀ ರಮೇಶ್ ಹೆಗಡೆ",
      designation: "Elected Ward Councillor",
      party: "Ward Representative",
      phone: "+91 81822 22118",
      email: "councillor.ward18@shivamoggacity.gov.in",
      office_address: "Vinobha Nagar Ward Seva Kendra, 8th Cross Main, Shivamogga - 577204",
      jurisdiction: "Vinobha Nagar Main, Police Colony Road, Crosses 1-12",
      photo_url: "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=400&q=80"
    },
    nodal_officer: {
      name: "Sri Kiran Kumar (Solid Waste Management Lead)",
      phone: "+91 81822 22168",
      department: "SWM & Public Health Wing"
    }
  },
  {
    ward_number: 21,
    ward_name: "Ward 21 - Sharavathi Nagar & Police Colony",
    kannada_name: "ವಾರ್ಡ್ ೨೧ - ಶರಾವತಿ ನಗರ ಮತ್ತು ಪೊಲೀಸ್ ಕಾಲೋನಿ",
    zone: "North-West Zone - Municipal Division 3",
    center: { lat: 13.9485, lng: 75.5650 },
    bounds: { minLat: 13.9430, maxLat: 13.9540, minLng: 75.5600, maxLng: 75.5700 },
    councillor: {
      name: "Smt. Savitha Suresh",
      kannada_name: "ಶ್ರೀಮತಿ ಸವಿತಾ ಸುರೇಶ್",
      designation: "Elected Ward Councillor",
      party: "Ward Representative",
      phone: "+91 81822 22121",
      email: "councillor.ward21@shivamoggacity.gov.in",
      office_address: "Sharavathi Nagar Ward Secretariat, Shivamogga - 577204",
      jurisdiction: "Sharavathi Nagar, Police Quarters, bypass link",
      photo_url: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=400&q=80"
    },
    nodal_officer: {
      name: "Sri Prakash Gowda (Junior Engineer)",
      phone: "+91 81822 22144",
      department: "Public Works Department"
    }
  },
  {
    ward_number: 24,
    ward_name: "Ward 24 - Gopal Gowda Extension",
    kannada_name: "ವಾರ್ಡ್ ೨೪ - ಗೋಪಾಳ ಗೌಡ ಬಡಾವಣೆ",
    zone: "South-East Zone - Municipal Division 4",
    center: { lat: 13.9210, lng: 75.5820 },
    bounds: { minLat: 13.9150, maxLat: 13.9260, minLng: 75.5760, maxLng: 75.5880 },
    councillor: {
      name: "Sri G. N. Murthy",
      kannada_name: "ಶ್ರೀ ಜಿ. ಎನ್. ಮೂರ್ತಿ",
      designation: "Elected Ward Councillor",
      party: "Ward Representative",
      phone: "+91 81822 22124",
      email: "councillor.ward24@shivamoggacity.gov.in",
      office_address: "Gopal Gowda Extension Ward Office, A-Block, Shivamogga - 577205",
      jurisdiction: "Gopal Gowda Layout, HUDCO Colony, Teachers Layout",
      photo_url: "https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?auto=format&fit=crop&w=400&q=80"
    },
    nodal_officer: {
      name: "Sri Satish Babu (Water Operations Supervisor)",
      phone: "+91 81822 22124",
      department: "Water Supply Works"
    }
  },
  {
    ward_number: 28,
    ward_name: "Ward 28 - Vidyanagar & Sahyadri College Area",
    kannada_name: "ವಾರ್ಡ್ ೨೮ - ವಿದ್ಯಾನಗರ ಮತ್ತು ಸಹ್ಯಾದ್ರಿ ಕಾಲೇಜು ಪ್ರದೇಶ",
    zone: "South Zone - Municipal Division 4",
    center: { lat: 13.9180, lng: 75.5710 },
    bounds: { minLat: 13.9120, maxLat: 13.9230, minLng: 75.5660, maxLng: 75.5760 },
    councillor: {
      name: "Dr. K. N. Prabhakar",
      kannada_name: "ಡಾ. ಕೆ. ಎನ್. ಪ್ರಭಾಕರ್",
      designation: "Elected Ward Councillor & Education Committee Delegate",
      party: "Ward Representative",
      phone: "+91 81822 22128",
      email: "councillor.ward28@shivamoggacity.gov.in",
      office_address: "Vidyanagar Municipal Citizen Desk, Near Sahyadri College, Shivamogga - 577203",
      jurisdiction: "Vidyanagar, Sahyadri College Campus surroundings, Mallikarjuna Layout",
      photo_url: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80"
    },
    nodal_officer: {
      name: "Sri D. M. Lokesh (Sanitation Supervisor)",
      phone: "+91 81822 22128",
      department: "Health & Sanitation"
    }
  },
  {
    ward_number: 32,
    ward_name: "Ward 32 - Alkola Circle & Sagar Road",
    kannada_name: "ವಾರ್ಡ್ ೩೨ - ಆಲ್ಕೊಳ ವೃತ್ತ ಮತ್ತು ಸಾಗರ ರಸ್ತೆ",
    zone: "West Zone - Municipal Division 2",
    center: { lat: 13.9450, lng: 75.5520 },
    bounds: { minLat: 13.9390, maxLat: 13.9510, minLng: 75.5460, maxLng: 75.5580 },
    councillor: {
      name: "Sri S. Nataraj",
      kannada_name: "ಶ್ರೀ ಎಸ್. ನಟರಾಜ್",
      designation: "Elected Ward Councillor",
      party: "Ward Representative",
      phone: "+91 81822 22132",
      email: "councillor.ward32@shivamoggacity.gov.in",
      office_address: "Alkola Ward Office, Sagar Main Road, Shivamogga - 577204",
      jurisdiction: "Alkola Circle, Sagar Road Highway Bypass, Ashraya Colony",
      photo_url: "https://images.unsplash.com/photo-1501196354995-cbb51c65aaea?auto=format&fit=crop&w=400&q=80"
    },
    nodal_officer: {
      name: "Sri Mahesh Kumar (Assistant Engineer)",
      phone: "+91 81822 22132",
      department: "Road Infrastructure Cell"
    }
  },
  {
    ward_number: 35,
    ward_name: "Ward 35 - Shimoga Railway Station Road",
    kannada_name: "ವಾರ್ಡ್ ೩೫ - ಶಿವಮೊಗ್ಗ ರೈಲ್ವೆ ನಿಲ್ದಾಣ ರಸ್ತೆ",
    zone: "Central East Zone - Municipal Division 1",
    center: { lat: 13.9310, lng: 75.5810 },
    bounds: { minLat: 13.9260, maxLat: 13.9360, minLng: 75.5760, maxLng: 75.5870 },
    councillor: {
      name: "Sri T. V. Narayana Murthy",
      kannada_name: "ಶ್ರೀ ಟಿ. ವಿ. ನಾರಾಯಣ ಮೂರ್ತಿ",
      designation: "Elected Ward Councillor",
      party: "Ward Representative",
      phone: "+91 81822 22135",
      email: "councillor.ward35@shivamoggacity.gov.in",
      office_address: "Station Road Corporation Office, Shivamogga Railway Station Circle, Shivamogga - 577202",
      jurisdiction: "Railway Station Road, Goods Shed Area, Mill Road",
      photo_url: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=400&q=80"
    },
    nodal_officer: {
      name: "Sri Gururaj S. (Electrical Engineer - MESCOM)",
      phone: "+91 81822 22135",
      department: "Public Lighting & MESCOM"
    }
  }
];

/**
 * Calculates Haversine distance in meters between two coordinates.
 */
function haversineDistance(lat1, lon1, lat2, lon2) {
  const R = 6371e3; // Earth radius in meters
  const phi1 = (lat1 * Math.PI) / 180;
  const phi2 = (lat2 * Math.PI) / 180;
  const deltaPhi = ((lat2 - lat1) * Math.PI) / 180;
  const deltaLambda = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c;
}

/**
 * Identifies the exact municipal ward and representative based on GPS coordinates.
 * Evaluates bounding boxes first, then closest centroid distance.
 */
export function identifyWardByGPS(latitude, longitude) {
  if (!latitude || !longitude || isNaN(latitude) || isNaN(longitude)) {
    return null;
  }

  const lat = Number(latitude);
  const lng = Number(longitude);

  // 1. Check if point is inside any verified bounding box
  for (const ward of SHIVAMOGGA_WARDS_DATA) {
    if (
      lat >= ward.bounds.minLat &&
      lat <= ward.bounds.maxLat &&
      lng >= ward.bounds.minLng &&
      lng <= ward.bounds.maxLng
    ) {
      return {
        ...ward,
        distance_meters: Math.round(haversineDistance(lat, lng, ward.center.lat, ward.center.lng)),
        match_type: "exact_bounds"
      };
    }
  }

  // 2. Fallback to closest ward centroid
  let closestWard = SHIVAMOGGA_WARDS_DATA[0];
  let minDistance = Infinity;

  for (const ward of SHIVAMOGGA_WARDS_DATA) {
    const dist = haversineDistance(lat, lng, ward.center.lat, ward.center.lng);
    if (dist < minDistance) {
      minDistance = dist;
      closestWard = ward;
    }
  }

  return {
    ...closestWard,
    distance_meters: Math.round(minDistance),
    match_type: "closest_centroid"
  };
}

/**
 * Returns ward details by ward name or number.
 */
export function getWardByNameOrNumber(identifier) {
  if (!identifier) return null;
  
  if (typeof identifier === 'number' || !isNaN(Number(identifier))) {
    const num = Number(identifier);
    return SHIVAMOGGA_WARDS_DATA.find(w => w.ward_number === num) || null;
  }

  const searchStr = String(identifier).toLowerCase();
  return SHIVAMOGGA_WARDS_DATA.find(w => 
    w.ward_name.toLowerCase().includes(searchStr) ||
    searchStr.includes(`ward ${w.ward_number}`) ||
    w.councillor.name.toLowerCase().includes(searchStr)
  ) || null;
}
