//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_jc_community_space_dto.g.dart';

/// AlumniJcCommunitySpaceDto
///
/// Properties:
/// * [space]
/// * [available]
/// * [moderatedServiceRef]
@BuiltValue()
abstract class AlumniJcCommunitySpaceDto
    implements
        Built<AlumniJcCommunitySpaceDto, AlumniJcCommunitySpaceDtoBuilder> {
  @BuiltValueField(wireName: r'space')
  AlumniJcCommunitySpaceDtoSpaceEnum get space;
  // enum spaceEnum {  news,  forum,  gallery,  };

  @BuiltValueField(wireName: r'available')
  bool get available;

  @BuiltValueField(wireName: r'moderated_service_ref')
  String get moderatedServiceRef;

  AlumniJcCommunitySpaceDto._();

  factory AlumniJcCommunitySpaceDto([
    void updates(AlumniJcCommunitySpaceDtoBuilder b),
  ]) = _$AlumniJcCommunitySpaceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniJcCommunitySpaceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniJcCommunitySpaceDto> get serializer =>
      _$AlumniJcCommunitySpaceDtoSerializer();
}

class _$AlumniJcCommunitySpaceDtoSerializer
    implements PrimitiveSerializer<AlumniJcCommunitySpaceDto> {
  @override
  final Iterable<Type> types = const [
    AlumniJcCommunitySpaceDto,
    _$AlumniJcCommunitySpaceDto,
  ];

  @override
  final String wireName = r'AlumniJcCommunitySpaceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniJcCommunitySpaceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'space';
    yield serializers.serialize(
      object.space,
      specifiedType: const FullType(AlumniJcCommunitySpaceDtoSpaceEnum),
    );
    yield r'available';
    yield serializers.serialize(
      object.available,
      specifiedType: const FullType(bool),
    );
    yield r'moderated_service_ref';
    yield serializers.serialize(
      object.moderatedServiceRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniJcCommunitySpaceDto object, {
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
    required AlumniJcCommunitySpaceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'space':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniJcCommunitySpaceDtoSpaceEnum,
                    ),
                  )
                  as AlumniJcCommunitySpaceDtoSpaceEnum;
          result.space = valueDes;
          break;
        case r'available':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.available = valueDes;
          break;
        case r'moderated_service_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.moderatedServiceRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniJcCommunitySpaceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniJcCommunitySpaceDtoBuilder();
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

class AlumniJcCommunitySpaceDtoSpaceEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'news')
  static const AlumniJcCommunitySpaceDtoSpaceEnum news =
      _$alumniJcCommunitySpaceDtoSpaceEnum_news;
  @BuiltValueEnumConst(wireName: r'forum')
  static const AlumniJcCommunitySpaceDtoSpaceEnum forum =
      _$alumniJcCommunitySpaceDtoSpaceEnum_forum;
  @BuiltValueEnumConst(wireName: r'gallery')
  static const AlumniJcCommunitySpaceDtoSpaceEnum gallery =
      _$alumniJcCommunitySpaceDtoSpaceEnum_gallery;

  static Serializer<AlumniJcCommunitySpaceDtoSpaceEnum> get serializer =>
      _$alumniJcCommunitySpaceDtoSpaceEnumSerializer;

  const AlumniJcCommunitySpaceDtoSpaceEnum._(String name) : super(name);

  static BuiltSet<AlumniJcCommunitySpaceDtoSpaceEnum> get values =>
      _$alumniJcCommunitySpaceDtoSpaceEnumValues;
  static AlumniJcCommunitySpaceDtoSpaceEnum valueOf(String name) =>
      _$alumniJcCommunitySpaceDtoSpaceEnumValueOf(name);
}
