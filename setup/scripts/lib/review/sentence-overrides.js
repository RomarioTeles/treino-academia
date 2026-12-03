/**
 * Traduções revisadas manualmente para as frases de instrução mais frequentes da ExerciseDB.
 *
 * A chave é a frase ORIGINAL em inglês (sem o prefixo "Step:N"). Por isso o resultado não
 * depende da saída do tradutor automático e a revisão é idempotente.
 *
 * Critérios: português do Brasil, imperativo na 3ª pessoa (você), terminologia de musculação,
 * sem acrescentar ou remover etapas do movimento descrito no original.
 */

/** Sufixo frequente adicionado ao fim de várias frases; é traduzido separadamente. */
export const SWITCH_SIDES_SUFFIX = {
  en: '; switch sides when the set calls for it.',
  pt: '; troque de lado quando a série pedir.',
};

export const SENTENCE_OVERRIDES = {
  'Brace the torso and align the wrists with the forearms.':
    'Estabilize o tronco e alinhe os punhos com os antebraços.',
  'Press the weight or handles away while keeping your trunk braced.':
    'Empurre o peso ou os pegadores, mantendo o tronco estável.',
  'Keep both shoulders level and resist turning toward the working arm.':
    'Mantenha os ombros nivelados e evite girar o tronco em direção ao braço que trabalha.',
  'Lower the weight to its starting height under control before pressing again.':
    'Retorne o peso à altura inicial com controle antes de empurrar novamente.',
  'Set the shoulders and upper arms before bending the elbows.':
    'Estabilize os ombros e os braços antes de flexionar os cotovelos.',
  'Lower until the elbows are nearly straight, keeping the upper arms still.':
    'Desça até os cotovelos ficarem quase estendidos, mantendo os braços imóveis.',
  'Set the torso and allow the arms to reach forward without rounding excessively.':
    'Estabilize o tronco e deixe os braços se estenderem à frente sem arredondar excessivamente.',
  'Draw your elbows back and bring the handle or weight toward your torso.':
    'Leve os cotovelos para trás e traga o puxador ou o peso em direção ao tronco.',
  'Keep the wrists stacked and use a shoulder path that feels natural.':
    'Mantenha os punhos alinhados e siga uma trajetória natural para os ombros.',
  'Reach the arms forward again without letting the torso lurch.':
    'Estenda os braços à frente novamente sem deixar o tronco dar trancos.',
  'Bend your elbows to bring the weight toward your shoulders without swinging your torso.':
    'Flexione os cotovelos para levar o peso em direção aos ombros sem balançar o tronco.',
  'Brace the abdomen and spread pressure across the whole foot.':
    'Contraia o abdômen e distribua o peso por todo o pé.',
  'Keep the torso quiet and let the elbow bend lift the weight.':
    'Mantenha o tronco imóvel e deixe a flexão do cotovelo levantar o peso.',
  'Bend at the hips and knees to lower, keeping your feet grounded and knees tracking with the toes.':
    'Flexione os quadris e os joelhos para descer, mantendo os pés apoiados no chão e os joelhos alinhados com a ponta dos pés.',
  'Stand fully, reset your footing and breathing, then begin the next descent.':
    'Fique totalmente em pé, reajuste a base e a respiração e inicie a próxima descida.',
  'Drive upward with the chest and hips rising together; keep the knees from collapsing inward.':
    'Suba elevando o peito e o quadril ao mesmo tempo; não deixe os joelhos se fecharem para dentro.',
  'Set the upper arms in place before extending the elbows.':
    'Posicione os braços antes de estender os cotovelos.',
  'Settle into the starting position and take an easy breath before moving deeper.':
    'Assuma a posição inicial e respire tranquilamente antes de aprofundar o movimento.',
  'Bring the elbows back without jerking the torso.':
    'Leve os cotovelos para trás sem dar trancos com o tronco.',
  'Hold the position with steady breathing, then release gently; repeat on the other side if needed.':
    'Mantenha a posição respirando de forma constante e depois solte suavemente; repita do outro lado, se necessário.',
  'Set the pelvis and keep the neck relaxed before curling upward.':
    'Estabilize a pelve e mantenha o pescoço relaxado antes de enrolar o tronco para cima.',
  'Lower the shoulders or torso with control before the next curl.':
    'Desça os ombros ou o tronco com controle antes da próxima repetição.',
  'Ease toward the stretch until you feel mild tension; keep breathing and avoid bouncing.':
    'Avance gradualmente no alongamento até sentir uma leve tensão; continue respirando e evite movimentos de balanço.',
  'Control the band on the way back instead of letting it snap you into position.':
    'Controle o elástico na volta, sem deixar que ele puxe você bruscamente para a posição inicial.',
  'Curl your rib cage toward your pelvis, letting the abdominals move the torso.':
    'Aproxime a caixa torácica da pelve, deixando que os abdominais movam o tronco.',
  'Stay in a mild stretch rather than pulling farther with momentum.':
    'Mantenha um alongamento leve em vez de forçar mais usando impulso.',
  'Brace the abdomen and glutes so the shoulders, hips and ankles move together.':
    'Contraia o abdômen e os glúteos para que ombros, quadris e tornozelos se movam juntos.',
  'Press back to straight arms, keeping the body line intact.':
    'Empurre de volta até os braços ficarem estendidos, mantendo o corpo alinhado.',
  'Bend your elbows to lower your chest while keeping your body in one line.':
    'Flexione os cotovelos para descer o peito, mantendo o corpo alinhado.',
  'Keep the ball steady and use the feet to manage your balance.':
    'Mantenha a bola estável e use os pés para controlar o equilíbrio.',
  'Bend the elbows slowly to return to the start of the next rep.':
    'Flexione os cotovelos lentamente para voltar à posição inicial da próxima repetição.',
  'Start with a manageable load and a small bend in the elbows.':
    'Comece com uma carga controlável e os cotovelos levemente flexionados.',
  'Keep the head in line with the spine as the elbows bend.':
    'Mantenha a cabeça alinhada com a coluna enquanto os cotovelos flexionam.',
  'Leave a little space between the chin and chest; keep the movement in the torso.':
    'Deixe um pequeno espaço entre o queixo e o peito; concentre o movimento no tronco.',
  'Keep the upper arms steady and extend through the elbows to move the weight.':
    'Mantenha os braços firmes e estenda os cotovelos para mover o peso.',
  'Keep the upper arms steady while the forearms travel.':
    'Mantenha os braços firmes enquanto os antebraços se movem.',
  'Let the ankles move freely while the rest of the body stays quiet.':
    'Deixe os tornozelos se moverem livremente enquanto o resto do corpo permanece imóvel.',
  'Rise through the balls of your feet, lifting the heels as high as you can without rocking.':
    'Suba na ponta dos pés, elevando os calcanhares o máximo possível sem balançar.',
  'Begin from a controlled hang with the shoulders active rather than slack.':
    'Comece pendurado de forma controlada, com os ombros ativos e não relaxados.',
  'Lower to long arms without dropping suddenly from the top.':
    'Desça até estender os braços, sem despencar do ponto mais alto.',
  'Keep a soft elbow bend and set the shoulders before moving the arms.':
    'Mantenha os cotovelos levemente flexionados e estabilize os ombros antes de mover os braços.',
  'Pull your elbows down and bring your upper chest toward the bar without kicking your legs.':
    'Puxe os cotovelos para baixo e leve a parte superior do peito em direção à barra sem chutar com as pernas.',
  'Avoid swinging the legs to clear the bar.':
    'Evite balançar as pernas para ultrapassar a barra.',
  'Lower the arms slowly to your sides without swinging the weight.':
    'Abaixe os braços lentamente ao lado do corpo sem balançar o peso.',
  'Fit the seat to your body, then settle into the machine.':
    'Ajuste o assento ao seu corpo e depois acomode-se na máquina.',
  "Finish one side's motion before the other side takes over.":
    'Conclua o movimento de um lado antes de iniciar o do outro.',
  'Settle onto your back with your knees bent and feet planted.':
    'Deite-se de costas com os joelhos flexionados e os pés apoiados no chão.',
  'Set the pelvis and make the turn through the rib cage.':
    'Estabilize a pelve e faça a rotação a partir da caixa torácica.',
  'Stop near shoulder height rather than shrugging to lift higher.':
    'Pare perto da altura dos ombros, sem encolher os ombros para subir mais.',
  'Turn through the torso while the hips and lower body stay as steady as the setup allows.':
    'Gire o tronco enquanto os quadris e a parte inferior do corpo permanecem o mais estáveis que a posição permitir.',
  'Return through center before turning to the other side.':
    'Volte ao centro antes de girar para o outro lado.',
  'Lower the heels at a measured pace before rising again.':
    'Abaixe os calcanhares em ritmo controlado antes de subir novamente.',
  'Keep the elbows relaxed so the small muscles of the hand or forearm take the load.':
    'Mantenha os cotovelos relaxados para que os músculos menores da mão ou do antebraço assumam a carga.',
  'Move through the wrists or fingers while the forearms stay supported and still.':
    'Movimente os punhos ou os dedos enquanto os antebraços permanecem apoiados e imóveis.',
  'Unlock the knees and brace the abdomen before moving the hips back.':
    'Destrave os joelhos e contraia o abdômen antes de levar o quadril para trás.',
  'Drive the hips forward to stand tall without leaning back at the top.':
    'Projete o quadril à frente para ficar ereto, sem inclinar o tronco para trás no final.',
  'Keep the palms in the chosen grip without bending the wrists back.':
    'Mantenha as mãos na pegada escolhida sem dobrar os punhos para trás.',
  'Set the shoulders down and keep the elbows pointed mostly behind you.':
    'Abaixe os ombros e mantenha os cotovelos apontados principalmente para trás.',
  'Bend the elbows to lower between the supports; stop at a comfortable shoulder depth.':
    'Flexione os cotovelos para descer entre os apoios; pare em uma profundidade confortável para os ombros.',
  'Open the arms back along the same arc without dropping the load.':
    'Abra os braços de volta pelo mesmo arco sem deixar a carga cair.',
  'Pause at the top without rolling the ankles outward.':
    'Faça uma pausa no alto sem virar os tornozelos para fora.',
  'Brace the abdomen and keep the shoulders anchored to the support.':
    'Contraia o abdômen e mantenha os ombros firmes no apoio.',
  'Ease back to the start before repeating.':
    'Retorne devagar à posição inicial antes de repetir.',
  'With a soft bend in the elbows, sweep your arms together in a wide arc.':
    'Com os cotovelos levemente flexionados, aproxime os braços em um arco amplo.',
  'Set the working upper arm against the preacher pad and leave the elbow free to bend.':
    'Apoie o braço que trabalha no apoio do banco Scott, deixando o cotovelo livre para flexionar.',
  'Press through the hands to rise, then reset the shoulders before another rep.':
    'Empurre com as mãos para subir e reposicione os ombros antes da próxima repetição.',
  'Keep the turn smooth instead of throwing the arms across the body.':
    'Faça a rotação de forma suave, sem jogar os braços na frente do corpo.',
  'Ease back to the start without letting the load fall from your hands.':
    'Retorne devagar à posição inicial sem deixar a carga escapar das mãos.',
  'Brace the abdomen and find a position you can maintain without holding your breath.':
    'Contraia o abdômen e encontre uma posição que você consiga manter sem prender a respiração.',
  'Lift your legs by bracing your trunk and moving at the hips rather than swinging.':
    'Eleve as pernas contraindo o tronco e movendo o quadril, sem balançar o corpo.',
  'Choose a depth that lets the shoulders stay comfortable.':
    'Escolha uma amplitude que mantenha os ombros confortáveis.',
  'Sit tall and set the shoulders before drawing the handle down.':
    'Sente-se com a coluna ereta e estabilize os ombros antes de trazer o puxador para baixo.',
  'Keep the elbow angle nearly unchanged through the arc.':
    'Mantenha o ângulo dos cotovelos praticamente inalterado durante todo o arco.',
  'Pull the handle down by driving your elbows toward your ribs; keep your torso steady.':
    'Traga o puxador para baixo levando os cotovelos em direção às costelas; mantenha o tronco estável.',
  'Bring the weight or body back to its starting position without rushing.':
    'Retorne o peso ou o corpo à posição inicial sem pressa.',
  'Keep the weight close to the legs and stop when the back would begin to round.':
    'Mantenha o peso próximo às pernas e pare antes que as costas comecem a arredondar.',
  'Use a small, smooth range without swinging the elbows.':
    'Use uma amplitude pequena e suave, sem balançar os cotovelos.',
  'Curl the weight while your upper arms stay in contact with the pad.':
    'Flexione os cotovelos para subir o peso, mantendo os braços em contato com o apoio.',
  'Brace your midsection and hold the position while breathing normally.':
    'Contraia o abdômen e mantenha a posição respirando normalmente.',
  'Keep breathing steadily as you maintain the same body line.':
    'Continue respirando de forma constante enquanto mantém o corpo alinhado.',
  'Push the hips back while keeping the load close and the spine steady.':
    'Leve o quadril para trás mantendo a carga próxima ao corpo e a coluna estável.',
  'Slow the legs before they pull the lower back out of position.':
    'Desacelere as pernas antes que elas tirem a lombar da posição.',
  'Lower the legs slowly without swinging or losing your trunk position.':
    'Abaixe as pernas lentamente, sem balançar nem perder a posição do tronco.',
  'Push through the lead foot to return to the start, then change legs as planned.':
    'Empurre com o pé da frente para voltar à posição inicial e depois troque de perna conforme o planejado.',
  'Face the cable machine from a stable stance with feet about shoulder width.':
    'Fique de frente para a polia em uma base estável, com os pés afastados na largura dos ombros.',
  'Keep the shape for the planned time, then come out of it with control.':
    'Mantenha a posição pelo tempo planejado e depois saia dela com controle.',
  'Keep the pelvis level as the supporting leg does the work.':
    'Mantenha a pelve nivelada enquanto a perna de apoio realiza o trabalho.',
  'Plant the feet and keep the ribs from flaring as the hips prepare to rise.':
    'Apoie bem os pés no chão e não deixe as costelas se abrirem enquanto o quadril se prepara para subir.',
  'Lower the hips steadily and keep the feet planted for the next lift.':
    'Abaixe o quadril de forma controlada e mantenha os pés apoiados para a próxima repetição.',
  'Keep the front foot planted and avoid collapsing inward at the knee.':
    'Mantenha o pé da frente apoiado no chão e evite que o joelho se feche para dentro.',
  'Let the handle rise steadily until the arms are long, then reset the shoulders.':
    'Deixe o puxador subir de forma controlada até os braços ficarem estendidos e depois reposicione os ombros.',
  'Start at a pace that lets the feet and arms move in sync.':
    'Comece em um ritmo que permita aos pés e braços se moverem em sincronia.',
  'Keep the rhythm for the planned interval, slowing if your form starts to slip.':
    'Mantenha o ritmo durante o intervalo planejado, desacelerando se a técnica começar a piorar.',
  'Keep the pattern repeatable as speed increases.':
    'Mantenha o padrão do movimento consistente à medida que a velocidade aumenta.',
  'Press through the feet and lift your hips until your torso and thighs line up.':
    'Empurre com os pés e eleve o quadril até o tronco e as coxas ficarem alinhados.',
  'Move at a repeatable pace, keeping the motion smooth and your breathing steady.':
    'Mova-se em um ritmo constante, mantendo o movimento suave e a respiração estável.',
  'Stand and set your feet about shoulder width.':
    'Fique em pé com os pés afastados na largura dos ombros.',
  'Stop when the hips line up with the torso; do not arch higher through the lower back.':
    'Pare quando o quadril se alinhar com o tronco; não arqueie a lombar para subir mais.',
  'Set your stance wide enough to balance before bending either knee.':
    'Posicione os pés afastados o suficiente para manter o equilíbrio antes de flexionar qualquer um dos joelhos.',
  'Angle the bench to roughly 45 degrees.':
    'Ajuste a inclinação do banco para aproximadamente 45 graus.',
  'Set your hands behind your head with your elbows pointing outwards.':
    'Coloque as mãos atrás da cabeça com os cotovelos apontados para fora.',
  'Step into the movement and bend both knees, keeping your front foot planted.':
    'Dê o passo e flexione os dois joelhos, mantendo o pé da frente apoiado no chão.',
  'Brace before the pull and keep the load close to the body.':
    'Contraia o abdômen antes de puxar e mantenha a carga próxima ao corpo.',
  'Raise the arms out to the sides to about shoulder height without leaning or shrugging.':
    'Eleve os braços lateralmente até aproximadamente a altura dos ombros, sem inclinar o tronco nem encolher os ombros.',
  'Return along the same path at a controlled pace.':
    'Retorne pela mesma trajetória em ritmo controlado.',
  'Stand and set your feet about shoulder width and your knees soft.':
    'Fique em pé com os pés afastados na largura dos ombros e os joelhos levemente flexionados.',
  'Stand and set your feet about shoulder width and knees soft.':
    'Fique em pé com os pés afastados na largura dos ombros e os joelhos levemente flexionados.',
  'Set the ribs down and keep a small elbow bend before lowering the weight.':
    'Mantenha as costelas baixas e os cotovelos levemente flexionados antes de abaixar o peso.',
  'Lower the weight in an arc behind your head until you feel a comfortable shoulder stretch.':
    'Leve o peso em arco para trás da cabeça até sentir um alongamento confortável nos ombros.',
  'Drive through the legs and hips, then guide the weight to its receiving position.':
    'Impulsione com as pernas e o quadril e conduza o peso até a posição de recepção.',
  'Take a seat on a bench with your back straight and feet planted.':
    'Sente-se em um banco com as costas retas e os pés apoiados no chão.',
  'Keep the palms facing each other and the wrists straight.':
    'Mantenha as palmas das mãos voltadas uma para a outra e os punhos retos.',
  'Pull the weight back over the chest along the same arc, without lifting the ribs.':
    'Traga o peso de volta sobre o peito pelo mesmo arco, sem elevar as costelas.',
  'Face the machine from a stable stance with feet about shoulder width.':
    'Fique de frente para a máquina em uma base estável, com os pés afastados na largura dos ombros.',
  'Bend your knees slightly and hinge forward at the hips, with your spine steady.':
    'Flexione levemente os joelhos e incline o tronco à frente a partir do quadril, mantendo a coluna estável.',
  'Pull with the elbows rather than leaning far back to move the handle.':
    'Puxe com os cotovelos em vez de inclinar muito o tronco para trás para mover o puxador.',
  'Curl with palms facing each other and elbows near your sides; avoid rocking back.':
    'Flexione os cotovelos com as palmas voltadas uma para a outra e os cotovelos próximos ao corpo; evite jogar o tronco para trás.',
  'Line the knees up with the machine or bench edge before starting the curl.':
    'Alinhe os joelhos com a máquina ou com a borda do banco antes de iniciar a flexão.',
  'Bend your knees to draw the pad toward you without lifting your hips from the support.':
    'Flexione os joelhos para trazer o apoio em sua direção sem tirar o quadril do suporte.',
  'Take a seat on an exercise ball with your feet planted and your back straight.':
    'Sente-se em uma bola suíça com os pés apoiados no chão e as costas retas.',
  'Take a seat on a stability ball with your feet planted and your back straight.':
    'Sente-se em uma bola suíça com os pés apoiados no chão e as costas retas.',
  'Keep the ribs down as the arms travel overhead.':
    'Mantenha as costelas baixas enquanto os braços se movem acima da cabeça.',
  'Settle onto a bench with your feet planted and your back pressed against the bench.':
    'Posicione-se no banco com os pés apoiados no chão e as costas encostadas no banco.',
  'Suspend yourself from a pull-up bar with your arms straight and your palms turned away from you.':
    'Pendure-se em uma barra fixa com os braços estendidos e as palmas das mãos voltadas para a frente.',
  'Keep the hips still while the knees bend.':
    'Mantenha o quadril imóvel enquanto os joelhos flexionam.',
  'Receive the load with the torso braced and feet stable.':
    'Receba a carga com o tronco contraído e os pés estáveis.',
  'Stand tall to finish, then lower the weight under control before the next rep.':
    'Termine em pé com o corpo ereto e depois abaixe o peso com controle antes da próxima repetição.',
  'Let the arms hang long and keep the head neutral.':
    'Deixe os braços estendidos ao longo do corpo e mantenha a cabeça em posição neutra.',
  'Lift your shoulders toward your ears without bending the elbows or rolling the shoulders.':
    'Eleve os ombros em direção às orelhas sem flexionar os cotovelos nem girar os ombros.',
  'Curl the weight with your palms facing down, keeping the elbows close and torso still.':
    'Flexione os cotovelos para subir o peso com as palmas voltadas para baixo, mantendo os cotovelos próximos ao corpo e o tronco imóvel.',
  'Lift the arms forward to about shoulder height, keeping the ribs down and torso still.':
    'Eleve os braços à frente até aproximadamente a altura dos ombros, mantendo as costelas baixas e o tronco imóvel.',
  'With your upper arms stationary, exhale and curl the weights while contracting your biceps.':
    'Com os braços imóveis, expire e flexione os cotovelos para subir os pesos, contraindo os bíceps.',
  'Lift the weights away from your torso to about shoulder height, keeping the elbows softly bent.':
    'Afaste os pesos do tronco elevando-os até aproximadamente a altura dos ombros, com os cotovelos levemente flexionados.',
  'Tighten the abdomen and keep the pelvis tucked before the arms reach away.':
    'Contraia o abdômen e mantenha a pelve encaixada antes de estender os braços.',
  'Pull back to the start through your shoulders and abdominals, keeping the same body line.':
    'Volte à posição inicial usando os ombros e os abdominais, mantendo o corpo alinhado.',
  'Secure the hips and feet on the support before lifting.':
    'Fixe o quadril e os pés no apoio antes de subir.',
  'Raise your torso or legs until they line up with your body, without arching sharply at the lower back.':
    'Eleve o tronco ou as pernas até ficarem alinhados com o corpo, sem arquear excessivamente a lombar.',
  'Lift and lower vertically without circling the shoulders.':
    'Suba e desça na vertical, sem girar os ombros.',
  'Stand far enough from the stack for the cable to stay taut.':
    'Afaste-se o suficiente da pilha de pesos para manter o cabo tensionado.',
  'Keep your elbows near your ribs and straighten your arms against the cable.':
    'Mantenha os cotovelos próximos às costelas e estenda os braços contra a resistência do cabo.',
  'Settle onto a bench with your feet planted and your head at the end of the bench.':
    'Deite-se em um banco com os pés apoiados no chão e a cabeça na extremidade do banco.',
  'Reach the arms away while keeping your ribs and pelvis aligned; stop before the lower back sags.':
    'Estenda os braços para longe do corpo mantendo as costelas e a pelve alinhadas; pare antes que a lombar ceda.',
  'Stop reaching when the lower back starts to sag.':
    'Pare de estender os braços quando a lombar começar a ceder.',
  'Stand and set your feet about shoulder width, toes slightly turned out.':
    'Fique em pé com os pés afastados na largura dos ombros e as pontas dos pés levemente voltadas para fora.',
  'Hold the upper arm beside your torso and straighten the elbow behind you.':
    'Mantenha o braço junto ao tronco e estenda o cotovelo para trás.',
  'Settle onto your back with your legs extended and your arms by your sides.':
    'Deite-se de costas com as pernas estendidas e os braços ao lado do corpo.',
  'Face the anchor point from a stable stance with feet about shoulder width.':
    'Fique de frente para o ponto de ancoragem em uma base estável, com os pés afastados na largura dos ombros.',
  'Face the away from the machine from a stable stance with feet about shoulder width.':
    'Fique de costas para a máquina em uma base estável, com os pés afastados na largura dos ombros.',
  'Bend the hips and knees slightly to load the jump.':
    'Flexione levemente os quadris e os joelhos para preparar o salto.',
  'Load the legs with a small bend, then drive through the floor and land softly.':
    'Prepare as pernas com uma leve flexão, impulsione o corpo contra o chão e aterrisse suavemente.',
  'Stand and set your feet about shoulder width, holding a dumbbell in each hand with palms facing down.':
    'Fique em pé com os pés afastados na largura dos ombros, segurando um halter em cada mão com as palmas voltadas para baixo.',
  'Stand and set your feet about shoulder width, holding a dumbbell in each hand.':
    'Fique em pé com os pés afastados na largura dos ombros, segurando um halter em cada mão.',
  'Set your feet firmly on the plate and keep the hips against the seat.':
    'Apoie bem os pés na plataforma e mantenha o quadril encostado no assento.',
  'Bend the knees to bring the platform toward you, then press it away through the feet.':
    'Flexione os joelhos para trazer a plataforma em sua direção e depois empurre-a com os pés.',
  'Keep the elbows close to the body instead of letting the shoulders swing.':
    'Mantenha os cotovelos próximos ao corpo, sem deixar os ombros balançarem.',
  'Land with bent hips and knees and let the feet absorb the impact.':
    'Aterrisse com os quadris e os joelhos flexionados e deixe os pés absorverem o impacto.',
  'Absorb the landing through the hips and knees before repeating.':
    'Amorteça a aterrissagem com os quadris e os joelhos antes de repetir.',
  'Stand and set your feet about shoulder width and hold a dumbbell in each hand.':
    'Fique em pé com os pés afastados na largura dos ombros e segure um halter em cada mão.',
  'Step forward with your right foot, lowering your body into a lunge position.':
    'Dê um passo à frente com o pé direito, descendo o corpo até a posição de afundo.',
  'Stand or sit tall with the pelvis facing forward.':
    'Fique em pé ou sentado com a coluna ereta e a pelve voltada para a frente.',
  'Bend sideways through the waist without twisting or letting the hips shift.':
    'Incline o tronco lateralmente pela cintura sem girar nem deslocar o quadril.',
  'Brace the trunk lightly before moving a limb.':
    'Contraia levemente o tronco antes de mover um braço ou uma perna.',
  'Keep the pelvis from rocking as the arm or leg moves.':
    'Não deixe a pelve balançar enquanto o braço ou a perna se move.',
  'Reset your posture before changing sides or beginning the next rep.':
    'Reajuste a postura antes de trocar de lado ou iniciar a próxima repetição.',
  'Send your hips back with a soft knee bend, lowering the load close to your legs until the hamstrings stretch.':
    'Leve o quadril para trás com os joelhos levemente flexionados, descendo a carga próxima às pernas até sentir o alongamento dos posteriores de coxa.',
  'Stand tall with the load secure and the shoulders level.':
    'Fique em pé com o corpo ereto, a carga bem segura e os ombros nivelados.',
  'Walk at a controlled pace, keeping your shoulders level and your steps even.':
    'Caminhe em ritmo controlado, mantendo os ombros nivelados e os passos regulares.',
  'Keep steps even and avoid leaning away from the load.':
    'Mantenha os passos regulares e evite inclinar o corpo para o lado oposto à carga.',
  'Stop before posture breaks down, set the load down safely, and reset for the next walk.':
    'Pare antes que a postura se perca, apoie a carga no chão com segurança e prepare-se para a próxima caminhada.',
  'Bring the handles across the front of your chest in a broad arc, keeping a slight elbow bend.':
    'Leve os puxadores à frente do peito em um arco amplo, mantendo os cotovelos levemente flexionados.',
  'Take a seat on a chair or bench with your back straight and feet planted.':
    'Sente-se em uma cadeira ou banco com as costas retas e os pés apoiados no chão.',
  'Square the pelvis before moving the working leg.':
    'Alinhe a pelve de frente antes de mover a perna que trabalha.',
  'Before moving, lower your body into a squat position by bending your knees and pushing your hips back.':
    'Antes de iniciar, desça o corpo até a posição de agachamento flexionando os joelhos e levando o quadril para trás.',
  'Keep the upper arms pointed upward and extend at the elbows without flaring the ribs.':
    'Mantenha os braços apontados para cima e estenda os cotovelos sem abrir as costelas.',
  'Stand tall with a dumbbell in each hand, palms facing your torso.':
    'Fique em pé com o corpo ereto e um halter em cada mão, palmas voltadas para o tronco.',
  'Take a seat on the ground with your legs extended in front of you.':
    'Sente-se no chão com as pernas estendidas à frente.',
  'Hold the handles with palms facing down, just beyond shoulder width.':
    'Segure os pegadores com as palmas voltadas para baixo, um pouco além da largura dos ombros.',
  'Lower your body toward the ground by bending your elbows, keeping them close to your sides.':
    'Desça o corpo em direção ao chão flexionando os cotovelos e mantendo-os próximos ao corpo.',
  'Set a firm stance and leave enough clear space for the ball to travel.':
    'Adote uma base firme e deixe espaço livre suficiente para a trajetória da bola.',
  'Drive the ball away forcefully, using the arms and trunk together; catch or retrieve it before resetting.':
    'Lance a bola com força, usando os braços e o tronco em conjunto; pegue-a ou recolha-a antes de se reposicionar.',
  'Begin in a high plank position with your hands directly under your shoulders and your body in a straight line.':
    'Comece em posição de prancha alta, com as mãos logo abaixo dos ombros e o corpo em linha reta.',

  // Frases em que a tradução automática cortou parte do conteúdo.
  'Stand and set your feet about shoulder width and toes slightly turned out.':
    'Fique em pé com os pés afastados na largura dos ombros e as pontas dos pés levemente voltadas para fora.',
  'Stand and set your feet about shoulder width, toes slightly turned outwards.':
    'Fique em pé com os pés afastados na largura dos ombros e as pontas dos pés levemente voltadas para fora.',
  'Stand and set your feet about shoulder width, toes slightly pointed outwards.':
    'Fique em pé com os pés afastados na largura dos ombros e as pontas dos pés levemente voltadas para fora.',
  'Stand and set your feet about shoulder width and toes pointing slightly outward.':
    'Fique em pé com os pés afastados na largura dos ombros e as pontas dos pés levemente voltadas para fora.',
  'Stand and set your feet about shoulder width, toes pointing forward.':
    'Fique em pé com os pés afastados na largura dos ombros e as pontas dos pés voltadas para a frente.',
  'Stand and set your feet about shoulder width and your toes pointing forward.':
    'Fique em pé com os pés afastados na largura dos ombros e as pontas dos pés voltadas para a frente.',
  'Stand and set your feet about shoulder width and your arms by your sides.':
    'Fique em pé com os pés afastados na largura dos ombros e os braços ao lado do corpo.',
  'Stand and set your feet about hip width and hands on your hips.':
    'Fique em pé com os pés afastados na largura do quadril e as mãos na cintura.',
  'Stand and set your feet about shoulder width and your hands on your hips.':
    'Fique em pé com os pés afastados na largura dos ombros e as mãos na cintura.',
  'Stand and set your feet about shoulder width and place the band under your feet.':
    'Fique em pé com os pés afastados na largura dos ombros e posicione o elástico sob os pés.',
  'Stand and set your feet about shoulder width, knees soft, and hold a towel with one hand.':
    'Fique em pé com os pés afastados na largura dos ombros e os joelhos levemente flexionados, e segure uma toalha com uma das mãos.',
  'Stand and set your feet about shoulder width and slightly bend your knees.':
    'Fique em pé com os pés afastados na largura dos ombros e flexione levemente os joelhos.',
  'Stand and set your feet about shoulder width and position yourself on top of the bosu ball.':
    'Fique em pé com os pés afastados na largura dos ombros e posicione-se sobre o bosu.',
  'Stand and set your feet about shoulder width and arms extended in front of you.':
    'Fique em pé com os pés afastados na largura dos ombros e os braços estendidos à frente.',
  'Stand and set your feet about shoulder width, facing the tire.':
    'Fique em pé de frente para o pneu, com os pés afastados na largura dos ombros.',
  'Stand tall and set your feet about shoulder width, holding a dumbbell in one hand.':
    'Fique em pé com o corpo ereto e os pés afastados na largura dos ombros, segurando um halter em uma das mãos.',
  'Begin in a standing position with your feet about hip width.':
    'Comece em pé com os pés afastados na largura do quadril.',
  'Position yourself face down on the ground with your legs straight.':
    'Deite-se de bruços no chão com as pernas estendidas.',
  "Keep the barbell hanging at arm's length ahead of your thighs.":
    'Mantenha a barra pendurada com os braços estendidos à frente das coxas.',
  'Begin in a push-up position with your hands directly under your shoulders and your body in a straight line.':
    'Comece em posição de flexão de braço, com as mãos logo abaixo dos ombros e o corpo em linha reta.',
  'Begin in a push-up position with your hands just beyond shoulder width and your feet about hip width.':
    'Comece em posição de flexão de braço, com as mãos um pouco além da largura dos ombros e os pés afastados na largura do quadril.',
  'Get down on the ground with your knees about hip width.':
    'Ajoelhe-se no chão com os joelhos afastados na largura do quadril.',
};

/** Retorna a tradução revisada da frase em inglês, ou null. Trata o sufixo "switch sides". */
export function lookupOverride(english) {
  if (SENTENCE_OVERRIDES[english]) return SENTENCE_OVERRIDES[english];
  if (english.endsWith(SWITCH_SIDES_SUFFIX.en)) {
    const base = `${english.slice(0, -SWITCH_SIDES_SUFFIX.en.length)}.`;
    const pt = SENTENCE_OVERRIDES[base];
    if (pt) return pt.replace(/\.$/, '') + SWITCH_SIDES_SUFFIX.pt;
  }
  return null;
}
