//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_relationships_exit_dto.g.dart';

/// EmploymentRelationshipsExitDto
///
/// Properties:
/// * [intentId]
/// * [effectiveAt] - Effective instant (ISO 8601 with offset)
/// * [reason]
/// * [expectedVersion] - The employment version that was read; 409 when it changed
@BuiltValue()
abstract class EmploymentRelationshipsExitDto
    implements
        Built<EmploymentRelationshipsExitDto,
            EmploymentRelationshipsExitDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Effective instant (ISO 8601 with offset)
  @BuiltValueField(wireName: r'effective_at')
  String get effectiveAt;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// The employment version that was read; 409 when it changed
  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  EmploymentRelationshipsExitDto._();

  factory EmploymentRelationshipsExitDto(
          [void updates(EmploymentRelationshipsExitDtoBuilder b)]) =
      _$EmploymentRelationshipsExitDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentRelationshipsExitDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentRelationshipsExitDto> get serializer =>
      _$EmploymentRelationshipsExitDtoSerializer();
}

class _$EmploymentRelationshipsExitDtoSerializer
    implements PrimitiveSerializer<EmploymentRelationshipsExitDto> {
  @override
  final Iterable<Type> types = const [
    EmploymentRelationshipsExitDto,
    _$EmploymentRelationshipsExitDto
  ];

  @override
  final String wireName = r'EmploymentRelationshipsExitDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentRelationshipsExitDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'effective_at';
    yield serializers.serialize(
      object.effectiveAt,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'expected_version';
    yield serializers.serialize(
      object.expectedVersion,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentRelationshipsExitDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required EmploymentRelationshipsExitDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'effective_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.effectiveAt = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'expected_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.expectedVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EmploymentRelationshipsExitDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentRelationshipsExitDtoBuilder();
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
