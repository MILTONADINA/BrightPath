//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/user_directory_page_meta_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/user_directory_entry_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'user_directory_page_response_dto.g.dart';

/// UserDirectoryPageResponseDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class UserDirectoryPageResponseDto
    implements
        Built<
          UserDirectoryPageResponseDto,
          UserDirectoryPageResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<UserDirectoryEntryDto> get data;

  @BuiltValueField(wireName: r'meta')
  UserDirectoryPageMetaDto get meta;

  UserDirectoryPageResponseDto._();

  factory UserDirectoryPageResponseDto([
    void updates(UserDirectoryPageResponseDtoBuilder b),
  ]) = _$UserDirectoryPageResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UserDirectoryPageResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UserDirectoryPageResponseDto> get serializer =>
      _$UserDirectoryPageResponseDtoSerializer();
}

class _$UserDirectoryPageResponseDtoSerializer
    implements PrimitiveSerializer<UserDirectoryPageResponseDto> {
  @override
  final Iterable<Type> types = const [
    UserDirectoryPageResponseDto,
    _$UserDirectoryPageResponseDto,
  ];

  @override
  final String wireName = r'UserDirectoryPageResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UserDirectoryPageResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(UserDirectoryEntryDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(UserDirectoryPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UserDirectoryPageResponseDto object, {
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
    required UserDirectoryPageResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(UserDirectoryEntryDto),
                    ]),
                  )
                  as BuiltList<UserDirectoryEntryDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(UserDirectoryPageMetaDto),
                  )
                  as UserDirectoryPageMetaDto;
          result.meta.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UserDirectoryPageResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UserDirectoryPageResponseDtoBuilder();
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
