//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/alumni_newsletter_item_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_newsletter_compose_dto.g.dart';

/// AlumniNewsletterComposeDto
///
/// Properties:
/// * [intentId] - Client intent id (idempotency)
/// * [organizationId]
/// * [title]
/// * [items]
@BuiltValue()
abstract class AlumniNewsletterComposeDto
    implements
        Built<AlumniNewsletterComposeDto, AlumniNewsletterComposeDtoBuilder> {
  /// Client intent id (idempotency)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'title')
  String get title;

  @BuiltValueField(wireName: r'items')
  BuiltList<AlumniNewsletterItemDto> get items;

  AlumniNewsletterComposeDto._();

  factory AlumniNewsletterComposeDto([
    void updates(AlumniNewsletterComposeDtoBuilder b),
  ]) = _$AlumniNewsletterComposeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniNewsletterComposeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniNewsletterComposeDto> get serializer =>
      _$AlumniNewsletterComposeDtoSerializer();
}

class _$AlumniNewsletterComposeDtoSerializer
    implements PrimitiveSerializer<AlumniNewsletterComposeDto> {
  @override
  final Iterable<Type> types = const [
    AlumniNewsletterComposeDto,
    _$AlumniNewsletterComposeDto,
  ];

  @override
  final String wireName = r'AlumniNewsletterComposeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniNewsletterComposeDto object, {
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
    yield r'title';
    yield serializers.serialize(
      object.title,
      specifiedType: const FullType(String),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(AlumniNewsletterItemDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniNewsletterComposeDto object, {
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
    required AlumniNewsletterComposeDtoBuilder result,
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
        case r'title':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.title = valueDes;
          break;
        case r'items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AlumniNewsletterItemDto),
                    ]),
                  )
                  as BuiltList<AlumniNewsletterItemDto>;
          result.items.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniNewsletterComposeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniNewsletterComposeDtoBuilder();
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
