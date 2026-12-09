//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_jc_community_link_dto.g.dart';

/// AlumniJcCommunityLinkDto
///
/// Properties:
/// * [id]
/// * [providerLabel]
/// * [title]
/// * [url]
/// * [ownerPrincipalId]
/// * [privacyNoticeRef]
/// * [moderationNoticeRef]
/// * [exitPath]
/// * [state] - PUBLISHED, HIDDEN or WITHDRAWN
/// * [disclaimer]
@BuiltValue()
abstract class AlumniJcCommunityLinkDto
    implements
        Built<AlumniJcCommunityLinkDto, AlumniJcCommunityLinkDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'provider_label')
  String get providerLabel;

  @BuiltValueField(wireName: r'title')
  String get title;

  @BuiltValueField(wireName: r'url')
  String get url;

  @BuiltValueField(wireName: r'owner_principal_id')
  String get ownerPrincipalId;

  @BuiltValueField(wireName: r'privacy_notice_ref')
  String get privacyNoticeRef;

  @BuiltValueField(wireName: r'moderation_notice_ref')
  String get moderationNoticeRef;

  @BuiltValueField(wireName: r'exit_path')
  String get exitPath;

  /// PUBLISHED, HIDDEN or WITHDRAWN
  @BuiltValueField(wireName: r'state')
  String get state;

  @BuiltValueField(wireName: r'disclaimer')
  String get disclaimer;

  AlumniJcCommunityLinkDto._();

  factory AlumniJcCommunityLinkDto([
    void updates(AlumniJcCommunityLinkDtoBuilder b),
  ]) = _$AlumniJcCommunityLinkDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniJcCommunityLinkDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniJcCommunityLinkDto> get serializer =>
      _$AlumniJcCommunityLinkDtoSerializer();
}

class _$AlumniJcCommunityLinkDtoSerializer
    implements PrimitiveSerializer<AlumniJcCommunityLinkDto> {
  @override
  final Iterable<Type> types = const [
    AlumniJcCommunityLinkDto,
    _$AlumniJcCommunityLinkDto,
  ];

  @override
  final String wireName = r'AlumniJcCommunityLinkDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniJcCommunityLinkDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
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
    yield r'owner_principal_id';
    yield serializers.serialize(
      object.ownerPrincipalId,
      specifiedType: const FullType(String),
    );
    yield r'privacy_notice_ref';
    yield serializers.serialize(
      object.privacyNoticeRef,
      specifiedType: const FullType(String),
    );
    yield r'moderation_notice_ref';
    yield serializers.serialize(
      object.moderationNoticeRef,
      specifiedType: const FullType(String),
    );
    yield r'exit_path';
    yield serializers.serialize(
      object.exitPath,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(String),
    );
    yield r'disclaimer';
    yield serializers.serialize(
      object.disclaimer,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniJcCommunityLinkDto object, {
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
    required AlumniJcCommunityLinkDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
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
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.state = valueDes;
          break;
        case r'disclaimer':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.disclaimer = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniJcCommunityLinkDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniJcCommunityLinkDtoBuilder();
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
