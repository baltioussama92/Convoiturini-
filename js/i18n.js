(() => {
  const dictionaries = {
    fr: {
      'nav.home':'Accueil','nav.find':'Trouver un trajet','nav.publish':'Publier','nav.how':'Comment ça marche','nav.login':'Se connecter',
      'hero.eyebrow':'La route est plus belle à plusieurs','hero.title':'Partagez la route.<br><em>Vivez la Tunisie.</em>',
      'hero.text':'Trouvez des personnes qui vont dans la même direction et transformez chaque trajet en belle rencontre.',
      'hero.cta':'Trouver un trajet','hero.publish':'Publier le mien','search.from':'Départ','search.to':'Destination','search.date':'Date','search.button':'Rechercher',
      'how.title':'Votre trajet,<br><em>en trois mouvements.</em>','how.text':'Moins de dépenses, moins de voitures, plus de rencontres.',
      'how.one.title':'Trouvez votre trajet','how.one.text':'Indiquez où vous allez. Notre communauté a peut-être déjà une place pour vous.',
      'how.two.title':'Faites connaissance','how.two.text':'Consultez les profils et choisissez la personne qui vous ressemble.',
      'how.three.title':'Partagez la route','how.three.text':'Réservez votre place et profitez d’un trajet plus humain.',
      'booking.loading':'Chargement du trajet…','booking.notFound':'Trajet introuvable.','booking.backToSearch':'Retour aux trajets',
      'booking.departure':'Départ','booking.destination':'Arrivée','booking.duration':'Durée','booking.distance':'Distance',
      'booking.seatsLeftOne':'{count} place restante','booking.seatsLeft':'{count} places restantes',
      'booking.seatsTaken':'{count} places réservées','booking.driverCommunity':'Trajet publié par votre communauté',
      'booking.request':'Demander une place','booking.pending':'Demande envoyée (en attente)','booking.cancelRequest':'Annuler ma demande',
      'booking.confirmed':'Place confirmée','booking.rejected':'Demande refusée','booking.findOther':'Trouver d’autres trajets',
      'booking.full':'Complet','booking.manage':'Gérer les demandes','booking.tabsPending':'En attente',
      'booking.tabsAccepted':'Acceptées','booking.tabsRejected':'Refusées','booking.accept':'Accepter',
      'booking.reject':'Refuser','booking.rejectConfirm':'Refuser cette demande ?','booking.notEnough':'Plus assez de places',
      'booking.modalTitle':'Demander une place','booking.seats':'Nombre de places','booking.total':'Total',
      'booking.message':'Message facultatif','booking.messagePlaceholder':'Un mot pour le conducteur…',
      'booking.decrease':'Diminuer le nombre de places','booking.increase':'Augmenter le nombre de places',
      'booking.confirm':'Confirmer','booking.sending':'Envoi…','booking.cancel':'Annuler','booking.phone':'Téléphone du conducteur',
      'booking.call':'Appeler','booking.whatsapp':'WhatsApp','booking.cancelBooking':'Annuler ma réservation',
      'booking.sentToast':'Votre demande a été envoyée.',
      'booking.cancelledToast':'Votre réservation a été annulée.','booking.requestError':'Impossible d’envoyer la demande.',
      'booking.actionError':'Cette action a échoué. Réessayez.','booking.login':'Connectez-vous pour demander une place.',
      'booking.genderNotAllowed':'Ce trajet est réservé à un autre genre.',
      'booking.rideUnavailable':'Ce trajet n’est plus disponible.','booking.pastRide':'Ce trajet est déjà passé.',
      'booking.duplicate':'Vous avez déjà une demande active pour ce trajet.',
      'profile.space':'Votre espace','profile.ridesPublished':'trajets publiés','profile.seatsAvailable':'places disponibles',
      'profile.activeRides':'trajets actifs','profile.activity':'Votre activité','profile.myRides':'Vos trajets récents.',
      'profile.loading':'Chargement…',
      'profile.publish':'+ Publier','profile.myBookings':'Mes réservations','profile.receivedRequests':'Demandes reçues',
      'profile.loadingRides':'Chargement de vos trajets…','profile.loadingBookings':'Chargement des réservations…',
      'profile.loadingRequests':'Chargement des demandes…','profile.noRides':'Vous n’avez pas encore publié de trajet.',
      'profile.noBookings':'Aucune réservation pour le moment.','profile.noRequests':'Aucune demande dans cette catégorie.',
      'profile.retry':'Réessayer','profile.cancelBooking':'Annuler la réservation','profile.requestedSeatsOne':'{count} place',
      'profile.requestedSeats':'{count} places',
      'profile.requestMessage':'Message','profile.since':'Demandé {time}','profile.deleteRide':'Supprimer',
      'profile.deleteConfirm':'Supprimer définitivement ce trajet ?','profile.deleteFailed':'La suppression a échoué.',
      'profile.status.pending':'En attente','profile.status.accepted':'Acceptée','profile.status.rejected':'Refusée',
      'profile.status.cancelled':'Annulée','profile.logout':'Se déconnecter','profile.home':'Accueil',
      'profile.findRide':'Trouver un trajet','profile.myProfile':'Mon profil','profile.driverPhone':'Téléphone',
      'profile.cancelConfirm':'Annuler cette réservation ?','profile.error':'Impossible de charger les données.',
      'profile.viewRide':'Voir le trajet','profile.rideStatus.active':'Actif','profile.rideStatus.full':'Complet',
      'profile.rideStatus.cancelled':'Annulé','profile.rideStatus.done':'Terminé'
    },
    en: {
      'nav.home':'Home','nav.find':'Find a ride','nav.publish':'Publish','nav.how':'How it works','nav.login':'Log in',
      'hero.eyebrow':'The road is better together','hero.title':'Share the road.<br><em>Live Tunisia.</em>',
      'hero.text':'Find people going your way and turn every ride into a memorable encounter.',
      'hero.cta':'Find a ride','hero.publish':'Publish mine','search.from':'From','search.to':'To','search.date':'Date','search.button':'Search',
      'how.title':'Your ride,<br><em>in three moves.</em>','how.text':'Less cost, fewer cars and more encounters.',
      'how.one.title':'Find your ride','how.one.text':'Tell us where you are going. Someone may already have a seat.',
      'how.two.title':'Get to know your match','how.two.text':'Review profiles and choose the person who fits.',
      'how.three.title':'Share the road','how.three.text':'Reserve your seat and enjoy a friendlier trip.',
      'booking.loading':'Loading ride…','booking.notFound':'Ride not found.','booking.backToSearch':'Back to rides',
      'booking.departure':'Departure','booking.destination':'Arrival','booking.duration':'Duration','booking.distance':'Distance',
      'booking.seatsLeftOne':'{count} seat left','booking.seatsLeft':'{count} seats left',
      'booking.seatsTaken':'{count} seats booked','booking.driverCommunity':'Ride shared by your community',
      'booking.request':'Request a seat','booking.pending':'Request sent (pending)','booking.cancelRequest':'Cancel my request',
      'booking.confirmed':'Seat confirmed','booking.rejected':'Request declined','booking.findOther':'Find other rides',
      'booking.full':'Full','booking.manage':'Manage requests','booking.tabsPending':'Pending',
      'booking.tabsAccepted':'Accepted','booking.tabsRejected':'Declined','booking.accept':'Accept',
      'booking.reject':'Decline','booking.rejectConfirm':'Decline this request?','booking.notEnough':'Not enough seats',
      'booking.modalTitle':'Request a seat','booking.seats':'Number of seats','booking.total':'Total',
      'booking.message':'Optional message','booking.messagePlaceholder':'A note for the driver…',
      'booking.decrease':'Decrease seats','booking.increase':'Increase seats',
      'booking.confirm':'Confirm','booking.sending':'Sending…','booking.cancel':'Cancel','booking.phone':'Driver phone',
      'booking.call':'Call','booking.whatsapp':'WhatsApp','booking.cancelBooking':'Cancel my booking',
      'booking.sentToast':'Your request has been sent.',
      'booking.cancelledToast':'Your booking was cancelled.','booking.requestError':'Could not send the request.',
      'booking.actionError':'That action failed. Please try again.','booking.login':'Log in to request a seat.',
      'booking.genderNotAllowed':'This ride is reserved for another gender.',
      'booking.rideUnavailable':'This ride is no longer available.','booking.pastRide':'This ride has already passed.',
      'booking.duplicate':'You already have an active request for this ride.',
      'profile.space':'Your account','profile.ridesPublished':'rides published','profile.seatsAvailable':'seats available',
      'profile.activeRides':'active rides','profile.activity':'Your activity','profile.myRides':'Your recent rides.',
      'profile.loading':'Loading…',
      'profile.publish':'+ Publish','profile.myBookings':'My bookings','profile.receivedRequests':'Received requests',
      'profile.loadingRides':'Loading your rides…','profile.loadingBookings':'Loading bookings…',
      'profile.loadingRequests':'Loading requests…','profile.noRides':'You have not published a ride yet.',
      'profile.noBookings':'No bookings yet.','profile.noRequests':'No requests in this category.',
      'profile.retry':'Retry','profile.cancelBooking':'Cancel booking','profile.requestedSeatsOne':'{count} seat',
      'profile.requestedSeats':'{count} seats',
      'profile.requestMessage':'Message','profile.since':'Requested {time}','profile.deleteRide':'Delete',
      'profile.deleteConfirm':'Permanently delete this ride?','profile.deleteFailed':'Could not delete the ride.',
      'profile.status.pending':'Pending','profile.status.accepted':'Accepted','profile.status.rejected':'Declined',
      'profile.status.cancelled':'Cancelled','profile.logout':'Log out','profile.home':'Home',
      'profile.findRide':'Find a ride','profile.myProfile':'My profile','profile.driverPhone':'Phone',
      'profile.cancelConfirm':'Cancel this booking?','profile.error':'Could not load the data.',
      'profile.viewRide':'View ride','profile.rideStatus.active':'Active','profile.rideStatus.full':'Full',
      'profile.rideStatus.cancelled':'Cancelled','profile.rideStatus.done':'Completed'
    },
    ar: {
      'nav.home':'الرئيسية','nav.find':'ابحث عن رحلة','nav.publish':'انشر رحلة','nav.how':'كيف تعمل','nav.login':'تسجيل الدخول',
      'hero.eyebrow':'الطريق أجمل معًا','hero.title':'شارك الطريق.<br><em>عش تونس.</em>',
      'hero.text':'اعثر على أشخاص يسافرون في الاتجاه نفسه وحوّل كل رحلة إلى لقاء جميل.',
      'hero.cta':'ابحث عن رحلة','hero.publish':'انشر رحلتي','search.from':'من','search.to':'إلى','search.date':'التاريخ','search.button':'بحث',
      'how.title':'رحلتك،<br><em>في ثلاث خطوات.</em>','how.text':'تكلفة أقل، سيارات أقل، ولقاءات أكثر.',
      'how.one.title':'اعثر على رحلتك','how.one.text':'حدّد وجهتك فقد يكون أحدهم يوفر لك مقعدًا.',
      'how.two.title':'تعرّف على شريكك','how.two.text':'اطّلع على الملفات واختر الشخص المناسب.',
      'how.three.title':'شارك الطريق','how.three.text':'احجز مقعدك واستمتع برحلة أكثر إنسانية.',
      'booking.loading':'جارٍ تحميل الرحلة…','booking.notFound':'الرحلة غير موجودة.','booking.backToSearch':'العودة إلى الرحلات',
      'booking.departure':'الانطلاق','booking.destination':'الوصول','booking.duration':'المدة','booking.distance':'المسافة',
      'booking.seatsLeftOne':'مقعد واحد متبقٍ','booking.seatsLeft':'المقاعد المتبقية: {count}',
      'booking.seatsTaken':'المقاعد المحجوزة: {count}','booking.driverCommunity':'رحلة منشورة لمجتمعك',
      'booking.request':'اطلب مقعدًا','booking.pending':'تم إرسال الطلب (قيد الانتظار)','booking.cancelRequest':'إلغاء طلبي',
      'booking.confirmed':'تم تأكيد المقعد','booking.rejected':'تم رفض الطلب','booking.findOther':'ابحث عن رحلات أخرى',
      'booking.full':'مكتمل','booking.manage':'إدارة الطلبات','booking.tabsPending':'قيد الانتظار',
      'booking.tabsAccepted':'مقبولة','booking.tabsRejected':'مرفوضة','booking.accept':'قبول',
      'booking.reject':'رفض','booking.rejectConfirm':'هل تريد رفض هذا الطلب؟','booking.notEnough':'لا توجد مقاعد كافية',
      'booking.modalTitle':'طلب مقعد','booking.seats':'عدد المقاعد','booking.total':'المجموع',
      'booking.message':'رسالة اختيارية','booking.messagePlaceholder':'رسالة للسائق…',
      'booking.decrease':'تقليل عدد المقاعد','booking.increase':'زيادة عدد المقاعد',
      'booking.confirm':'تأكيد','booking.sending':'جارٍ الإرسال…','booking.cancel':'إلغاء','booking.phone':'هاتف السائق',
      'booking.call':'اتصال','booking.whatsapp':'واتساب','booking.cancelBooking':'إلغاء حجزي',
      'booking.sentToast':'تم إرسال طلبك.',
      'booking.cancelledToast':'تم إلغاء حجزك.','booking.requestError':'تعذّر إرسال الطلب.',
      'booking.actionError':'تعذّر تنفيذ الإجراء. حاول مجددًا.','booking.login':'سجّل الدخول لطلب مقعد.',
      'booking.genderNotAllowed':'هذه الرحلة مخصصة لجنس آخر.',
      'booking.rideUnavailable':'لم تعد هذه الرحلة متاحة.','booking.pastRide':'لقد مضى موعد هذه الرحلة.',
      'booking.duplicate':'لديك طلب نشط بالفعل لهذه الرحلة.',
      'profile.space':'مساحتك','profile.ridesPublished':'رحلات منشورة','profile.seatsAvailable':'مقاعد متاحة',
      'profile.activeRides':'رحلات نشطة','profile.activity':'نشاطك','profile.myRides':'رحلاتك الأخيرة.',
      'profile.loading':'جارٍ التحميل…',
      'profile.publish':'+ انشر رحلة','profile.myBookings':'حجوزاتي','profile.receivedRequests':'الطلبات الواردة',
      'profile.loadingRides':'جارٍ تحميل رحلاتك…','profile.loadingBookings':'جارٍ تحميل الحجوزات…',
      'profile.loadingRequests':'جارٍ تحميل الطلبات…','profile.noRides':'لم تنشر أي رحلة بعد.',
      'profile.noBookings':'لا توجد حجوزات بعد.','profile.noRequests':'لا توجد طلبات في هذه الفئة.',
      'profile.retry':'إعادة المحاولة','profile.cancelBooking':'إلغاء الحجز','profile.requestedSeatsOne':'مقعد واحد',
      'profile.requestedSeats':'{count} مقاعد',
      'profile.requestMessage':'الرسالة','profile.since':'طُلب {time}','profile.deleteRide':'حذف',
      'profile.deleteConfirm':'هل تريد حذف هذه الرحلة نهائيًا؟','profile.deleteFailed':'تعذّر حذف الرحلة.',
      'profile.status.pending':'قيد الانتظار','profile.status.accepted':'مقبول','profile.status.rejected':'مرفوض',
      'profile.status.cancelled':'ملغى','profile.logout':'تسجيل الخروج','profile.home':'الرئيسية',
      'profile.findRide':'ابحث عن رحلة','profile.myProfile':'ملفي الشخصي','profile.driverPhone':'الهاتف',
      'profile.cancelConfirm':'هل تريد إلغاء هذا الحجز؟','profile.error':'تعذّر تحميل البيانات.',
      'profile.viewRide':'عرض الرحلة','profile.rideStatus.active':'نشطة','profile.rideStatus.full':'مكتملة',
      'profile.rideStatus.cancelled':'ملغاة','profile.rideStatus.done':'منتهية'
    }
  };
  const setLanguage = lang => {
    if (!dictionaries[lang]) lang = 'fr';
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.querySelectorAll('[data-i18n]').forEach(element => {
      const value = dictionaries[lang][element.dataset.i18n] || dictionaries.fr[element.dataset.i18n];
      if (value) element.innerHTML = value;
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach(element => {
      const key = element.dataset.i18nPlaceholder;
      element.setAttribute('placeholder', dictionaries[lang][key] || dictionaries.fr[key] || '');
    });
    document.querySelectorAll('[data-i18n-aria]').forEach(element => {
      const key = element.dataset.i18nAria;
      element.setAttribute('aria-label', dictionaries[lang][key] || dictionaries.fr[key] || '');
    });
    localStorage.setItem('covoiturini-lang', lang);
    document.dispatchEvent(new CustomEvent('covoiturini:languagechange', { detail: { lang } }));
  };
  const translate = (key, values = {}) => {
    const lang = localStorage.getItem('covoiturini-lang') || 'fr';
    if (Number(values.count) === 1 && dictionaries[lang]?.[`${key}One`]) key = `${key}One`;
    let value = (dictionaries[lang] && dictionaries[lang][key]) || dictionaries.fr[key] || key;
    Object.keys(values).forEach(name => { value = value.replaceAll(`{${name}}`, String(values[name])); });
    return value;
  };
  window.covoituriniI18n = { setLanguage, t: translate };
  const select = document.querySelector('[data-language]');
  const initial = localStorage.getItem('covoiturini-lang') || 'fr';
  if (select) {
    select.value = initial;
    select.addEventListener('change', event => setLanguage(event.target.value));
  }
  setLanguage(initial);
})();
