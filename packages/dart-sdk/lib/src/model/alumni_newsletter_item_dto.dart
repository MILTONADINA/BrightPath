//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_newsletter_item_dto.g.dart';

/// AlumniNewsletterItemDto
///
/// Properties:
/// * [kind]
/// * [body]
@BuiltValue()
abstract class AlumniNewsletterItemDto
    implements Built<AlumniNewsletterItemDto, AlumniNewsletterItemDtoBuilder> {
  @BuiltValueField(wireName: r'kind')
  AlumniNewsletterItemDtoKindEnum get kind;
  // enum kindEnum {  INSTITUTION_UPDATE,  EVENT,  ACHIEVEMENT,  };

  @BuiltValueField(wireName: r'body')
  String get body;

  AlumniNewsletterItemDto._();

  factory AlumniNewsletterItemDto([
    void updates(AlumniNewsletterItemDtoBuilder b),
  ]) = _$AlumniNewsletterItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniNewsletterItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniNewsletterItemDto> get serializer =>
      _$AlumniNewsletterItemDtoSerializer();
}

class _$AlumniNewsletterItemDtoSerializer
    implements PrimitiveSerializer<AlumniNewsletterItemDto> {
  @override
  final Iterable<Type> types = const [
    AlumniNewsletterItemDto,
    _$AlumniNewsletterItemDto,
  ];

  @override
  final String wireName = r'AlumniNewsletterItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniNewsletterItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(AlumniNewsletterItemDtoKindEnum),
    );
    yield r'body';
    yield serializers.serialize(
      object.body,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniNewsletterItemDto object, {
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
    required AlumniNewsletterItemDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniNewsletterItemDtoKindEnum,
                    ),
                  )
                  as AlumniNewsletterItemDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'body':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.body = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniNewsletterItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniNewsletterItemDtoBuilder();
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

class AlumniNewsletterItemDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'INSTITUTION_UPDATE')
  static const AlumniNewsletterItemDtoKindEnum INSTITUTION_UPDATE =
      _$alumniNewsletterItemDtoKindEnum_INSTITUTION_UPDATE;
  @BuiltValueEnumConst(wireName: r'EVENT')
  static const AlumniNewsletterItemDtoKindEnum EVENT =
      _$alumniNewsletterItemDtoKindEnum_EVENT;
  @BuiltValueEnumConst(wireName: r'ACHIEVEMENT')
  static const AlumniNewsletterItemDtoKindEnum ACHIEVEMENT =
      _$alumniNewsletterItemDtoKindEnum_ACHIEVEMENT;

  static Serializer<AlumniNewsletterItemDtoKindEnum> get serializer =>
      _$alumniNewsletterItemDtoKindEnumSerializer;

  const AlumniNewsletterItemDtoKindEnum._(String name) : super(name);

  static BuiltSet<AlumniNewsletterItemDtoKindEnum> get values =>
      _$alumniNewsletterItemDtoKindEnumValues;
  static AlumniNewsletterItemDtoKindEnum valueOf(String name) =>
      _$alumniNewsletterItemDtoKindEnumValueOf(name);
}
