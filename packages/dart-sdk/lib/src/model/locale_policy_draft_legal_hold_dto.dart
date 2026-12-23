//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'locale_policy_draft_legal_hold_dto.g.dart';

/// LocalePolicyDraftLegalHoldDto
///
/// Properties:
/// * [intentId]
/// * [organizationId]
/// * [subjectRef] - The person whose data is held
/// * [ground]
/// * [authority]
/// * [expiresAt] - Only when the authority states one; otherwise until lifted
/// * [supersedesHoldId] - The hold on the same person that this one corrects
/// * [reason]
@BuiltValue()
abstract class LocalePolicyDraftLegalHoldDto
    implements
        Built<LocalePolicyDraftLegalHoldDto,
            LocalePolicyDraftLegalHoldDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// The person whose data is held
  @BuiltValueField(wireName: r'subject_ref')
  String get subjectRef;

  @BuiltValueField(wireName: r'ground')
  String get ground;

  @BuiltValueField(wireName: r'authority')
  String get authority;

  /// Only when the authority states one; otherwise until lifted
  @BuiltValueField(wireName: r'expires_at')
  DateTime? get expiresAt;

  /// The hold on the same person that this one corrects
  @BuiltValueField(wireName: r'supersedes_hold_id')
  String? get supersedesHoldId;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  LocalePolicyDraftLegalHoldDto._();

  factory LocalePolicyDraftLegalHoldDto(
          [void updates(LocalePolicyDraftLegalHoldDtoBuilder b)]) =
      _$LocalePolicyDraftLegalHoldDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LocalePolicyDraftLegalHoldDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LocalePolicyDraftLegalHoldDto> get serializer =>
      _$LocalePolicyDraftLegalHoldDtoSerializer();
}

class _$LocalePolicyDraftLegalHoldDtoSerializer
    implements PrimitiveSerializer<LocalePolicyDraftLegalHoldDto> {
  @override
  final Iterable<Type> types = const [
    LocalePolicyDraftLegalHoldDto,
    _$LocalePolicyDraftLegalHoldDto
  ];

  @override
  final String wireName = r'LocalePolicyDraftLegalHoldDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LocalePolicyDraftLegalHoldDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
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
    if (object.expiresAt != null) {
      yield r'expires_at';
      yield serializers.serialize(
        object.expiresAt,
        specifiedType: const FullType(DateTime),
      );
    }
    if (object.supersedesHoldId != null) {
      yield r'supersedes_hold_id';
      yield serializers.serialize(
        object.supersedesHoldId,
        specifiedType: const FullType(String),
      );
    }
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LocalePolicyDraftLegalHoldDto object, {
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
    required LocalePolicyDraftLegalHoldDtoBuilder result,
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
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.expiresAt = valueDes;
          break;
        case r'supersedes_hold_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.supersedesHoldId = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LocalePolicyDraftLegalHoldDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LocalePolicyDraftLegalHoldDtoBuilder();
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
