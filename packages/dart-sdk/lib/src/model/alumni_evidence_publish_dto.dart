//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_evidence_publish_dto.g.dart';

/// AlumniEvidencePublishDto
///
/// Properties:
/// * [organizationId]
/// * [intentId] - One per act and content
/// * [reviewedDigest] - The receipt digest the approver reviewed
@BuiltValue()
abstract class AlumniEvidencePublishDto
    implements
        Built<AlumniEvidencePublishDto, AlumniEvidencePublishDtoBuilder> {
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// One per act and content
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// The receipt digest the approver reviewed
  @BuiltValueField(wireName: r'reviewed_digest')
  String get reviewedDigest;

  AlumniEvidencePublishDto._();

  factory AlumniEvidencePublishDto(
          [void updates(AlumniEvidencePublishDtoBuilder b)]) =
      _$AlumniEvidencePublishDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniEvidencePublishDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniEvidencePublishDto> get serializer =>
      _$AlumniEvidencePublishDtoSerializer();
}

class _$AlumniEvidencePublishDtoSerializer
    implements PrimitiveSerializer<AlumniEvidencePublishDto> {
  @override
  final Iterable<Type> types = const [
    AlumniEvidencePublishDto,
    _$AlumniEvidencePublishDto
  ];

  @override
  final String wireName = r'AlumniEvidencePublishDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniEvidencePublishDto object, {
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
    yield r'reviewed_digest';
    yield serializers.serialize(
      object.reviewedDigest,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniEvidencePublishDto object, {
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
    required AlumniEvidencePublishDtoBuilder result,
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
        case r'reviewed_digest':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reviewedDigest = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniEvidencePublishDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniEvidencePublishDtoBuilder();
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
