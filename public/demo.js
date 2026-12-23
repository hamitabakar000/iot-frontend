(() => {
  const $ = selector => document.querySelector(selector);
  const paths = {
    shield:"M12 2 3 6v6q0 6 9 10 9-4 9-10V6Z M8 12l3 3 5-6",
    grid:"M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
    users:"M3 21v-2a6 5 0 0 1 12 0v2 M9 3a4 4 0 1 0 .01 0 M16 4q7 3 0 7 M18 15q4 1 3 6",
    clock:"M12 2a10 10 0 1 0 .01 0 M12 6v6l4 2",
    plus:"M12 4v16 M4 12h16",
    scan:"M3 8V3h5 M16 3h5v5 M21 16v5h-5 M8 21H3v-5 M8 10v1 M16 10v1 M9 15q3 3 6 0",
    deny:"M12 2a10 10 0 1 0 .01 0 M5 5l14 14"
  };
  const icon = key => '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[key]+'"/></svg>';
  document.querySelectorAll("i").forEach(i => i.innerHTML = icon(i.dataset.icon));
  const yes = "Autorisé", no = "Refusé", revoked = "Révoqué", pending = "En attente";
  const users = ["Salma Bennani","Yassine Amrani","Inès Alaoui","Adam Idrissi","Lina El Fassi","Mehdi Tazi","Nora Saïdi","Omar Berrada"]
    .map((name,i) => ({name,status:i===6?revoked:i===7?pending:yes}));
  const events = [];
  const day = offset => {
    const date = new Date();
    date.setDate(date.getDate()-offset);
    return date;
  };
  for(let d=0;d<7;d++){
    for(let j=0;j<[12,19,14,25,17,22,15][d];j++){
      const date = day(d);
      date.setMinutes(date.getMinutes()-j*2-1);
      const unknown = j%7===1;
      events.push({date,name:unknown?"Visage inconnu":users[j%6].name,status:unknown?no:yes});
    }
  }
  let home, directory, timer;
  function showPage(){
    const links = [...document.querySelectorAll("nav a")];
    const current = links.find(a=>a.hash===location.hash) || links[0];
    links.forEach(a=>a.classList.toggle("active",a===current));
    home = current===links[0];
    directory = current===links[1];
    $("h1").textContent=current.textContent;
    $("#overview").hidden=$("#more").hidden=!home;
    $("#filters").hidden=home;
    $("#caption").textContent=home?"Derniers passages":directory?"Personnes enregistrées":"Tous les passages";
    $("#search").value=$("#filter").value="";
    [...$("#filter").options].forEach(o=>o.hidden=directory?o.value===no:[pending,revoked].includes(o.value));
    render();
  }
  function render(){
    $("#date").textContent=new Date().toLocaleDateString("fr-FR",{dateStyle:"full"});
    const week=Array.from({length:7},(_,i)=>{
      const date=day(6-i);
      const rows=events.filter(e=>e.date.toDateString()===date.toDateString());
      const denied=rows.filter(e=>e.status===no).length;
      return {label:date.toLocaleDateString("fr-FR",{weekday:"short"}),allowed:rows.length-denied,denied};
    });
    const allowed=week.reduce((n,d)=>n+d.allowed,0);
    const denied=week.reduce((n,d)=>n+d.denied,0);
    $("#metrics").innerHTML=[
      ["users","Utilisateurs",users.length],["scan","Passages · 7 j",allowed+denied],
      ["shield","Autorisés · 7 j",allowed],["deny","Refusés · 7 j",denied]
    ].map(([key,title,count])=>'<article><i>'+icon(key)+'</i>'+title+'<div>'+count+'</div></article>').join("");
    const max=4*Math.ceil(Math.max(1,...week.flatMap(d=>[d.allowed,d.denied]))/4);
    $("#chart").innerHTML=[0,1,2,3,4].map(n=>'<label style="bottom:'+n*25+'%">'+n*max/4+'</label>').join("")+
      week.map(d=>'<div class="day" role="img" aria-label="'+d.label+' : '+d.allowed+' autorisés, '+d.denied+' refusés"><span>'+d.label+'</span>'+
        [d.allowed,d.denied].map(n=>'<div class="bar" title="'+n+'" style="height:'+100*n/max+'%"></div>').join("")+'</div>').join("");
    renderTable();
  }
  function renderTable(){
    const titles=directory?["Utilisateur","Statut","Action"]:["Personne","Point d’accès","Date et heure","Décision"];
    $("thead").innerHTML="<tr>"+titles.map(t=>"<th>"+t+"</th>").join("")+"</tr>";
    const body=$("tbody");
    body.replaceChildren();
    const query=$("#search").value.trim().toLowerCase();
    const rows=home?events.slice(0,5):(directory?users:events).filter(r=>
      r.name.toLowerCase().includes(query)&&(!$("#filter").value||r.status===$("#filter").value));
    if(!rows.length) body.innerHTML='<tr><td colspan="4">Aucun résultat pour ces critères.</td></tr>';
    for(const item of rows){
      const row=body.insertRow();
      const person=document.createElement("div");
      person.className="person";
      const initials=document.createElement("b");
      initials.textContent=item.name==="Visage inconnu"?"?":item.name.split(/\s+/).slice(0,2).map(s=>s[0]).join("").toUpperCase();
      initials.className=item.status===yes?"blue":"red";
      person.append(initials,item.name);
      row.insertCell().append(person);
      if(!directory){
        row.insertCell().textContent="Entrée principale";
        row.insertCell().textContent=item.date.toLocaleString("fr-FR",{dateStyle:"short",timeStyle:"medium"});
      }
      const badge=document.createElement("span");
      badge.textContent=item.status;
      badge.className="badge "+(item.status===yes?"green":item.status===pending?"amber":"red");
      row.insertCell().append(badge);
      if(directory){
        const action=document.createElement("button");
        action.textContent=item.status===yes?"Révoquer":"Autoriser";
        action.onclick=()=>openForm("change",item);
        row.insertCell().append(action);
      }
    }
  }
  function openForm(mode,user){
    const add=mode==="add", scan=mode==="scan";
    const name=$("#person"), face=$("#face");
    $("#identity").hidden=!add;
    $("#choice").hidden=!scan;
    name.value="";
    name.setCustomValidity("");
    name.required=add;
    face.replaceChildren(new Option("Visage inconnu","-1"),...users.map((u,i)=>new Option(u.name+" — "+u.status,String(i))));
    const grant=user?.status!==yes;
    $("dialog h2").textContent=add?"Ajouter un utilisateur":scan?"Simuler un passage":grant?"Autoriser l’accès":"Révoquer l’accès";
    $("#message").textContent=add?"Le compte sera en attente. Autorisez-le depuis la liste des utilisateurs.":scan?"Choisissez une identité fictive. Seul un compte autorisé ouvre la porte pendant 4 secondes.":user.name+(grant?" pourra entrer.":" ne pourra plus entrer.");
    $("form").onsubmit=e=>{
      e.preventDefault();
      if(add){
        const value=name.value.trim().replace(/\s+/g," ");
        if(!value||users.some(u=>u.name.toLowerCase()===value.toLowerCase())){
          name.setCustomValidity(value?"Ce nom existe déjà.":"Saisissez un nom.");
          name.reportValidity();
          return;
        }
        users.unshift({name:value,status:pending});
        location.hash="utilisateurs";
        showPage();
      }else if(scan){
        const target=users[Number(face.value)];
        const ok=target?.status===yes;
        events.unshift({name:target?.name??"Visage inconnu",date:new Date(),status:ok?yes:no});
        clearTimeout(timer);
        $(".door").classList.toggle("open",ok);
        $("#lock").textContent=ok?"Accès autorisé · Porte ouverte":"Accès refusé · Porte verrouillée";
        timer=setTimeout(()=>{
          $(".door").classList.remove("open");
          $("#lock").textContent="Porte verrouillée";
        },4000);
      }else user.status=grant?yes:revoked;
      $("dialog").close();
      render();
    };
    $("dialog").showModal();
  }
  $("#person").oninput=e=>e.target.setCustomValidity("");
  $("#cancel").onclick=()=>$("dialog").close();
  $("#add").onclick=()=>openForm("add");
  $("#simulate").onclick=()=>openForm("scan");
  $("#search").oninput=$("#filter").onchange=renderTable;
  window.addEventListener("hashchange",showPage);
  showPage();
})();
