//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'comm_audience_response_dto.g.dart';

/// CommAudienceResponseDto
///
/// Properties:
/// * [id]
/// * [organizationId]
/// * [seriesId]
/// * [version]
/// * [draftId]
/// * [senderPrincipalId]
/// * [publishedBy]
/// * [publishReason]
/// * [conversationId]
/// * [purpose]
/// * [locale]
/// * [supersedesAudienceId]
/// * [createdAt]
/// * [inForce] - False once a later version supersedes it
@BuiltValue()
abstract class CommAudienceResponseDto
    implements Built<CommAudienceResponseDto, CommAudienceResponseDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'series_id')
  String get seriesId;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'draft_id')
  String get draftId;

  @BuiltValueField(wireName: r'sender_principal_id')
  String get senderPrincipalId;

  @BuiltValueField(wireName: r'published_by')
  String get publishedBy;

  @BuiltValueField(wireName: r'publish_reason')
  String get publishReason;

  @BuiltValueField(wireName: r'conversation_id')
  String get conversationId;

  @BuiltValueField(wireName: r'purpose')
  String get purpose;

  @BuiltValueField(wireName: r'locale')
  String get locale;

  @BuiltValueField(wireName: r'supersedes_audience_id')
  String? get supersedesAudienceId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  /// False once a later version supersedes it
  @BuiltValueField(wireName: r'in_force')
  bool get inForce;

  CommAudienceResponseDto._();

  factory CommAudienceResponseDto(
          [void updates(CommAudienceResponseDtoBuilder b)]) =
      _$CommAudienceResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommAudienceResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommAudienceResponseDto> get serializer =>
      _$CommAudienceResponseDtoSerializer();
}

class _$CommAudienceResponseDtoSerializer
    implements PrimitiveSerializer<CommAudienceResponseDto> {
  @override
  final Iterable<Type> types = const [
    CommAudienceResponseDto,
    _$CommAudienceResponseDto
  ];

  @override
  final String wireName = r'CommAudienceResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommAudienceResponseDto object, {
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
    yield r'series_id';
    yield serializers.serialize(
      object.seriesId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'draft_id';
    yield serializers.serialize(
      object.draftId,
      specifiedType: const FullType(String),
    );
    yield r'sender_principal_id';
    yield serializers.serialize(
      object.senderPrincipalId,
      specifiedType: const FullType(String),
    );
    yield r'published_by';
    yield serializers.serialize(
      object.publishedBy,
      specifiedType: const FullType(String),
    );
    yield r'publish_reason';
    yield serializers.serialize(
      object.publishReason,
      specifiedType: const FullType(String),
    );
    yield r'conversation_id';
    yield serializers.serialize(
      object.conversationId,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(String),
    );
    yield r'locale';
    yield serializers.serialize(
      object.locale,
      specifiedType: const FullType(String),
    );
    yield r'supersedes_audience_id';
    yield object.supersedesAudienceId == null
        ? null
        : serializers.serialize(
            object.supersedesAudienceId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'in_force';
    yield serializers.serialize(
      object.inForce,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CommAudienceResponseDto object, {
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
    required CommAudienceResponseDtoBuilder result,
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
        case r'series_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.seriesId = valueDes;
          break;
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.version = valueDes;
          break;
        case r'draft_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.draftId = valueDes;
          break;
        case r'sender_principal_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.senderPrincipalId = valueDes;
          break;
        case r'published_by':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.publishedBy = valueDes;
          break;
        case r'publish_reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.publishReason = valueDes;
          break;
        case r'conversation_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.conversationId = valueDes;
          break;
        case r'purpose':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.purpose = valueDes;
          break;
        case r'locale':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.locale = valueDes;
          break;
        case r'supersedes_audience_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.supersedesAudienceId = valueDes;
          break;
        case r'created_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.createdAt = valueDes;
          break;
        case r'in_force':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.inForce = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CommAudienceResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommAudienceResponseDtoBuilder();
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
