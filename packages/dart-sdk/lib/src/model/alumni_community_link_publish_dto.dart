//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_community_link_publish_dto.g.dart';

/// AlumniCommunityLinkPublishDto
///
/// Properties:
/// * [intentId] - Client intent id (idempotency)
/// * [organizationId]
/// * [providerLabel] - Provider candidate label (no endorsement)
/// * [title]
/// * [url]
/// * [ownerPrincipalId]
/// * [privacyNoticeRef]
/// * [moderationNoticeRef]
/// * [exitPath]
@BuiltValue()
abstract class AlumniCommunityLinkPublishDto
    implements
        Built<
          AlumniCommunityLinkPublishDto,
          AlumniCommunityLinkPublishDtoBuilder
        > {
  /// Client intent id (idempotency)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Provider candidate label (no endorsement)
  @BuiltValueField(wireName: r'provider_label')
  String get providerLabel;

  @BuiltValueField(wireName: r'title')
  String get title;

  @BuiltValueField(wireName: r'url')
  String get url;

  @BuiltValueField(wireName: r'owner_principal_id')
  String? get ownerPrincipalId;

  @BuiltValueField(wireName: r'privacy_notice_ref')
  String? get privacyNoticeRef;

  @BuiltValueField(wireName: r'moderation_notice_ref')
  String? get moderationNoticeRef;

  @BuiltValueField(wireName: r'exit_path')
  String? get exitPath;

  AlumniCommunityLinkPublishDto._();

  factory AlumniCommunityLinkPublishDto([
    void updates(AlumniCommunityLinkPublishDtoBuilder b),
  ]) = _$AlumniCommunityLinkPublishDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniCommunityLinkPublishDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniCommunityLinkPublishDto> get serializer =>
      _$AlumniCommunityLinkPublishDtoSerializer();
}

class _$AlumniCommunityLinkPublishDtoSerializer
    implements PrimitiveSerializer<AlumniCommunityLinkPublishDto> {
  @override
  final Iterable<Type> types = const [
    AlumniCommunityLinkPublishDto,
    _$AlumniCommunityLinkPublishDto,
  ];

  @override
  final String wireName = r'AlumniCommunityLinkPublishDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniCommunityLinkPublishDto object, {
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
    yield r'provider_label';
    yield serializers.serialize(
      object.providerLabel,
      specifiedType: const FullType(String),
    );
    yield r'title';
    yield serializers.serialize(
      object.title,
      specifiedType: const FullType(String),
    );
    yield r'url';
    yield serializers.serialize(
      object.url,
      specifiedType: const FullType(String),
    );
    if (object.ownerPrincipalId != null) {
      yield r'owner_principal_id';
      yield serializers.serialize(
        object.ownerPrincipalId,
        specifiedType: const FullType(String),
      );
    }
    if (object.privacyNoticeRef != null) {
      yield r'privacy_notice_ref';
      yield serializers.serialize(
        object.privacyNoticeRef,
        specifiedType: const FullType(String),
      );
    }
    if (object.moderationNoticeRef != null) {
      yield r'moderation_notice_ref';
      yield serializers.serialize(
        object.moderationNoticeRef,
        specifiedType: const FullType(String),
      );
    }
    if (object.exitPath != null) {
      yield r'exit_path';
      yield serializers.serialize(
        object.exitPath,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniCommunityLinkPublishDto object, {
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
    required AlumniCommunityLinkPublishDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'provider_label':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.providerLabel = valueDes;
          break;
        case r'title':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.title = valueDes;
          break;
        case r'url':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.url = valueDes;
          break;
        case r'owner_principal_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.ownerPrincipalId = valueDes;
          break;
        case r'privacy_notice_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.privacyNoticeRef = valueDes;
          break;
        case r'moderation_notice_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.moderationNoticeRef = valueDes;
          break;
        case r'exit_path':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.exitPath = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniCommunityLinkPublishDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniCommunityLinkPublishDtoBuilder();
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
