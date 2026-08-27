//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'admin_usage_metric_dto.g.dart';

/// AdminUsageMetricDto
///
/// Properties:
/// * [current] - Current non-monetary usage quantity
/// * [estimated] - Projected non-monetary usage quantity
/// * [limit] - Plan usage allowance, or null when no allowance is known
@BuiltValue()
abstract class AdminUsageMetricDto
    implements Built<AdminUsageMetricDto, AdminUsageMetricDtoBuilder> {
  /// Current non-monetary usage quantity
  @BuiltValueField(wireName: r'current')
  num get current;

  /// Projected non-monetary usage quantity
  @BuiltValueField(wireName: r'estimated')
  num get estimated;

  /// Plan usage allowance, or null when no allowance is known
  @BuiltValueField(wireName: r'limit')
  JsonObject? get limit;

  AdminUsageMetricDto._();

  factory AdminUsageMetricDto([void updates(AdminUsageMetricDtoBuilder b)]) =
      _$AdminUsageMetricDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AdminUsageMetricDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AdminUsageMetricDto> get serializer =>
      _$AdminUsageMetricDtoSerializer();
}

class _$AdminUsageMetricDtoSerializer
    implements PrimitiveSerializer<AdminUsageMetricDto> {
  @override
  final Iterable<Type> types = const [
    AdminUsageMetricDto,
    _$AdminUsageMetricDto,
  ];

  @override
  final String wireName = r'AdminUsageMetricDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AdminUsageMetricDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'current';
    yield serializers.serialize(
      object.current,
      specifiedType: const FullType(num),
    );
    yield r'estimated';
    yield serializers.serialize(
      object.estimated,
      specifiedType: const FullType(num),
    );
    if (object.limit != null) {
      yield r'limit';
      yield serializers.serialize(
        object.limit,
        specifiedType: const FullType.nullable(JsonObject),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AdminUsageMetricDto object, {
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
    required AdminUsageMetricDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'current':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.current = valueDes;
          break;
        case r'estimated':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.estimated = valueDes;
          break;
        case r'limit':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(JsonObject),
                  )
                  as JsonObject?;
          if (valueDes == null) continue;
          result.limit = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AdminUsageMetricDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AdminUsageMetricDtoBuilder();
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
