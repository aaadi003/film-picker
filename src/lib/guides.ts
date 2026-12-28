export const guides = {
  "hindi-comedies": {
    title: "Hindi comedies under two hours",
    intro: "Three very different kinds of trouble, from an awkward dinner to a missing pair of jackfruits. Take your pick by how much time you have before bed.",
    films: [
      { id: 15411, title: "Bheja Fry", year: 2007, runtime: 95, image: "/Ami7aE1WQjOITDH4mTYF6CGQbfy.jpg",
        reason: "For the friend who loves a good impression. An invitation to dinner goes spectacularly wrong, and a few phone calls are all it takes to turn one flat into a very uncomfortable place to be." },
      { id: 53284, title: "Do Dooni Chaar", year: 2010, runtime: 111, image: "/bkGgYyFsgCfEwMDhpJuLFsFVMGw.jpg",
        reason: "The gentlest choice here. A Delhi family wants to trade a scooter for a car. Half the fun is watching everyone try to agree on what they can afford, and the other half is Rishi Kapoor and Neetu Kapoor bickering like they’ve been at it for decades." },
      { id: 946025, title: "Kathal", year: 2023, runtime: 115, image: "/ysChlwbKSeTrvqPZhbFYvN28pcy.jpg",
        reason: "Choose this one if your group likes a mystery. A police officer has to track down two missing jackfruits. The investigation gets funnier as the list of people taking it seriously grows longer." },
    ],
  },
  "family-movies": {
    title: "Family movies for the weekend",
    intro: "A quick laugh before dinner, a quiet afternoon or a room full of people who want an adventure. Here are four animated and live-action picks to suit the room.",
    films: [
      { id: 533, title: "Wallace & Gromit: The Curse of the Were-Rabbit", year: 2005, runtime: 85, image: "/Aqvtwgu1G4eEwIf8nSIxiCN5ewC.jpg",
        reason: "A vegetable contest and a very large rabbit make a surprisingly good monster movie. Pick this for a short evening and see who can spot the most jokes hidden in the shop signs." },
      { id: 8392, title: "My Neighbor Totoro", year: 1988, runtime: 86, image: "/zkThiZAaAie8Lw7RAc5yPTOewBV.jpg",
        reason: "For a rainy afternoon when everyone could use a quieter film. Two sisters explore a new house and the woods nearby. Their mother is in hospital, a thread worth knowing about if illness is a sensitive subject at home." },
      { id: 16859, title: "Kiki’s Delivery Service", year: 1989, runtime: 103, image: "/ooGaNXI2OYszAajCFdIXLr73E1S.jpg",
        reason: "A young witch takes her first job in a seaside town. The flying scenes are wonderful, but the small pleasures of settling into a bakery make this an especially good choice after a busy week." },
      { id: 346648, title: "Paddington 2", year: 2017, runtime: 104, image: "/iJgNOTSBNrC90U2xyYq9ln0b35o.jpg",
        reason: "For an audience that likes a chase. Paddington saves up for a pop-up book while a washed-up actor makes elaborate plans of his own. Stay for the credits if you have a Hugh Grant fan in the room." },
    ],
  },
};
export type GuideName = keyof typeof guides;
