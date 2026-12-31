// Compact Offline English Dictionary for Bento Word Games (Zero Network, Airplane Mode Ready)
// Curated familiar 4–10 letter words + rich pangram families for Letter Hive & future word games.

const RAW_WORDS = `
able ably ache ached aches aching acid acids acne acre acres acted actor adapt added adept admit adopt
adore adorn adult affix afoot after again agate agent agile aging agony agree ahead aided aimed aired
aisle alarm album alder alert algae alias alibi alien align alike alive allay alley allot allow alloy
aloft alone along aloof aloud alpha altar alter amass amaze amber amble amend amigo amino amiss amity
among ample amply amuse angel anger angle angry angst anime ankle annex annoy annul anode antic anvil
aorta apart aphid apple apply apron aptly arbor ardor arena argue arise armor aroma arose array arrow
arson artful ascot ashen ashes aside asked aspen asset atlas atoll atone attic audio audit augur aunts
avail avert avian avoid await awake award aware awash awful awoke axial axiom axles azure
babel bacon badge badly bagel baggy baked baker bakes baldy baled baler bales balky balls balmy banal
bands bandy bangs banjo banks bared barer bares barge barks barns baron basal based baser bases basic
basil basin basis basks baste batch bated baton batty baulk bawdy bayou beach beads beady beaks beams
beans beard bears beast beats beaux bevel bezel bible bicep biddy bided bides bidet bigot biked biker
bikes bilge bills billy binds binge bingo biome birch birds birth bison biter bites blabs black blade
blame bland blank blare blast blaze bleak bleat bleed bleep blend bless blimp blind blink bliss blitz
bloat blobs block bloke blond blood bloom blown blows bluer blues bluff blunt blurb blurs blurt blush
board boast boats bobby boded bodes bogey boggy bogus boils bolts bombs bonds boned boner bones bongo
bonus boobs books booms boons boors boost booth boots booty booze boozy borax bored borer bores borne
bosom bossy botch bough bound bouts bowed bowel bower bowls boxed boxer boxes brace bract brads brags
braid brain brake brand brash brass brave bravo brawl brawn brays bread break bream breed brews briar
bribe brick bride brief brier brigs brine bring brink briny brisk broad broil broke brood brook broom
broth brown brows bruin brunt brush brute bucks buddy budge buffs buggy bugle build built bulbs bulge
bulky bulls bully bumps bumpy bunch bunks bunny buoys burly burns burnt burps burrs burst buses bushy
busts busty butch butte butts buxom buyer bylaw bytes
cabal cabby cabin cable cacao cache cacti caddy cadet cadge caged cager cages cagey cairn caked cakes
calls calms calve camel cameo camps campy canal candy caned canes canny canoe canon caped caper capes
capon carat cards cared carer cares cargo carob carol carom carps carry carts carve cased cases casks
casts catch cater catty caulk cause caved caver caves cavil cease cedar ceded cedes cello cells cents
chafe chaff chain chair chalk champ chant chaos chaps chard charm chart chase chasm cheap cheat check
cheek cheer chefs chess chest chick chide chief child chili chill chime chimp china chink chino chins
chips chirp chive chock choir choke chomp chops chord chore chose chows chuck chugs chump chums chunk
churn chute cider cigar cilia cinch circa cited cites civet civic civil clack claim clamp clams clang
clank claps clash clasp class claws clays clean clear cleat cleft clerk click cliff climb clime cling
clink clips cloak clock clods clogs clone close cloth cloud clout clove clown clubs cluck clued clues
clump clung clunk coach coals coast coats cobra cocks cocky cocoa coded coder codes codex coeds coils
coins cokes colds colic colon color colts comas combo combs comes comet comfy comic comma conch condo
coned cones conga congo conic cooks cools coops coped copes copra copse coral cords cored corer cores
corgi corks corky corns corny corps costs coterie couch cough could count coupe coups court coven cover
coves covet covey cowed cower cowls coyly crabs crack craft crags cramp crams crane crank crape craps
crash crass crate crave crawl craws craze crazy creak cream credo creed creek creel creep creme crepe
crept cress crest crews cribs crick cried crier cries crime crimp crisp croak crock croft crone crony
crook croon crops cross croup crowd crown crows crude cruel cruet crumb crump crush crust crypt cubby
cubed cubes cubic cubit cuffs cuing culls cults cumin cupids curbs curds cured curer cures curia curie
curio curls curly curry curse curve curvy cushy cusps cuter cutes cutie cyber cycle cynic cysts
daddy dados daffy daily dairy daisy dales dally dames damns damps dance dandy dared darer dares darks
darns darts dated dater dates datum daubs daunt dawns dazed dazes deals dealt deans dears death debar
debit debts debug debut decal decay decks decor decoy decry deeds deems deeps deers defer defog deify
deign deism deist deity delay delft delis dells delta delve demon demos demur denim dense dents depot
depth derby desks deter detox deuce devil diary diced dicer dices dicey dicks dicky dicta diets digit
diked dikes dills dilly dimer dimes dimly dined diner dines dingo dings dingy dinky diode dippy dirge
dirks dirty disco discs disks ditch ditto ditty divan divas dived diver dives divot divvy dizzy docks
dodge dodgy dodos doers doest doeth doffs doges doggy dogie dogma doily doing doled doles dolls dolly
dolor dolts domed domes donor donut dooms doors dopey dorks dorky dorms dosed doses doter dotes dotty
doubt dough doula douse doves dowdy dowel dower downs downy dowry dowse doyen dozed dozen dozer dozes
drabs draft drags drain drake drama drams drank drape drawl drawn draws drays dread dream drear dregs
dress dried drier dries drift drill drily drink drips drive droid droll drone drool droop drops dross
drove drown drubs drugs druid drums drunk drupe dryad dryer dryly ducal ducat ducks ducky ducts duded
dudes duels duets duffs dukes dulls dully dulse dummy dumps dumpy dunce dunes dungs dungy dunks duped
duper dupes dural durst dusky dusts dusty dutch duvet dwarf dwell dwelt dyers dying
eager eagle eared earls early earns earth eased easel eases eaten eater eaves ebbed ebony ebook eclat
edema edged edger edges edict edify edits eerie egads egged egret eider eight eject eking elate elbow
elder elect elegy elfin elide elite elope elude elves email embed ember emcee emend emery emirs emits
emote empty enact ended ender endow endue enema enemy enjoy ennui enoki enrol ensue enter entry envoy
eosin epics epoch epoxy equal equip erase erect ergot erode erose erred error erupt essay ester ether
ethic ethos ethyl etude evade evens event every evict evils evoke exact exalt exams excel execs exert
exile exist exits expat expel extol extra exude exult eying
fable faced facer faces facet facts faded fader fades faggy fails faint fairs fairy faith faked faker
fakes fakir falls false famed fames fancy fangs fanny farce fared farer fares farms farro fasts fatal
fated fates fatty fatwa fault fauna fauns favor fawns faxed faxes fazed fazes fears feast feats fecal
feces feeds feels feign feint fella fells felly felon felts femme femur fence fends feral ferms ferns
ferny ferry fetal fetch feted fetes fetid fetus feuds fever fewer fiats fiber fibre ficus field fiend
fiery fifth fifty fight filch filed filer files filet fills filly films filmy filth final finch finds
fined finer fines finis finks finny fiord fired firer fires firms first firth fishs fishy fists fitly
fiver fives fixed fixer fixes fizzy fjord flabs flack flags flail flair flake flaky flame flank flaps
flare flash flask flats flays fleas fleck flees fleet flesh flick flied flier flies fling flint flips
flirt flits float flock floes flogs flood floor flops flora floss flour flout flown flows flubs flued
flues fluff fluid fluke fluky flume flung flunk flush flute flyby flyer foaled foams foamy focal focus
foehn fogey foggy foils foist folds folia folic folio folks folksy folly fonts foods fools foots foraged
foray force fords fores forge forgo forks forms forte forth forts forty forum fossa fosse fouls found
fount fours fouth fowls foxed foxes foyer frack frail frame franc frank frats fraud frays freak freed
freer frees fresh frets friar fried frier fries frill frisk fritz frizz frock frogs frond front frost
froth frown froze fruit frump fryer fudge fuels fugal fugue fulls fully fumed fumer fumes funds fungi
funks funky funny furor furry furze fused fusee fuses fusil fussy fusty futur fuzzy
gabby gable gaffe gaffs gaged gages gaily gains gaits galas gales galls gamba gamed gamer games gamey
gamin gamma gamut gaped gaper gapes garbs gases gasps gassy gated gates gator gaudy gauge gaunt gauzy
gavel gawks gawky gayer gayly gazed gazer gazes gears gecko geeks geeky geese gelds gelid gemot genes
genie genii genre gents genus geode germs germy getup ghost ghoul giant gibed gibes giddy gifts gilds
gills gilt gimme gimpy gipsy girds girls girly giros girth gists given giver gives gizmo glade glads
gland glans glare glass glaze glazy gleam glean glebe glees glens glide glims glint glitz gloat globe
globs gloms gloom glory gloss glove glows glued gluer glues gluey glugs glume gluts glyph gnarl gnash
gnats gnawn gnaws gnome goads goals goats godly goers goest goeth gofer going golds golem golfs golly
gonad goner gongs gonna goods goody gooey goofs goofy gooks goons goose gores gorge gorse goths gouge
gourd gouts gouty gowns grabs grace grade grads graft grail grain grams grand grant grape graph grapy
grasp grass grate grave gravy grays graze great grebe greed greek green greet greps greys grids grief
grill grime grimy grind grins gripe grips grist grits groan groat grogs groin groom grope gross group
grout grove growl grown grows grubs gruel gruff grump grunt guano guard guava guess guest guide guild
guile guilt guise gulag gulch gulfs gulls gully gulps gumbo gummy gunks gunky gunny guppy gurus gushy
gusto gusts gusty gutsy gutta guyed gybed gybes gyros
habit hacks hadst hafts haiku hails hairs hairy hajis hakes haled haler hales halls halma halos halts
halve hammy hands handy hangs hanks hanky hapax haply happy hardy hared harem hares harks harms harps
harpy harry harsh harts hasps haste hasty hatch hated hater hates hauls haunt haute haven haves havoc
hawed hawks hayed hazel hazer hazes heads heady heals heaps heard hears heart heath heats heave heavy
hedge heeds heels hefts hefty heirs heist helix hello hells helms helot helps hence henna henry herbs
herds herns heron heros hertz hewed hewer hexed hexes hicks hided hider hides highs hiked hiker hikes
hills hilly hilts hinds hinge hinny hints hippo hippy hired hirer hires hitch hived hives hoagy hoard
hoary hobby hobos hocks hocus hodad hoers hogan hoick hoist hokey hokum holds holed holes holey holly
homed homer homes homey homos honed honer hones honey honks honky honor hooch hoods hooey hoofs hooks
hooky hoops hoots hoped hoper hopes horah horal horde horns horny horse horsy hosed hoses hosts hotel
hotly hound houri hours house hovel hover howdy howff howks howls hubba hubby hucks huffs huffy huger
hulas hulks hulky hulls human humid humor humph humps humpy humus hunch hunks hunky hunts hurds hurls
hurly hurry hurst hurts husks husky hussy hutch hydra hydro hyena hying hymen hymns hyped hyper hypes
hypos hyrax
iambs icier icily icing icons ideal ideas idiom idiot idled idler idles idyll igloo ikons ileac ileal
ileum ileus iliac ilium image imago imams imbed imbue imide imine immix imped impel imply inane inapt
inarm inbox incur incus index indie indue inept inert infer infix infra ingoing inkier inkle inlay inlet
inner input inset inter intro inure inurn ionic irade irate irked irons irony isles islet issue itches
itchy items ivied ivies ivory ixias
jabot jacks jaded jades jager jaggs jaggy jails jakes jalap jambs japed japer japes jarls jatos jauks
jaunt jawan jawed jazzy jeans jeeze jeeps jeers jefes jehad jello jells jelly jemmy jenny jerks jerky
jests jetes jetty jewel jibba jibbs jibed jiber jibes jiffs jiffy jiggy jihad jills jilts jimmy jimpy
jingo jinks jinni jinns jived jiver jives jocko jocks joeys johns joins joint joist joked joker jokes
jokey jolly jolts jolty jones joram jorum jotas jotty joual jouks joule joust jowar jowed jowls jowly
joyed jubas jubes jucos judas judge judos jugal jugum juice juicy jujus juked jukes julep jumbo jumps
jumpy junco junks junky junta junto jural jurat jurel juror justs jutes jutty
kabab kabar kabob kafir kagus kaiak kails kains kakas kakis kalam kales kalif kalpa kames kamik kanas
kanes kanji kanzu kaons kapas kaphs kapok kappa kaput karns karoo karst karts kasha katas kauri kaval
kayak kayos kazoo kbars kebab kebob kecks kedge keefs keeks keels keens keeps keets keefs kefir kegel
keirs kelim kelly kelps kelpy kelts kemps kempt kenaf kench kendo kenos kente kepis kerbs kerfs kerne
kerns kerry ketch ketol kevel kevil keyer khadi khafs khaki khans khaph khats kheda kheth khets kibei
kibes kibla kicks kicksy kiddy kiefs kiers kikes kilim kills kilms kilos kilts kilty kinas kinda kinds
kines kings kinin kinks kinky kinos kiosk kippa kipps kirks kirns kissy kists kited kiter kites kithe
kiths kitty kivas kiwis klick kluge klugy klunk klutz knack knaps knars knaur knave knead kneed kneel
knees knell knelt knife knish knits knobs knock knoll knops knosp knots knout known knows knurl knurs
koala koans kobo kobos koels kohls koine kokam kokra kokum kolas kolos kombu konks kooks kooky kopek
kophs kopje koppa korai koras korat korma korus kotos kotow kraal kraft krait kraut kreep krewe krill
krona krone kroon krubi krais kudos kudus kudzu kukri kulak kumys kuras kurus kussos kvass kvell
kyack kyaks kyars kyats kylin kylix kyrie kytes kythe
label labia labor laced lacer laces lacey lacks laded laden lader lades ladle lager laich laics laigh
laird lairs laith laity laked laker lakes lakhs lalls lamas lambs lamby lamed lamer lames lamia lamps
lanai lance lands lanes lanky lapin lapis lapse larch lards lardy laree lares large largo laris larks
larky larum larva lased laser lases lassi lasso lasts latch lated laten later latex lathe lathi laths
lathy latke latte lauan lauds laugh laura laval lavas laved laver laves lawed lawns lawny laxer laxes
laxly layed layer layin layup lazar lazed lazes leach leads leady leafs leafy leaks leaky leans leant
leaps leapt learn lears leary lease leash least leave leavy leben ledge ledgy leech leeks leers leery
leets lefts lefty legal leger leges leggy legit lehrs lehwa leish leman lemme lemon lemur lends lenes
lenis lenos lense lenti lento leone leper lepta lesbo leses letch lethe letup leuds levee level lever
levin levis lewis lexes lexis lezzy liang liard liars libel liber libra libri licit licks lidar lidos
liege liens liers lieus lieve lifer lifts ligan liger light liked liken liker likes lilac lilos lilts
liman limas limba limbi limbo limbs limby limed limen limes limey limit limns limos limpa limps linac
lindy lined linen liner lines liney linga lingo lings lingy linin links linky linns lino linos lints
linty linum lions lipid lipin lippy liras lirot lisle lisps lists litai litas liter lithe litho litre
lived liven liver lives livid livre llama llano loach loads loafs loams loamy loans loath lobar lobby
lobed lobes lobos local lochs locks locos locum locus loden lodes lodge lofts lofty logan loges loggy
logia logic login logio logos loins lolls lolly loner longs lonks looby looks looms loons loony loops
loopy loose loots loped loper lopes loppy loral loran lords lores loris lorn lorry losel loser loses
lossy lotah lotas lotes lotic lotos lotte lotto lotus lough louie louis louma loupe loups lours loury
louse lousy louts lovat loved lover loves lowed lower lowes lowly lowse loxed loxes loyal luaus lubed
lubes luces lucid lucks lucky lucre ludes ludic luffa luffs luged luger luges lulls lulus lumen lumps
lumpy lunar lunas lunch lunes lunet lunge lungi lungs lunks lunts lupin lupus lurch lured lurer lures
lurid lurks lusts lusty lusus lutea luted lutes luxes lweis lyard lyart lyase lycea lycee lying lymph
lynch lyres lyric lysed lyses lysin lysis lyssa lytic lytta
maars mabes macaw maced macer maces mache macho machs macks macle macon macro madam madly madre mafia
mafic mages magic magma magot magus mahoe maids maile maill mails maims mains mairs maist maize major
makar maker makes makos malar males malic malls malms malmy malts malty mamas mamba mambo mamey mamie
mamma mammy manas manat maned manes manga mange mango mangy mania manic manly manna manor manos
manse manta manus maple maqui march marcs mares marge maria marka marks marls marly marry marse marsh
marts marvy maser mashy masks mason massa masse massy masts match mated mater mates matey maths matin
matte matts matza matzo mauds mauls maund mauts mauve maven mavie mavin mavis mawed maxes maxim maxis
mayan mayas maybe mayed mayor mayst mazed mazer mazes mbira meads meals mealy means meant meany meats
meaty mecca medal media medic medii meeds meets meiny melds melee melic mells melon melos melts melty
memes memos menad mends mensa mense mensh menta menus meous meows mercy merde merer meres merge merit
merks merle merls merry mesas meshy mesic mesne meson messy metal meted meter metes meths metis metol
metre metro mewed mewls mezes mezzo miaou miaow miasm miaul micas miche micky micra micro middy midge
midis midst miens miffs miffy miggs might miked mikes mikra milch milds miler miles milia milks milky
mille mills milos milpa milts milty mimed mimeo mimer mimes mimic minae minas mince mincy minds mined
miner mines mingy minim minis mink minks minny minor mints minty minus mired mires mirex mirin mirks
mirky mirth mirza misdo miser mises misos missy mists misty miter mites mitis mitre mitts mixed mixer
mixes mixup mizen moans moats mocha mocks modal model modem modes modus moggy mogul mohel mohur moils
moira moire moist mojos mokes molal molar molas molds moldy moles molls molly molto molts momes momma
mommy momus monad monas monde mondo money mongo monie monks monos monte month mooch moods moody mooed
moola mools moons moony moors moory moose moots moped moper mopes mopey morae moral moras moray morel
mores morns moron morph morro morse morts mosey mosks mosso mossy moste mosts motel motes motet motey
moths mothy motif motor motte motto motts mouch moues mould moult mound mount mourn mouse mousy mouth
moved mover moves movie mowed mower moxas moxie mozos muchly mucid mucin mucks mucky mucor mucro mucus
muddy mudra muffs mufti muggs muggy muhly mujik mukti mulch mulct muled mules muley mulla mulls multi
mumbo mumps mumpy munch mungo mungs munis muons mural muras mured mures murex murks murky murra murre
murrs murry musca mused muser muses mushy music musks musky mussy musth musts musty mutch muted muter
mutes muton mutts muzak muzzy mylar mynah mynas myoid myoma myope myopy myrrh mysid myths mythy
naans nabes nabis nabob nacho nacre nadas nadir naevi nafna naggy naiad naifs nails naira nairu naive
naked nakfa naled named namer names nanas nance nancy nanny napas napes nappa nappe nappy narco narcs
nards nares naric naris narks narky nasal nasty natal natch nates natty naval navar navel naves navvy
nawab nazis neaps nears neath neats necks neddy needs needy neems neeps negus neifs neigh neist nelly
nemas nenes neons nerdy nerol nerts nertz nerve nervy nests netop netts netty neuks neume neums never
neves nevus newel newer newie newly newsy newts nexus ngwee nicad nicer niche nicks nicol nidal nided
nides nidus niece nieve nifty nighs night nihil nills nimbi nines ninja ninny ninon ninth nipas nippy
nisei nisus niter nites nitid niton nitre nitro nitty nival nixed nixes nixie nizam nobly nocks nodal
noddy nodes nodus noels noggs nohow noils noily noirs noise noisy nolls nolos nomad nomas nomen nomes
nomic nomoi nomos nonas nonce nones nonet nonny nonyl nook nooks nooky noons noose nopal noria noris
norms north nosed noses nosey notal notch noted noter notes notum nouns novae novas novel noway nowts
nubby nubia nucha nuder nudes nudge nudie nudzh nuked nukes nulla nulls numbs numen nurds nurls nurse
nutsy nutty nyala nylon nymph
oaked oaken oakum oared oases oasis oasts oaten oater oaths oaves obeah obeli obese obeys obias obits object
oboes obole oboli obols occur ocean ocher ochre ochry ocker ocrea octad octal octan octas octet octyl
oculi odahs odded odder oddly odeon odeum odist odium odors odour ofays offal offed offer often ofter
ogams ogled ogler ogles ogres ohias ohing ohmic oidia oiled oiler oinks okapi okays okehs okras olden
older oldie oleic olein oleos oleum olios olive ollas ology omasa omber ombre omega omens omers omits
oncer onery onion onium onlay onset ontic oohed oomph oorali oorie ootid oozed oozes opahs opals opens
opera opine oping opium opsin opted optic orach oracy orals orang orate orbed orbit orcas orcin order
ordos oread organ orgic oribi oriel orles orlon orlop ormer ornis orpin orris ortho orzos osier osmic
osmol ossia ostia other ottar otter ottos oubit ought oulks ounce ouphe ouphs ourie ousel ousts outby
outdo outed outer outgo outre ouvar ouzel ouzos ovals ovary ovate ovens overs overt ovine ovoid ovoli
ovolo ovule owies owing owlet owned owner owsen oxbow oxeye oxide oxids oxime oxims oxlip oxter oyers
ozone
pacas paced pacer paces pacey pacha packs pacts paddy padis padle padre padri paean paeon pagan paged
pager pages pagod pahit paiks pails pains paint pairs paisa paise palea paled paler pales palet palls
pally palms palmy palpi palps palsy pampa panda pandy paned panel panes panga pangs panic panim panne
pansy panto pants panty papal papas papaw paper pappi pappy paras parch pardi pards pardy pared pareo
parer pares pareu parge pargo paris parka parks parle parol parrs parry parse parts party parve parvo
paseo pases pasha pashm passe pasta paste pasts pasty patas patch pated paten pater pates paths patin
patio patly patsy patty pause pavan paved paver paves pavid pavin pavis pawed pawer pawky pawls pawns
paxes payed payee payer payor peace peach peage peags peaks peaky peals peans pearl pears peart pease
peats peaty peavy pecan pechs pecks pecky pedal pedes pedro peeks peels peens peeps peers peery peeves
pekan pekes pekin pekoe peles pelfs pelon pelts penal pence pends penes pengo penis penna penne penni
penny peons peony pepin peppy perai perch percs perdu perdy perea peres peril peris perks perky perms
perps perry perse pervs pesky pesos pesto pests pesty petal peter petit petti petto petty pewee pewit
phage phial phlox phone phono phons phony photo phots phpht phuts phyla phyle piano pians pibal pical
picas picks picky picot picul piece piers pieta piety piggy pigmy pikas piked piker pikes pikis pilaf
pilar pilau pilaw pilea piled pilei piles pilis pills pilot pilus pimas pimps pinas pinch pined pines
piney pingo pings pinko pinks pinky pinna pinny pinon pinot pinta pinto pints pinup pions pious pipal
piped piper pipes pipet pipit pique pirns pirog pisco pisht pisky pisos piste pitas pitch piths pithy
piton pitta pivot pixel pixes pixie pizza place plack plage plaid plain plait plane plank plans plant
plash plasm plate plats platy play plays plaza plead pleas pleat plebe plebs plena pleon plews plica
plied plier plies plink plods plonk plops plots plotz plows ploys pluck plugs plumb plume plump plums
plumy plunk plush plyer poach poboy pocks pocky podgy podia poems poesy poets pogey poilu poind point
poise poked poker pokes pokey polar poled poler poles polio polis polka polls polos polyp polys pomes
pommy pomos pomps ponce ponds pones pongs pooch poods pooed poofs poofy poohs pooka pools poons poops
poori poove popes poppa poppy pops porae porch pored pores porgy porks porky porno porns porny ports
posed poser poses posit posse posts potsy potto potty pouch pouff poufs poult pound pours pouts pouty
power poxed poxes poyou praan prams prana prang prank prao praos prase prate prats praus prawn prays
preed preen prees preop preps presa prese press prest prexy preys price prick pride pried prier pries
prigs prill prima prime primi primo primp prims prink print prions prior prise prism privy prize proas
probe prods proem profs progs prole promo proms prone prong proof props prose proso pross prost prosy
proud prove prowl prows proxy prude prune pruta pryer psalm pseud pshaw psoae psoai psoas psych pubes
pubic pubis puces pucka pucks pudgy pudic puffs puffy puggy pujah pujas puked pukes pukka puled puler
pules pulik pulis pulli pulls pulps pulpy pulse pumas pumps punas punch pungs punji punka punks punky
punny punto punts punty pupae pupal pupas pupil puppy pupus purda puree purer purge purin puris purls
purrs purse pursy purty puses pushy pussy puton putti putto putts putty pygmy pyins pylas pylon pyoid
pyran pyres pyric pyros pyxes pyxic pyxis
qadis qaids qanat qophs quack quads quaff quags quail quais quake quaky quale qualm quant quare quark
quart quash quasi quass quate quays qibla quich quick quids quiet quiff quill quilt quins quint quips
quipu quire quirk quirt quite quits quods quoin quoit quoll quota quote quoth qursh
rabat rabbi rabic rabid raced racer races racks racon radar radii radio radix radon raffs rafts ragas
raged ragee rages raggs raggy ragis raiae raids rails rains rainy raise rajas rajah raked rakee raker
rakes rakis rakus rales rally ralyn ramal ramee ramen ramet ramie ramin rammy ramps ramus rance ranch
rands randy ranee range rangy ranid ranis ranks rants raped raper rapes raphe rapid rared rarer rares
rased raser rases rasps raspy ratal ratan ratch rated ratel rater rates ratha ratio ratos ratty raved
ravel raven raver raves ravin rawer rawin rawly raxed raxes rayah rayas rayed rayon razed razee razer
razes razor reach react readd reads ready reais realm reals reams reaps rearm rears reata reave rebar
rebbe rebec rebel rebid rebop rebus rebut rebuy recap recce recit recks recon recta recti recto recur
recut redan redds reded redes redia redid redip redly redon redos redox redry redub redux redye reeds
reedy reefs reefy reeks reeky reels reest reeve refed refel refer refit refix refly refry regal reges
regie regma regna rehab rehem reifs reify reign reink reins reive rejig rekey relax relay relet relic
relit reman remap remet remex remit remix renal rends renew renin reoil repay repel repin reply repos
repot repps repro reran rerig rerun resat resaw resay resee reset resew resid resin resit resod resow
rests retch retag retax retem retia retie retro retry reuse revel revet revue rewan rewax rewed rewet
rewin rewon rexed rexes rheas rheid rheme rheum rhime rhine rhino rhomb rhumb rhyme rials riant rias
ribby ribes riced ricer rices ricin ricks rider rides ridge ridgy riels rifer riffs rifle rifts right rigid
rigor riled riles rille rills rimed rimer rimes rinds rinded rings rinks rinse rioja riots riped ripen
riper ripes risen riser rises rishi risks risky risse rhesus ritas rites ritzy rival rived riven river
rives rivet riyal roach roads roams roans roars roast robed robes robin roble robot rocks rocky rodeo
rodes roger rogue roils roily roles rolfs rolls roman romeo romps ronde rondo roods roofs rooks rooky
rooms roomy roose roost roots rooty roped roper ropes ropey roque rosed roses roset roshi rosin rotas
rotch rotes rotis rotls rotor rotos rotte rouble roues rouge rough round roups roupy rouse roust route
routh routs roved roven rover roves rowan rowdy rowed rowel rowen rower rowth royal ruana rubby rubel
rubes rubin ruble rubus ruche rucks rudds ruddy ruder ruffe ruffs rugae rugal rugby ruing ruins ruled
ruler rules rumba rumen rummy rumps runed runes rungs runic runny runts runty rupee rural ruses rushy
rusks rusts rusty ruths rutin rutty ryked rykes rynds ryots
sabal sabed saber sabes sabin sabir sable sabot sabra sabre sacks sacra sades sadhe sadhu sadis sadly
safer safes sagas sager sages saggy sagos sagum sahib sices saiga sails saint saith saker sakes sakis
salad salal salep sales salic sally salmi salol salon salpa salps salsa salts salty salve salvo samba
sambo samek samps sands sandy saned saner sanes sanga sangh santo sapid sapor sappy saran sards saree
sarge sargo sarin saris sarks sarky sarod saros sasin sassy satay sated satem sates satin satis satyr
sauce sauch saucy saugh sauls sault sauna saury saute saved saver saves savin savor savoy savvy sawed
sawer saxes sayed sayer sayid sayst scabs scads scags scald scale scall scalp scaly scamp scams scans
scant scape scare scarf scarp scars scart scary scats scatt scaud scaup scaur scaws scend scene scent
schav schmo schul schwa scion scody scoff scold scone scoop scoot scopa scope scops score scorn scots
scour scout scowl scows scrag scram scran scrap scree screw scrim scrip scrod scrub scrum scuba scudi
scudo scuds scuff sculk scull sculp scums scups scurf scuta scute scuts scuzz sealk seals seams seamy
sears seats sebum secco sects sedan seder sedge sedgy sedum seeds seedy seeks seels seely seems seeps
seepy seers segni segno segos segue seifs seine seise seism seize selah selfs sella selle sells selva
semen semes semis sends sengi senna senor sensa sense sente senti sepal sepia sepic sepoy septa septs
serac serai seral sered serer seres serfs serge serif serin serow serry serum serve servo setal seton
setts setup seven sever sewed sewer sexed sexes sexto sexts shackle shads shady shaft shags shahs shake
shako shaky shale shall shalt shaly shame shams shank shape shard share shark sharn sharp shaul shave
shawl shawm shawn shaws shays sheaf sheal shear sheas sheds sheen sheep sheer sheet sheik shelf shell
shend shent sheol sherd shero shewn shews shied shiel shier shies shift shill shily shims shine shins
shiny ships shire shirk shirr shirt shist shite shits shiva shive shivv shivs shlep shlub shmoe shoal
shoat shock shoed shoer shoes shogi shogs shoji shoko shone shook shool shoon shoos shoot shops shore
shorl shorn short shote shots shott shout shove shown shows showy shoyu shred shrew shris shrub shrug
shtik shuck shuln shuls shuns shunt shush shute shuts shwas shyer shyly sibbs sibyl sices sicks sided
sides sidhe sidle siege sield siens sient sifts sighs sight sigil sigmas signs siker sikes silds silex
silks silky sills silly silos silts silty silva simar simas simps since sines sinew singe sings sinhs
sinks sinus siols siped sipes sired siree siren sires sirra sirup sisal sises sissy sitar sited sites
situp situs siver sixer sixes sixmo sixte sixth sixty sizar sized sizer sizes skags skald skank skate
skats skean skeed skeen skees skeet skegs skein skell skelm skelp skene skeps skews skids skied skier
skies skiff skill skimp skims skink skins skint skips skirl skirr skirt skite skits skive skoal skort
skosh skuas skulk skull skunk skyed skyey slabs slack slags slain slake slams slang slank slant slaps
slash slate slats slaty slave slaws slays sleds sleek sleep sleet slept slews slice slick slide slier
slily slime slims slimy sling slink slipe slips slipt slits slobs sloes slogs sloid slojd sloop slope
slops slosh sloth slots slows sloyd slubs slued slues sluff slugs slump slums slung slunk slurb slurp
slurs slush sluts slyer slyly slype smack small smalt smarm smart smash smaze smear smell smelt smile
smirk smite smith smock smogs smoke smoky smolt smote smush smuts snack snafu snags snail snake snaky
snaps snare snarf snark snarl snash snath snaws sneak sneap sneck sneds sneer snell snibs snick snide
sniff snipe snips snits snobs snogs snood snook snool snoop snoot snore snort snots snout snows snowy
snubs snuck snuff snugs snyes soaks soaps soapy soars soave sobas sobby sober socas socko socks socle
sodas soddy sodic sodom sofar sofas softa softs softy soggy soils sojas sokes sokol solan solar soldo
soled solei soles solid solon solos solum solus solve soman somas sonar sonde sones songs sonic sonly
sonny sonsy sooey sooks sooth soots sooty sophs sophy sopor soppy soras sorbs sorda sordo sords sored
soree sorel sorer sores sorgo sorns sorry sorta sorts sorus soths sotol sough souks souls sound soups
soupy sours souse south sowar sowed sower soxes soyas soyle sozin space spacy spade spado spaed spaes
spahi spail spain spake spale spall spams spang spank spans spare spark spars spasm spate spats spawn
spays speak spear speck specs speed spell spelt spend spent sperms spews spica spice spick spicy spied
spiel spier spies spiff spike spiky spile spill spilt spine spins spiny spire spirt spiry spite spits
spitz spivs splat splay split spode spoke spoof spook spool spoon spoor spore sport spots spout sprag
sprat spray spree sprit sprod sprue sprug spuds spued spues spume spumy spunk spurn spurs spurt sputa
squab squad squat squaw squeg squib squid stabs stack stade staff stage stags stagy staid staig stain
stair stake stale stalk stall stamp stand stane stang stank staph stare stark stars start stash state
stats stauk stave stays stead steak steal steam steed steek steel steep steer stein stela stele stell
stems steno stens steps stere stern stets stews stich stick stied sties stiff stile still stilt stime
stimy sting stink stint stipe stirk stirp stirs stoae stoai stoas stoat stobs stock stogy stoic stoke
stole stoma stomp stone stony stood stook stool stoop stope stops stopt store stork storm story stoss
stots stott stoup stour stout stove stowp stows strap straw stray strep strew stria strip strop strow
stroy strum strut stubs stuck studs study stuff stump stung stunk stuns stunt stupa stupe sturt styed
styes style styli stymy suave subah subas suber sucks sucri sucur sudds sudor sudsy suede suers suets
suety sugar sughs suing suint suite suits sulci sulfa sulfo sulks sulky sully sumac sumis sumos sumps
sunna sunns sunny sunup super supes supra surah sural suras surds surer surfs surfy surge surgy surly
surra sushi sutra sutta swage swags swail swain swale swami swamp swamy swang swank swans swaps sward
sware swarf swarm swart swash swath swats sways swear sweat swede sweep sweer sweet swell swept swift
swigs swill swims swine swing swink swipe swirl swish swith swive swobs swoon swoop swops sword swore
sworn swots swoun swung syboe sybow sycee syces sycon sykes sylis sylph sylva synch syncs synod synth
syphs syren syrup sysop
tabby taber tabes tabid tabis tabla table taboo tabor tabun tabus taces tacet tache tachs tacit tacks
tacky tacos tacts taels taffy tafia tahrs taiga tails tains taint tajes takas taken taker takes takin
talar talas talcs taler tales talks talky talls tally talon taluk talus tamal tamed tamer tames tamis
tammy tamps tanga tangi tango tangs tangy tanka tanks tansy tanto tapas taped taper tapes tapir tapis
tardo tardy tared tares targe tarns taroc tarok taros tarot tarps tarre tarry tarsi tarta tarts tarty
tasks tasse taste tasty tatar tater tates tatty taube tauon taupe tauts tawed tawer tawie tawny tawse
taxed taxer taxes taxis taxol taxon taxus tazza tazze teach teaks teals teams tears teary tease teats
techs techy tecta teddy teels teems teens teeny teeth teffs teggs tegua teiid teind telae telco teles
telex telia telic tells telly teloi telos tempe tempi tempo temps tempt tench tends tendu tenet tenge
tenia tenon tenor tense tenth tents tenty tepal tepas tepee tepid tepoy terai terce teres terga terms
terne terns terra terry terse teslas testa tests testy teths tetra teuch teugh tewed texas texts thane
thank tharm thaws thebe theca theft thegn thein their theme thens there therm these thesp theta thews
thewy thick thief thigh thill thine thing think thins thiol third thirl thole thong thorn thoro thorp
those thous thraw three threw thrip throb throe throw thrum thuds thugs thuja thumb thump thunk thurl
thuya thyme thymi thymy tiara tibia tical ticks tidal tided tides tiers tiffs tiger tight tigon tikes
tikis tikor tilak tilde tiled tiler tiles tills tilth tilts timed timer times timid tinct tinea tined tines
tinge tings tinny tints tippy tipsy tired tires tirls tirol titan titer tithe titis title titre titty
tizzy toads toady toast today toddy toffs toffy tofts tofus togae togas togue toile toils toits tokay
toked token toker tokes tolan tolar tolas toled toles tolls tolts tolus tolyl toman tombs tomes tommy
tonal tondi tondo toned toner tones toney tonga tongs tonic tonne tonus tools toons tooth toots topaz
toped topee toper topes tophe tophi tophs topic topis topoi topos toque torah toras torch torcs tores
toric torii toros torot torrs torse torsi torsk torso torta torte torts torus total toted totem toter
totes touch tough tours touse touts towed towel tower towie towns towny toxic toxin toyed toyer toyon
toyos trace track tract trade tragi traik trail train trait trams trank tranq traps trapt trash trass
trave trawl trays tread treat treed treen trees trefa treks trend tress trets trews treys triac triad
trial tribe trice trick tried trier tries trigs trike trill trine triol trios tripe trips trite troak
trock trode trois troke troll tromp trona trone troop trooz trope troth trots trout trove trows troys
truce truck trued truer trues trugs trull truly trump trunk truss trust truth tryma tryst tsade tsadi
tsars tsked tsuba tubae tubal tubas tubby tubed tuber tubes tucks tufas tuffa tuffs tufts tufty tules
tulip tulle tumid tummy tumor tungs tunas tuned tuner tunes tungs tunic tunny tupik tuque turbo turds
turfs turfy turks turns turps tushy tusks tutar tutee tutor tuts tutty tuxes twaer twaes twain twang
twats tweak tweed tween tweet twerp twice twier twigs twill twine twink twins twiny twirl twirp twist
twits twixt twyer tyees tyers tying tyiyn tykes tyler tymps tynde tyned tynes typal typed types typey
typic typos typps tyred tyres tyros tythe
udder udo udons ughs ugliest ugly ukase ulama ulans ulema ulnae ulnar ulnas ulpan ultra ulvas umbel
umber umbles umbo umbos umbra umiac umiak umiaq ummah ummas ummed umped umphs unais unapt unarm unary
unaus unban unbar unbid unbox uncap uncia uncle uncos uncoy uncus uncut undee under undid undos undue
undug undye uneth unfed unfit unfix ungag ungot unhat unhip unhit unify union unite units unity unjam
unlay unled unlet unlit unman unmet unmew unmix unpeg unpen unpin unrig unrip unsay unset unsew unsex
untie until unweb unwed unwet unwit unwon unzip upbow upbye updos updry upend uplit upped upper upset
uraei urals urare urari urase urate urban urbia urdee ureas uredo ureic urged urger urges urial urine
urped ursae ursid usage users usher using usnea usque usual usurp usury uteri utile utter uveal uveas
uvula
vacua vagal vague vagus vails vairs vakil vales valet valid valor valse value valve vamps vampy vanda
vaned vanes vangs vapid vapor varas varia varix varna varus varve vasal vases vasts vasty vatic vatus
vault vaunt veals vealy veena veeps veers veery vegan vegas veges vegie veils veins veiny velar velds
veldt velum venae venal vends venge venin venom vents venue venus verbs verde verge versa verse verso
verst verts vertu verve vesta vests vetch vexed vexer vexes vexil vials viand vibes vicar viced vices
vichy video viers views viewy vigas vigia vigil vigor viler villa villi vills vimen vinal vinas vinca
vined vines vinic vinos vinyl viola viols viper viral vireo vires virga virid virls virtu virus visas
vised vises visit visor vista vitae vital vitta vixen vizard vizir vizor vocab vocal vocas voddy vodou
vodun voeux vogie vogue voice voids voile voles volta volte volti volts vomer vomit voted voter votes
vouch vowed vowel vower vroom vrouws vrows vuggs vuggy vughs vughy vulgo vulns vulva vying
wacke wacko wacks wacky waddy waded wader wades wadge wadis wafer waffs wafts waged wager wages wagon
wahoo waifs wails wains wairs waist waits waive waked waken waker wakes waled waler wales walks walla
walls wally waltz wames wamus wands waned wanes waney wanly wants wards wared wares warks warms warns
warps warts warty washes waspy waste wasts watap watch water watts waugh wauks wauls waved waver waves
wavey wawls waxed waxen waxer waxes wazir wazoo weald weals weans wears weary weave webby weber wecht
wedel wedge wedgy weeds weedy weeks weens weeny weeps weepy weest weets wefts weigh weird weirs wekas
welch welds wells welsh welts wench wends wenny wests wetly whack whale whamo whams whang whaps wharf
whats wheal wheat wheel wheen wheep whelk whelm whelp whens where whets whews wheys which whids whiff
whigs while whims whine whins whiny whips whipt whirl whirr whirs whish whisk whist white whits whity
whizz whole whomp whoof whoop whops whore whorl whort whose whoso whump whups wicca wicks widdy widen
wider wides widow width wield wifed wifes wifey wifty wigan wiggy wight wilco wilds wiled wiles wills
willy wilts wimps wimpy wince winch winds windy wined wines winey wings wingy winks winos winze wiped
wiper wipes wired wirer wires wirra wiry wised wiser wises wisha wishs wisps wispy wists witan witch
wited wites withe withy witty wived wiver wives wizen wizes woads woald wodgy woful woks wolds wolfs
woman wombs womby women womyn wonks wonky wonts woods woody wooed wooer woofs wools wooly woops woosh
woozy words wordy works world worms wormy worry worse worst worth worts would wound woven wowed wrack
wrang wraps wrapt wrath wreak wreck wrens wrest wrick wried wrier wries wring wrist write writs wrong
wrote wroth wrung wryer wryly wudus wurst wushu wussy wyled wyles wynds wynns wyted wytes
xebec xenia xenic xenon xeric xeroes xerus xylan xylems xylic xylol xylyl xysti xysts
yabby yacht yacks yaffs yager yagis yahoo yaird yamen yamun yangs yanks yapok yapon yards yarer yarns
yauds yauld yaups yawed yawey yawls yawns yawps yayas yeahs yeans yearn years yeast yecch yecha yechs
yechy yeggs yelks yells yelps yenta yente yerba yerks yeses yetis yetts yeuks yeuky yield yikes yills
yince yipes yirds yirrs yirth ylems yobbo yocks yodel yodhs yodle yogas yogee yoghs yogic yogin yogis
yoked yokel yokes yolks yolky yomim yonic yonis yores young yourn yours youse youth yowed yowes yowie
yowls yuans yucas yucca yucch yucks yucky yugas yukky yulan yules yummy yupon yuppy yurta yurts
zaire zamia zanza zappy zarfs zaxes zayin zazen zeals zebec zebra zebus zedas zeins zerks zeros zests
zesty zetas zibet zilch zills zincs zincy zineb zines zings zingy zinky zippy ziram zitis zizit zlote
zloty zoeae zoeal zoeas zombi zonae zonal zonas zoned zoner zones zonks zooey zooid zooks zooms zoons
zooty zoril zoris zouks zowie zymes
painter pertain repaint pantry parting rating taping prating tapering tearing granite ingrate tangier
triangle integral alerting relating altering trailing triangle lantern antler rental learn
garden danger gander ranged grander angered derange granite
master stream tamers armets smarts maters matters streams
player replay parley pearly barely barley layered
planet platen plants panels planes petals plates pleats staple pastel
gardenia radiance cardigan draining reading grading trading treading
catering creating reacting tracing crating carter crater recant canter nectar trance
silently enlist listen tinsel inlets silent
teacher cheater hectare trachea chatter theater theatre
kitchen thicken chicken kinetic
chapter pitcher patcher ratchet
lantern eternal learned
morning roaming moaning
blanket banking flaking
dolphin molding holding
crystal castles
journey younger
kitchens
mountain fountain counting mounting
friendly refining
birthday
hospital
building
painting
printing
pointing
starting
standing
floating
dreaming
climbing
drinking
thinking
watching
teaching
learning
speaking
breaking
bringing
catching
choosing
cleaning
clearing
counting
covering
creating
crossing
crushing
dancing
dealing
drawing
driving
falling
feeling
finding
fishing
fitting
flowing
folding
forming
freeing
gaining
getting
glowing
growing
guiding
hanging
heading
healing
hearing
heating
helping
holding
hunting
joining
jumping
keeping
kicking
killing
landing
lasting
leading
leaning
leaping
leaving
lending
lifting
linking
listing
loading
locking
longing
looking
mailing
melting
mending
missing
molding
mopping
nesting
opening
packing
padding
parking
parting
passing
pasting
peeling
peeping
picking
piling
pinning
piping
pitching
placing
plaiting
plating
playing
pleading
plowing
plugging
poking
pooling
popping
pouring
praising
praying
pressing
probing
proving
pulling
pumping
pushing
putting
quaking
racing
raging
raining
raising
raking
ramping
ranging
ranking
rapping
rating
rattling
reaching
reading
reaping
rearing
reeling
resting
riding
ringing
rinsing
ripping
rising
roaming
roaring
roasting
robbing
rocking
rolling
roofing
rooting
roping
rotting
routing
roving
rowing
rubbing
ruling
running
rushing
rusting
sailing
salting
sanding
saving
sawing
saying
scaling
scaring
scoring
scouting
scraping
scrubbing
sealing
seaming
searing
seating
seeding
seeking
seeming
seeping
selling
sending
sensing
serving
setting
sewing
shading
shaking
shaping
sharing
shaving
shedding
shelling
shifting
shining
shipping
shirting
shocking
shooting
shopping
shoring
shouting
shoving
showing
shrinking
shrugging
shutting
siding
sifting
sighing
signing
singing
sinking
sipping
sitting
skating
skiing
skimming
skipping
skirting
slacking
slamming
slanting
slapping
slashing
slating
sledding
sleeping
slicing
sliding
slinging
slipping
slitting
sloping
sloshing
slotting
slowing
slugging
slumping
slurping
smacking
smashing
smearing
smelling
smelting
smiling
smirking
smoking
snacking
snagging
snaking
snapping
snaring
snarling
sneaking
sneering
sniffing
sniping
snooping
snoring
snorting
snowing
snubbing
snuffing
soaking
soaping
soaring
sobbing
socking
soiling
soldering
solving
soothing
sorting
sounding
souring
sowing
spacing
spading
spanning
sparing
sparking
sparring
spawning
speaking
spearing
speeding
spelling
spending
spewing
spicing
spiking
spilling
spinning
spitting
spiteful
splashing
splaying
splitting
spoiling
sponging
spooling
spooning
sporting
spotting
spouting
spraying
sprawling
spreading
springing
sprinting
sprouting
spurning
spurring
spurting
squatting
squeaking
squealing
squeezing
squinting
squirming
squirting
stabbing
stacking
staffing
staging
staining
staking
stalking
stalling
stamping
starring
starving
stashing
stating
staying
stealing
steaming
steering
stemming
stepping
stewing
sticking
stiffing
stilling
stinging
stinking
stinting
stirring
stocking
stoking
stomping
stoning
stooping
stopping
storing
storming
stowing
straining
stranding
strapping
straying
streaking
streaming
stretching
strewing
striding
striking
stringing
stripping
striving
stroking
strolling
strumming
strutting
stubbing
studding
studying
stuffing
stumbling
stumping
stunning
stunting
styling
sucking
suing
suiting
sulking
summing
sunning
surfing
surging
swabbing
swallowing
swamping
swapping
swarming
swatting
swaying
swearing
sweating
sweeping
swelling
swerving
swilling
swimming
swinging
swiping
swirling
swishing
switching
swooning
swooping
tacking
tagging
tailing
taking
talking
taming
tamping
tangling
tanking
tanning
taping
tapping
tarring
tasting
tatting
taunting
taxing
teaming
tearing
teasing
teeming
teething
telling
tempting
tending
tensing
tenting
terming
testing
thanking
thawing
thinning
thrashing
threading
thrilling
thriving
throbbing
thronging
throwing
thrusting
thudding
thumbing
thumping
ticking
tickling
tiding
tidying
tightening
tiling
tilling
tilting
timing
tinging
tingling
tinkering
tinkling
tinning
tinting
tipping
tiptoeing
tiring
tithing
titling
toasting
toddling
toiling
toking
tolling
toning
tooling
tooting
toping
topping
toppling
torching
tossing
toting
tottering
touching
toughening
touring
tousing
touting
towing
towering
toying
tracing
tracking
trading
trailing
training
tramping
trampling
trapping
trashing
traveling
trawling
treading
treating
trekking
trembling
trending
trickling
tricking
trifling
triggering
trilling
trimming
tripping
trolling
trooping
trotting
troubling
trouncing
trucking
trudging
trumping
trussing
trusting
trying
tubing
tucking
tufting
tugging
tumbling
tuning
tunneling
turning
tutoring
twanging
tweaking
tweeting
twiddling
twigging
twining
twinkling
twinning
twirling
twisting
twitching
typing
`;

let cachedSet = null;
let cachedList = null;

export function getWordSet() {
  if (cachedSet) return cachedSet;
  const set = new Set();
  for (const raw of RAW_WORDS.split(/\s+/)) {
    const w = raw.trim().toLowerCase();
    if (w.length >= 4 && w.length <= 12 && /^[a-z]+$/.test(w)) {
      set.add(w);
    }
  }
  cachedSet = set;
  cachedList = Array.from(set);
  return cachedSet;
}

export function getWordList() {
  if (!cachedList) getWordSet();
  return cachedList;
}

export function isValidWord(word) {
  return getWordSet().has(String(word || '').trim().toLowerCase());
}
