//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_story_publication_response_dto.g.dart';

/// AlumniStoryPublicationResponseDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [organizationId]
/// * [storyId]
/// * [audience]
/// * [fields]
/// * [mediaObjectRefs]
/// * [expiresAt]
/// * [publishedBy]
/// * [intentId]
/// * [publishedAt]
/// * [withdrawnAt]
/// * [withdrawnBy]
/// * [withdrawalKind]
@BuiltValue()
abstract class AlumniStoryPublicationResponseDto
    implements
        Built<
          AlumniStoryPublicationResponseDto,
          AlumniStoryPublicationResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'story_id')
  String get storyId;

  @BuiltValueField(wireName: r'audience')
  String get audience;

  @BuiltValueField(wireName: r'fields')
  BuiltList<String> get fields;

  @BuiltValueField(wireName: r'media_object_refs')
  BuiltList<String> get mediaObjectRefs;

  @BuiltValueField(wireName: r'expires_at')
  DateTime get expiresAt;

  @BuiltValueField(wireName: r'published_by')
  String get publishedBy;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'published_at')
  DateTime get publishedAt;

  @BuiltValueField(wireName: r'withdrawn_at')
  DateTime? get withdrawnAt;

  @BuiltValueField(wireName: r'withdrawn_by')
  String? get withdrawnBy;

  @BuiltValueField(wireName: r'withdrawal_kind')
  String? get withdrawalKind;

  AlumniStoryPublicationResponseDto._();

  factory AlumniStoryPublicationResponseDto([
    void updates(AlumniStoryPublicationResponseDtoBuilder b),
  ]) = _$AlumniStoryPublicationResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniStoryPublicationResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniStoryPublicationResponseDto> get serializer =>
      _$AlumniStoryPublicationResponseDtoSerializer();
}

class _$AlumniStoryPublicationResponseDtoSerializer
    implements PrimitiveSerializer<AlumniStoryPublicationResponseDto> {
  @override
  final Iterable<Type> types = const [
    AlumniStoryPublicationResponseDto,
    _$AlumniStoryPublicationResponseDto,
  ];

  @override
  final String wireName = r'AlumniStoryPublicationResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniStoryPublicationResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'story_id';
    yield serializers.serialize(
      object.storyId,
      specifiedType: const FullType(String),
    );
    yield r'audience';
    yield serializers.serialize(
      object.audience,
      specifiedType: const FullType(String),
    );
    yield r'fields';
    yield serializers.serialize(
      object.fields,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'media_object_refs';
    yield serializers.serialize(
      object.mediaObjectRefs,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'expires_at';
    yield serializers.serialize(
      object.expiresAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'published_by';
    yield serializers.serialize(
      object.publishedBy,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'published_at';
    yield serializers.serialize(
      object.publishedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'withdrawn_at';
    yield object.withdrawnAt == null
        ? null
        : serializers.serialize(
            object.withdrawnAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'withdrawn_by';
    yield object.withdrawnBy == null
        ? null
        : serializers.serialize(
            object.withdrawnBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'withdrawal_kind';
    yield object.withdrawalKind == null
        ? null
        : serializers.serialize(
            object.withdrawalKind,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniStoryPublicationResponseDto object, {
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
    required AlumniStoryPublicationResponseDtoBuilder result,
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
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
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
        case r'story_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.storyId = valueDes;
          break;
        case r'audience':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.audience = valueDes;
          break;
        case r'fields':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.fields.replace(valueDes);
          break;
        case r'media_object_refs':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.mediaObjectRefs.replace(valueDes);
          break;
        case r'expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.expiresAt = valueDes;
          break;
        case r'published_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.publishedBy = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'published_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.publishedAt = valueDes;
          break;
        case r'withdrawn_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.withdrawnAt = valueDes;
          break;
        case r'withdrawn_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.withdrawnBy = valueDes;
          break;
        case r'withdrawal_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.withdrawalKind = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniStoryPublicationResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniStoryPublicationResponseDtoBuilder();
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
