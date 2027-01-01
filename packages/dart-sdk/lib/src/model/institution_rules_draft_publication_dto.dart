//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_rules_draft_publication_dto.g.dart';

/// InstitutionRulesDraftPublicationDto
///
/// Properties:
/// * [organizationId] - Leaf school (ADR-006).
/// * [intentId] - Client intent id (idempotency).
/// * [draftDigest] - draft_digest of the draft that was read.
@BuiltValue()
abstract class InstitutionRulesDraftPublicationDto
    implements
        Built<InstitutionRulesDraftPublicationDto,
            InstitutionRulesDraftPublicationDtoBuilder> {
  /// Leaf school (ADR-006).
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Client intent id (idempotency).
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// draft_digest of the draft that was read.
  @BuiltValueField(wireName: r'draft_digest')
  String get draftDigest;

  InstitutionRulesDraftPublicationDto._();

  factory InstitutionRulesDraftPublicationDto(
          [void updates(InstitutionRulesDraftPublicationDtoBuilder b)]) =
      _$InstitutionRulesDraftPublicationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionRulesDraftPublicationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionRulesDraftPublicationDto> get serializer =>
      _$InstitutionRulesDraftPublicationDtoSerializer();
}

class _$InstitutionRulesDraftPublicationDtoSerializer
    implements PrimitiveSerializer<InstitutionRulesDraftPublicationDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionRulesDraftPublicationDto,
    _$InstitutionRulesDraftPublicationDto
  ];

  @override
  final String wireName = r'InstitutionRulesDraftPublicationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionRulesDraftPublicationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'draft_digest';
    yield serializers.serialize(
      object.draftDigest,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionRulesDraftPublicationDto object, {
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
    required InstitutionRulesDraftPublicationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'draft_digest':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.draftDigest = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionRulesDraftPublicationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionRulesDraftPublicationDtoBuilder();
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
