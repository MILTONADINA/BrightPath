//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/alumni_jc_community_link_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_jc_community_link_page_dto.g.dart';

/// AlumniJcCommunityLinkPageDto
///
/// Properties:
/// * [items]
/// * [nextCursor]
@BuiltValue()
abstract class AlumniJcCommunityLinkPageDto
    implements
        Built<
          AlumniJcCommunityLinkPageDto,
          AlumniJcCommunityLinkPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'items')
  BuiltList<AlumniJcCommunityLinkDto> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  AlumniJcCommunityLinkPageDto._();

  factory AlumniJcCommunityLinkPageDto([
    void updates(AlumniJcCommunityLinkPageDtoBuilder b),
  ]) = _$AlumniJcCommunityLinkPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniJcCommunityLinkPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniJcCommunityLinkPageDto> get serializer =>
      _$AlumniJcCommunityLinkPageDtoSerializer();
}

class _$AlumniJcCommunityLinkPageDtoSerializer
    implements PrimitiveSerializer<AlumniJcCommunityLinkPageDto> {
  @override
  final Iterable<Type> types = const [
    AlumniJcCommunityLinkPageDto,
    _$AlumniJcCommunityLinkPageDto,
  ];

  @override
  final String wireName = r'AlumniJcCommunityLinkPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniJcCommunityLinkPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(AlumniJcCommunityLinkDto),
      ]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniJcCommunityLinkPageDto object, {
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
    required AlumniJcCommunityLinkPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AlumniJcCommunityLinkDto),
                    ]),
                  )
                  as BuiltList<AlumniJcCommunityLinkDto>;
          result.items.replace(valueDes);
          break;
        case r'next_cursor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniJcCommunityLinkPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniJcCommunityLinkPageDtoBuilder();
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
