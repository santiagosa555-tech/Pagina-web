document.addEventListener("DOMContentLoaded", () => {
    const CSV_FILE = "logica.csv";

    // Paleta tomada de estilos.css
    const COLORS = {
        trazo: "#092342",
        trazo2: "#114209",
        trazo3: "#422E09",
        trazo4: "#486B97",
        trazo5: "#420931"
    };

    Papa.parse(CSV_FILE, {
        download: true,
        header: true,
        skipEmptyLines: true,
        complete: function(results) {
            procesarDatos(results.data);
        },
        error: function(err) {
            document.getElementById("kpi-repeticiones-detalle").textContent =
                "No se pudo cargar logica.csv. Verifica que el archivo esté en el repositorio.";
            console.error(err);
        }
    });

    function parsearFecha(fechaStr) {
        // Convierte "dd-mm-aa" en objeto Date local
        const partes = fechaStr.trim().split("-");
        if (partes.length !== 3) return null;
        const dia = parseInt(partes[0], 10);
        const mes = parseInt(partes[1], 10) - 1;
        const anio = 2000 + parseInt(partes[2], 10);
        return new Date(anio, mes, dia);
    }

    function procesarDatos(filas) {
        const registros = filas
            .map(f => ({
                id: f.id_sesion,
                fechaStr: f.fecha ? f.fecha.trim() : "",
                fechaObj: f.fecha ? parsearFecha(f.fecha) : null
            }))
            .filter(r => r.fechaObj && !isNaN(r.fechaObj));

        if (registros.length === 0) return;

        // 1. Conteo por año
        const conteoAnios = {};
        // 2. Conteo por día de la semana (0=Dom ... 6=Sáb) -> reordenado Lun a Dom
        const conteoDiasSemana =;
        // 3. Agrupación por fecha exacta para detectar sesiones repetidas
        const sesionesPorFecha = {};

        registros.forEach(reg => {
            const anio = reg.fechaObj.getFullYear();
            conteoAnios[anio] = (conteoAnios[anio] || 0) + 1;

            const diaJs = reg.fechaObj.getDay();
            const diaLunesInicio = diaJs === 0 ? 6 : diaJs - 1;
            conteoDiasSemana[diaLunesInicio]++;

            sesionesPorFecha[reg.fechaStr] = (sesionesPorFecha[reg.fechaStr] || 0) + 1;
        });

        renderizarRepeticiones(sesionesPorFecha, registros.length);
        renderizarConsistencia(registros);
        renderizarGraficaAnios(conteoAnios, COLORS);
        renderizarGraficaDias(conteoDiasSemana, COLORS);
    }

    function renderizarRepeticiones(sesionesPorFecha, totalSesiones) {
        let diasCon2 = 0;
        let diasCon3oMas = 0;

        Object.values(sesionesPorFecha).forEach(cantidad => {
            if (cantidad === 2) diasCon2++;
            else if (cantidad >= 3) diasCon3oMas++;
        });

        const totalDiasRepetidos = diasCon2 + diasCon3oMas;
        document.getElementById("kpi-repeticiones").textContent = totalDiasRepetidos;
        document.getElementById("kpi-repeticiones-detalle").innerHTML =
            `De <strong>${totalSesiones}</strong> sesiones totales: <strong>${diasCon2}</strong> días se repitió 1 vez adicional (2 sesiones) y <strong>${diasCon3oMas}</strong> días tuvieron 3 o más sesiones.`;
    }

    function renderizarConsistencia(registros) {
        // Ordenar fechas únicas cronológicamente
        const timestampsUnicos = [...new Set(registros.map(r => r.fechaObj.getTime()))].sort((a, b) => a - b);

        // Calcular brechas en días entre sesiones únicas
        const brechas = [];
        for (let i = 1; i < timestampsUnicos.length; i++) {
            const diffDias = Math.round((timestampsUnicos[i] - timestampsUnicos[i - 1]) / (1000 * 60 * 60 * 24));
            brechas.push(diffDias);
        }

        brechas.sort((a, b) => a - b);
        const medianaBrecha = brechas.length > 0
            ? brechas[Math.floor(brechas.length / 2)]
            : 0;

        // Calcular porcentaje de semanas activas desde la primera hasta la última sesión
        const msPorSemana = 1000 * 60 * 60 * 24 * 7;
        const primeraFecha = timestampsUnicos[0];
        const ultimaFecha = timestampsUnicos[timestampsUnicos.length - 1];
        const totalSemanas = Math.max(1, Math.ceil((ultimaFecha - primeraFecha) / msPorSemana));

        const semanasActivasSet = new Set(
            timestampsUnicos.map(ts => Math.floor((ts - primeraFecha) / msPorSemana))
        );
        const pctSemanasActivas = Math.min(100, Math.round((semanasActivasSet.size / totalSemanas) * 100));

        document.getElementById("kpi-consistencia").textContent = `${pctSemanasActivas}%`;
        document.getElementById("kpi-consistencia-detalle").innerHTML =
            `Semanas con al menos 1 sesión. Ritmo habitual (mediana): <strong>cada ${medianaBrecha} día(s)</strong>.`;
    }

    function renderizarGraficaAnios(conteoAnios, colors) {
        const etiquetas = Object.keys(conteoAnios).sort();
        const valores = etiquetas.map(anio => conteoAnios[anio]);

        new Chart(document.getElementById("graficaAnios"), {
            type: "bar",
            data: {
                labels: etiquetas,
                datasets: [{
                    label: "Sesiones",
                    data: valores,
                    backgroundColor: colors.trazo5,
                    borderRadius: 6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                    y: { beginAtZero: true, ticks: { precision: 0 } }
                }
            }
        });
    }

    function renderizarGraficaDias(conteoDias, colors) {
        const dias = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

        new Chart(document.getElementById("graficaDias"), {
            type: "bar",
            data: {
                labels: dias,
                datasets: [{
                    label: "Sesiones",
                    data: conteoDias,
                    backgroundColor: colors.trazo4,
                    hoverBackgroundColor: colors.trazo,
                    borderRadius: 6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                    y: { beginAtZero: true, ticks: { precision: 0 } }
                }
            }
        });
    }
});
