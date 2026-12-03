const quiz = document.getElementById("quiz");
const answer = document.getElementById("answer");
const explanations = {
  unknown: "Correto. Duas leituras confirmam a ausência. A situação do cache permanece desconhecida até uma leitura válida.",
  all: "Para confirmar a exclusão integral, o auditor precisa ler também o cache. A terceira medição falhou.",
  present: "Uma falha de leitura deixa a presença de Ana indeterminada. É preciso conseguir ler o cache para localizar o cadastro."
};
quiz.onchange = () => { answer.textContent = ""; };
quiz.onsubmit = event => {
  event.preventDefault();
  answer.textContent = explanations[new FormData(quiz).get("hypothesis")];
};


function openLinkedTopic() {
  const target = document.getElementById(location.hash.slice(1));
  const topic = target?.closest(".guide-topic");
  if (!topic) return;
  topic.open = true;
  target.scrollIntoView({block:"start"});
}
openLinkedTopic();
window.addEventListener("hashchange",openLinkedTopic);
