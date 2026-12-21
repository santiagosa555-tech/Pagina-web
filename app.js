document.addEventListener("DOMContentLoaded", () => {
    const CSV_FILE = "logica.csv";

    const COLORS = {
        trazo: "#092342",
        trazo2: "#114209",
        trazo3: "#422E09",
        trazo4: "#486B97",
        trazo5: "#420931"
    };

    fetch(CSV_FILE)
        .then(response => {
            if (!response.ok) {
                throw new Error("No se encontró el archivo logica.csv");
            }
            return response.text();
        })
        .then(textoCsv => {
            const filas = parsearCsvNativo(textoCsv);
            procesarDatos(filas);
        })
        .catch(err => {
            document.getElementById("kpi-repeticiones-detalle").textContent =
                "Error al cargar logica.csv: " + err.message;
            console.error(err);
        });

    function parsearCsvNativo(texto) {
        const lineas = texto.trim().split(/\r?\n/);
        if (lineas.length < 2) return new Array();

        // Detecta si Excel usó coma (,) o punto y coma (;)
        const separador = lineas.at(0).includes(";") ? ";" : ",";
        const resultados = new Array();

        for (let i = 1; i < lineas.length; i++) {
            const columnas = lineas.at(i).split(separador);
            if (columnas.length >= 2) {
                resultados.push({
                    id_sesion: columnas.at(0).trim(),
                    fecha: columnas.at(1).trim()
                });
            }
        }
        return resultados;
    }

    function parsearFecha(fechaStr) {
        // Soporta dd-mm-aa o dd/mm/aa
        const partes = fechaStr.trim().split(/[-\/]/);
        if (partes.length !== 3) return null;

        const dia = parseInt(partes.at(0), 10);
        const mes = parseInt(partes.at(1), 10) - 1;
        let anio = parseInt(partes.at(2), 10);
        if (anio < 100) anio += 2000;

        return new Date(anio, mes, dia);
    }

    function procesarDatos(filas) {
        const registros = filas
            .map(f => ({
                id: f.id_sesion,
                fechaStr: f.fecha,
                fechaObj: parsearFecha(f.fecha)
            }))
            .filter(r => r.fechaObj && !isNaN(r.fechaObj));

        if (registros.length === 0) {
            document.getElementById("kpi-repeticiones-detalle").textContent =
                "El archivo logica.csv está vacío o el formato de fecha no coincide.";
            return;
        }

        const conteoAnios = {};
        const conteoDiasSemana = new Array(7).fill(0);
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
        const timestampsUnicos = Array.from(
            new Set(registros.map(r => r.fechaObj.getTime()))
        ).sort((a, b) => a - b);

        const brechas = new Array();
        for (let i = 1; i < timestampsUnicos.length; i++) {
            const diffDias = Math.round(
                (timestampsUnicos.at(i) - timestampsUnicos.at(i - 1)) / (1000 * 60 * 60 * 24)
            );
            brechas.push(diffDias);
        }

        brechas.sort((a, b) => a - b);
        const medianaBrecha = brechas.length > 0
            ? brechas.at(Math.floor(brechas.length / 2))
            : 0;

        const msPorSemana = 1000 * 60 * 60 * 24 * 7;
        const primeraFecha = timestampsUnicos.at(0);
        const ultimaFecha = timestampsUnicos.at(timestampsUnicos.length - 1);
        const totalSemanas = Math.max(1, Math.ceil((ultimaFecha - primeraFecha) / msPorSemana));

        const semanasActivasSet = new Set(
            timestampsUnicos.map(ts => Math.floor((ts - primeraFecha) / msPorSemana))
        );
        const pctSemanasActivas = Math.min(
            100,
            Math.round((semanasActivasSet.size / totalSemanas) * 100)
        );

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
                datasets: new Array({
                    label: "Sesiones",
                    data: valores,
                    backgroundColor: colors.trazo5,
                    borderRadius: 6
                })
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
        const dias = new Array("Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom");

        new Chart(document.getElementById("graficaDias"), {
            type: "bar",
            data: {
                labels: dias,
                datasets: new Array({
                    label: "Sesiones",
                    data: conteoDias,
                    backgroundColor: colors.trazo4,
                    hoverBackgroundColor: colors.trazo,
                    borderRadius: 6
                })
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
