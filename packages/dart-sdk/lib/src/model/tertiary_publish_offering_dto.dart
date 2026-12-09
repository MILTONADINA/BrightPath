//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_publish_offering_dto.g.dart';

/// TertiaryPublishOfferingDto
///
/// Properties:
/// * [organizationId] - School (organization) leaf
/// * [intentId] - Client intent id for idempotent replay
/// * [programmeRef]
/// * [title]
/// * [audience] - Audience the offering is published to
/// * [publishedFrom]
/// * [publishedTo]
@BuiltValue()
abstract class TertiaryPublishOfferingDto
    implements
        Built<TertiaryPublishOfferingDto, TertiaryPublishOfferingDtoBuilder> {
  /// School (organization) leaf
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Client intent id for idempotent replay
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'programme_ref')
  String get programmeRef;

  @BuiltValueField(wireName: r'title')
  String get title;

  /// Audience the offering is published to
  @BuiltValueField(wireName: r'audience')
  String get audience;

  @BuiltValueField(wireName: r'published_from')
  DateTime get publishedFrom;

  @BuiltValueField(wireName: r'published_to')
  DateTime? get publishedTo;

  TertiaryPublishOfferingDto._();

  factory TertiaryPublishOfferingDto([
    void updates(TertiaryPublishOfferingDtoBuilder b),
  ]) = _$TertiaryPublishOfferingDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryPublishOfferingDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryPublishOfferingDto> get serializer =>
      _$TertiaryPublishOfferingDtoSerializer();
}

class _$TertiaryPublishOfferingDtoSerializer
    implements PrimitiveSerializer<TertiaryPublishOfferingDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryPublishOfferingDto,
    _$TertiaryPublishOfferingDto,
  ];

  @override
  final String wireName = r'TertiaryPublishOfferingDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryPublishOfferingDto object, {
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
    yield r'programme_ref';
    yield serializers.serialize(
      object.programmeRef,
      specifiedType: const FullType(String),
    );
    yield r'title';
    yield serializers.serialize(
      object.title,
      specifiedType: const FullType(String),
    );
    yield r'audience';
    yield serializers.serialize(
      object.audience,
      specifiedType: const FullType(String),
    );
    yield r'published_from';
    yield serializers.serialize(
      object.publishedFrom,
      specifiedType: const FullType(DateTime),
    );
    if (object.publishedTo != null) {
      yield r'published_to';
      yield serializers.serialize(
        object.publishedTo,
        specifiedType: const FullType.nullable(DateTime),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryPublishOfferingDto object, {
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
    required TertiaryPublishOfferingDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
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
        case r'programme_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.programmeRef = valueDes;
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
        case r'audience':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.audience = valueDes;
          break;
        case r'published_from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.publishedFrom = valueDes;
          break;
        case r'published_to':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.publishedTo = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryPublishOfferingDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryPublishOfferingDtoBuilder();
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
