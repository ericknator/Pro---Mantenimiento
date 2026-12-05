package pe.com.promantenimineto.service;

import java.time.LocalDate;

import java.util.Map;

public interface IndicadorMantenimientoService {

    Map<String, Object> obtenerIndicadores(
            LocalDate fechaInicio,
            LocalDate fechaFin
    );

}