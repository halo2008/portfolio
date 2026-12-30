import type { PreviewKey } from '../components/WorkPreview';

export interface Service {
    path: string;
    title: string;
    lead: string;
    preview: PreviewKey;
    example: string;
    faq: [string, string][];
    erp?: boolean;
}

export const services: Service[] = [
    {
        path: '/uslugi/automatyzacja-hurtowni/', title: 'Automatyzacja hurtowni', preview: 'mailOrders',
        lead: 'Pomagam hurtowniom ograniczyć przepisywanie zamówień, dokumentów i wyników ważenia. Zaczynam od jednego procesu i programów, których już używacie, także Subiekta GT.',
        example: 'W Ulamexie sprzęt do magazynu kosztował około 10 tys. zł zamiast około 1 mln zł za gotowy WMS. System obsługuje zespół 120 osób: zamówienia, magazyn z wagami i transport.',
        faq: [
            ['Od czego zacząć automatyzację w hurtowni?', 'Od czynności, którą zespół powtarza najczęściej. Zwykle jest to przepisywanie zamówień z maili, przyjęcie dostawy albo wydruk etykiet. Analiza jednego procesu jest bezpłatna.'],
            ['Czy trzeba wymienić Subiekta GT?', 'Nie. Subiekt może dalej prowadzić dokumenty, a zamówienia, magazyn i transport obsłuży nakładka. Wymaga ona dodatku Sfera i serwera w firmie. Subiekt nexo nie jest obsługiwany.'],
            ['Czy zamówienia z maili zatwierdza człowiek?', 'Tak. System proponuje pozycje z katalogu, a handlowiec je sprawdza i zatwierdza. Pozycje o niskiej pewności dopasowania są oznaczone do sprawdzenia.'],
            ['Czy można podłączyć wagę i drukarkę etykiet?', 'Tak, robiłem już oba połączenia. Masa pojazdu trafia do dostawy w ERP, a magazynier drukuje etykiety Zebra z telefonu. Przed wyceną sprawdzam model urządzenia i sposób odczytu.'],
        ],
    },
    {
        path: '/uslugi/aplikacje-na-zamowienie/', title: 'Aplikacje na zamówienie', preview: 'crmApp',
        lead: 'Tworzę aplikacje dla firm, których pracownicy zbierają dane w terenie. Handlowiec zapisuje wynik rozmowy w telefonie, a biuro od razu widzi go w CRM.',
        example: 'Z aplikacji na Androida połączonej z centralą telefoniczną korzysta ponad 50 handlowców. Kierownik widzi historię kontaktów bez zbierania raportów.',
        faq: [
            ['Jak zacząć projekt aplikacji?', 'Pokaż mi jeden formularz, z którego korzysta zespół. Ustalimy, co pracownik wpisuje sam, a co aplikacja może pobrać z bazy.'],
            ['Czy aplikacja zadziała bez zasięgu?', 'Możemy zapisać zmiany na urządzeniu i wysłać je po odzyskaniu połączenia. Uzgodnimy też, co ma się stać, gdy dwie osoby zmienią ten sam wpis.'],
            ['Jak przetestujemy aplikację w terenie?', 'Wybrana osoba przejdzie całą ścieżkę od rozmowy z klientem do odczytania notatki w biurze.'],
        ],
    },
    {
        path: '/uslugi/automatyzacja-procesow/', title: 'Automatyzacja procesów w firmie', preview: 'mailOrders',
        lead: 'Łączę skrzynkę zamówień z katalogiem produktów. Handlowiec sprawdza gotową listę pozycji i zatwierdza ją przed zapisem w systemie.',
        example: 'W pilotażu dla działu sprzedaży model dobiera produkty z katalogu na podstawie treści maila. Decyzję o przyjęciu zamówienia podejmuje handlowiec.',
        faq: [
            ['Który proces warto wybrać?', 'Policz, ile razy w tygodniu ktoś kopiuje te same dane i ile trwa jedna taka operacja. Zaczniemy tam, gdzie odzyskasz najwięcej czasu.'],
            ['Co z nietypowym zamówieniem?', 'Jeśli dwa produkty mają podobne nazwy, pracownik zobaczy treść maila obok proponowanych pozycji i sam wybierze właściwą.'],
            ['Jak zmierzyć efekt?', 'Porównamy czas obsługi tej samej grupy zamówień przed zmianą i po niej, razem z czasem na poprawki.'],
        ],
    },
    {
        path: '/uslugi/wdrozenia-ai/', title: 'Wdrożenia AI w firmach', preview: 'offers',
        lead: 'Buduję asystentów, którzy pomagają handlowcom przygotować ofertę na podstawie katalogu i historii zakupów klienta. Gotowy szkic trafia do oceny.',
        example: 'W jednym z wdrożeń model działa na serwerze firmy. Podpowiada handlowcowi, które produkty uzupełniają wcześniejsze zakupy klienta.',
        faq: [
            ['Jakie dane są potrzebne?', 'Na początek wystarczą zanonimizowane zapytania i przykłady dobrych odpowiedzi. Ustalimy, skąd asystent może pobierać ceny i warunki sprzedaży.'],
            ['Co jeśli brakuje ceny?', 'Możemy oznaczyć brakującą pozycję i wstrzymać przygotowanie oferty do czasu uzupełnienia danych przez handlowca.'],
            ['Jak sprawdzić jakość odpowiedzi?', 'Odkładamy część dawnych zapytań do testów. Sprawdzamy dobór produktów, zgodność cen i liczbę poprawek przed wysłaniem.'],
        ],
    },
    {
        path: '/uslugi/integracje-erp/', title: 'Integracje systemów ERP', preview: 'weighbridge', erp: true,
        lead: 'Z letmework.ai łączę ERP z urządzeniami w magazynie. Przy odbiorze dostawy system może przypisać masę pojazdu do właściwego dokumentu.',
        example: 'Na stanowisku ważenia ciężarówek kamera odczytuje tablicę rejestracyjną. Magazynier widzi obraz z kamer w przeglądarce i nie przepisuje wyniku ważenia.',
        faq: [
            ['Czy możemy zostać przy Subiekcie GT?', 'Tak, jeśli potrzebne operacje obsługuje nakładka. Przed wyceną sprawdzimy wersję programu, licencje i obieg dokumentów.'],
            ['Jak sprawdzicie zgodność z wagą?', 'Poprosimy o model miernika oraz opis sposobu odczytu. Próbny pomiar porównamy ze wskazaniem na wyświetlaczu.'],
            ['Kto odpowiada za umowę?', 'Wdrożenie ERP realizuję z letmework.ai sp. z o.o. Z tą spółką podpisujesz umowę i od niej otrzymujesz fakturę VAT.'],
        ],
    },
    {
        path: '/uslugi/integracje-api/', title: 'Integracje API dla firm', preview: 'labels',
        lead: 'Łączę aplikacje sprzedażowe i magazynowe przez API. Dane o towarze z jednego systemu mogą od razu posłużyć do wydruku etykiety w drugim.',
        example: 'Do aplikacji magazynowej napisałem sterownik drukarki Zebra. Pracownik drukuje etykietę z telefonu przy towarze, bez powrotu do komputera.',
        faq: [
            ['Co przygotować do wyceny?', 'Przydadzą się nazwy obu systemów, dokumentacja API i przykładowy rekord bez danych klientów. Ustalimy, który system nadaje identyfikator.'],
            ['Co się stanie przy przerwie w połączeniu?', 'Dla każdej operacji ustalimy, czy można ją powtórzyć. Po utracie potwierdzenia zapisu najpierw sprawdzimy, czy dokument już powstał.'],
            ['Czy dane muszą płynąć w obie strony?', 'Nie. Jeśli sklep tylko odczytuje stany magazynowe, wystarczy przekazywać mu aktualizacje z magazynu.'],
        ],
    },
    {
        path: '/uslugi/devops-google-cloud/', title: 'DevOps i Google Cloud', preview: 'cloud',
        lead: 'Pomagam zespołom przenosić aplikacje do Google Cloud i automatyzować wydania. Przed zmianą ustalamy, jak sprawdzić działanie usługi i wrócić do poprzedniej wersji.',
        example: 'Przeniosłem platformę ERP z wynajętych serwerów do Google Cloud. Konfigurację środowiska przechowujemy w repozytorium, a kopie zapasowe powstają automatycznie.',
        faq: [
            ['Czy potrzebujemy Kubernetes?', 'To zależy od liczby usług i sposobu ich wdrażania. Dla pojedynczego kontenera sprawdzę najpierw, czy wystarczy Cloud Run.'],
            ['Jak zaplanować migrację bazy?', 'Ustalimy dopuszczalną przerwę w zapisie. Na kopii bazy zmierzymy czas odtworzenia i sprawdzimy, czy aplikacja odczytuje dane.'],
            ['Co zostaje w zespole po wdrożeniu?', 'W zakresie prac możemy uwzględnić konfigurację Terraform, procedurę wydania i wspólną próbę wycofania zmiany.'],
        ],
    },
    {
        path: '/uslugi/programista-freelancer/', title: 'Programista freelancer dla firm', preview: 'crmApp',
        lead: 'Podejmuję się konkretnych zmian w istniejących aplikacjach. Mogę dodać widok klienta, połączyć CRM z centralą telefoniczną albo przygotować raport.',
        example: 'Przy pracy nad mobilnym CRM połączyłem listę połączeń z kartą klienta. Handlowiec może wrócić do historii rozmów przed kolejnym telefonem.',
        faq: [
            ['Czy podejmiesz się jednej funkcji?', 'Tak. Opisz, kto ma z niej korzystać i po czym pozna, że zadanie jest wykonane. Na tej podstawie ustalimy zakres i wycenę.'],
            ['Czy muszę od razu udostępnić kod?', 'Na pierwszą rozmowę wystarczy opis działania lub nagranie ekranu bez danych klientów. Dostęp do projektu uzgodnimy po ustaleniu zakresu.'],
            ['Jak przekażesz zmianę mojemu zespołowi?', 'Mogę przygotować zmianę w Waszym repozytorium wraz z testem i instrukcją, jak ją sprawdzić przed wydaniem.'],
        ],
    },
];
