package pe.com.promantenimineto.service.impl;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.Map;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import pe.com.promantenimineto.repository.TareaPreventivaRepository;
import pe.com.promantenimineto.repository.IncidenciaRepository;
import pe.com.promantenimineto.service.IndicadorMantenimientoService;

@Service
public class IndicadorMantenimientoServiceImpl
        implements IndicadorMantenimientoService {

    @Autowired
    private TareaPreventivaRepository tareaRepositorio;

    @Autowired
    private IncidenciaRepository incidenciaRepositorio;

    @Override
    public Map<String, Object> obtenerIndicadores(
            LocalDate fechaInicio,
            LocalDate fechaFin) {

        // Validar fechas recibidas
        if (fechaInicio == null || fechaFin == null) {
            throw new IllegalArgumentException(
                    "Las fechas de inicio y fin son obligatorias."
            );
        }

        if (fechaInicio.isAfter(fechaFin)) {
            throw new IllegalArgumentException(
                    "La fecha de inicio no puede ser posterior a la fecha fin."
            );
        }

        // Convertir el periodo a LocalDateTime
        LocalDateTime inicio = fechaInicio.atStartOfDay();
        LocalDateTime fin = fechaFin.plusDays(1).atStartOfDay();

        // Fecha y hora actual
        LocalDateTime hoy = LocalDateTime.now();

        // Consultar indicadores
        Long pendientes = tareaRepositorio.contarPendientes(
                inicio, fin, hoy
        );

        Long vencidas = tareaRepositorio.contarVencidas(
                inicio, fin, hoy
        );

        Long ejecutadas = tareaRepositorio.contarEjecutadas(
                inicio, fin
        );

        Long fallasRecurrentes =
                incidenciaRepositorio.contarActivosConFallasRecurrentes(
                        inicio, fin
                );

        // Construir respuesta
        Map<String, Object> indicadores = new HashMap<>();

        indicadores.put("pendientes", pendientes);
        indicadores.put("vencidas", vencidas);
        indicadores.put("ejecutadas", ejecutadas);
        indicadores.put("fallasRecurrentes", fallasRecurrentes);

        indicadores.put("fechaInicio", fechaInicio);
        indicadores.put("fechaFin", fechaFin);

        return indicadores;
    }
}
