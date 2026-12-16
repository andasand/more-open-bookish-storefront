export const POEMS=[
  {
    "id": "hope",
    "title": "Hope is the thing with feathers",
    "author": "Emily Dickinson",
    "source": "https://www.gutenberg.org/cache/epub/12242/pg12242-images.html",
    "credit": "Public-domain early collected edition, via Project Gutenberg, eBook 12242.",
    "paragraphs": [
      "Hope is the thing with feathers\nThat perches in the soul,\nAnd sings the tune without the words,\nAnd never stops at all,",
      "And sweetest in the gale is heard;\nAnd sore must be the storm\nThat could abash the little bird\nThat kept so many warm.",
      "I 've heard it in the chillest land,\nAnd on the strangest sea;\nYet, never, in extremity,\nIt asked a crumb of me."
    ],
    "question": "What small thing has kept hope alive for you?"
  },
  {
    "id": "nobody",
    "title": "I'm nobody! Who are you?",
    "author": "Emily Dickinson",
    "source": "https://www.gutenberg.org/cache/epub/12242/pg12242-images.html",
    "credit": "Public-domain early collected edition, via Project Gutenberg, eBook 12242.",
    "paragraphs": [
      "I'm nobody! Who are you?\nAre you nobody, too?\nThen there 's a pair of us — don't tell!\nThey 'd banish us, you know.",
      "How dreary to be somebody!\nHow public, like a frog\nTo tell your name the livelong day\nTo an admiring bog!"
    ],
    "question": "Where do you feel free to be yourself without performing for anyone?"
  },
  {
    "id": "one-heart",
    "title": "If I can stop one heart from breaking",
    "author": "Emily Dickinson",
    "source": "https://www.gutenberg.org/cache/epub/12242/pg12242-images.html",
    "credit": "Public-domain early collected edition, via Project Gutenberg, eBook 12242.",
    "paragraphs": [
      "If I can stop one heart from breaking,\nI shall not live in vain;\nIf I can ease one life the aching,\nOr cool one pain,\nOr help one fainting robin\nUnto his nest again,\nI shall not live in vain."
    ],
    "question": "What small act of care could you offer this week?"
  }
];
export const STORIES=[
  {
    "id": "wind-sun",
    "title": "The North Wind and the Sun",
    "author": "Aesop · translated by George Fyler Townsend",
    "source": "https://www.gutenberg.org/files/21/21-h/21-h.htm",
    "credit": "Public-domain translation, via Project Gutenberg, eBook 21.",
    "paragraphs": [
      "THE NORTH WIND and the Sun disputed as to which was the most powerful, and agreed that he should be declared the victor who could first strip a wayfaring man of his clothes. The North Wind first tried his power and blew with all his might, but the keener his blasts, the closer the Traveler wrapped his cloak around him, until at last, resigning all hope of victory, the Wind called upon the Sun to see what he could do. The Sun suddenly shone out with all his warmth.",
      "The Traveler no sooner felt his genial rays than he took off one garment after another, and at last, fairly overcome with heat, undressed and bathed in a stream that lay in his path.",
      "Persuasion is better than Force."
    ],
    "question": "Where might a gentler approach make more room for understanding?"
  },
  {
    "id": "lion-mouse",
    "title": "The Lion and the Mouse",
    "author": "Aesop · translated by V. S. Vernon Jones",
    "source": "https://www.gutenberg.org/files/11339/11339-h/11339-h.htm",
    "credit": "Public-domain 1912 translation, via Project Gutenberg, eBook 11339.",
    "paragraphs": [
      "A Lion asleep in his lair was waked up by a Mouse running over his face. Losing his temper he seized it with his paw and was about to kill it. The Mouse, terrified, piteously entreated him to spare its life. \"Please let me go,\" it cried, \"and one day I will repay you for your kindness.\" The idea of so insignificant a creature ever being able to do anything for him amused the Lion so much that he laughed aloud, and good-humouredly let it go. But the Mouse's chance came, after all.",
      "One day the Lion got entangled in a net which had been spread for game by some hunters, and the Mouse heard and recognised his roars of anger and ran to the spot. Without more ado it set to work to gnaw the ropes with its teeth, and succeeded before long in setting the Lion free. \"There!\" said the Mouse, \"you laughed at me when I promised I would repay you: but now you see, even a Mouse can help a Lion.\""
    ],
    "question": "Who has helped you in a way you did not expect?"
  }
];
export const SESSION_GAP=30*60*1000;
export function chooseReadings(previous,cursor=-1,now=Date.now()){
 const valid=previous&&previous.version===1&&Number.isSafeInteger(previous.index)&&previous.index>=0&&Number.isFinite(previous.lastSeen)&&previous.lastSeen<=now+60000&&now-previous.lastSeen<SESSION_GAP&&POEMS.some(p=>p.id===previous.poemId)&&STORIES.some(s=>s.id===previous.storyId)&&previous.poemId===POEMS[previous.index%POEMS.length].id&&previous.storyId===STORIES[previous.index%STORIES.length].id;
 if(valid)return {selection:{...previous,lastSeen:now},renewed:false};
 const last=Number.isSafeInteger(cursor)&&cursor>=-1?cursor:-1;
 const index=(last+1)%6;
 return {selection:{version:1,index,poemId:POEMS[index%POEMS.length].id,storyId:STORIES[index%STORIES.length].id,lastSeen:now},renewed:true};
}
