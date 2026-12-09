//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'timetable_utilization_scope_dto.g.dart';

/// TimetableUtilizationScopeDto
///
/// Properties:
/// * [organizationId]
/// * [periodId]
@BuiltValue()
abstract class TimetableUtilizationScopeDto
    implements
        Built<
          TimetableUtilizationScopeDto,
          TimetableUtilizationScopeDtoBuilder
        > {
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'period_id')
  String get periodId;

  TimetableUtilizationScopeDto._();

  factory TimetableUtilizationScopeDto([
    void updates(TimetableUtilizationScopeDtoBuilder b),
  ]) = _$TimetableUtilizationScopeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TimetableUtilizationScopeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TimetableUtilizationScopeDto> get serializer =>
      _$TimetableUtilizationScopeDtoSerializer();
}

class _$TimetableUtilizationScopeDtoSerializer
    implements PrimitiveSerializer<TimetableUtilizationScopeDto> {
  @override
  final Iterable<Type> types = const [
    TimetableUtilizationScopeDto,
    _$TimetableUtilizationScopeDto,
  ];

  @override
  final String wireName = r'TimetableUtilizationScopeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TimetableUtilizationScopeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'period_id';
    yield serializers.serialize(
      object.periodId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TimetableUtilizationScopeDto object, {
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
    required TimetableUtilizationScopeDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'period_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.periodId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TimetableUtilizationScopeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TimetableUtilizationScopeDtoBuilder();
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
