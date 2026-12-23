//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'commercial_policy_publication_response_dto.g.dart';

/// CommercialPolicyPublicationResponseDto
///
/// Properties:
/// * [draftId]
/// * [policyId]
/// * [version]
/// * [inForceFrom]
/// * [publishedBy]
@BuiltValue()
abstract class CommercialPolicyPublicationResponseDto
    implements
        Built<CommercialPolicyPublicationResponseDto,
            CommercialPolicyPublicationResponseDtoBuilder> {
  @BuiltValueField(wireName: r'draft_id')
  String get draftId;

  @BuiltValueField(wireName: r'policy_id')
  String get policyId;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'in_force_from')
  DateTime get inForceFrom;

  @BuiltValueField(wireName: r'published_by')
  String get publishedBy;

  CommercialPolicyPublicationResponseDto._();

  factory CommercialPolicyPublicationResponseDto(
          [void updates(CommercialPolicyPublicationResponseDtoBuilder b)]) =
      _$CommercialPolicyPublicationResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommercialPolicyPublicationResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommercialPolicyPublicationResponseDto> get serializer =>
      _$CommercialPolicyPublicationResponseDtoSerializer();
}

class _$CommercialPolicyPublicationResponseDtoSerializer
    implements PrimitiveSerializer<CommercialPolicyPublicationResponseDto> {
  @override
  final Iterable<Type> types = const [
    CommercialPolicyPublicationResponseDto,
    _$CommercialPolicyPublicationResponseDto
  ];

  @override
  final String wireName = r'CommercialPolicyPublicationResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommercialPolicyPublicationResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'draft_id';
    yield serializers.serialize(
      object.draftId,
      specifiedType: const FullType(String),
    );
    yield r'policy_id';
    yield serializers.serialize(
      object.policyId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'in_force_from';
    yield serializers.serialize(
      object.inForceFrom,
      specifiedType: const FullType(DateTime),
    );
    yield r'published_by';
    yield serializers.serialize(
      object.publishedBy,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CommercialPolicyPublicationResponseDto object, {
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
    required CommercialPolicyPublicationResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'draft_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.draftId = valueDes;
          break;
        case r'policy_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.policyId = valueDes;
          break;
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.version = valueDes;
          break;
        case r'in_force_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.inForceFrom = valueDes;
          break;
        case r'published_by':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.publishedBy = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CommercialPolicyPublicationResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommercialPolicyPublicationResponseDtoBuilder();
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
