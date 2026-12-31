//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'conduct_safety_assignment_row_dto.g.dart';

/// ConductSafetyAssignmentRowDto
///
/// Properties:
/// * [id]
/// * [organizationId]
/// * [userId]
/// * [capability]
/// * [grantedBy]
/// * [grantedAt]
/// * [revokedAt]
@BuiltValue()
abstract class ConductSafetyAssignmentRowDto
    implements
        Built<ConductSafetyAssignmentRowDto,
            ConductSafetyAssignmentRowDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'user_id')
  String get userId;

  @BuiltValueField(wireName: r'capability')
  String get capability;

  @BuiltValueField(wireName: r'granted_by')
  String? get grantedBy;

  @BuiltValueField(wireName: r'granted_at')
  DateTime get grantedAt;

  @BuiltValueField(wireName: r'revoked_at')
  DateTime? get revokedAt;

  ConductSafetyAssignmentRowDto._();

  factory ConductSafetyAssignmentRowDto(
          [void updates(ConductSafetyAssignmentRowDtoBuilder b)]) =
      _$ConductSafetyAssignmentRowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ConductSafetyAssignmentRowDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ConductSafetyAssignmentRowDto> get serializer =>
      _$ConductSafetyAssignmentRowDtoSerializer();
}

class _$ConductSafetyAssignmentRowDtoSerializer
    implements PrimitiveSerializer<ConductSafetyAssignmentRowDto> {
  @override
  final Iterable<Type> types = const [
    ConductSafetyAssignmentRowDto,
    _$ConductSafetyAssignmentRowDto
  ];

  @override
  final String wireName = r'ConductSafetyAssignmentRowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ConductSafetyAssignmentRowDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'user_id';
    yield serializers.serialize(
      object.userId,
      specifiedType: const FullType(String),
    );
    yield r'capability';
    yield serializers.serialize(
      object.capability,
      specifiedType: const FullType(String),
    );
    yield r'granted_by';
    yield object.grantedBy == null
        ? null
        : serializers.serialize(
            object.grantedBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'granted_at';
    yield serializers.serialize(
      object.grantedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'revoked_at';
    yield object.revokedAt == null
        ? null
        : serializers.serialize(
            object.revokedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    ConductSafetyAssignmentRowDto object, {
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
    required ConductSafetyAssignmentRowDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        case r'user_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.userId = valueDes;
          break;
        case r'capability':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.capability = valueDes;
          break;
        case r'granted_by':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.grantedBy = valueDes;
          break;
        case r'granted_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.grantedAt = valueDes;
          break;
        case r'revoked_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(DateTime),
          ) as DateTime?;
          if (valueDes == null) continue;
          result.revokedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ConductSafetyAssignmentRowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ConductSafetyAssignmentRowDtoBuilder();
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
