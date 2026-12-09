//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/admin_usage_metric_dto.dart';
import 'package:brightpath_api/src/model/admin_cost_breakdown_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'admin_cost_metrics_response_dto.g.dart';

/// AdminCostMetricsResponseDto
///
/// Properties:
/// * [apiRequests]
/// * [databaseSize]
/// * [storage]
/// * [realtimeConnections]
/// * [estimatedMonthlyCost] - Exact decimal USD estimate; never a JSON number
/// * [costBreakdown]
@BuiltValue()
abstract class AdminCostMetricsResponseDto
    implements
        Built<AdminCostMetricsResponseDto, AdminCostMetricsResponseDtoBuilder> {
  @BuiltValueField(wireName: r'apiRequests')
  AdminUsageMetricDto get apiRequests;

  @BuiltValueField(wireName: r'databaseSize')
  AdminUsageMetricDto get databaseSize;

  @BuiltValueField(wireName: r'storage')
  AdminUsageMetricDto get storage;

  @BuiltValueField(wireName: r'realtimeConnections')
  AdminUsageMetricDto get realtimeConnections;

  /// Exact decimal USD estimate; never a JSON number
  @BuiltValueField(wireName: r'estimatedMonthlyCost')
  String get estimatedMonthlyCost;

  @BuiltValueField(wireName: r'costBreakdown')
  AdminCostBreakdownDto get costBreakdown;

  AdminCostMetricsResponseDto._();

  factory AdminCostMetricsResponseDto([
    void updates(AdminCostMetricsResponseDtoBuilder b),
  ]) = _$AdminCostMetricsResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AdminCostMetricsResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AdminCostMetricsResponseDto> get serializer =>
      _$AdminCostMetricsResponseDtoSerializer();
}

class _$AdminCostMetricsResponseDtoSerializer
    implements PrimitiveSerializer<AdminCostMetricsResponseDto> {
  @override
  final Iterable<Type> types = const [
    AdminCostMetricsResponseDto,
    _$AdminCostMetricsResponseDto,
  ];

  @override
  final String wireName = r'AdminCostMetricsResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AdminCostMetricsResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'apiRequests';
    yield serializers.serialize(
      object.apiRequests,
      specifiedType: const FullType(AdminUsageMetricDto),
    );
    yield r'databaseSize';
    yield serializers.serialize(
      object.databaseSize,
      specifiedType: const FullType(AdminUsageMetricDto),
    );
    yield r'storage';
    yield serializers.serialize(
      object.storage,
      specifiedType: const FullType(AdminUsageMetricDto),
    );
    yield r'realtimeConnections';
    yield serializers.serialize(
      object.realtimeConnections,
      specifiedType: const FullType(AdminUsageMetricDto),
    );
    yield r'estimatedMonthlyCost';
    yield serializers.serialize(
      object.estimatedMonthlyCost,
      specifiedType: const FullType(String),
    );
    yield r'costBreakdown';
    yield serializers.serialize(
      object.costBreakdown,
      specifiedType: const FullType(AdminCostBreakdownDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AdminCostMetricsResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required AdminCostMetricsResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'apiRequests':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(AdminUsageMetricDto),
                  )
                  as AdminUsageMetricDto;
          result.apiRequests.replace(valueDes);
          break;
        case r'databaseSize':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(AdminUsageMetricDto),
                  )
                  as AdminUsageMetricDto;
          result.databaseSize.replace(valueDes);
          break;
        case r'storage':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(AdminUsageMetricDto),
                  )
                  as AdminUsageMetricDto;
          result.storage.replace(valueDes);
          break;
        case r'realtimeConnections':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(AdminUsageMetricDto),
                  )
                  as AdminUsageMetricDto;
          result.realtimeConnections.replace(valueDes);
          break;
        case r'estimatedMonthlyCost':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.estimatedMonthlyCost = valueDes;
          break;
        case r'costBreakdown':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(AdminCostBreakdownDto),
                  )
                  as AdminCostBreakdownDto;
          result.costBreakdown.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AdminCostMetricsResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AdminCostMetricsResponseDtoBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}
