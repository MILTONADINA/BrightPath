//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/library_controller_find_all_books200_response_data_meta.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/library_borrowing_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'library_circulation_controller_find_borrowings200_response_data.g.dart';

/// LibraryCirculationControllerFindBorrowings200ResponseData
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class LibraryCirculationControllerFindBorrowings200ResponseData
    implements
        Built<
          LibraryCirculationControllerFindBorrowings200ResponseData,
          LibraryCirculationControllerFindBorrowings200ResponseDataBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<LibraryBorrowingResponseDto> get data;

  @BuiltValueField(wireName: r'meta')
  LibraryControllerFindAllBooks200ResponseDataMeta get meta;

  LibraryCirculationControllerFindBorrowings200ResponseData._();

  factory LibraryCirculationControllerFindBorrowings200ResponseData([
    void updates(
      LibraryCirculationControllerFindBorrowings200ResponseDataBuilder b,
    ),
  ]) = _$LibraryCirculationControllerFindBorrowings200ResponseData;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    LibraryCirculationControllerFindBorrowings200ResponseDataBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LibraryCirculationControllerFindBorrowings200ResponseData>
  get serializer =>
      _$LibraryCirculationControllerFindBorrowings200ResponseDataSerializer();
}

class _$LibraryCirculationControllerFindBorrowings200ResponseDataSerializer
    implements
        PrimitiveSerializer<
          LibraryCirculationControllerFindBorrowings200ResponseData
        > {
  @override
  final Iterable<Type> types = const [
    LibraryCirculationControllerFindBorrowings200ResponseData,
    _$LibraryCirculationControllerFindBorrowings200ResponseData,
  ];

  @override
  final String wireName =
      r'LibraryCirculationControllerFindBorrowings200ResponseData';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LibraryCirculationControllerFindBorrowings200ResponseData object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(LibraryBorrowingResponseDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(
        LibraryControllerFindAllBooks200ResponseDataMeta,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LibraryCirculationControllerFindBorrowings200ResponseData object, {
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
    required LibraryCirculationControllerFindBorrowings200ResponseDataBuilder
    result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [
              FullType(LibraryBorrowingResponseDto),
            ]),
          ) as BuiltList<LibraryBorrowingResponseDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
              LibraryControllerFindAllBooks200ResponseDataMeta,
            ),
          ) as LibraryControllerFindAllBooks200ResponseDataMeta;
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
  LibraryCirculationControllerFindBorrowings200ResponseData deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        LibraryCirculationControllerFindBorrowings200ResponseDataBuilder();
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
