package pe.com.promantenimineto.service.impl;

import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.*;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import pe.com.promantenimineto.repository.IncidenciaRepository;
import pe.com.promantenimineto.service.DashboardAdminService;

@Service
@Transactional(readOnly = true)
public class DashboardAdminServiceImpl implements DashboardAdminService {
	
	@Autowired
	private IncidenciaRepository incidenciaRepository;
	

    @Override
    public Map<String, Object> obtenerDashboard(String periodo) {

        if (periodo == null || !List.of("hoy", "mes", "3m").contains(periodo.toLowerCase())) {
            throw new ResponseStatusException( HttpStatus.BAD_REQUEST, "Periodo inválido. Valores permitidos: hoy, mes, 3m." );
        }
        
        LocalDateTime ahora = LocalDateTime.now();
        LocalDateTime fechaInicio;

        switch (periodo.toLowerCase()) {
            case "hoy":
                fechaInicio = ahora.toLocalDate().atStartOfDay();
                break;

            case "mes":
                fechaInicio = ahora.toLocalDate()
                        .withDayOfMonth(1)
                        .atStartOfDay();
                break;

            case "3m":
                fechaInicio = ahora.minusMonths(3);
                break;

            default:
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Periodo inválido."
                );
        }

        LocalDateTime fechaFin = ahora.plusNanos(1);
        

        Map<String, Object> dashboard = new LinkedHashMap<>();

        // Información general
        dashboard.put("actualizadoHora", LocalTime.now().format(DateTimeFormatter.ofPattern("HH:mm")));

        // Incidencias
        dashboard.put("incidenciasAbiertas", incidenciaRepository.contarIncidenciasAbiertas());
        dashboard.put("incidenciasCriticas", incidenciaRepository.contarIncidenciasCriticas());
        dashboard.put("incidenciasEnAtencion", incidenciaRepository.contarIncidenciasEnAtencion());
        Long totalIncidencias = incidenciaRepository.contarIncidenciasPeriodo( fechaInicio, fechaFin);

        dashboard.put("totalIncidenciasPeriodo", totalIncidencias);
        // Alertas internas
        dashboard.put("alertasActivas", 0);
        dashboard.put("alertasEnAtencion", 0);
        dashboard.put("alertasNuevas", 0);

        // Mantenimientos
        dashboard.put("mantenimientosPendientes", 0);
        dashboard.put("mantenimientosVencidos", 0);

        // Morosidad
        dashboard.put("morosidadTotal", 0.0);
        dashboard.put("unidadesMorosas", 0);

        // Emergencias
        dashboard.put("emergenciasActivas", 0);
        dashboard.put("ultimaEmergenciaTexto", "");

        // Visitas
        dashboard.put("visitasEsperadasHoy", 0);
        dashboard.put("visitasEnEdificioHoy", 0);
        

        // Categorías de incidencias
        List<Object[]> resultadosCategorias =
                incidenciaRepository.obtenerIncidenciasPorCategoria(
                        fechaInicio, fechaFin);

        List<Map<String, Object>> categorias = new ArrayList<>();

        for (Object[] fila : resultadosCategorias) {

            String nombre = (String) fila[0];
            Long cantidad = (Long) fila[1];

            double porcentaje = totalIncidencias == 0
                    ? 0.0
                    : cantidad * 100.0 / totalIncidencias;

            Map<String, Object> categoria = new LinkedHashMap<>();
            categoria.put("nombre", nombre);
            categoria.put("cantidad", cantidad);
            categoria.put("porcentaje", Math.round(porcentaje * 10.0) / 10.0);

            categorias.add(categoria);
        }

        dashboard.put("categoriasIncidencias", categorias);
        dashboard.put("disponibleIncidencias", true);
        

        // Requiere atención
        dashboard.put("requiereAtencion", new ArrayList<>());

        // Próximos mantenimientos
        dashboard.put("proximosMantenimientos", new ArrayList<>());

        // Finanzas
        dashboard.put("ingresosMes", 0.0);
        dashboard.put("gastosMes", 0.0);
        dashboard.put("saldoMes", 0.0);
        dashboard.put("gastoMantenimientoMes", 0.0);
        dashboard.put("porcentajeCobranza", 0.0);

        // Gráfico financiero
        dashboard.put("barrasFinanzas", new ArrayList<>());

        // Ventana emergente de alertas
        dashboard.put("alertasPopup", new ArrayList<>());

        // Disponibilidad de módulos
        dashboard.put("disponibleFinanzas", false);
        dashboard.put("disponibleIncidencias", true);

        return dashboard;
        
    }
}
