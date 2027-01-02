@extends($L ?? 'site.layout', ['title' => $t('Register') . ' · ' . $biz['name']])
@push('head')<meta name="robots" content="noindex">
<style>
.auth{min-height:calc(100svh - 72px);display:grid;place-items:center;padding:60px 0}
.auth .card{width:min(460px,100% - 40px);padding:38px 34px;background:linear-gradient(180deg,rgba(255,255,255,.06),rgba(255,255,255,.02));border-color:var(--line)}
.auth .card:hover{transform:none}
.auth h1{font-size:30px;margin:18px 0 8px}
.ph{display:flex;border:1px solid rgba(255,255,255,.16);border-radius:14px;overflow:hidden;background:rgba(0,0,0,.3);margin:8px 0 6px}
.ph:focus-within{border-color:var(--gold2)}
.ph span{padding:16px 14px;background:rgba(246,201,69,.1);color:var(--gold2);font:600 16px Saira,sans-serif;border-right:1px solid rgba(255,255,255,.1)}
.ph input,.code{flex:1;min-width:0;background:transparent;border:0;color:#fff;font:500 18px Saira,sans-serif;letter-spacing:1px;padding:15px 14px;outline:none}
.code{width:100%;border:1px solid rgba(255,255,255,.16);border-radius:14px;background:rgba(0,0,0,.3);text-align:center;font-size:26px;letter-spacing:10px;margin:8px 0 6px}
.code:focus{border-color:var(--gold2)}
label{font-size:13px;color:var(--mut);font-weight:500}
.err{color:var(--gold2);font-size:13.5px;margin-top:6px}
.note{margin-top:14px;padding:14px 16px;border-radius:12px;background:rgba(246,201,69,.08);border:1px solid var(--line);color:#E8DFC4;font-size:14px}
.auth .btn{width:100%;margin-top:16px}
.auth .alt{display:block;text-align:center;margin-top:16px;color:var(--mut);font-size:14px}
.auth .alt:hover{color:var(--gold2)}
</style><style>
.auth .card.wide{width:min(560px,100% - 40px)}
.f{margin-top:16px}.f label{display:block;margin-bottom:6px}
.in,.sel{width:100%;min-width:0;box-sizing:border-box;background:rgba(0,0,0,.3);border:1px solid rgba(255,255,255,.16);border-radius:14px;color:#fff;font:500 16px Inter,sans-serif;padding:14px;outline:none}
.in:focus,.sel:focus{border-color:var(--gold2)}
.sel{appearance:none;-webkit-appearance:none;background-image:linear-gradient(45deg,transparent 50%,#F6C945 50%),linear-gradient(135deg,#F6C945 50%,transparent 50%);background-position:calc(100% - 20px) 50%,calc(100% - 14px) 50%;background-size:6px 6px;background-repeat:no-repeat;padding-right:38px;text-overflow:ellipsis}
.sel option{background:#151310;color:#fff}
.row2{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px}
@media(max-width:480px){.row2{grid-template-columns:minmax(0,1fr)}}
.opt{color:var(--mut);font-weight:400}
.plate{text-transform:uppercase;letter-spacing:1px;font-family:Saira,sans-serif}
.sec{margin-top:24px;font:600 12px Inter,sans-serif;letter-spacing:1.4px;color:var(--gold2);text-transform:uppercase}
</style>@endpush
@section('main')
<div class="auth"><div class="card {{ $step === 'form' ? 'wide' : '' }}">
  <div class="ico">{!! $I['user'] !!}</div>
  @if ($step === 'form')
    <h1>{{ $t('Register as a new customer') }}</h1><p class="mut">{{ $t('Add yourself and your car once. Then follow your car, see bills and book services from your phone.') }}</p>
    <form method="post" action="/register" style="margin-top:8px" novalidate>@csrf
      <div class="sec">{{ $t('About you') }}</div>
      <div class="f"><label for="nm">{{ $t('Your name') }}</label><input id="nm" class="in" name="name" maxlength="80" autocomplete="name" value="{{ old('name') }}" required>@error('name')<div class="err">{{ $message }}</div>@enderror</div>
      <div class="f"><label for="ph">{{ $t('Your phone number') }}</label><div class="ph" style="margin:0"><span>+255</span><input id="ph" name="phone" inputmode="numeric" autocomplete="tel-national" maxlength="12" placeholder="7XX XXX XXX" value="{{ old('phone') }}" required></div>@error('phone')<div class="err">{{ $message }}</div>@enderror</div>
      <div class="f"><label for="em">{{ $t('Email') }} <span class="opt">({{ $t('optional') }})</span></label><input id="em" class="in" name="email" type="email" maxlength="120" autocomplete="email" value="{{ old('email') }}">@error('email')<div class="err">{{ $message }}</div>@enderror</div>
      <div class="sec">{{ $t('Your car') }}</div>
      <div class="f"><label for="fr">{{ $t('Frame number') }} <span class="opt">({{ $t('optional') }})</span></label><div style="display:flex;gap:8px;flex-wrap:wrap"><input id="fr" class="in plate" name="frame" maxlength="30" autocomplete="off" placeholder="{{ $t('e.g. NZE121-3123456') }}" value="{{ old('frame') }}" style="flex:1 1 180px;min-width:0"><button type="button" id="frb" class="btn" style="flex:0 0 auto;padding:0 16px;border:1px solid var(--gold2,#B8860B);background:transparent;color:inherit;border-radius:12px;cursor:pointer">{{ $t('Find my car') }}</button></div>
        <div style="font-size:12.5px;color:var(--mut,#6b6b6b);margin-top:6px">{{ $t('It is on your registration card as Chassis or Frame number. If you do not know it, choose the car below.') }}</div>
        <div id="frs" style="display:none;font-size:13px;margin-top:8px;padding:10px 12px;background:#FBF1D2;border-radius:12px;color:#6B5312;overflow-wrap:anywhere"></div><div id="frc" style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px"></div></div>
      <div class="row2">
        <div class="f"><label for="mk">{{ $t('Make') }}</label><select id="mk" class="sel" name="make" required><option value="">{{ $t('Choose') }}</option>@foreach (array_keys($cars) as $mk)<option @selected(old('make') === $mk)>{{ $mk }}</option>@endforeach</select>@error('make')<div class="err">{{ $message }}</div>@enderror</div>
        <div class="f"><label for="md">{{ $t('Model') }}</label><select id="md" class="sel" name="model" required data-old="{{ old('model') }}"><option value="">{{ $t('Choose the make first') }}</option></select>@error('model')<div class="err">{{ $message }}</div>@enderror</div>
      </div>
      <div class="row2">
        <div class="f"><label for="pl">{{ $t('Plate number') }}</label><input id="pl" class="in plate" name="plate" maxlength="20" placeholder="T 123 ABC" value="{{ old('plate') }}" required>@error('plate')<div class="err">{{ $message }}</div>@enderror</div>
        <div class="f"><label for="gr">{{ $t('Grade') }} <span class="opt">({{ $t('optional') }})</span></label><input id="gr" class="in" name="grade" maxlength="40" list="grl" placeholder="{{ $t('e.g. G, Sport') }}" value="{{ old('grade') }}"><datalist id="grl"></datalist></div>
      </div>
      <div class="f"><label for="vr">{{ $t('Year and engine') }} <span class="opt">({{ $t('optional') }})</span></label><select id="vr" class="sel" name="variantId" data-old="{{ old('variantId') }}" disabled><option value="">{{ $t('Choose the model first') }}</option></select>
        <div class="hint" id="vrh" style="font-size:12.5px;color:var(--mut,#6b6b6b);margin-top:6px">{{ $t('Each line is one version: the years it was made, the engine and the chassis code. It is on your registration card.') }}</div></div>
      <div class="f" id="nlw" style="{{ old('variantId') === 'none' ? '' : 'display:none' }}"><label for="en">{{ $t('Type your car\'s year and engine') }}</label><input id="en" class="in" name="engine" maxlength="80" placeholder="{{ $t('e.g. 2012, 1.5 petrol 1NZ-FE') }}" value="{{ old('engine') }}"><div style="font-size:12.5px;color:var(--mut,#6b6b6b);margin-top:6px">{{ $t('We will add your car to the list.') }}</div></div>
      <p class="mut" style="font-size:13px;margin-top:16px">{{ $t('We send a 6-digit code by SMS to check your number.') }}</p>
      @unless ($smsOn)<div class="note">{{ $t('Registering online is not open yet. Please call or WhatsApp us.') }}</div>@endunless
      <button class="btn btn-gold" {{ $smsOn ? '' : 'disabled style=opacity:.5;cursor:not-allowed' }}>{{ $t('Send me a code') }}{!! $I['arrow'] !!}</button>
    </form>
    <a class="alt" href="/login">{{ $t('Already a customer?') }} {{ $t('Sign in') }}</a>
    <script>
    (function(){var C=@json($cars, JSON_HEX_TAG|JSON_HEX_AMP|JSON_HEX_APOS|JSON_HEX_QUOT);var mk=document.getElementById('mk'),md=document.getElementById('md'),first=@json($t('Choose'));
    function fill(){var list=C[mk.value]||[],want=md.getAttribute('data-old')||md.value;md.textContent='';var o=document.createElement('option');o.value='';o.textContent=mk.value?first:@json($t('Choose the make first'));md.appendChild(o);list.forEach(function(m){var x=document.createElement('option');x.textContent=m;if(m===want)x.selected=true;md.appendChild(x);});md.setAttribute('data-old','');}
    var vr=document.getElementById('vr'),gl=document.getElementById('grl'),nlw=document.getElementById('nlw'),L={!! json_encode(['choose' => $t('Choose the model first'), 'notsure' => $t('Not sure'), 'none' => $t('My car is not in the list'), 'now' => $t('now'), 'wait' => $t('Loading…')], JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_UNICODE) !!};
    function opt(v,t){var o=document.createElement('option');o.value=v;o.textContent=t;return o;}
    function vers(){var want=vr.getAttribute('data-old')||vr.value;vr.textContent='';gl.textContent='';nlw.style.display=want==='none'?'':'none';
      if(!mk.value||!md.value){vr.appendChild(opt('',L.choose));vr.disabled=true;return;}
      vr.appendChild(opt('',L.wait));vr.disabled=true;
      fetch('/cars/versions?make='+encodeURIComponent(mk.value)+'&model='+encodeURIComponent(md.value),{headers:{Accept:'application/json'}}).then(function(r){return r.json();}).then(function(j){
        vr.textContent='';vr.appendChild(opt('',L.notsure));(j.versions||[]).forEach(function(x){var o=opt(x[0],String(x[1]).replace(' \u2013 now',' \u2013 '+L.now));if(x[0]===want)o.selected=true;vr.appendChild(o);});
        var n=opt('none',L.none);if(want==='none')n.selected=true;vr.appendChild(n);vr.disabled=false;vr.setAttribute('data-old','');
        (j.grades||[]).forEach(function(g){gl.appendChild(opt(g,''));});
      }).catch(function(){vr.textContent='';vr.appendChild(opt('',L.notsure));vr.appendChild(opt('none',L.none));vr.disabled=false;});}
    vr.addEventListener('change',function(){nlw.style.display=vr.value==='none'?'':'none';if(vr.value==='none')document.getElementById('en').focus();});
    mk.addEventListener('change',function(){fill();vers();});md.addEventListener('change',vers);fill();vers();
    /* frame number: the model code at the start (NZE121-...) picks the make, model and version */
    var fr=document.getElementById('fr'),frs=document.getElementById('frs'),frc=document.getElementById('frc'),F={!! json_encode(['one' => $t('Found: :car'), 'many' => $t('Found :n versions of :car. Choose yours below.'), 'vin' => $t('This is a :make made around :y. Choose the model and engine below.'), 'vin0' => $t('This is a :make. Choose the model and engine below.'), 'no' => $t('We could not read this number. Choose the car below.')], JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_UNICODE) !!};
    function say(t){frs.textContent=t;frs.style.display=t?'':'none';}
    function pick(m){if(!C[m[1]])return;mk.value=m[1];md.setAttribute('data-old',m[2]);fill();vr.setAttribute('data-old',m[0]);vers();}
    document.getElementById('frb').addEventListener('click',function(){frc.textContent='';var n=fr.value.trim();if(n.replace(/[^A-Za-z0-9]/g,'').length<4){say(F.no);return;}
      fetch('/cars/frame?n='+encodeURIComponent(n),{headers:{Accept:'application/json'}}).then(function(r){return r.json();}).then(function(j){var ms=j.matches||[];
        if(j.kind==='code'&&ms.length){var cars=[];ms.forEach(function(m){var c=m[1]+' '+m[2];if(cars.indexOf(c)<0)cars.push(c);});
          if(ms.length===1){say(F.one.replace(':car',cars[0]+' · '+ms[0][3]));pick(ms[0]);}
          else{say(F.many.replace(':n',ms.length).replace(':car',cars.join(', ')));ms.forEach(function(m){var b=document.createElement('button');b.type='button';b.textContent=m[1]+' '+m[2]+' · '+m[3];b.style.cssText='font:inherit;font-size:13px;text-align:left;padding:8px 12px;border-radius:999px;border:1px solid #E4D9BD;background:#fff;color:#1a1a1a;cursor:pointer;white-space:normal;max-width:100%';b.addEventListener('click',function(){pick(m);Array.prototype.forEach.call(frc.children,function(x){x.style.background='#fff';});b.style.background='#F6E7B6';});frc.appendChild(b);});}}
        else if(j.kind==='vin'&&j.make){say((j.year?F.vin.replace(':y',j.year):F.vin0).replace(':make',j.make));if(C[j.make]){mk.value=j.make;fill();vers();}}
        else say(F.no);}).catch(function(){say(F.no);});});})();
    </script>
  @else
    <h1>{{ $t('Enter the code') }}</h1><p class="mut">{{ $t('We sent a code by SMS to :phone. It works for 10 minutes.', ['phone' => $phone]) }}</p>
    <form method="post" action="/register/code" style="margin-top:24px">@csrf
      <label for="cd">{{ $t('6-digit code') }}</label>
      <input id="cd" class="code" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" required autofocus>
      @error('code')<div class="err">{{ $message }}</div>@enderror
      <button class="btn btn-gold">{{ $t('Finish registering') }}{!! $I['arrow'] !!}</button>
    </form>
    <a class="alt" href="/register">{{ $t('Change my details') }}</a>
  @endif
</div></div>
@endsection
