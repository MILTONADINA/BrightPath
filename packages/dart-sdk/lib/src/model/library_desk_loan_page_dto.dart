//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/library_cursor_page_meta_dto.dart';
import 'package:brightpath_api/src/model/library_desk_loan_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'library_desk_loan_page_dto.g.dart';

/// LibraryDeskLoanPageDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class LibraryDeskLoanPageDto
    implements Built<LibraryDeskLoanPageDto, LibraryDeskLoanPageDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<LibraryDeskLoanDto> get data;

  @BuiltValueField(wireName: r'meta')
  LibraryCursorPageMetaDto get meta;

  LibraryDeskLoanPageDto._();

  factory LibraryDeskLoanPageDto([
    void updates(LibraryDeskLoanPageDtoBuilder b),
  ]) = _$LibraryDeskLoanPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LibraryDeskLoanPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LibraryDeskLoanPageDto> get serializer =>
      _$LibraryDeskLoanPageDtoSerializer();
}

class _$LibraryDeskLoanPageDtoSerializer
    implements PrimitiveSerializer<LibraryDeskLoanPageDto> {
  @override
  final Iterable<Type> types = const [
    LibraryDeskLoanPageDto,
    _$LibraryDeskLoanPageDto,
  ];

  @override
  final String wireName = r'LibraryDeskLoanPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LibraryDeskLoanPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [FullType(LibraryDeskLoanDto)]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(LibraryCursorPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LibraryDeskLoanPageDto object, {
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
    required LibraryDeskLoanPageDtoBuilder result,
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
                      FullType(LibraryDeskLoanDto),
                    ]),
                  )
                  as BuiltList<LibraryDeskLoanDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(LibraryCursorPageMetaDto),
                  )
                  as LibraryCursorPageMetaDto;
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
  LibraryDeskLoanPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LibraryDeskLoanPageDtoBuilder();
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
