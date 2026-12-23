//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'locale_policy_legal_hold_draft_dto.g.dart';

/// LocalePolicyLegalHoldDraftDto
///
/// Properties:
/// * [id]
/// * [organizationId]
/// * [subjectRef]
/// * [ground]
/// * [authority]
/// * [expiresAt]
/// * [supersedesHoldId]
/// * [reason]
/// * [draftedBy]
/// * [createdAt]
@BuiltValue()
abstract class LocalePolicyLegalHoldDraftDto
    implements
        Built<LocalePolicyLegalHoldDraftDto,
            LocalePolicyLegalHoldDraftDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'subject_ref')
  String get subjectRef;

  @BuiltValueField(wireName: r'ground')
  String get ground;

  @BuiltValueField(wireName: r'authority')
  String get authority;

  @BuiltValueField(wireName: r'expires_at')
  DateTime? get expiresAt;

  @BuiltValueField(wireName: r'supersedes_hold_id')
  String? get supersedesHoldId;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'drafted_by')
  String get draftedBy;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  LocalePolicyLegalHoldDraftDto._();

  factory LocalePolicyLegalHoldDraftDto(
          [void updates(LocalePolicyLegalHoldDraftDtoBuilder b)]) =
      _$LocalePolicyLegalHoldDraftDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LocalePolicyLegalHoldDraftDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LocalePolicyLegalHoldDraftDto> get serializer =>
      _$LocalePolicyLegalHoldDraftDtoSerializer();
}

class _$LocalePolicyLegalHoldDraftDtoSerializer
    implements PrimitiveSerializer<LocalePolicyLegalHoldDraftDto> {
  @override
  final Iterable<Type> types = const [
    LocalePolicyLegalHoldDraftDto,
    _$LocalePolicyLegalHoldDraftDto
  ];

  @override
  final String wireName = r'LocalePolicyLegalHoldDraftDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LocalePolicyLegalHoldDraftDto object, {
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
    yield r'subject_ref';
    yield serializers.serialize(
      object.subjectRef,
      specifiedType: const FullType(String),
    );
    yield r'ground';
    yield serializers.serialize(
      object.ground,
      specifiedType: const FullType(String),
    );
    yield r'authority';
    yield serializers.serialize(
      object.authority,
      specifiedType: const FullType(String),
    );
    yield r'expires_at';
    yield object.expiresAt == null
        ? null
        : serializers.serialize(
            object.expiresAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'supersedes_hold_id';
    yield object.supersedesHoldId == null
        ? null
        : serializers.serialize(
            object.supersedesHoldId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'drafted_by';
    yield serializers.serialize(
      object.draftedBy,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LocalePolicyLegalHoldDraftDto object, {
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
    required LocalePolicyLegalHoldDraftDtoBuilder result,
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
        case r'subject_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.subjectRef = valueDes;
          break;
        case r'ground':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.ground = valueDes;
          break;
        case r'authority':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.authority = valueDes;
          break;
        case r'expires_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(DateTime),
          ) as DateTime?;
          if (valueDes == null) continue;
          result.expiresAt = valueDes;
          break;
        case r'supersedes_hold_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.supersedesHoldId = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'drafted_by':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.draftedBy = valueDes;
          break;
        case r'created_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LocalePolicyLegalHoldDraftDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LocalePolicyLegalHoldDraftDtoBuilder();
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
