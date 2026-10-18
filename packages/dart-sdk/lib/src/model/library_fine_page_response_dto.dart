//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/library_page_meta_dto.dart';
import 'package:brightpath_api/src/model/library_fine_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'library_fine_page_response_dto.g.dart';

/// LibraryFinePageResponseDto
///
/// Properties:
/// * [success]
/// * [data]
/// * [meta]
@BuiltValue()
abstract class LibraryFinePageResponseDto
    implements
        Built<LibraryFinePageResponseDto, LibraryFinePageResponseDtoBuilder> {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  BuiltList<LibraryFineResponseDto> get data;

  @BuiltValueField(wireName: r'meta')
  LibraryPageMetaDto get meta;

  LibraryFinePageResponseDto._();

  factory LibraryFinePageResponseDto([
    void updates(LibraryFinePageResponseDtoBuilder b),
  ]) = _$LibraryFinePageResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LibraryFinePageResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LibraryFinePageResponseDto> get serializer =>
      _$LibraryFinePageResponseDtoSerializer();
}

class _$LibraryFinePageResponseDtoSerializer
    implements PrimitiveSerializer<LibraryFinePageResponseDto> {
  @override
  final Iterable<Type> types = const [
    LibraryFinePageResponseDto,
    _$LibraryFinePageResponseDto,
  ];

  @override
  final String wireName = r'LibraryFinePageResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LibraryFinePageResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'success';
    yield serializers.serialize(
      object.success,
      specifiedType: const FullType(bool),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(LibraryFineResponseDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(LibraryPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LibraryFinePageResponseDto object, {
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
    required LibraryFinePageResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'success':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.success = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [
              FullType(LibraryFineResponseDto),
            ]),
          ) as BuiltList<LibraryFineResponseDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(LibraryPageMetaDto),
          ) as LibraryPageMetaDto;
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
  LibraryFinePageResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LibraryFinePageResponseDtoBuilder();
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
